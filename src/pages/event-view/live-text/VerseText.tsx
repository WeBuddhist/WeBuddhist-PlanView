import { contentLanguageFontClass } from '@/components/ui/molecules/ContentLanguageSelect'
import type { AnnotatedLine } from '@/services/library/annotated-lines'
import { cn } from '@/lib/utils'
import type { Verse } from './liturgy'
import { spellLines, type Spelling } from './spelling'

/** How verses are shown: the languages they are in, and how they are spelled. */
export interface VerseStyle {
  /** The language the text is recited in. */
  language: string
  spelling: Spelling
  translationLanguage: string | null
}

function Runs({ line }: { line: AnnotatedLine }) {
  return line.map((run, index) => (
    <span key={index} className={run.small ? 'text-[0.72em] opacity-70' : undefined}>
      {run.text}
    </span>
  ))
}

/**
 * A verse as a song's lyrics are shown: the recited lines large and bold,
 * the translation smaller under each line when the two break the same way,
 * and under the whole verse when they do not.
 */
export default function VerseText({ verse, style }: { verse: Verse; style: VerseStyle }) {
  const recited = spellLines(verse.recited, style.spelling)
  const translation = verse.translation
  const paired = translation?.length === recited.length
  const original = style.spelling.kind === 'original'
  const tibetan = style.language === 'bo' && original
  const glossLanguage = style.translationLanguage ?? ''

  const gloss = (line: AnnotatedLine, key?: number) => (
    <p
      key={key}
      lang={glossLanguage}
      className={cn(
        'text-[1.0625em] font-normal leading-[1.45] opacity-75',
        contentLanguageFontClass(glossLanguage),
      )}
    >
      <Runs line={line} />
    </p>
  )

  return (
    <div className="break-words text-left">
      {recited.map((line, index) => (
        <div key={index} className={cn(paired && index > 0 && 'mt-4')}>
          <p
            lang={original ? style.language : undefined}
            className={cn(
              'font-bold tracking-[-0.01em]',
              tibetan
                ? 'tibetan-font text-[1.85em] leading-[1.6]'
                : 'text-[1.7em] leading-[1.3]',
            )}
          >
            <Runs line={line} />
          </p>
          {paired && <div className="mt-1">{gloss(translation[index])}</div>}
        </div>
      ))}
      {translation && !paired && (
        <div className="mt-2">{translation.map((line, i) => gloss(line, i))}</div>
      )}
    </div>
  )
}
