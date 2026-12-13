import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import VerseText, { type VerseStyle } from './VerseText'

const line = (text: string) => [{ text, small: false }]
const style: VerseStyle = {
  language: 'bo',
  spelling: { kind: 'original' },
  translationLanguage: 'en',
}

/** Where each text is in the markup, in the order given. */
const order = (html: string, texts: string[]) => texts.map((text) => html.indexOf(text))
const ascending = (positions: number[]) => [...positions].sort((a, b) => a - b)

describe('VerseText', () => {
  it('shows the whole verse first, then its whole translation under it', () => {
    const html = renderToStaticMarkup(
      <VerseText
        verse={{
          recited: [line('ཨོཾ་ཏཱ་རེ།'), line('ཏུཏྟཱ་རེ།')],
          translation: [line('Om Tare'), line('Tuttare')],
        }}
        style={style}
      />,
    )

    const positions = order(html, ['ཨོཾ་ཏཱ་རེ།', 'ཏུཏྟཱ་རེ།', 'Om Tare', 'Tuttare'])
    expect(positions).not.toContain(-1)
    expect(positions).toEqual(ascending(positions))
  })
})
