import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { ContentsSection } from './contents'
import type { ServiceText } from './liturgy-api'
import { shortTitle } from './short-title'

const TIBETAN = /[ༀ-࿿]/

/** Tibetan titles in the Tibetan face, a size up; anything else as it is. */
const titleClass = (title: string) =>
  TIBETAN.test(title) ? 'tibetan-font text-[17px] leading-normal' : 'text-[14px] leading-snug'

const HEADING =
  'mx-3 mb-1 mt-5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#8a8580] first:mt-1'

const ROW = 'grid w-full grid-cols-[24px_1fr_auto] items-center gap-3 rounded-xl px-3 py-2.5 text-left'

/** The step's number, or a tick once the room is past it. */
function Marker({ done, n }: { done: boolean; n: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'text-right text-[13px] font-semibold tabular-nums',
        done ? 'text-[#a9683f]' : 'text-[#8a8580]',
      )}
    >
      {done ? '✓' : n}
    </span>
  )
}

function NowBadge({ label }: { label: string }) {
  return (
    <span className="whitespace-nowrap rounded-full bg-[#a9683f]/12 px-2 py-[3px] text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#a9683f]">
      {label}
    </span>
  )
}

/**
 * Every step of the recitation, as webuddhist.com's contents list them: the
 * event's texts, then the sections of the one being read. Each is numbered,
 * ticked once the room is past it, and the one under way is lit, marked
 * "Now", and in the middle of the list as it opens. A section takes the
 * reader to where it begins. A text says where the recitation is, and opens
 * only before it has begun: once it has, the page follows the room.
 */
export default function ContentsList({
  texts,
  currentText,
  onOpenText,
  sections,
  currentSection,
  onOpenSection,
}: {
  texts: ServiceText[]
  currentText: string | null
  /** Left out while the room is on a text. */
  onOpenText?: (textId: string) => void
  sections: ContentsSection[]
  currentSection: string | null
  onOpenSection: (verse: number) => void
}) {
  const { t } = useTranslation()
  const list = useRef<HTMLElement>(null)

  // The step under way, in the middle of the list as it opens.
  useEffect(() => {
    const frame = requestAnimationFrame(() =>
      list.current?.querySelector('[data-now="true"]')?.scrollIntoView({ block: 'center' }),
    )
    return () => cancelAnimationFrame(frame)
  }, [])

  const textIndex = texts.findIndex((text) => text.textId === currentText)
  const sectionIndex = sections.findIndex((section) => section.id === currentSection)
  const now = t('eventView.liveText.now')

  return (
    <nav ref={list} aria-label={t('eventView.liveText.contents')} className="px-2 pb-4">
      {texts.length > 0 && (
        <section>
          <h3 className={HEADING}>{t('eventView.liveText.texts')}</h3>
          <ol>
            {texts.map((text, index) => {
              const current = index === textIndex
              const done = textIndex > 0 && index < textIndex
              const title = shortTitle(text.title) || `${index + 1}`
              const body = (
                <>
                  <Marker done={done} n={index + 1} />
                  <span
                    className={cn(
                      'line-clamp-2',
                      titleClass(title),
                      done && !current ? 'text-[#8a8580]' : 'text-[#222222]',
                    )}
                  >
                    {title}
                  </span>
                  {current ? <NowBadge label={now} /> : <span />}
                </>
              )
              return (
                <li key={text.textId} data-now={current} title={text.title}>
                  {onOpenText ? (
                    <button
                      type="button"
                      aria-current={current || undefined}
                      onClick={() => onOpenText(text.textId)}
                      className={cn(ROW, current ? 'bg-[#f6efe6]' : 'hover:bg-[#f7f5f2]')}
                    >
                      {body}
                    </button>
                  ) : (
                    <div
                      aria-current={current || undefined}
                      className={cn(ROW, current && 'bg-[#f6efe6]')}
                    >
                      {body}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {sections.length > 0 && (
        <section>
          <h3 className={HEADING}>{t('eventView.liveText.sections')}</h3>
          <ol>
            {sections.map((section, index) => {
              const current = index === sectionIndex
              const done = sectionIndex > 0 && index < sectionIndex
              const { verse } = section
              return (
                <li key={section.id} data-now={current}>
                  <button
                    type="button"
                    disabled={verse === null}
                    aria-current={current || undefined}
                    onClick={() => verse !== null && onOpenSection(verse)}
                    className={cn(
                      ROW,
                      'transition active:scale-[.98]',
                      current
                        ? 'bg-[#f6efe6]'
                        : verse !== null
                          ? 'hover:bg-[#f7f5f2]'
                          : 'cursor-default opacity-50',
                    )}
                  >
                    <Marker done={done} n={index + 1} />
                    {/* Outlines nest deeply: the indent stops at three levels,
                        so the titles keep their width. */}
                    <span
                      style={{ paddingLeft: Math.min(section.depth, 3) * 12 }}
                      className={cn(
                        'line-clamp-2',
                        titleClass(section.title),
                        current ? 'font-semibold text-[#a9683f]' : 'text-[#3D3D3A]',
                      )}
                    >
                      {section.title}
                    </span>
                    {current ? <NowBadge label={now} /> : <span />}
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      )}

      {texts.length === 0 && sections.length === 0 && (
        <p className="px-2 py-8 text-center text-sm text-[#5f5a55]">
          {t('eventView.liveText.noContents')}
        </p>
      )}
    </nav>
  )
}
