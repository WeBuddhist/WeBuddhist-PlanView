import { describe, expect, it } from 'vitest'
import { applyFrame, liveSocketUrl, newRoom } from './live-room'

const position = (segment_id: string, revision?: number) => ({
  type: 'position', text_id: 't1', segment_id, round_number: 2, revision,
})
const after = (...frames: unknown[]) =>
  frames.reduce((room: ReturnType<typeof newRoom>, f) => applyFrame(room, f), newRoom())

describe('liveSocketUrl', () => {
  it('reaches the backend over the matching websocket scheme', () => {
    expect(liveSocketUrl('e 1', 'https://api.example.com/')).toBe(
      'wss://api.example.com/api/v1/events/e%201/recitation/live',
    )
    expect(liveSocketUrl('e', 'http://localhost:8000')).toBe(
      'ws://localhost:8000/api/v1/events/e/recitation/live',
    )
  })
})

describe('applyFrame', () => {
  it('is connected, with the size of the room, once the server greets it', () => {
    expect(after({ type: 'session_info', count: 3 })).toMatchObject({ status: 'connected', count: 3 })
    expect(after({ type: 'session_info', count: 3 }, { type: 'presence', count: 4 }).count).toBe(4)
  })
  it('follows the operator', () => {
    expect(after(position('a', 1), position('b', 2)).position).toMatchObject({
      textId: 't1', segmentId: 'b', round: 2,
    })
  })
  it('drops a position that arrives late', () => {
    expect(after(position('b', 2), position('a', 1)).position?.segmentId).toBe('b')
  })
  it('ends with the session and starts again with the next position', () => {
    const ended = after(position('a', 5), { type: 'session_ended' })
    expect(ended).toMatchObject({ position: null, ended: true })
    expect(applyFrame(ended, position('b', 1))).toMatchObject({
      position: { segmentId: 'b' }, ended: false,
    })
  })
  it('is refused when the server says why', () => {
    expect(after({ type: 'error', code: 'NOT_FOUND' }).status).toBe('refused')
  })
  it('ignores what it does not understand', () => {
    const room = newRoom()
    for (const frame of [null, 'x', {}, { type: 'position' }]) expect(applyFrame(room, frame)).toBe(room)
  })
})
