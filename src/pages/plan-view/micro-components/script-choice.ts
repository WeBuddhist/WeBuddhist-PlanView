import { SCRIPTS } from 'pali_script_convertor'
import { SCRIPT_LABELS } from '@/lib/constant'

/** The choice of a text as it was written. */
export const ORIGINAL = 'original'

/**
 * The scripts the page offers by itself, and the one to show. The Pali
 * scripts are offered only where the library has no transliteration, which
 * takes their place; a Pali script picked before it arrived gives way to it.
 */
export function scriptChoice({
  isPali,
  hasLibrary,
  automatic,
  picked,
  labels,
}: {
  isPali: boolean
  hasLibrary: boolean
  automatic: string | null
  picked: string | null
  labels: { original: string }
}): { own: Record<string, string>; value: string } {
  const pali = isPali && !hasLibrary
  const own = pali ? SCRIPT_LABELS : { [ORIGINAL]: labels.original }
  const offered = (key: string) =>
    key in own || (hasLibrary && !(key in SCRIPT_LABELS))
  const value =
    (picked !== null && offered(picked) ? picked : null) ??
    automatic ??
    (pali ? SCRIPTS.RO : ORIGINAL)
  return { own, value }
}
