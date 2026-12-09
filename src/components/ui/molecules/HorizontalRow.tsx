import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

interface HorizontalRowProps {
  title: string
  /** Where "See all" leads: the full listing of what the row samples. */
  seeAllHref: string
  children: ReactNode
}

// The home page's side gutter. The cards scroll under it, so they run to the
// screen's edge while the first and last line up with the page.
const GUTTER = 'px-4 md:px-8 lg:px-12'
const SNAP_GUTTER = 'scroll-px-4 md:scroll-px-8 lg:scroll-px-12'

/** A titled row of cards that scrolls sideways, with "See all" above it and,
 * on a pointer screen, arrows that page through it. Each child should carry
 * `snap-start` and a fixed width. */
const HorizontalRow = ({ title, seeAllHref, children }: HorizontalRowProps) => {
  const { t } = useTranslation()
  const scroller = useRef<HTMLDivElement>(null)
  const [edges, setEdges] = useState({ atStart: true, atEnd: true })

  // The arrows show only where there is more to scroll to.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () =>
      setEdges({
        atStart: el.scrollLeft <= 1,
        atEnd: el.scrollLeft + el.clientWidth >= el.scrollWidth - 1,
      })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const resize = new ResizeObserver(update)
    resize.observe(el)
    // Cards arriving after a fetch widen the track without resizing the row.
    const mutation = new MutationObserver(update)
    mutation.observe(el, { childList: true })
    return () => {
      el.removeEventListener('scroll', update)
      resize.disconnect()
      mutation.disconnect()
    }
  }, [])

  const page = (direction: 1 | -1) => {
    const el = scroller.current
    el?.scrollBy({ left: direction * el.clientWidth * 0.85, behavior: 'smooth' })
  }

  const arrowClass =
    'flex size-9 items-center justify-center rounded-full border border-[#e8e2da] bg-white text-[#3D3D3A] shadow-sm transition hover:bg-[#f8f4ee] disabled:pointer-events-none disabled:opacity-40'

  return (
    <section className="flex flex-col gap-4">
      <div className={cn('flex items-end justify-between gap-4', GUTTER)}>
        <h2 className="text-xl font-semibold text-[#2b2320] md:text-2xl">{title}</h2>
        <div className="flex shrink-0 items-center gap-3">
          <Link
            to={seeAllHref}
            className="text-sm font-medium text-[#a9683f] underline-offset-4 hover:underline"
          >
            {t('homepage.seeAll')}
          </Link>
          <div className="hidden gap-2 md:flex">
            <button
              type="button"
              className={arrowClass}
              onClick={() => page(-1)}
              disabled={edges.atStart}
              aria-label={t('common.previous')}
            >
              <ChevronLeft className="size-4" />
            </button>
            <button
              type="button"
              className={arrowClass}
              onClick={() => page(1)}
              disabled={edges.atEnd}
              aria-label={t('common.next')}
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={scroller}
        className={cn(
          'scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2',
          GUTTER,
          SNAP_GUTTER,
        )}
      >
        {children}
      </div>
    </section>
  )
}

export default HorizontalRow
