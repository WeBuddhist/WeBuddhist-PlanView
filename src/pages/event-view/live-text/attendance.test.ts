import { describe, expect, it } from 'vitest'
import { attendanceFor, attendanceOptions } from './attendance'

const stream = [{ id: '1', url: 'u', language: 'EN', display_order: 0 }]

describe('attendanceOptions', () => {
  it('offers both ways of following a hybrid event', () => {
    expect(attendanceOptions({ event_format: 'hybrid', youtube: [] })).toEqual(['online', 'in-person'])
  })
  it('offers no hall for an event held only online', () => {
    expect(attendanceOptions({ event_format: 'online', youtube: stream })).toEqual(['online'])
  })
  it('offers a gathering online only when it is streamed', () => {
    expect(attendanceOptions({ event_format: 'offline', youtube: [] })).toEqual(['in-person'])
    expect(attendanceOptions({ event_format: 'offline', youtube: stream })).toEqual(['online', 'in-person'])
  })
  it('offers both when the backend does not say', () => {
    expect(attendanceOptions({})).toEqual(['online', 'in-person'])
  })
})

describe('attendanceFor', () => {
  it('opens online until the viewer says otherwise', () => {
    expect(attendanceFor({ event_format: 'hybrid' }, null)).toBe('online')
  })
  it('opens a gathering in person', () => {
    expect(attendanceFor({ event_format: 'offline', youtube: stream }, null)).toBe('in-person')
  })
  it('follows the pick in the link', () => {
    expect(attendanceFor({ event_format: 'hybrid' }, 'in-person')).toBe('in-person')
    expect(attendanceFor({ event_format: 'offline', youtube: stream }, 'online')).toBe('online')
  })
  it('ignores a pick the event does not offer', () => {
    expect(attendanceFor({ event_format: 'online' }, 'in-person')).toBe('online')
    expect(attendanceFor({ event_format: 'hybrid' }, 'nonsense')).toBe('online')
  })
})
