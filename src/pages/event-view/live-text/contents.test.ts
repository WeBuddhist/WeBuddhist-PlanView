import { describe, expect, it } from 'vitest'
import { currentSection, sectionsOf } from './contents'

const outline = [
  { id: 'a', title: '༄༅། །མཆོད་པ་བཞུགས་སོ། །', depth: 0, segmentId: 's1' },
  { id: 'b', title: 'Praise', depth: 1, segmentId: 's3' },
  { id: 'c', title: 'Unplaced', depth: 1, segmentId: null },
  { id: 'd', title: 'Dedication', depth: 0, segmentId: 's9' },
]
const verses = new Map([
  ['s1', 0],
  ['s3', 4],
  ['s9', 10],
])

describe('sectionsOf', () => {
  it('places each heading at its verse, with its short title', () => {
    const sections = sectionsOf(outline, new Map([['b', 'The praise']]), verses)
    expect(sections).toEqual([
      { id: 'a', title: 'མཆོད་པ', depth: 0, verse: 0 },
      { id: 'b', title: 'The praise', depth: 1, verse: 4 },
      { id: 'c', title: 'Unplaced', depth: 1, verse: null },
      { id: 'd', title: 'Dedication', depth: 0, verse: 10 },
    ])
  })
  it('leaves a heading whose segment the text lacks unplaced', () => {
    expect(sectionsOf(outline, new Map(), new Map())[0].verse).toBeNull()
  })
})

describe('currentSection', () => {
  const sections = sectionsOf(outline, new Map(), verses)
  it('is the last heading at or before the verse being recited', () => {
    expect(currentSection(sections, 0)).toBe('a')
    expect(currentSection(sections, 7)).toBe('b')
    expect(currentSection(sections, 12)).toBe('d')
  })
  it('is none before the recitation', () => expect(currentSection(sections, null)).toBeNull())
})
