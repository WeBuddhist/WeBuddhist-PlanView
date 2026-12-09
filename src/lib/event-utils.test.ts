import { describe, expect, it } from 'vitest'
import { isEventLive, toEventCard } from './event-utils'
import type { EventSummary } from '@/types/event'

const baseEvent: EventSummary = {
  id: 'evt-1',
  group_id: 'grp-1',
  group_name: 'Sera Monastery',
  group_avatar_url: 'https://cdn.example/avatar.png',
  start_date: '2026-12-20T00:00:00Z',
  end_date: '2026-12-20T00:00:00Z',
  is_one_day: true,
  metadata: [
    { id: 'm-en', name: 'Medicine Buddha Puja', language: 'EN' },
    { id: 'm-bo', name: 'སྨན་བླའི་མཆོད་པ།', language: 'BO' },
  ],
}

describe('toEventCard', () => {
  it('names the event in the requested language and links to its page', () => {
    const card = toEventCard(baseEvent, 'bo')

    expect(card.title).toBe('སྨན་བླའི་མཆོད་པ།')
    expect(card.titleLanguage).toBe('bo')
    expect(card.href).toBe('/event/evt-1')
  })

  it('falls back to the English name when the language has none', () => {
    const card = toEventCard(baseEvent, 'vi')

    expect(card.title).toBe('Medicine Buddha Puja')
    expect(card.titleLanguage).toBe('en')
  })

  it('shows the space the event belongs to', () => {
    const card = toEventCard(baseEvent, 'en')

    expect(card.space).toEqual({
      name: 'Sera Monastery',
      avatarUrl: 'https://cdn.example/avatar.png',
    })
  })

  it('has no space when the backend sends no space name', () => {
    const card = toEventCard({ ...baseEvent, group_name: null }, 'en')

    expect(card.space).toBeNull()
  })

  it("uses the event's own image", () => {
    const card = toEventCard(
      {
        ...baseEvent,
        image: { thumbnail: 'thumb.jpg', medium: 'medium.jpg', original: 'original.jpg' },
        series: { id: 's-1', image_url: 'series.jpg' },
      },
      'en',
    )

    expect(card.imageUrl).toBe('medium.jpg')
  })

  it("falls back to its series' artwork, then to no image", () => {
    const withSeries = toEventCard(
      { ...baseEvent, series: { id: 's-1', image_url: 'series.jpg' } },
      'en',
    )
    const bare = toEventCard(baseEvent, 'en')

    expect(withSeries.imageUrl).toBe('series.jpg')
    expect(bare.imageUrl).toBeNull()
  })

  // Midday UTC, so the calendar day is the same in any test machine's zone.
  it("dates a one-day event by this occurrence's day, with its hours", () => {
    const card = toEventCard(
      {
        ...baseEvent,
        start_date: '2026-12-01T12:00:00Z',
        end_date: '2027-06-01T12:00:00Z',
        occurrence_date: '2026-12-20T12:00:00Z',
        is_recurring: true,
        start_time: '09:00',
        end_time: '11:00',
        timezone: 'Asia/Kolkata',
      },
      'en',
    )

    expect(card.date).toBe('December 20th, 2026')
    expect(card.time).toBe('09:00 – 11:00 (Asia/Kolkata)')
  })

  it('dates a multi-day event as a range, and has no time when none is set', () => {
    const card = toEventCard(
      {
        ...baseEvent,
        is_one_day: false,
        start_date: '2026-12-20T12:00:00Z',
        end_date: '2026-12-22T12:00:00Z',
      },
      'en',
    )

    expect(card.date).toBe('December 20th, 2026 – December 22nd, 2026')
    expect(card.time).toBeNull()
  })
})

describe('toEventCard live label', () => {
  it('marks the card live while the event is on, and not otherwise', () => {
    const puja = {
      ...baseEvent,
      start_date: '2026-12-20T01:30:00Z',
      end_date: '2026-12-20T03:30:00Z',
      timezone: 'Asia/Kolkata',
      start_time: '07:00',
      end_time: '09:00',
    }

    expect(toEventCard(puja, 'en', { now: new Date('2026-12-20T02:00:00Z') }).isLive).toBe(true)
    expect(toEventCard(puja, 'en', { now: new Date('2026-12-20T05:00:00Z') }).isLive).toBe(false)
  })
})

describe('isEventLive', () => {
  // The International Tipitaka Chanting Ceremony: ten days, 07:00–17:00 in
  // India each day.
  const ceremony = {
    start_date: '2026-12-03T01:30:00Z',
    end_date: '2026-12-12T11:30:00Z',
    timezone: 'Asia/Kolkata',
    start_time: '07:00',
    end_time: '17:00',
  }

  it("is live inside the event's days during its hours", () => {
    // 10:00 in India.
    expect(isEventLive(ceremony, new Date('2026-12-04T04:30:00Z'))).toBe(true)
  })

  it("is not live inside the event's days outside its hours", () => {
    // 20:00 in India: the ceremony has closed for the day.
    expect(isEventLive(ceremony, new Date('2026-12-04T14:30:00Z'))).toBe(false)
  })

  it("is not live before its first day or after its last, even in its hours", () => {
    expect(isEventLive(ceremony, new Date('2026-12-02T04:30:00Z'))).toBe(false)
    expect(isEventLive(ceremony, new Date('2026-12-13T04:30:00Z'))).toBe(false)
  })

  it('runs hours that end before they start past midnight', () => {
    const vigil = { ...ceremony, timezone: 'UTC', start_time: '22:00', end_time: '02:00' }

    expect(isEventLive(vigil, new Date('2026-12-04T23:00:00Z'))).toBe(true)
    expect(isEventLive(vigil, new Date('2026-12-05T01:00:00Z'))).toBe(true)
    expect(isEventLive(vigil, new Date('2026-12-05T12:00:00Z'))).toBe(false)
  })

  it('is live all day when the event sets no hours', () => {
    const allDay = { ...ceremony, start_time: null, end_time: null }

    expect(isEventLive(allDay, new Date('2026-12-04T22:00:00Z'))).toBe(true)
  })
})
