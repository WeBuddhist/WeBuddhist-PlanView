import { describe, expect, it } from 'vitest'
import { extractYouTubeId } from './utils'

describe('extractYouTubeId', () => {
  it.each([
    ['https://www.youtube.com/watch?v=J4XvbVhPIFM', 'J4XvbVhPIFM'],
    ['https://youtu.be/J4XvbVhPIFM?si=abc', 'J4XvbVhPIFM'],
    ['https://www.youtube.com/embed/J4XvbVhPIFM', 'J4XvbVhPIFM'],
    ['https://www.youtube.com/live/J4XvbVhPIFM?si=1VbX15Y-rNMg0XR-', 'J4XvbVhPIFM'],
    ['https://youtube.com/live/J4XvbVhPIFM', 'J4XvbVhPIFM'],
    ['https://www.youtube.com/shorts/J4XvbVhPIFM?feature=share', 'J4XvbVhPIFM'],
  ])('finds the video in %s', (url, id) => {
    expect(extractYouTubeId(url)).toBe(id)
  })

  it('finds no video in a link elsewhere', () => {
    expect(extractYouTubeId('https://example.com/live/J4XvbVhPIFM')).toBeNull()
  })
})
