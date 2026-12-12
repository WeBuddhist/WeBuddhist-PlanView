import type { EventDetail } from '@/types/event'

/** How a viewer follows an event: the stream, or the text in the hall. */
export type Attendance = 'online' | 'in-person'

type AttendanceFields = Partial<Pick<EventDetail, 'event_format' | 'youtube'>>

/** The page's query parameter holding the viewer's choice, so a reload keeps
 * it and a hall's QR code can open the live text directly. */
export const ATTENDANCE_QUERY_PARAM = 'mode'

/** The ways this event can be followed. One of them is no choice. */
export function attendanceOptions(event: AttendanceFields): Attendance[] {
  if (event.event_format === 'online') return ['online']
  if (event.event_format === 'offline' && !event.youtube?.length) return ['in-person']
  return ['online', 'in-person']
}

/** The way to show: the one picked if the event offers it, else the event's own. */
export function attendanceFor(event: AttendanceFields, picked: string | null): Attendance {
  const options = attendanceOptions(event)
  const match = options.find((option) => option === picked)
  if (match) return match
  return event.event_format === 'offline' ? 'in-person' : options[0]
}
