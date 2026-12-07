import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Check, X } from 'lucide-react'
import { ShareFatIcon } from './ShareFatIcon'
import { cn } from '@/lib/utils'
import type { EventShare } from './use-event-share'

/**
 * A floating share control, from `lg` up only, at the bottom left: the right
 * of the shell is the requests column there, and a button floating on it
 * would sit over the chant bar at the foot of it. A phone shares from the
 * Share tab (see EventTabs), but the link panel below is still shown here
 * when that tab could neither share nor copy.
 *
 * It shares the page the viewer is actually on — the embedding site when this
 * view is in an iframe (see `pageShareUrl`).
 *
 * Three routes, in order, because an embedded page may be allowed none of
 * them: the system share sheet (needs the host's `allow="web-share"`), the
 * clipboard (see `copyText`), and failing both, the link itself shown in a
 * field for the viewer to copy by hand. The last one is what makes the button
 * do something on a host that grants no permissions at all.
 *
 * It always sits above the bottom bar, never over it: rendered as the last
 * child of the shell's bottom stack and anchored to the top of it with
 * `bottom-full`, so it clears whatever that stack happens to be — the nav
 * alone, the nav with the "Chant for N requests" bar above it, and the nav
 * plus whatever the device's safe-area inset adds. A fixed offset from the
 * shell's foot cannot cover all three, which is how it ended up on top of
 * the nav.
 *
 * Colours follow the device's setting (`os-dark:`), inverted against it:
 * white on Ink in light mode, Ink on white with a Rice Paper border in dark
 * mode. No accent colour, the confirmation included.
 *
 * Positioned against the stack (`absolute`), not the frame (`fixed`): in an
 * oversized embed the shell follows the part of the frame on screen, and a
 * frame-fixed button would be left behind at the bottom of the frame, out of
 * sight.
 */
function EventShareButton({ share: controller }: { share: EventShare }) {
  const { t } = useTranslation()
  const { share, copied, found, manualUrl, dismissManualUrl } = controller
  const fieldRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!manualUrl) return
    // Selected on sight, so a long press offers Copy straight away.
    fieldRef.current?.focus()
    fieldRef.current?.select()
  }, [manualUrl])

  return (
    <div
      // `bottom-full`: the foot of this column is the top edge of the bottom
      // stack, so the button rides whatever height that stack has, and the
      // margin is the only gap to keep.
      // The panel that may open above the button hangs from the same edge
      // the button is on, so the side is set once here and both follow.
      className="absolute bottom-full right-4 mb-4 z-50 flex flex-col items-end gap-2 lg:right-auto lg:left-4 lg:items-start"
    >
      {manualUrl && (
        <div className="flex w-[min(20rem,calc(100vw-2rem))] items-center gap-2 rounded-xl border border-[#f0e4d2] bg-white p-2 shadow-[0_4px_16px_rgba(16,37,68,0.12)]">
          <input
            ref={fieldRef}
            readOnly
            value={manualUrl}
            aria-label={t('eventView.copyLinkHint')}
            onFocus={(e) => e.currentTarget.select()}
            className="min-w-0 flex-1 rounded-lg bg-[#fbfbfb] px-2 py-1.5 text-xs text-[#222222] outline-none"
          />
          <button
            type="button"
            onClick={dismissManualUrl}
            aria-label={t('common.close')}
            className="shrink-0 rounded-lg p-1 text-[#6b6560] hover:bg-[#fff4e3] hover:text-[#222222]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <button
        type="button"
        onClick={share}
        aria-label={t('eventView.share')}
        title={copied ? t('eventView.linkCopied') : t('eventView.share')}
        className={cn(
          // A phone shares from its tab under the player; this is the wide
          // screen's, where there are no tabs.
          'hidden h-14 w-14 items-center justify-center rounded-full border',
          'shadow-[0_4px_16px_rgba(16,37,68,0.12)]',
          'transition-colors active:translate-y-px',
          // Set against the device's own setting: Ink with a white icon in
          // light mode, white with an Ink icon in dark mode.
          'border-[#222222] bg-[#222222] text-white hover:bg-[#3a3a3a]',
          'os-dark:border-[#f0e4d2] os-dark:bg-white os-dark:text-[#222222] os-dark:hover:bg-[#fff4e3]',
          // A wiggle 8s after the page opens and every 20s after that (see
          // `share-wiggle` in index.css), until the viewer first taps it.
          // Never for a device set to reduce motion.
          !found && 'animate-[share-wiggle_20s_ease-in-out_8s_infinite] motion-reduce:animate-none',
        )}
      >
        {copied ? <Check className="h-7 w-7" /> : <ShareFatIcon className="h-7 w-7" />}
        <span className="sr-only" aria-live="polite">
          {copied ? t('eventView.linkCopied') : ''}
        </span>
      </button>
    </div>
  )
}

export default EventShareButton
