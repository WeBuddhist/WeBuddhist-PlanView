import { useEffect, useRef, useState } from 'react'
import { backendAccessToken } from '@/auth/backend-token'
import { auth } from '@/firebase'
import api from '@/lib/api'
import { track } from '@/lib/track'

/**
 * Hold to record, release to transcribe — the recorder behind the request
 * composer's microphone (see use-voice-composer.ts for the gesture, VoiceInput.tsx for the button).
 *
 * The clip goes to the worker's Gemini transcription endpoint,
 * `${VITE_WORKER_URL}/api/v1/stt/transcribe`, and comes back as text for the
 * caller to put in the input. No language hint is sent: the worker detects
 * it. The clip goes with the viewer's backend access token (a signed-in
 * user's or a guest's), and the worker keeps it for that user in S3 and
 * stt_recordings. Without a token it is transcribed and dropped.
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

/**
 * How a hold ended, sent as `result` on the `voice_input` event: `text` when
 * words came back, `cancelled` when the clip was dropped unsent, otherwise
 * the reason no text came.
 */
export type VoiceResult =
  | 'text'
  | 'cancelled'
  | 'mic_denied'
  | 'too_short'
  | 'nothing_heard'
  | 'too_many'
  | 'unavailable'
  | 'failed'

const RESULT_OF: Record<VoiceError, VoiceResult> = {
  micDenied: 'mic_denied',
  tooShort: 'too_short',
  nothingHeard: 'nothing_heard',
  tooMany: 'too_many',
  unavailable: 'unavailable',
  failed: 'failed',
}

/** Below this a "hold" was really a tap: too short to hold any speech. */
const MIN_CLIP_MS = 400
/** The worker refuses anything longer; stop before it is wasted effort. */
export const MAX_CLIP_MS = 60_000

/**
 * Where clips go, from VITE_WORKER_URL. Any of the three ways the variable
 * gets written works: the worker's origin, the origin with `/api/v1`, or
 * the whole endpoint (a deployment set it to the endpoint, and appending
 * the path again posted to `/api/v1/stt/transcribe/api/v1/stt/transcribe`).
 * Unset, there is nowhere to send a clip, so the microphone is not offered.
 */
export function transcribeUrl(raw: string | undefined): string {
  const base = (raw ?? '').trim().replace(/\/+$/, '')
  if (!base) return ''
  if (/\/stt\/transcribe$/.test(base)) return base
  if (/\/api\/v1$/.test(base)) return `${base}/stt/transcribe`
  return `${base}/api/v1/stt/transcribe`
}

const TRANSCRIBE_URL = transcribeUrl(import.meta.env.VITE_WORKER_URL)

/**
 * Posts one clip. The worker checks only backend tokens, never Firebase ones,
 * so `token` must be the viewer's backend access token, or null to send the
 * clip without one.
 */
export function postClip(url: string, clip: Blob, token: string | null): Promise<Response> {
  const form = new FormData()
  // A filename is required for the part to arrive as a file upload.
  form.append('audio', clip, 'clip')
  return fetch(url, {
    method: 'POST',
    body: form,
    ...(token ? { headers: { Authorization: `Bearer ${token}` } } : {}),
  })
}

/** A token that cannot be had (the exchange failed) must not cost the transcript. */
async function viewerToken(): Promise<string | null> {
  try {
    return await backendAccessToken(api, auth.currentUser)
  } catch {
    return null
  }
}

export function useVoiceInput({
  onText,
  onError,
  eventId,
}: {
  onText: (text: string) => void
  onError: (error: VoiceError) => void
  /** Sent with the `voice_input` event, so use can be counted per event. */
  eventId?: string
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
  /** When the recorder started, and how long the clip ran once it stopped. */
  const startedAtRef = useRef(0)
  const clipSecondsRef = useRef(0)

  /**
   * One `voice_input` event per hold that ended, whatever came of it, so the
   * share of holds that turn into text can be read off one event. Not sent
   * when the composer closed mid-hold.
   */
  const report = (result: VoiceResult, characters?: number) =>
    track('voice_input', {
      wb_event_id: eventId,
      result,
      seconds: clipSecondsRef.current,
      characters,
    })
  /** A failure: shown to the viewer and counted. */
  const fail = (error: VoiceError) => {
    report(RESULT_OF[error])
    onError(error)
  }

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
      const response = await postClip(TRANSCRIBE_URL, blob, await viewerToken())
      if (goneRef.current) return
      if (!response.ok) {
        fail(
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
        fail('nothingHeard')
        return
      }
      report('text', text.length)
      onText(text)
    } catch {
      if (!goneRef.current) fail('failed')
    } finally {
      if (!goneRef.current) setStatus('idle')
    }
  }

  const start = async () => {
    if (!supported || recorderRef.current || status !== 'idle') return
    cancelledRef.current = false
    discardRef.current = false
    clipSecondsRef.current = 0
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      if (!goneRef.current) fail('micDenied')
      return
    }
    // Let go while the permission prompt was up, or before the microphone
    // had even opened: drop the stream rather than leaving the microphone
    // open with nobody holding the button, and say why nothing happened.
    if (cancelledRef.current || goneRef.current) {
      stream.getTracks().forEach((track) => track.stop())
      if (goneRef.current) return
      if (discardRef.current) report('cancelled')
      else fail('tooShort')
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
    // The clip's length from the recorder's own start and stop events.
    recorder.onstart = (event) => {
      startedAtRef.current = event.timeStamp
    }
    recorder.onstop = (event) => {
      const chunks = chunksRef.current
      chunksRef.current = []
      const tooShort = !longEnoughRef.current
      clipSecondsRef.current = Math.round((event.timeStamp - startedAtRef.current) / 1000)
      release(recorder)
      if (goneRef.current) return
      if (discardRef.current || tooShort || chunks.length === 0) {
        setStatus('idle')
        if (discardRef.current) report('cancelled')
        else if (tooShort) fail('tooShort')
        else report('failed')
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
