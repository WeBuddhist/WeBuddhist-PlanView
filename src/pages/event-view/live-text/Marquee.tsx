import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/** How fast an overflowing name slides, in pixels a second. */
const SPEED = 32

/**
 * One line of text that slides along when it is too long for its box, and
 * sits still when it fits. Screen readers get it once, whole.
 */
export default function Marquee({ text, className }: { text: string; className?: string }) {
  const box = useRef<HTMLSpanElement>(null)
  const measure = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState<number | null>(null)

  useLayoutEffect(() => {
    const outer = box.current
    const inner = measure.current
    if (!outer || !inner) return
    const check = () =>
      setWidth(inner.offsetWidth > outer.clientWidth + 1 ? inner.offsetWidth : null)
    check()
    const observer = new ResizeObserver(check)
    observer.observe(outer)
    return () => observer.disconnect()
  }, [text])

  const sliding = width !== null
  // One pass covers the name and the gap after it; the rest at its start is
  // a fifth of the animation (see `live-marquee`).
  const seconds = sliding ? (width + 48) / SPEED / 0.8 : 0

  return (
    <span
      ref={box}
      title={text}
      className={cn(
        'block overflow-hidden whitespace-nowrap',
        sliding &&
          '[mask-image:linear-gradient(90deg,#000_calc(100%-2rem),transparent)]',
        className,
      )}
    >
      <span className="sr-only">{text}</span>
      <span
        aria-hidden="true"
        style={sliding ? ({ animationDuration: `${seconds}s` } as CSSProperties) : undefined}
        className={cn(
          'inline-flex',
          sliding && 'animate-[live-marquee_linear_infinite] motion-reduce:animate-none',
        )}
      >
        <span className={cn('shrink-0', sliding && 'pr-12')}>
          <span ref={measure}>{text}</span>
        </span>
        {sliding && <span className="shrink-0 pr-12">{text}</span>}
      </span>
    </span>
  )
}
