import { useEffect, useState } from 'react'
import { applyFrame, liveSocketUrl, newRoom, type LiveRoom } from './live-room'

const PING_MS = 30_000
const MAX_RETRY_MS = 30_000

/**
 * Joins an event's live recitation for as long as it is mounted, and
 * reconnects when the connection drops. This page counts as one of the
 * people in the room, so it must be mounted once, and only while watched.
 */
export function useLiveRoom(eventId: string): LiveRoom {
  const [room, setRoom] = useState(newRoom)

  useEffect(() => {
    let stopped = false
    let refused = false
    let socket: WebSocket | undefined
    let ping: number | undefined
    let retry: number | undefined
    let delay = 1000

    const connect = () => {
      // Revisions are ordered within a connection, so a new one starts over.
      setRoom((old) =>
        old.position ? { ...old, position: { ...old.position, revision: null } } : old,
      )
      const next = new WebSocket(
        liveSocketUrl(eventId, import.meta.env.VITE_BACKEND_BASE_URL || window.location.origin),
      )
      socket = next
      next.onopen = () => {
        delay = 1000
        ping = window.setInterval(() => {
          if (next.readyState === WebSocket.OPEN) next.send(JSON.stringify({ type: 'ping' }))
        }, PING_MS)
      }
      next.onmessage = (event) => {
        if (stopped) return
        let frame: unknown
        try {
          frame = JSON.parse(String(event.data))
        } catch {
          return
        }
        if ((frame as { type?: unknown } | null)?.type === 'error') refused = true
        setRoom((old) => applyFrame(old, frame))
      }
      next.onclose = (event) => {
        window.clearInterval(ping)
        if (stopped) return
        // The server has said no; asking again would only hear it again.
        if (refused || event.code === 1008) {
          setRoom((old) => ({ ...old, status: 'refused' }))
          return
        }
        setRoom((old) => ({ ...old, status: 'reconnecting' }))
        retry = window.setTimeout(connect, delay)
        delay = Math.min(delay * 2, MAX_RETRY_MS)
      }
    }

    connect()
    return () => {
      stopped = true
      window.clearInterval(ping)
      window.clearTimeout(retry)
      socket?.close()
    }
  }, [eventId])

  return room
}
