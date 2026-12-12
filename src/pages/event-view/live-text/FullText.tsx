import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { Verse } from './liturgy'
import VerseText, { type VerseStyle } from './VerseText'

/** How far down the screen the verse being recited is held. */
const LEAD = 0.3

const READING_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '])

type VerseState = 'live' | 'past' | 'ahead' | 'idle'

/** Memoized, so a move redraws the two verses it changes and not the text. */
const VerseRow = memo(function VerseRow({
  index,
  verse,
  state,
  style,
}: {
  index: number
  verse: Verse
  state: VerseState
  style: VerseStyle
}) {
  return (
    <li
      data-verse={index}
      aria-current={state === 'live' || undefined}
      className={cn(
        'py-4 transition-[opacity,color] duration-500 motion-reduce:transition-none',
        state === 'ahead' && 'opacity-50',
        state === 'past' && 'opacity-35',
      )}
    >
      <VerseText verse={verse} style={style} />
    </li>
  )
})

/**
 * The whole text, scrolling with the room. A reader who scrolls away to read
 * on their own is left there until they ask to follow again.
 */
export default function FullText({
  textKey,
  verses,
  current,
  style,
  scale,
  jump,
}: {
  /** Changes with the text, which is then shown at its verse at once. */
  textKey: string
  verses: Verse[]
  current: number | null
  style: VerseStyle
  /** The verses' size as a multiple of their usual size. */
  scale: number
  /** A verse the reader asked to go to; a new object each time they ask. */
  jump: { verse: number } | null
}) {
  const { t } = useTranslation()
  const scroller = useRef<HTMLDivElement>(null)
  const landedOn = useRef<string | null>(null)
  const [following, setFollowing] = useState(true)

  const goTo = useCallback((index: number, behavior: ScrollBehavior) => {
    const box = scroller.current
    const row = box?.querySelector<HTMLElement>(`[data-verse="${index}"]`)
    if (!box || !row) return
    // Held in the upper third; a verse too tall for that starts at the top.
    const lead = Math.max(
      0,
      Math.min(box.clientHeight * LEAD, (box.clientHeight - row.offsetHeight) / 2),
    )
    box.scrollTo({ top: row.offsetTop - lead, behavior })
  }, [])

  // `style` and `scale` too: a change of size or translation moves every verse.
  useEffect(() => {
    if (!following || current === null) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    goTo(current, calm || landedOn.current !== textKey ? 'instant' : 'smooth')
    landedOn.current = textKey
  }, [current, following, goTo, style, scale, textKey])

  // Going to a section is reading ahead (or back): the room lets go of the
  // reader, and Follow live brings them back.
  const [seenJump, setSeenJump] = useState(jump)
  if (jump !== seenJump) {
    setSeenJump(jump)
    if (jump) setFollowing(false)
  }
  useEffect(() => {
    if (jump) goTo(jump.verse, 'smooth')
  }, [jump, goTo])

  const letGo = () => {
    if (current !== null) setFollowing(false)
  }

  return (
    <>
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label={t('eventView.liveText.fullText')}
        onWheel={letGo}
        onTouchMove={letGo}
        onKeyDown={(event) => READING_KEYS.has(event.key) && letGo()}
        className="relative h-full overflow-y-auto overscroll-contain px-6 pt-2 outline-none [mask-image:linear-gradient(transparent,#000_1.5rem,#000_calc(100%-6rem),transparent)] sm:px-10"
      >
        {/* The verses are sized in em, so this one size scales them all. */}
        <ol className="mx-auto max-w-[720px] pb-[60vh]" style={{ fontSize: `${scale}em` }}>
          {verses.map((verse, index) => (
            <VerseRow
              key={index}
              index={index}
              verse={verse}
              style={style}
              state={
                current === null
                  ? 'idle'
                  : index === current
                    ? 'live'
                    : index < current
                      ? 'past'
                      : 'ahead'
              }
            />
          ))}
        </ol>
      </div>
      {!following && current !== null && (
        <button
          type="button"
          onClick={() => setFollowing(true)}
          className="absolute bottom-24 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-[var(--lt-solid)] px-5 py-2.5 text-[15px] font-semibold text-[var(--lt-on-solid)] shadow-lg active:translate-y-px"
        >
          {t('eventView.liveText.followLive')}
        </button>
      )}
    </>
  )
}
