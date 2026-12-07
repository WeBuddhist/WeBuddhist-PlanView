import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronUp, Loader2, Lock, Mic, Square, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWordedT } from './request-wording'
import type { VoiceStatus } from './use-voice-input'
import { CANCEL_DISTANCE, LOCK_DISTANCE, type VoiceComposer } from './use-voice-composer'

/** The microphone, its recording strip and its error line; see use-voice-composer.ts. */

export function MicButton({
  voice,
  disabled,
}: {
  voice: VoiceComposer
  disabled?: boolean
}) {
  const t = useWordedT()
  const recording = voice.status === 'recording'
  const transcribing = voice.status === 'transcribing'
  const { locked } = voice
  const label = locked ? t('prayerRequests.voice.stop') : t('prayerRequests.voice.hold')
  // 0 at the press, 1 on reaching the lock.
  const lockProgress = Math.min(1, -voice.dragY / LOCK_DISTANCE)
  return (
    <span className="relative shrink-0">
      {/* WhatsApp's lock: slide up onto it to keep recording hands-free.
          Kept short so it stays inside the panel above the closed box. */}
      {recording && !locked && (
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-full left-1/2 mb-2 flex -translate-x-1/2 flex-col items-center rounded-full bg-white px-1.5 py-1.5 shadow-md ring-1 ring-[#e6d3c6] transition-colors"
          style={{
            color: lockProgress > 0.5 ? '#a3162c' : '#6b6560',
            opacity: Math.max(0, 1 - Math.abs(voice.dragX) / CANCEL_DISTANCE),
          }}
        >
          <ChevronUp className="size-3.5 animate-bounce motion-reduce:animate-none" />
          <Lock className="size-4" strokeWidth={2} />
        </span>
      )}
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-pressed={recording && !locked}
        disabled={disabled || transcribing}
        {...voice.micProps}
        className={cn(
          'pointer-events-auto relative flex size-11 shrink-0 touch-none select-none items-center justify-center rounded-full transition-[transform,background-color,color] duration-150 [-webkit-touch-callout:none]',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]',
          recording
            ? cn('bg-[#f34645] text-white shadow-lg', !locked && 'scale-[1.35]')
            : 'bg-white text-[#a3162c] shadow-sm ring-1 ring-[#e6d3c6] hover:bg-[#fdf1ea] active:bg-[#f9e6db]',
          (disabled || transcribing) && 'opacity-60',
        )}
      >
        {recording && !locked && (
          <span
            aria-hidden
            className="absolute inset-0 animate-ping rounded-full bg-[#f34645] opacity-30 motion-reduce:hidden"
          />
        )}
        {transcribing ? (
          <Loader2 className="size-6 animate-spin" aria-hidden="true" />
        ) : locked ? (
          <Square className="relative size-4 fill-current" strokeWidth={0} aria-hidden="true" />
        ) : (
          <Mic className="relative size-6" strokeWidth={2} aria-hidden="true" />
        )}
      </button>
    </span>
  )
}

function formatElapsed(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

/** The running time, counted from when the recording started. */
function Elapsed() {
  const [startedAt] = useState(() => Date.now())
  const [now, setNow] = useState(startedAt)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(id)
  }, [])
  return <span className="tabular-nums">{formatElapsed(now - startedAt)}</span>
}

/**
 * What takes the place of the count beside the microphone while it is in
 * use: the recording's dot, time and "‹ Slide to cancel", then the
 * transcription's spinner — or, after a press let go too fast, a hint to
 * keep holding.
 */
export function VoiceStrip({ voice, className }: { voice: VoiceComposer; className?: string }) {
  const t = useWordedT()
  const status: VoiceStatus = voice.status
  const fade = Math.max(0, 1 - Math.abs(voice.dragX) / CANCEL_DISTANCE)

  return (
    <div
      className={cn(
        'pointer-events-none flex min-w-0 flex-1 items-center gap-2 text-sm text-[#3D3D3A]',
        className,
      )}
    >
      <span className="sr-only" aria-live="polite">
        {status === 'recording'
          ? t(voice.locked ? 'prayerRequests.voice.recordingLocked' : 'prayerRequests.voice.recording')
          : status === 'transcribing'
            ? t('prayerRequests.voice.transcribing')
            : ''}
      </span>
      {status === 'recording' && (
        <>
          <span
            aria-hidden
            className="size-2.5 shrink-0 animate-pulse rounded-full bg-[#f34645]"
          />
          <Elapsed />
          {voice.locked ? (
            // No finger to slide away with any more: cancelling is a button.
            <button
              type="button"
              onClick={voice.cancel}
              // Like the microphone: no focus change, which would unfold
              // the closed composer under the finger.
              onPointerDown={(e) => e.preventDefault()}
              onMouseDown={(e) => e.preventDefault()}
              className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium text-[#a3162c] hover:bg-[#fdf1ea] focus-visible:outline-2 focus-visible:outline-[#222222]"
            >
              <Trash2 className="size-3.5" aria-hidden="true" />
              {t('common.cancel')}
            </button>
          ) : (
            <span
              aria-hidden
              className="ml-auto flex min-w-0 items-center gap-0.5 truncate text-xs text-muted-foreground"
              style={{ transform: `translateX(${voice.dragX}px)`, opacity: fade }}
            >
              <ChevronLeft className="size-4 shrink-0 animate-pulse" />
              <span className="truncate">{t('prayerRequests.voice.slideToCancel')}</span>
            </span>
          )}
        </>
      )}
      {status === 'idle' && voice.error === 'tooShort' && (
        <span
          role="status"
          className="line-clamp-2 min-w-0 text-xs font-medium leading-snug text-[#a3162c]"
        >
          {t('prayerRequests.voice.tooShort')}
        </span>
      )}
      {status === 'transcribing' && (
        <span aria-hidden className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-4 shrink-0 animate-spin" />
          <span className="truncate">{t('prayerRequests.voice.transcribing')}</span>
        </span>
      )}
    </div>
  )
}

/** The reason the last recording gave no text, under the composer. */
export function VoiceErrorText({ voice }: { voice: VoiceComposer }) {
  const t = useWordedT()
  // Letting go too fast is a hint, shown in the strip beside the microphone.
  if (!voice.error || voice.error === 'tooShort') return null
  return (
    <p role="status" className="px-4 pb-2 text-xs text-destructive">
      {t(`prayerRequests.voice.${voice.error}`)}
    </p>
  )
}
