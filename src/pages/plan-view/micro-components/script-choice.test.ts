import { describe, expect, it } from 'vitest'
import { SCRIPTS } from 'pali_script_convertor'
import { SCRIPT_LABELS } from '@/lib/constant'
import { ORIGINAL, scriptChoice } from './script-choice'

const labels = { original: 'Original' }

describe('scriptChoice', () => {
  it('offers the Pali scripts for a Pali task the library has no transliteration of', () => {
    expect(
      scriptChoice({ isPali: true, hasLibrary: false, automatic: null, picked: null, labels }),
    ).toEqual({ own: SCRIPT_LABELS, value: SCRIPTS.RO })
  })

  it('offers only the original beside the library transliterations of a Pali task', () => {
    expect(
      scriptChoice({ isPali: true, hasLibrary: true, automatic: 'en|Latn|', picked: null, labels }),
    ).toEqual({ own: { [ORIGINAL]: 'Original' }, value: 'en|Latn|' })
  })

  it('keeps a library pick', () => {
    expect(
      scriptChoice({ isPali: true, hasLibrary: true, automatic: 'en|Latn|', picked: 'hi|Deva|', labels })
        .value,
    ).toBe('hi|Deva|')
  })

  it('drops a Pali script picked before the library transliterations arrived', () => {
    expect(
      scriptChoice({ isPali: true, hasLibrary: true, automatic: 'en|Latn|', picked: SCRIPTS.SI, labels })
        .value,
    ).toBe('en|Latn|')
  })

  it('shows the original of other tasks by default', () => {
    expect(
      scriptChoice({ isPali: false, hasLibrary: false, automatic: null, picked: null, labels }),
    ).toEqual({ own: { [ORIGINAL]: 'Original' }, value: ORIGINAL })
  })
})
