import { fetchAlignmentPairs, fetchTextById, fetchTextEditions } from './api.ts'
import { isNotFound } from './client.ts'
import type { LibraryTextKin } from './types.ts'

/**
 * Which segments of one edition hold the translation of another's, as the
 * library aligns them - as webuddhist.com resolves them.
 */

/** All an alignment needs to know of a text: the text it translates. */
type TextKin = Pick<LibraryTextKin, 'translation_of'>

type AlignmentPair = { source: string; target: string }

const PAGE_SIZE = 500

/**
 * Alignment pairs between two editions, cached for the session: the list is
 * stable, and every translation of a text is aligned through the same ones.
 */
const pairCache = new Map<string, Promise<AlignmentPair[]>>()

async function fetchAllPairs(sourceEditionId: string, targetEditionId: string) {
  const all: AlignmentPair[] = []
  for (;;) {
    const page = await fetchAlignmentPairs(sourceEditionId, targetEditionId, PAGE_SIZE, all.length)
    // Two editions are not always aligned directly - two translations of the
    // same root are typically each aligned only to that root - so a missing
    // alignment is an ordinary outcome, not an error.
    if (!page) return all
    const items = page.items ?? []
    all.push(...items.map((item) => ({ source: item.source_segment.id, target: item.target_segment.id })))
    if (!page.has_more || items.length === 0) return all
  }
}

function alignmentPairs(sourceEditionId: string, targetEditionId: string): Promise<AlignmentPair[]> {
  const key = `${sourceEditionId}->${targetEditionId}`
  const cached = pairCache.get(key)
  if (cached) return cached
  const pending = fetchAllPairs(sourceEditionId, targetEditionId).catch((error) => {
    pairCache.delete(key)
    throw error
  })
  pairCache.set(key, pending)
  return pending
}

/** Exposed for tests: drop the session's alignment cache. */
export const clearAlignmentCache = () => pairCache.clear()

/** The pairs as a map from one side to the other, keeping every pairing. */
function grouped(pairs: AlignmentPair[], forward: boolean): Map<string, string[]> {
  const map = new Map<string, string[]>()
  for (const { source, target } of pairs) {
    const [from, to] = forward ? [source, target] : [target, source]
    map.set(from, [...(map.get(from) ?? []), to])
  }
  return map
}

/** Just the entries of `map` for `segmentIds`. */
function only(segmentIds: string[], map: Map<string, string[]>): Map<string, string[]> {
  return new Map(segmentIds.flatMap((id) => (map.has(id) ? [[id, map.get(id)!] as const] : [])))
}

/** How far up a family to walk before giving up on finding a shared ancestor. */
const MAX_FAMILY_DEPTH = 8

/**
 * A text that is not there breaks the chain, and no translation is placed. A
 * text that could not be reached is another thing, and propagates.
 */
function missingAsNull(error: unknown): null {
  if (isNotFound(error)) return null
  throw error
}

/** A text and its ancestors, nearest first, following `translation_of` up. */
async function ancestorTextIds(textId: string, known: TextKin): Promise<string[]> {
  const chain = [textId]
  let parentId = known.translation_of ?? null
  for (let step = 0; step < MAX_FAMILY_DEPTH && parentId; step += 1) {
    if (chain.includes(parentId)) break
    chain.push(parentId)
    const parent = await fetchTextById(parentId)
    parentId = parent?.translation_of ?? null
  }
  return chain
}

/**
 * The editions to hop through for `textIds`, whose ends are already known:
 * each text in between by its first critical edition. Null where one has none.
 */
async function editionPath(
  textIds: string[],
  firstEditionId: string,
  lastEditionId: string,
): Promise<string[] | null> {
  if (textIds.length <= 1) return [lastEditionId]
  const middle = await Promise.all(
    textIds.slice(1, -1).map(async (textId) => {
      const editions = await fetchTextEditions(textId).catch(missingAsNull)
      return editions?.[0]?.id ?? null
    }),
  )
  if (middle.some((id) => id === null)) return null
  return [firstEditionId, ...(middle as string[]), lastEditionId]
}

/** Alignments from `from` to `to`, whichever direction they are stored in. */
async function alignmentsBetween(from: string, to: string): Promise<Map<string, string[]>> {
  if (from === to) return new Map()
  const forward = await alignmentPairs(from, to)
  if (forward.length > 0) return grouped(forward, true)
  return grouped(await alignmentPairs(to, from), false)
}

/**
 * Carry each of `segmentIds` along `editionIds`, hop by hop, to the segments
 * it reaches in the last edition. One segment can align to several, so every
 * one is kept the whole way.
 */
async function composeAlongChain(
  segmentIds: string[],
  editionIds: string[],
): Promise<Map<string, string[]>> {
  let current = new Map(segmentIds.map((id) => [id, [id]]))
  for (let hop = 0; hop < editionIds.length - 1 && current.size > 0; hop += 1) {
    const aligned = await alignmentsBetween(editionIds[hop], editionIds[hop + 1])
    const next = new Map<string, string[]>()
    current.forEach((ids, startId) => {
      const mapped = [...new Set(ids.flatMap((id) => aligned.get(id) ?? []))]
      if (mapped.length > 0) next.set(startId, mapped)
    })
    current = next
  }
  return current
}

type AlignmentQuery = {
  segmentIds: string[]
  editionId: string
  editionTextId: string
  editionText: TextKin
  versionEditionId: string
  versionTextId: string
  versionText: TextKin
}

/**
 * Join two editions through the nearest text both descend from. Two
 * translations of one root are usually each aligned only to that root, never
 * to each other.
 */
async function resolveViaPivot(query: AlignmentQuery): Promise<Map<string, string[]>> {
  const [editionAncestry, versionAncestry] = await Promise.all([
    ancestorTextIds(query.editionTextId, query.editionText),
    ancestorTextIds(query.versionTextId, query.versionText),
  ])
  const pivotTextId = editionAncestry.find((id) => versionAncestry.includes(id))
  if (!pivotTextId) return new Map()

  let pivotEditionId: string | null
  if (pivotTextId === query.editionTextId) pivotEditionId = query.editionId
  else if (pivotTextId === query.versionTextId) pivotEditionId = query.versionEditionId
  else {
    const editions = await fetchTextEditions(pivotTextId).catch(missingAsNull)
    pivotEditionId = editions?.[0]?.id ?? null
  }
  if (!pivotEditionId) return new Map()

  const upTexts = editionAncestry.slice(0, editionAncestry.indexOf(pivotTextId) + 1)
  const downTexts = versionAncestry.slice(0, versionAncestry.indexOf(pivotTextId) + 1).reverse()
  const [upChain, downChain] = await Promise.all([
    editionPath(upTexts, query.editionId, pivotEditionId),
    editionPath(downTexts, pivotEditionId, query.versionEditionId),
  ])
  if (!upChain || !downChain) return new Map()

  const toPivot = await composeAlongChain(query.segmentIds, upChain)
  if (toPivot.size === 0) return new Map()
  const fromPivot = await composeAlongChain([...new Set([...toPivot.values()].flat())], downChain)

  const result = new Map<string, string[]>()
  toPivot.forEach((pivots, segmentId) => {
    const targets = [...new Set(pivots.flatMap((id) => fromPivot.get(id) ?? []))]
    if (targets.length > 0) result.set(segmentId, targets)
  })
  return result
}

/**
 * Map each of `segmentIds` (segments of `editionId`) to the segment ids that
 * hold its translation in `versionEditionId`, cheapest path first: a direct
 * alignment, the same one stored the other way round, or one composed through
 * the nearest text both descend from.
 */
export async function resolveTranslationSegmentIds(
  query: AlignmentQuery,
): Promise<Map<string, string[]>> {
  const direct = await alignmentPairs(query.editionId, query.versionEditionId)
  if (direct.length > 0) {
    const result = only(query.segmentIds, grouped(direct, true))
    if (result.size > 0) return result
  }
  const reverse = await alignmentPairs(query.versionEditionId, query.editionId)
  if (reverse.length > 0) {
    const result = only(query.segmentIds, grouped(reverse, false))
    if (result.size > 0) return result
  }
  return resolveViaPivot(query)
}
