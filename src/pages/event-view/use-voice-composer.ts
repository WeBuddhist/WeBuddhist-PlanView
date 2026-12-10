import { useEffect, useRef, useState } from 'react'
import type React from 'react'
import { useVoiceInput, type VoiceError } from './use-voice-input'

/**
 * WhatsApp-style dictation for the request composer.
 *
 * Hold the microphone and speak; a strip beside it shows a red dot, the
 * running time and "‹ Slide to cancel". Let go and the clip is transcribed
 * into the box, added to whatever is already typed, for the writer to read
 * over before posting. Slide left past {@link CANCEL_DISTANCE} (or press Esc)
 * and the clip is dropped unsent.
 *
 * Slide up past {@link LOCK_DISTANCE} onto the lock shown above the
 * microphone and the recording carries on without the finger: the
 * microphone becomes a stop button and the strip offers Cancel.
 *
 * Keyboard: hold Space or Enter on the focused button.
 */

/** How far left a hold has to slide before it is abandoned. */
export const CANCEL_DISTANCE = 96
/** How far up a hold has to slide to lock the recording on. */
export const LOCK_DISTANCE = 64

/** How long the "let go too fast" hint stays beside the microphone. */
const HINT_MS = 4000

export function useVoiceComposer({
  onText,
  eventId,
}: {
  onText: (text: string) => void
  /** Passed on to the `voice_input` event. */
  eventId?: string
}) {
  const [error, setError] = useState<VoiceError>()
  /** How far left the current hold has slid, as a negative px offset. */
  const [dragX, setDragX] = useState(0)
  /** How far up the current hold has slid, as a negative px offset. */
  const [dragY, setDragY] = useState(0)
  /**
   * Slid onto the lock: recording goes on without the hold. Only meaningful
   * while recording (see `locked` below), so it needs no reset when a
   * recording ends by itself at the time limit.
   */
  const [lockedHold, setLockedHold] = useState(false)
  /** Removes the window listeners of the hold in progress. */
  const endHoldRef = useRef<(() => void) | null>(null)

  const voice = useVoiceInput({
    onText: (text) => {
      setError(undefined)
      onText(text)
    },
    onError: setError,
    eventId,
  })

  useEffect(() => () => endHoldRef.current?.(), [])

  // "Don't let go so fast" is a nudge shown beside the microphone, not a
  // failure: it clears itself once it has been read.
  useEffect(() => {
    if (error !== 'tooShort') return
    const id = setTimeout(
      () => setError((current) => (current === 'tooShort' ? undefined : current)),
      HINT_MS,
    )
    return () => clearTimeout(id)
  }, [error])

  // Esc abandons a recording, wherever focus is.
  useEffect(() => {
    if (voice.status !== 'recording') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      endHoldRef.current?.()
      setLockedHold(false)
      voice.cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [voice])

  const locked = lockedHold && voice.status === 'recording'

  const begin = () => {
    setError(undefined)
    setLockedHold(false)
    void voice.start()
  }

  /** Locked: transcribe what was said. */
  const stop = () => {
    setLockedHold(false)
    voice.stop()
  }

  /** Drop the recording unsent, whether held or locked. */
  const cancel = () => {
    endHoldRef.current?.()
    setLockedHold(false)
    voice.cancel()
  }

  /**
   * The press. The rest of the hold is followed on `window` rather than on
   * the button, so a finger that drifts off it, or the button moving, cannot
   * strand a recording with no release to end it.
   */
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    // Locked, the microphone is the stop button. On the press rather than
    // the click, so the finger that slid onto the lock, lifting back over
    // the button, cannot stop the recording it just locked.
    if (locked) {
      e.preventDefault()
      stop()
      return
    }
    if (voice.status !== 'idle' || endHoldRef.current) return
    // Not a focus change (which would unfold the composer under the finger)
    // and not a text selection.
    e.preventDefault()
    const pointerId = e.pointerId
    const startX = e.clientX
    const startY = e.clientY

    const finish = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', abandon)
      endHoldRef.current = null
      setDragX(0)
      setDragY(0)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const dx = Math.min(0, ev.clientX - startX)
      const dy = Math.min(0, ev.clientY - startY)
      if (dx <= -CANCEL_DISTANCE) {
        finish()
        voice.cancel()
        return
      }
      if (dy <= -LOCK_DISTANCE) {
        // The hold is over but the recording is not: the release that
        // follows is no longer listened for.
        finish()
        setLockedHold(true)
        return
      }
      setDragX(dx)
      setDragY(dy)
    }
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      finish()
      voice.stop()
    }
    const abandon = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      finish()
      voice.cancel()
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', abandon)
    endHoldRef.current = finish
    begin()
  }

  const isHoldKey = (e: React.KeyboardEvent) => e.key === ' ' || e.key === 'Enter'

  const micProps = {
    onPointerDown,
    onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!isHoldKey(e)) return
      // Enter would otherwise click the button; Space would scroll.
      e.preventDefault()
      if (e.repeat) return
      if (locked) stop()
      else if (voice.status === 'idle') begin()
    },
    onKeyUp: (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!isHoldKey(e)) return
      e.preventDefault()
      voice.stop()
    },
    // Some browsers still move focus on the compatibility mousedown even
    // when pointerdown was cancelled; focus would unfold the composer.
    onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
    // A long press is not a request for the context menu or a callout.
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }

  return {
    status: voice.status,
    supported: voice.supported,
    /** Recording or transcribing: the strip is showing and Post waits. */
    active: voice.status !== 'idle',
    /**
     * The strip beside the microphone is showing: a recording, a
     * transcription, or the hint that the button was let go too fast.
     */
    stripShown: voice.status !== 'idle' || error === 'tooShort',
    error,
    clearError: () => setError(undefined),
    dragX,
    dragY,
    /** Slid onto the lock: recording hands-free until stop or cancel. */
    locked,
    cancel,
    micProps,
  }
}

export type VoiceComposer = ReturnType<typeof useVoiceComposer>
