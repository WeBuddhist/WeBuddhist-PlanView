import { useEffect, useRef, useState } from 'react'

/**
 * Hold to record, release to transcribe — the recorder behind the request
 * composer's microphone (see use-voice-composer.ts for the gesture, VoiceInput.tsx for the button).
 *
 * The clip goes to the worker's Gemini transcription endpoint,
 * `${VITE_WORKER_URL}/api/v1/stt/transcribe`, and comes back as text for the
 * caller to put in the input. No language hint is sent: the worker detects
 * it. Nothing is stored anywhere: the recording lives in memory for the
 * length of one request.
 *
 * `MediaRecorder` picks the container; whatever it chose is sent as the
 * part's content type, because the worker needs a real mime type to decode
 * the clip and browsers differ (Chrome gives webm/opus, Safari mp4, Firefox
 * ogg/opus).
 */
export type VoiceStatus = 'idle' | 'recording' | 'transcribing'

/** Why a recording produced no text; each is a `prayerRequests.voice.*` key. */
export type VoiceError =
  | 'micDenied'
  | 'tooShort'
  | 'nothingHeard'
  | 'tooMany'
  | 'unavailable'
  | 'failed'

/** Below this a "hold" was really a tap: too short to hold any speech. */
const MIN_CLIP_MS = 400
/** The worker refuses anything longer; stop before it is wasted effort. */
export const MAX_CLIP_MS = 60_000

/**
 * The worker's origin, without a trailing slash. Unset, there is nowhere to
 * send a clip, so the microphone is not offered at all.
 */
const WORKER_URL = (import.meta.env.VITE_WORKER_URL ?? '').trim().replace(/\/+$/, '')
const TRANSCRIBE_URL = WORKER_URL ? `${WORKER_URL}/api/v1/stt/transcribe` : ''

export function useVoiceInput({
  onText,
  onError,
}: {
  onText: (text: string) => void
  onError: (error: VoiceError) => void
}) {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  /** Set once the hold has lasted long enough to hold speech. */
  const longEnoughRef = useRef(false)
  const minTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  /** A release that landed before the recorder was ready. */
  const cancelledRef = useRef(false)
  /** The hold was abandoned (slid away, Esc, unmount): drop the clip unsent. */
  const discardRef = useRef(false)
  /** Unmounted: no more state updates or callbacks. */
  const goneRef = useRef(false)

  const supported =
    !!TRANSCRIBE_URL &&
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof MediaRecorder !== 'undefined'

  const release = (recorder: MediaRecorder) => {
    recorder.stream.getTracks().forEach((track) => track.stop())
    recorderRef.current = null
    for (const timer of [minTimerRef, stopTimerRef]) {
      if (timer.current) clearTimeout(timer.current)
      timer.current = null
    }
  }

  const send = async (blob: Blob) => {
    setStatus('transcribing')
    try {
      const form = new FormData()
      // A filename is required for the part to arrive as a file upload.
      form.append('audio', blob, 'clip')
      const response = await fetch(TRANSCRIBE_URL, { method: 'POST', body: form })
      if (goneRef.current) return
      if (!response.ok) {
        onError(
          response.status === 429
            ? 'tooMany'
            : response.status === 503
              ? 'unavailable'
              : 'failed',
        )
        return
      }
      const data = (await response.json()) as { text?: string }
      if (goneRef.current) return
      const text = (data.text ?? '').trim()
      if (!text) {
        onError('nothingHeard')
        return
      }
      onText(text)
    } catch {
      if (!goneRef.current) onError('failed')
    } finally {
      if (!goneRef.current) setStatus('idle')
    }
  }

  const start = async () => {
    if (!supported || recorderRef.current || status !== 'idle') return
    cancelledRef.current = false
    discardRef.current = false
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      if (!goneRef.current) onError('micDenied')
      return
    }
    // Let go while the permission prompt was up: drop the stream rather than
    // leaving the microphone open with nobody holding the button.
    if (cancelledRef.current || goneRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      return
    }

    const recorder = new MediaRecorder(stream)
    recorderRef.current = recorder
    chunksRef.current = []
    longEnoughRef.current = false
    minTimerRef.current = setTimeout(() => {
      longEnoughRef.current = true
    }, MIN_CLIP_MS)

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) chunksRef.current.push(event.data)
    }
    recorder.onstop = () => {
      const chunks = chunksRef.current
      chunksRef.current = []
      const tooShort = !longEnoughRef.current
      release(recorder)
      if (goneRef.current) return
      if (discardRef.current || tooShort || chunks.length === 0) {
        setStatus('idle')
        if (tooShort && !discardRef.current) onError('tooShort')
        return
      }
      void send(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
    }

    recorder.start()
    setStatus('recording')
    stopTimerRef.current = setTimeout(() => stop(), MAX_CLIP_MS)
  }

  /** Let go: transcribe what was said. */
  const stop = () => {
    cancelledRef.current = true
    const recorder = recorderRef.current
    if (!recorder) return
    if (recorder.state !== 'inactive') recorder.stop()
    else release(recorder)
  }

  /** Give up on this hold: the clip is dropped, nothing is sent. */
  const cancel = () => {
    discardRef.current = true
    stop()
  }

  // Closing the drawer mid-hold must not leave the microphone open.
  useEffect(() => {
    goneRef.current = false
    return () => {
      goneRef.current = true
      discardRef.current = true
      cancelledRef.current = true
      const recorder = recorderRef.current
      if (!recorder) return
      if (recorder.state !== 'inactive') recorder.stop()
      release(recorder)
    }
  }, [])

  return { status, supported, start, stop, cancel }
}
