import { bn, enUS, hi, mn, th, vi, zhCN, zhTW, type Locale } from 'date-fns/locale'
import type { FormatDistanceToken } from 'date-fns'
import { DATE_WORDS, type DateWords, type Unit } from './date-words'

/**
 * date-fns locales for the interface languages, so "22 minutes ago" and the
 * event's dates read in the page's language.
 *
 * date-fns ships most of them. Nepali, Marathi, Burmese, Sinhala and Tibetan
 * it does not, so those get a locale made from the CLDR words in
 * `date-words.ts` (see `wordsLocale`). Not from the browser's own `Intl`:
 * desktop Chrome has no data for Nepali, Burmese, Sinhala or Tibetan and
 * quietly answers them in English. Tibetan, which CLDR has no relative-time
 * words for, has its own below.
 */

/** The unit each of date-fns's distance tokens counts in. */
const TOKEN_UNITS: Record<FormatDistanceToken, Unit> = {
  lessThanXSeconds: 'second',
  xSeconds: 'second',
  halfAMinute: 'second',
  lessThanXMinutes: 'minute',
  xMinutes: 'minute',
  aboutXHours: 'hour',
  xHours: 'hour',
  xDays: 'day',
  aboutXWeeks: 'week',
  xWeeks: 'week',
  aboutXMonths: 'month',
  xMonths: 'month',
  aboutXYears: 'year',
  xYears: 'year',
  overXYears: 'year',
  almostXYears: 'year',
}

/** The amount a token stands for: half a minute is 30 seconds. */
function tokenAmount(token: FormatDistanceToken, count: number): number {
  return token === 'halfAMinute' ? 30 : count
}

/**
 * Tibetan unit words, said before the number as the page's other counts are
 * ("མི་ 4"): "སྐར་མ་ 22 སྔོན་ལ།" is 22 minutes ago. Claude's wording, not yet
 * checked by a Tibetan reader.
 */
const TIBETAN_UNITS: Record<Unit, string> = {
  second: 'སྐར་ཆ་',
  minute: 'སྐར་མ་',
  hour: 'ཆུ་ཚོད་',
  day: 'ཉིན་',
  week: 'གཟའ་འཁོར་',
  month: 'ཟླ་བ་',
  year: 'ལོ་',
}

function tibetanDistance(unit: Unit, amount: number, comparison?: -1 | 0 | 1): string {
  const span = `${TIBETAN_UNITS[unit]} ${amount}`
  if (comparison === undefined || comparison === 0) return span
  return comparison < 0 ? `${span} སྔོན་ལ།` : `${span} རྗེས་ལ།`
}

/**
 * CLDR's plural form for a whole number, for the languages below: Nepali and
 * Marathi say "one" for 1 only, Sinhala for 0 and 1, Burmese and Tibetan
 * have no singular.
 */
function pluralForm(language: string, n: number): 'one' | 'other' {
  if (language === 'ne' || language === 'mr') return n === 1 ? 'one' : 'other'
  if (language === 'si') return n === 0 || n === 1 ? 'one' : 'other'
  return 'other'
}

/** `n` in the language's own digits (Devanagari, Myanmar) where it has them. */
function localDigits(words: DateWords, n: number): string {
  const digits = words.digits
  if (!digits) return String(n)
  return String(n).replace(/[0-9]/g, (d) => digits[Number(d)])
}

/**
 * Day before month, with no English ordinal ("3rd"): `PPP` and the like read
 * as "3 <month> 2026" in the language's own month name.
 */
function wordsDatePattern({ width }: { width?: string } = {}): string {
  if (width === 'full') return 'EEEE, d MMMM y'
  if (width === 'long') return 'd MMMM y'
  if (width === 'medium') return 'd MMM y'
  return 'dd/MM/y'
}

/**
 * Tibetan dates as Tibetans write them, year first and all in Tibetan
 * digits: `PPP` is "ཕྱི་ལོ་༢༠༢༦ ཟླ་༡༢ ཚེས་༦". The `o` tokens put the year and
 * day through `localize.ordinalNumber`, which writes them in Tibetan digits;
 * the short month name ("ཟླ་༡༢") already is.
 */
function tibetanDatePattern({ width }: { width?: string } = {}): string {
  const date = "'ཕྱི་ལོ་'yo MMM 'ཚེས་'do"
  return width === 'full' ? `EEEE, ${date}` : date
}

/**
 * A date-fns locale for `language` from its CLDR words: English as the frame
 * (patterns, parsing, week start), with the words swapped for the
 * language's own.
 */
function wordsLocale(language: string, words: DateWords): Locale {
  const widthOf = (width?: string) =>
    width === 'abbreviated' || width === 'short' ? 'short' : width === 'narrow' ? 'narrow' : 'long'

  return {
    ...enUS,
    code: language,
    formatDistance: (token, count, options) => {
      const unit = TOKEN_UNITS[token]
      const amount = tokenAmount(token, count)
      const comparison = options?.addSuffix ? options.comparison : undefined
      if (language === 'bo' || !words.past || !words.future || !words.duration) {
        return tibetanDistance(unit, amount, comparison)
      }
      const table =
        comparison === undefined || comparison === 0
          ? words.duration
          : comparison < 0
            ? words.past
            : words.future
      return table[unit][pluralForm(language, amount)].replace(
        '{0}',
        localDigits(words, amount),
      )
    },
    formatLong: {
      ...enUS.formatLong,
      date: language === 'bo' ? tibetanDatePattern : wordsDatePattern,
    },
    localize: {
      ...enUS.localize,
      // Only the `o` tokens reach this, and only Tibetan's patterns use them:
      // they are how its year and day get written in Tibetan digits.
      ordinalNumber: (n) => localDigits(words, Number(n)),
      month: (month, options) => words.months[widthOf(options?.width)][month],
      day: (day, options) => words.days[widthOf(options?.width)][day],
    },
  }
}

const DATE_FNS_LOCALES: Record<string, Locale> = {
  en: enUS,
  hi,
  zh: zhTW,
  'zh-hans': zhCN,
  mn,
  th,
  vi,
  bn,
}

const built = new Map<string, Locale>()

/** The date-fns locale for an interface language; English for anything unknown. */
export function dateLocaleFor(language: string | null | undefined): Locale {
  const code = (language ?? '').trim().toLowerCase()
  if (!code) return enUS
  const shipped = DATE_FNS_LOCALES[code]
  if (shipped) return shipped
  const words = DATE_WORDS[code]
  if (!words) return enUS

  let locale = built.get(code)
  if (!locale) {
    locale = wordsLocale(code, words)
    built.set(code, locale)
  }
  return locale
}
