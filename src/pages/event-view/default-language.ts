import { wordingForTradition } from './request-wording'

/**
 * The language an event opens in for a viewer who has not picked one (no
 * `?lang=`, no earlier pick): Hindi in a Theravada space, English in every
 * other (Vajrayana, Mahayana, or none). Theravada is told apart the same way
 * as for the request wording (see `wordingForTradition`).
 */
export function defaultLanguageForTradition(code: string | null | undefined): 'hi' | 'en' {
  return wordingForTradition(code) === 'paritta' ? 'hi' : 'en'
}
