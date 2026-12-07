import { Check, SquarePen } from 'lucide-react'
import { ShareFatIcon } from './ShareFatIcon'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { useWordedT } from './request-wording'

/**
 * The phone's bar under the player: a field-looking button that opens the
 * request drawer, and Share beside it. Replaces the old tab row. It is only a
 * door: the writing happens in the drawer (see PrayerRequests).
 *
 * Phones only; from `lg` up the composer is on screen already.
 */
export default function RequestBar({
  onOpen,
  onShare,
  shared,
  className,
}: {
  onOpen: () => void
  onShare: () => void
  /** The link was just copied, so the button says so for a moment. */
  shared: boolean
  className?: string
}) {
  const { t } = useTranslation()
  const wordedT = useWordedT()

  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-3 border-b border-[#ECECEC] bg-white px-3 py-2.5',
        className,
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="flex h-12 min-w-0 flex-1 items-center gap-3 rounded-xl border border-[#e6d3c6] bg-[#fdf1ea] px-3.5 text-left transition-colors active:bg-[#f9e6db]"
      >
        <SquarePen className="size-6 shrink-0 text-[#a3162c]" strokeWidth={1.75} aria-hidden="true" />
        <span className="min-w-0 truncate text-[15px] text-[#5f5a55]">
          {wordedT('prayerRequests.composerBar')}
        </span>
      </button>
      <button
        type="button"
        onClick={onShare}
        className="flex h-12 shrink-0 items-center gap-2 px-1 text-[15px] font-semibold text-[#222222] active:opacity-70"
      >
        {shared ? (
          <Check className="size-6" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <ShareFatIcon className="size-6" />
        )}
        {shared ? t('eventView.linkCopied') : t('eventView.share')}
      </button>
    </div>
  )
}
