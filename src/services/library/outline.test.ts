import { beforeEach, describe, expect, it, vi } from 'vitest'
import { libraryClient } from './client'
import { fetchOutline } from './outline'

const answers: Record<string, unknown> = {
  '/v2/segments/s2': { edition_id: 'ed' },
  '/v2/segments/bare': { edition_id: 'plain' },
  '/v2/editions/ed/table-of-contents': [
    {
      id: 'toc',
      sections: [
        {
          id: 'part',
          title: { bo: 'ལེའུ།', en: 'Part one' },
          span: { start: 10, end: 10 },
          subsections: [
            { id: 'praise', title: { bo: 'བསྟོད་པ།' }, span: { start: 25, end: 40 } },
            { id: 'nowhere', title: 'Lost', span: { start: 900, end: 950 } },
          ],
        },
      ],
    },
  ],
  '/v2/editions/plain/table-of-contents': [],
  '/v2/editions/ed/segmentation/segments': {
    has_more: false,
    items: [
      { id: 's1', lines: [{ start: 0, end: 9 }] },
      { id: 's2', lines: [{ start: 10, end: 20 }] },
      { id: 's3', lines: [{ start: 20, end: 30 }] },
    ],
  },
}

beforeEach(() => {
  vi.restoreAllMocks()
  vi.spyOn(libraryClient, 'get').mockImplementation(async (path) => {
    if (path in answers) return { data: answers[path] }
    throw Object.assign(new Error(path), { isAxiosError: true, response: { status: 404 } })
  })
})

describe('fetchOutline', () => {
  it("lists an edition's headings in order, each with the segment it starts at", async () => {
    expect(await fetchOutline('s2', 'en')).toEqual([
      { id: 'part', title: 'Part one', depth: 0, segmentId: 's2' },
      { id: 'praise', title: 'བསྟོད་པ།', depth: 1, segmentId: 's3' },
      { id: 'nowhere', title: 'Lost', depth: 1, segmentId: null },
    ])
  })
  it('is empty for an edition with no outline, or a segment the library does not know', async () => {
    expect(await fetchOutline('bare', 'en')).toEqual([])
    expect(await fetchOutline('unknown', 'en')).toEqual([])
  })
})
