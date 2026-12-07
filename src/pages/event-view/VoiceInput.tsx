import { useEffect, useState } from 'react'
import { ChevronLeft, Loader2, Mic } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useWordedT } from './request-wording'
import type { VoiceStatus } from './use-voice-input'
import { CANCEL_DISTANCE, type VoiceComposer } from './use-voice-composer'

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
  return (
    <button
      type="button"
      aria-label={t('prayerRequests.voice.hold')}
      title={t('prayerRequests.voice.hold')}
      aria-pressed={recording}
      disabled={disabled || transcribing}
      {...voice.micProps}
      className={cn(
        'pointer-events-auto relative flex size-9 shrink-0 touch-none select-none items-center justify-center rounded-full transition-[transform,background-color,color] duration-150 [-webkit-touch-callout:none]',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#222222]',
        recording
          ? 'scale-[1.35] bg-[#f34645] text-white shadow-lg'
          : 'bg-white text-[#a3162c] shadow-sm ring-1 ring-[#e6d3c6] hover:bg-[#fdf1ea] active:bg-[#f9e6db]',
        (disabled || transcribing) && 'opacity-60',
      )}
    >
      {recording && (
        <span
          aria-hidden
          className="absolute inset-0 animate-ping rounded-full bg-[#f34645] opacity-30 motion-reduce:hidden"
        />
      )}
      {transcribing ? (
        <Loader2 className="size-5 animate-spin" aria-hidden="true" />
      ) : (
        <Mic className="relative size-5" strokeWidth={2} aria-hidden="true" />
      )}
    </button>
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
 * transcription's spinner.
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
          ? t('prayerRequests.voice.recording')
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
          <span
            aria-hidden
            className="ml-auto flex min-w-0 items-center gap-0.5 truncate text-xs text-muted-foreground"
            style={{ transform: `translateX(${voice.dragX}px)`, opacity: fade }}
          >
            <ChevronLeft className="size-4 shrink-0 animate-pulse" />
            <span className="truncate">{t('prayerRequests.voice.slideToCancel')}</span>
          </span>
        </>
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
  if (!voice.error) return null
  return (
    <p
      role="status"
      className={cn(
        'px-4 pb-2 text-xs',
        // A tap instead of a hold is a hint, not a failure.
        voice.error === 'tooShort' ? 'text-muted-foreground' : 'text-destructive',
      )}
    >
      {t(`prayerRequests.voice.${voice.error}`)}
    </p>
  )
}
