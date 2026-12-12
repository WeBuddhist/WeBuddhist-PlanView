import { beforeEach, describe, expect, it, vi } from 'vitest'
import { libraryClient } from './client'
import { fetchAnnotatedLines } from './annotated-lines'

// "😀" is one code point and two UTF-16 units: the library counts the former.
const TEXT = '😀Title. First line; second (thrice) line.'

const answers: Record<string, unknown> = {
  '/v2/segments/a': { edition_id: 'ed' },
  '/v2/editions/ed/segmentation/segments': {
    has_more: false,
    items: [
      { id: 'title', lines: [{ start: 0, end: 8 }] },
      { id: 'a', lines: [{ start: 8, end: 20 }, { start: 20, end: 41 }] },
    ],
  },
  '/v2/editions/ed/yigchungs': [{ span: { start: 27, end: 35 } }],
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(libraryClient, 'get').mockImplementation(async (path, config) => {
    if (path === '/v2/editions/ed/content') {
      const { span_start, span_end } = config!.params
      return { data: Array.from(TEXT).slice(span_start, span_end).join('') }
    }
    if (path in answers) return { data: answers[path] }
    throw Object.assign(new Error(path), { isAxiosError: true, response: { status: 404 } })
  })
})

describe('fetchAnnotatedLines', () => {
  it('breaks a segment into its lines, with the small script marked', async () => {
    const lines = await fetchAnnotatedLines(['a'])
    expect([...lines.keys()]).toEqual(['a'])
    expect(lines.get('a')).toEqual([
      [{ text: 'First line;', small: false }],
      [
        { text: 'second ', small: false },
        { text: '(thrice)', small: true },
        { text: ' line.', small: false },
      ],
    ])
  })
  it('has nothing for a segment the library does not know', async () => {
    expect((await fetchAnnotatedLines(['unknown'])).size).toBe(0)
    expect((await fetchAnnotatedLines([])).size).toBe(0)
  })
})
