import { describe, expect, it } from 'vitest'
import { liturgyLines, translationFor, translationLanguagesOf, type Liturgy } from './liturgy'

const liturgy: Liturgy = {
  text_id: 'text-1',
  title: 'Praise',
  language: 'bo',
  segments: [
    {
      recitation: { bo: { id: 'bo-1', content: 'ཨོཾ་<br>ཇེ་བཙུན་མ།' } },
      translations: {
        en: { id: 'en-1', content: '<b>Om</b>, noble lady' },
        zh: { id: 'zh-1', content: '嗡' },
        mn: { id: 'mn-1', content: ' ' },
      },
    },
    { recitation: { bo: { id: 'bo-2', content: 'ཕྱག་འཚལ།' } }, translations: {} },
  ],
}
const plain = (text: string) => [{ text, small: false }]
const english = { language: 'en', annotations: new Map() }

describe('liturgyLines', () => {
  it('finds a verse by its id in any language, so any edition can drive it', () => {
    const { verseBySegmentId } = liturgyLines(liturgy, new Map(), english)
    expect(verseBySegmentId.get('bo-1')).toBe(0)
    expect(verseBySegmentId.get('zh-1')).toBe(0)
    expect(verseBySegmentId.get('bo-2')).toBe(1)
  })
  it('shows the recited text with its translation, as plain text', () => {
    const { verses } = liturgyLines(liturgy, new Map(), english)
    expect(verses[0]).toEqual({
      recited: [plain('ཨོཾ་'), plain('ཇེ་བཙུན་མ།')],
      translation: [plain('Om, noble lady'), ],
    })
    expect(verses[1].translation).toBeNull()
  })
  it('shows the translation picked', () => {
    const { verses } = liturgyLines(liturgy, new Map(), { language: 'zh', annotations: new Map() })
    expect(verses[0].translation).toEqual([plain('嗡')])
  })
  it('shows no translation when none is picked', () => {
    expect(liturgyLines(liturgy, new Map(), null).verses[0].translation).toBeNull()
  })
  it('breaks a verse where the library does, in either language', () => {
    const lines = [plain('ཨོཾ་'), [{ text: 'ལན་གསུམ།', small: true }]]
    const glossed = [plain('Om,'), plain('noble lady')]
    const { verses } = liturgyLines(
      liturgy,
      new Map([['bo-1', lines]]),
      { language: 'en', annotations: new Map([['en-1', glossed]]) },
    )
    expect(verses[0].recited).toEqual(lines)
    expect(verses[0].translation).toEqual(glossed)
  })
  describe('a verse translated in several segments', () => {
    const joined: Liturgy = {
      ...liturgy,
      segments: [
        {
          recitation: { bo: { id: 'bo-1', content: 'ཨོཾ་ཏཱ་རེ།' } },
          translations: { en: { id: 'en-1', content: 'Om\nTare', ids: ['en-1', 'en-2'] } },
        },
      ],
    }
    it('is found by any of them', () => {
      const { verseBySegmentId } = liturgyLines(joined, new Map(), english)
      expect(verseBySegmentId.get('en-1')).toBe(0)
      expect(verseBySegmentId.get('en-2')).toBe(0)
    })
    it('shows each of them as the library breaks it', () => {
      const annotations = new Map([
        ['en-1', [plain('Om,')]],
        ['en-2', [plain('Tare!')]],
      ])
      const { verses } = liturgyLines(joined, new Map(), { language: 'en', annotations })
      expect(verses[0].translation).toEqual([plain('Om,'), plain('Tare!')])
    })
    it('keeps its own text whole where the library breaks only some of them', () => {
      const annotations = new Map([['en-1', [plain('Om,')]]])
      const { verses } = liturgyLines(joined, new Map(), { language: 'en', annotations })
      expect(verses[0].translation).toEqual([plain('Om'), plain('Tare')])
    })
  })
  it('has nothing without a liturgy', () => {
    expect(liturgyLines(undefined, new Map(), null).verses).toEqual([])
  })
})

describe('translationLanguagesOf', () => {
  it('lists the languages the text has a translation in', () => {
    expect(translationLanguagesOf(liturgy)).toEqual(['en', 'zh'])
  })
})

describe('translationFor', () => {
  const options = ['en', 'zh']
  it('is the one picked, when the text has it', () => expect(translationFor(options, 'bo', 'en', 'zh')).toBe('zh'))
  it('is none when the reader turned it off', () => expect(translationFor(options, 'bo', 'en', 'off')).toBeNull())
  it("is the reader's own until they pick", () => expect(translationFor(options, 'bo', 'zh-hans', null)).toBe('zh'))
  it('is English where the reader has none', () => expect(translationFor(options, 'bo', 'th', null)).toBe('en'))
  it('ignores a pick the text lacks', () => expect(translationFor(options, 'bo', 'th', 'vi')).toBe('en'))
  it("is none for a reader of the text's own language", () => expect(translationFor(options, 'bo', 'bo', null)).toBeNull())
  it('is the only one there is', () => expect(translationFor(['hi'], 'pi', 'en', null)).toBe('hi'))
})
