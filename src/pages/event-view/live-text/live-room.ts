/** Where the operator has the room. The socket sends positions, never text. */
export interface LivePosition {
  /** The liturgy being recited. */
  textId: string
  /** The verse, by its segment's id in whichever edition the operator drives. */
  segmentId: string
  /** Set during repeated passages. */
  round: number | null
  /** Orders positions within one connection. */
  revision: number | null
}

export interface LiveRoom {
  status: 'connecting' | 'connected' | 'reconnecting' | 'refused'
  /** People following, this page included. */
  count: number | null
  position: LivePosition | null
  /** The operator ended the recitation; cleared by the next position. */
  ended: boolean
}

export const newRoom = (): LiveRoom => ({
  status: 'connecting',
  count: null,
  position: null,
  ended: false,
})

/** The event's live socket. Followed as a guest, so it carries no token. */
export function liveSocketUrl(eventId: string, backendUrl: string): string {
  const base = backendUrl.replace(/\/$/, '').replace(/^http/i, 'ws')
  return `${base}/api/v1/events/${encodeURIComponent(eventId)}/recitation/live`
}

const text = (value: unknown) => (typeof value === 'string' && value ? value : null)
const number = (value: unknown) => (typeof value === 'number' ? value : null)

/** The room after a frame from the socket; the same room if it changes nothing. */
export function applyFrame(room: LiveRoom, frame: unknown): LiveRoom {
  if (typeof frame !== 'object' || frame === null) return room
  const data = frame as Record<string, unknown>

  switch (data.type) {
    case 'session_info':
    case 'presence':
      return { ...room, status: 'connected', count: number(data.count) ?? room.count }
    case 'position': {
      const textId = text(data.text_id)
      const segmentId = text(data.segment_id)
      if (!textId || !segmentId) return room
      const revision = number(data.revision)
      const last = room.position?.revision ?? null
      if (revision !== null && last !== null && revision <= last) return room
      return {
        ...room,
        ended: false,
        position: { textId, segmentId, round: number(data.round_number), revision },
      }
    }
    case 'session_ended':
      return { ...room, position: null, ended: true }
    case 'error':
      return { ...room, status: 'refused' }
    default:
      return room
  }
}
