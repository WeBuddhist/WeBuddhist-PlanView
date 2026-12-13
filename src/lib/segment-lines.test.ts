import { describe, expect, it } from 'vitest'
import { segmentLineRows } from './segment-lines'

const line = (text: string) => [{ text, small: false }]

describe('segmentLineRows', () => {
  it("gives each row its segment's own lines", () => {
    const breaks = new Map([
      ['a', [line('one'), line('two')]],
      ['b', [line('three')]],
    ])
    expect(segmentLineRows(['a', 'b'], 2, breaks)).toEqual([
      [line('one'), line('two')],
      [line('three')],
    ])
  })

  it('leaves a row as written where the library has no lines for it', () => {
    const breaks = new Map([['a', [line('one')]]])
    expect(segmentLineRows(['a', 'b'], 2, breaks)).toEqual([[line('one')], null])
  })

  it("leaves every row as written when the rows are not one per segment", () => {
    const breaks = new Map([['a', [line('one')]]])
    expect(segmentLineRows(['a'], 3, breaks)).toEqual([null, null, null])
    expect(segmentLineRows(null, 2, breaks)).toEqual([null, null])
  })
})
