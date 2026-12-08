import { describe, expect, it } from 'vitest'

import {
  intentionBorder,
  intentionBorderFromCatalog,
  intentionTintFromCatalog,
  lightenColor,
} from './intentions'

describe('catalog colours too pale to show', () => {
  it('draws a white catalog colour in the fixed palette, so the border is visible on white', () => {
    expect(intentionBorderFromCatalog('deceased', '#ffffff')).toBe(
      lightenColor(intentionBorder('deceased'), 0.2),
    )
    expect(intentionTintFromCatalog('deceased', '#FFFFFF')).not.toBe('#ffffff')
  })

  it('keeps a catalog colour that reads on white', () => {
    expect(intentionBorderFromCatalog('metta', '#d94a39')).toBe(lightenColor('#d94a39', 0.2))
  })
})
