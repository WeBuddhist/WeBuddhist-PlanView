import { convertPali, SCRIPTS } from 'pali_script_convertor'
import type { AnnotatedLine } from '@/services/library/annotated-lines'
import { transcribe } from '@/lib/tibetan-phonetics/tibetanPhonetics'

/** How a text is spelled out for its reader. */
export type Spelling =
  | { kind: 'original' }
  /** Tibetan as it is said, in Roman letters. */
  | { kind: 'tibetan-phonetics' }
  /** Pali, from Roman letters into another script. */
  | { kind: 'pali'; script: string }

/** The script each reader reads Pali in; one not listed reads it in Roman. */
const PALI_SCRIPT_FOR: Record<string, string> = {
  si: SCRIPTS.SI,
  hi: SCRIPTS.HI,
  mr: SCRIPTS.HI,
  ne: SCRIPTS.HI,
  th: SCRIPTS.THAI,
  my: SCRIPTS.MY,
  bn: SCRIPTS.BENG,
  bo: SCRIPTS.TIBT,
  mn: SCRIPTS.CYRL,
  vi: SCRIPTS.VI,
}

const ORIGINAL: Spelling = { kind: 'original' }

/** How a text in `language` is spelled for someone who reads `reader`. */
export function spellingFor(language: string, reader: string): Spelling {
  const base = reader.split('-')[0]
  if (language === 'bo') return base === 'bo' ? ORIGINAL : { kind: 'tibetan-phonetics' }
  if (language === 'pi' && PALI_SCRIPT_FOR[base]) {
    return { kind: 'pali', script: PALI_SCRIPT_FOR[base] }
  }
  return ORIGINAL
}

const TIBETAN = /[ཀ-ྼ]/

function tibetanPhonetic(text: string): string {
  if (!TIBETAN.test(text)) return text
  return transcribe(text)
    .replace(/[@#$%!]+/g, '')
    .replaceAll('*', ' ')
    .replace(/[/|;:]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Lines spelled out as `spelling` asks; the same lines for the original. */
export function spellLines(lines: AnnotatedLine[], spelling: Spelling): AnnotatedLine[] {
  if (spelling.kind === 'original') return lines
  const spell =
    spelling.kind === 'pali'
      ? (text: string) => convertPali(text, spelling.script, SCRIPTS.RO) as string
      : tibetanPhonetic
  return lines.map((line) =>
    line
      .map((run) => ({ ...run, text: spell(run.text) }))
      .filter((run) => run.text)
      .map((run, index) => (index > 0 ? { ...run, text: ` ${run.text.trimStart()}` } : run)),
  )
}
