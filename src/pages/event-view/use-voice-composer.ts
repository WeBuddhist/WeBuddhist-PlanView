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
 * Keyboard: hold Space or Enter on the focused button.
 */

/** How far left a hold has to slide before it is abandoned. */
export const CANCEL_DISTANCE = 96

export function useVoiceComposer({ onText }: { onText: (text: string) => void }) {
  const [error, setError] = useState<VoiceError>()
  /** How far left the current hold has slid, as a negative px offset. */
  const [dragX, setDragX] = useState(0)
  /** Removes the window listeners of the hold in progress. */
  const endHoldRef = useRef<(() => void) | null>(null)

  const voice = useVoiceInput({
    onText: (text) => {
      setError(undefined)
      onText(text)
    },
    onError: setError,
  })

  useEffect(() => () => endHoldRef.current?.(), [])

  // Esc abandons a recording, wherever focus is.
  useEffect(() => {
    if (voice.status !== 'recording') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      endHoldRef.current?.()
      voice.cancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [voice])

  const begin = () => {
    setError(undefined)
    void voice.start()
  }

  /**
   * The press. The rest of the hold is followed on `window` rather than on
   * the button, so a finger that drifts off it, or the button moving, cannot
   * strand a recording with no release to end it.
   */
  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (voice.status !== 'idle' || endHoldRef.current) return
    // Not a focus change (which would unfold the composer under the finger)
    // and not a text selection.
    e.preventDefault()
    const pointerId = e.pointerId
    const startX = e.clientX

    const finish = () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', abandon)
      endHoldRef.current = null
      setDragX(0)
    }
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return
      const dx = Math.min(0, ev.clientX - startX)
      if (dx <= -CANCEL_DISTANCE) {
        finish()
        voice.cancel()
        return
      }
      setDragX(dx)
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
      if (!e.repeat && voice.status === 'idle') begin()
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
    error,
    clearError: () => setError(undefined),
    dragX,
    micProps,
  }
}

export type VoiceComposer = ReturnType<typeof useVoiceComposer>
