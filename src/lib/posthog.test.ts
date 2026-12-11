import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PostHog } from 'posthog-js'

vi.mock('@/lib/embed-context', () => ({
  embedEventParams: { is_embedded: true, embed_host: 'lbdfi.org' },
}))
vi.mock('@/firebase', () => ({ analytics: {} }))
const logEvent = vi.hoisted(() => vi.fn())
vi.mock('firebase/analytics', () => ({ logEvent }))

import { capture, resetPostHogForTests, setPostHog } from './posthog'
import { track } from './track'

const fakePostHog = () =>
  ({ capture: vi.fn(), register: vi.fn() }) as unknown as PostHog & {
    capture: ReturnType<typeof vi.fn>
    register: ReturnType<typeof vi.fn>
  }

describe('PostHog events', () => {
  beforeEach(() => {
    resetPostHogForTests()
    logEvent.mockClear()
  })

  it('keeps events until PostHog has started, then sends them in order', () => {
    capture('event_join', { wb_event_id: 'e1' })
    capture('prayer_bless', { count: 3 })
    const posthog = fakePostHog()
    expect(posthog.capture).not.toHaveBeenCalled()

    setPostHog(posthog)
    expect(posthog.capture.mock.calls).toEqual([
      ['event_join', { wb_event_id: 'e1' }],
      ['prayer_bless', { count: 3 }],
    ])
  })

  it('sends straight away once PostHog has started', () => {
    const posthog = fakePostHog()
    setPostHog(posthog)
    capture('plan_shared', { method: 'copy_link' })
    expect(posthog.capture).toHaveBeenCalledWith('plan_shared', {
      method: 'copy_link',
    })
  })

  it('puts the embed on every event, as in Firebase', () => {
    const posthog = fakePostHog()
    setPostHog(posthog)
    expect(posthog.register).toHaveBeenCalledWith({
      is_embedded: true,
      embed_host: 'lbdfi.org',
    })
  })

  it('keeps at most 50 waiting when PostHog never starts', () => {
    for (let i = 0; i < 80; i++) capture('live_stream_play', { i })
    const posthog = fakePostHog()
    setPostHog(posthog)
    expect(posthog.capture).toHaveBeenCalledTimes(50)
  })

  it('track sends to Firebase and PostHog, leaving page views to PostHog', () => {
    const posthog = fakePostHog()
    setPostHog(posthog)

    track('plan_day_changed', { direction: 'next' })
    expect(logEvent).toHaveBeenCalledWith({}, 'plan_day_changed', {
      direction: 'next',
    })
    expect(posthog.capture).toHaveBeenCalledWith('plan_day_changed', {
      direction: 'next',
    })

    track('page_view', { page_path: '/plan/1' })
    expect(logEvent).toHaveBeenCalledWith({}, 'page_view', {
      page_path: '/plan/1',
    })
    expect(posthog.capture).not.toHaveBeenCalledWith(
      'page_view',
      expect.anything(),
    )
  })

  it('a PostHog error does not stop the event reaching Firebase', () => {
    const posthog = fakePostHog()
    posthog.capture.mockImplementation(() => {
      throw new Error('blocked')
    })
    setPostHog(posthog)
    expect(() => track('event_join')).not.toThrow()
    expect(logEvent).toHaveBeenCalledWith({}, 'event_join', {})
  })
})
