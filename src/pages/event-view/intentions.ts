import { useCallback } from 'react'
import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'

import INTENTION_STRINGS from '@/i18n/intentions.json'

/**
 * The six intentions of the Paritta spec, in display order, with the card
 * background each one gets when its request is selected.
 *
 * A selected card is the intention's colour at full strength, as the mocks
 * show it — the solid red and green cards, not a tinted white — mixed from
 * each intention's own dot colour (Metta #d94a39, Health #3ea66b,
 * Protection #3b70d0, Prosperity #efb718, Blessings #ee8a2c, Deceased
 * #827f78) with a slight drift into shadow across the card.
 *
 * Each one is carried exactly as deep as its text can follow: five of the
 * six are set in white and stop where white clears 4.5:1, while Prosperity
 * is a yellow no white can sit on, so it keeps the body ink and runs at full
 * strength instead. `intentionInk` has the matching text colours; a card
 * painted from this table must take its ink from there, not assume dark.
 *
 * Keyed by catalog slug, plus `UNTAGGED` for a request that names no
 * intention. These six are the live set for a Theravada space; the catalog
 * is editable in Studio, so anything unknown falls back to Metta rather
 * than rendering an unselected-looking card.
 */
/**
 * A request carrying no intention at all.
 *
 * Not a catalog row and not Metta: every request posted from this page now
 * goes out under an intention, so an untagged one is an older request, or
 * one made somewhere that does not ask. Those take an orange of their own
 * rather than borrowing Metta's red, which would read as a deliberate
 * choice of Metta that nobody made. A slug the catalog no longer has still
 * falls back to Metta — that one was a choice, just of a row since removed.
 *
 * `__untagged__` cannot collide with a slug Studio could write.
 */
const UNTAGGED = '__untagged__'

export const INTENTION_GRADIENTS: Record<string, string> = {
  metta: 'linear-gradient(115deg,#d04737 0%,#c44334 55%,#b73e30 100%)',
  health: 'linear-gradient(115deg,#328556 0%,#2f7d51 55%,#2c754c 100%)',
  protection: 'linear-gradient(115deg,#3b70d0 0%,#3769c4 55%,#3463b7 100%)',
  prosperity: 'linear-gradient(115deg,#efb718 0%,#e5b017 55%,#d7a516 100%)',
  blessings: 'linear-gradient(115deg,#ab6320 0%,#a15d1e 55%,#96571c 100%)',
  deceased: 'linear-gradient(115deg,#797670 0%,#726f69 55%,#6a6863 100%)',
  // #f68c38 carried down to where white clears 4.5:1 (4.53 at the first
  // stop), the same way the six are.
  [UNTAGGED]: 'linear-gradient(115deg,#af6328 0%,#a45e25 55%,#995723 100%)',
}

/**
 * Older catalog slugs, shown as the intention that replaced them.
 *
 * sample.md, "General": a request tagged Abundance reads as Prosperity. The
 * rest map the pre-Paritta five onto their nearest of the six, so a space
 * that has not been switched over still colours its cards instead of
 * falling through to Metta.
 */
const INTENTION_SLUG_ALIASES: Record<string, string> = {
  abundance: 'prosperity',
  gratitude: 'prosperity',
  healing: 'health',
  love: 'metta',
  compassion: 'metta',
  peace: 'deceased',
  dedication: 'deceased',
}

/** An intention the catalog no longer carries reads as Metta. */
const DEFAULT_INTENTION_SLUG = 'metta'

export function canonicalIntentionSlug(slug: string | null | undefined): string {
  const normalized = (slug ?? '').trim().toLowerCase()
  if (!normalized) return UNTAGGED
  const aliased = INTENTION_SLUG_ALIASES[normalized] ?? normalized
  return aliased in INTENTION_GRADIENTS ? aliased : DEFAULT_INTENTION_SLUG
}

/** The card background for a selected request. */
export function intentionGradient(slug: string | null | undefined): string {
  return INTENTION_GRADIENTS[canonicalIntentionSlug(slug)]
}

/**
 * The resting card: a wash of the intention's own family, and a border a
 * step up from it.
 *
 * Every card is coloured by its intention now, so the list reads as its
 * intentions at a glance instead of as a column of white. Half strength:
 * plainly the intention's colour rather than a hint of it, still well clear
 * of the full-strength selected card, and still light enough to hold the
 * body ink — which is the ceiling here, reached first by Metta and
 * Protection.
 */
const INTENTION_TINTS: Record<string, { background: string; border: string }> = {
  metta: { background: '#eca49c', border: '#e17265' },
  health: { background: '#9ed2b5', border: '#68ba8c' },
  protection: { background: '#9db8e8', border: '#668fda' },
  prosperity: { background: '#f7db8c', border: '#f3c74b' },
  blessings: { background: '#f6c496', border: '#f2a45a' },
  deceased: { background: '#c0bfbc', border: '#9e9b96' },
  [UNTAGGED]: { background: '#fac59b', border: '#f7a563' },
}

/** The background of a resting (unselected) card, by intention. */
export function intentionTint(slug: string | null | undefined): string {
  return INTENTION_TINTS[canonicalIntentionSlug(slug)].background
}

/** The border of a resting (unselected) card, by intention. */
export function intentionBorder(slug: string | null | undefined): string {
  return INTENTION_TINTS[canonicalIntentionSlug(slug)].border
}

/**
 * `hex` mixed with white; `amount` 0 is `hex` itself, 1 is white. Anything
 * that is not a plain 6-digit hex colour comes back unchanged, so a bad or
 * missing catalog colour fails safe rather than throwing.
 */
export function lightenColor(hex: string, amount: number): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!match) return hex
  const value = parseInt(match[1], 16)
  const channel = (shift: number) => (value >> shift) & 0xff
  const mixed = (shift: number) =>
    Math.round(channel(shift) + (255 - channel(shift)) * amount)
  const toHex = (n: number) => n.toString(16).padStart(2, '0')
  return `#${toHex(mixed(16))}${toHex(mixed(8))}${toHex(mixed(0))}`
}

/**
 * A resting wash of the intention's own catalog colour — `color`, as the
 * backend sends it for this space's row, not the app's fixed palette below
 * — lightened so it reads as that colour's family without the full-strength
 * hue overpowering whatever sits on it (the words being typed, a card's own
 * text). Used for both the composer box and a request card at rest, so a
 * space that has recoloured an intention in Studio shows that colour
 * everywhere the intention appears, not just on its own dot.
 *
 * `color` is undefined only before the catalog has loaded, when `slug`'s
 * fixed tint below stands in for a moment.
 */
export function intentionTintFromCatalog(
  slug: string | null | undefined,
  color: string | null | undefined,
): string {
  return lightenColor(visibleCatalogColor(color) || intentionTint(slug), 0.45)
}

/**
 * The resting card's background as a gradient: the intention's own tint at
 * one corner, fading to a paler shade of the same colour at the other, so the
 * card keeps its colour as the base rather than turning into another one.
 *
 * The deep (bottom-left) corner is held a step paler than the tint itself,
 * so the card's colour is softer where it is strongest; the pale corner is
 * still worked out from the tint, so only the deep end moved.
 */
export function intentionTintGradientFromCatalog(
  slug: string | null | undefined,
  color: string | null | undefined,
): string {
  const base = intentionTintFromCatalog(slug, color)
  const corner = lightenColor(base, 0.2)
  return `linear-gradient(45deg, ${corner} 0%, color-mix(in srgb, ${base} 25%, white) 100%)`
}

/** The border to match `intentionTintFromCatalog`. */
export function intentionBorderFromCatalog(
  slug: string | null | undefined,
  color: string | null | undefined,
): string {
  return lightenColor(visibleCatalogColor(color) || intentionBorder(slug), 0.2)
}

/**
 * `color` as the catalog sends it, or undefined when it is too pale to show
 * on white. Deceased is white or near it in the catalog: as a wash and an
 * edge that is a white box with no border, so those take the fixed palette
 * instead.
 */
export function visibleCatalogColor(
  color: string | null | undefined,
): string | undefined {
  if (!color || isTooPale(color)) return undefined
  return color
}

/**
 * The intentions a selected card sets its text in white on. Prosperity is
 * absent: white on that yellow is unreadable at any depth it would still be
 * yellow at, so it keeps the body ink.
 */
const WHITE_ON_SELECTED = new Set([
  'metta',
  'health',
  'protection',
  'blessings',
  'deceased',
  UNTAGGED,
])

/**
 * A card's inline style: the usual properties plus the three custom ones the
 * text inside it reads, so neither card has to cast its style object.
 */
export type IntentionCardStyle = CSSProperties &
  Record<'--card-ink' | '--card-muted' | '--card-chip', string>

export interface IntentionInk {
  /** Body and name text. */
  ink: string
  /** Timestamps, counts, the guest tag — a step back from `ink`. */
  muted: string
  /** Behind the intention pill and the round chips, so both stay legible. */
  chip: string
}

/**
 * The text colours a card must use, given its intention and whether it is
 * selected.
 *
 * A selected card is full strength, so most of them flip to white; the
 * muted tone is white held back rather than a grey, which on a saturated
 * ground reads as dirt. Resting cards are half strength and keep the dark
 * pair.
 */
export function intentionInk(
  slug: string | null | undefined,
  selected: boolean,
): IntentionInk {
  if (!selected) {
    return { ink: INK, muted: MUTED_INK, chip: 'rgba(255,255,255,0.72)' }
  }
  if (!WHITE_ON_SELECTED.has(canonicalIntentionSlug(slug))) {
    return { ink: INK, muted: MUTED_INK, chip: 'rgba(255,255,255,0.78)' }
  }
  return {
    ink: '#ffffff',
    muted: 'rgba(255,255,255,0.88)',
    chip: 'rgba(255,255,255,0.92)',
  }
}

/** The body ink, used where an intention's own colour cannot hold text. */
const INK = '#3D3D3A'

/**
 * Secondary text on a card light enough to take dark text — timestamps,
 * counts, the guest tag. Darker than the grey used on white: at half
 * strength these backgrounds are nowhere near white, and the old `#6b6560`
 * fell under 4.5:1 on every one of the six.
 */
const MUTED_INK = '#4a443f'

/**
 * The colour to set an intention's name in.
 *
 * Its catalog colour, except where that is too pale to read: Deceased is
 * white or near-white, which on a pale pill is no text at all. Those fall
 * back to the body ink, so the label stays legible.
 */
export function intentionTextColor(color: string | null | undefined): string {
  const match = /^#?([0-9a-f]{6})$/i.exec((color ?? '').trim())
  if (!match) return INK
  return isTooPale(match[1]) ? INK : `#${match[1]}`
}

/**
 * Whether a hex colour is white or near it: Rec. 709 luma over 0.75. Not a
 * 6-digit hex colour counts as not pale.
 */
function isTooPale(color: string): boolean {
  const match = /^#?([0-9a-f]{6})$/i.exec(color.trim())
  if (!match) return false
  const value = parseInt(match[1], 16)
  const r = (value >> 16) & 0xff
  const g = (value >> 8) & 0xff
  const b = value & 0xff
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.75
}


/**
 * The catalog's own wording for an intention, as `GET /api/v1/intentions`
 * serves it.
 */
export interface IntentionTextSource {
  slug?: string | null
  label?: string | null
  description?: string | null
}

export interface IntentionText {
  label: string
  description: string
}

/**
 * The intention names and hints in every language the platform serves.
 *
 * The catalog is one row per intention with a single English label, so the
 * API has no translation to give: `intentions.json` carries them until it
 * does, keyed by catalog slug then by language code. It covers the six of
 * the Paritta spec, the five they replaced and the three slugs before those,
 * so a space on either catalog is named in the viewer's own language.
 *
 * A language with no entry falls back to its base subtag ("zh-hans" to "zh")
 * and then to English. An intention the table does not know at all — one
 * Studio invented for a space — is shown as Studio wrote it.
 */
const STRINGS = INTENTION_STRINGS as Record<
  string,
  Record<string, IntentionText>
>

/**
 * The form a slug or an English label is matched on: letters and digits,
 * lower case, with a trailing plural "s" dropped.
 *
 * The catalog is edited in Studio, so a row's slug and label are typed by
 * hand and need not be the spec's own spelling — the live catalog has
 * "Blessing" where the spec says "Blessings". Matching on this form rather
 * than the exact string keeps those rows named in the viewer's language
 * instead of silently falling back to English. A label written in another
 * script normalizes to "", which matches nothing.
 */
function matchKey(value: string | null | undefined): string {
  const normalized = (value ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
  return normalized.endsWith('s') ? normalized.slice(0, -1) : normalized
}

/**
 * Every intention keyed by both its slug and its English label, so a row
 * whose slug Studio spelled differently is still found by its name (and the
 * other way round). No two entries share a key.
 */
const BY_MATCH_KEY = new Map<string, Record<string, IntentionText>>()
for (const [slug, entry] of Object.entries(STRINGS)) {
  for (const key of [matchKey(slug), matchKey(entry.en.label)]) {
    if (key && !BY_MATCH_KEY.has(key)) BY_MATCH_KEY.set(key, entry)
  }
}

/**
 * The keys an intention is known by, for looking it up in a table of the
 * six: its slug, then its English label, each in the loose form above, with
 * an older slug read as the one that replaced it ("love" as Metta). So the
 * live catalog's "Blessing" and the spec's "Blessings" both come out as
 * `blessing`.
 */
export function intentionMatchKeys(
  intention: IntentionTextSource | null | undefined,
): string[] {
  return [intention?.slug, intention?.label]
    .map(matchKey)
    .filter(Boolean)
    .map((key) => INTENTION_SLUG_ALIASES[key] ?? key)
}

function entryFor(intention: IntentionTextSource | null | undefined) {
  return (
    BY_MATCH_KEY.get(matchKey(intention?.slug)) ??
    BY_MATCH_KEY.get(matchKey(intention?.label))
  )
}

/** Slugs already reported, so the warning below is one per intention. */
const warned = new Set<string>()

function inLanguage(
  entry: Record<string, IntentionText>,
  language: string | null | undefined,
): IntentionText {
  const code = (language ?? '').trim().toLowerCase()
  return entry[code] ?? entry[code.split('-')[0]] ?? entry.en
}

/**
 * An intention's name and hint in `language`, falling back to the catalog's
 * own wording when the table has no entry for it.
 *
 * A miss is only ever a catalog row this table has never heard of, and in
 * development it says so: an intention left in English on a Marathi page is
 * hard to spot and easy to leave broken, so it is named in the console with
 * the key to add to `intentions.json`.
 */
export function intentionText(
  intention: IntentionTextSource | null | undefined,
  language: string | null | undefined,
): IntentionText {
  const label = (intention?.label ?? '').trim()
  const description = (intention?.description ?? '').trim()
  const entry = entryFor(intention)
  if (!entry) {
    const slug = (intention?.slug ?? '').trim()
    if (import.meta.env.DEV && slug && !warned.has(slug)) {
      warned.add(slug)
      console.warn(
        `[intentions] no translation for "${slug}" (${label}); add it to src/i18n/intentions.json`,
      )
    }
    return { label, description }
  }

  const translated = inLanguage(entry, language)
  return {
    label: translated.label,
    description: translated.description || description,
  }
}

/** `intentionText`, bound to the interface language. */
export function useIntentionText() {
  const { i18n } = useTranslation()
  const { language } = i18n
  return useCallback(
    (intention: IntentionTextSource | null | undefined) =>
      intentionText(intention, language),
    [language],
  )
}

/**
 * The intention a new request starts on, out of the catalog this space
 * serves: Metta.
 *
 * Every request is posted under an intention now — there is no "none" — so
 * the composer opens on one already chosen, and Metta is it. A space whose
 * catalog Studio has edited need not have a row spelled that way, so the
 * search widens a step at a time: Metta itself, by slug or by English label;
 * then an older row that reads as Metta (`love`, `compassion`); then, for a
 * catalog with none of those, whichever intention the space puts first.
 *
 * Pass the options in the order they are shown (by `display_order`), since
 * the last fallback is the first of them. Null only when the catalog is
 * empty, in which case there is nothing to choose.
 */
export function defaultIntentionSlug<T extends IntentionTextSource>(
  options: readonly T[],
): string | null {
  const keysOf = (option: T) => [matchKey(option.slug), matchKey(option.label)]
  const metta = options.find((option) => keysOf(option).includes('metta'))
  const nearest = options.find((option) =>
    keysOf(option).some((key) => key && INTENTION_SLUG_ALIASES[key] === 'metta'),
  )
  const slug = (metta ?? nearest ?? options[0])?.slug
  return slug?.trim() || null
}
