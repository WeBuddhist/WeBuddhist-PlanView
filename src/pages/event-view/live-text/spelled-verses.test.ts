import { describe, expect, it } from 'vitest'
import { liturgyLines, spelledVerses, type Liturgy } from './liturgy'

const liturgy: Liturgy = {
  text_id: 'text-1',
  title: 'Praise',
  language: 'bo',
  annotations: new Map(),
  segments: [
    {
      recitation: { bo: { id: 'bo-1', content: 'ཨོཾ་' } },
      translations: { en: { id: 'en-1', content: 'Om' } },
    },
    { recitation: { bo: { id: 'bo-2', content: 'ཕྱག་འཚལ།' } } },
  ],
}
const plain = (text: string) => [{ text, small: false }]

describe('spelledVerses', () => {
  it('shows a verse in the library transliteration’s lines, keeping its translation', () => {
    const { verses } = liturgyLines(liturgy, { language: 'en', annotations: new Map() })
    const spelled = spelledVerses(liturgy, verses, { 'bo-1': ['om', 'jetsünma'] })
    expect(spelled[0]).toEqual({ recited: [plain('om'), plain('jetsünma')], translation: [plain('Om')] })
  })

  it('leaves a verse the transliteration does not spell out as it was written', () => {
    const { verses } = liturgyLines(liturgy, null)
    const spelled = spelledVerses(liturgy, verses, { 'bo-1': ['om'] })
    expect(spelled[1].recited).toEqual([plain('ཕྱག་འཚལ།')])
  })
})
