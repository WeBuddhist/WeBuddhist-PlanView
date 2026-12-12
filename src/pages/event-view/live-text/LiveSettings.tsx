import { useId, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { READING_THEMES, TEXT_SIZE_LABELS, type ReadingTheme } from './reading-prefs'

export interface Choice {
  value: string
  label: string
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center justify-between gap-4 border-b border-[#ECECEC] py-2 last:border-0">
      <span className="text-[15px] text-[#3D3D3A]">{label}</span>
      {children}
    </div>
  )
}

function Picker({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Choice[]
  onChange: (value: string) => void
}) {
  return (
    <select
      value={value}
      aria-label={label}
      disabled={options.length < 2}
      onChange={(event) => onChange(event.target.value)}
      className="h-10 max-w-[60%] rounded-lg border border-[#d9d4cf] bg-white px-2 text-sm text-[#222222] disabled:opacity-60"
    >
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

/**
 * The live text's settings: online or in person, its theme, its size, and
 * the languages it is read in.
 *
 * The language spells the text out too, unless the library has
 * transliterations of it: then those are a choice of their own, and the
 * language only sets the page's.
 */
export default function LiveSettings({
  switcher,
  theme,
  onThemeChange,
  textSize,
  onTextSizeChange,
  language,
  languages,
  onLanguageChange,
  transliteration,
  transliterations,
  onTransliterationChange,
  translation,
  translations,
  onTranslationChange,
}: {
  /** The choice between online and in person; none when the event has one. */
  switcher: ReactNode
  theme: ReadingTheme
  onThemeChange: (theme: ReadingTheme) => void
  /** An index into `TEXT_SIZES`. */
  textSize: number
  onTextSizeChange: (textSize: number) => void
  /** The page's language, which also says how the text is spelled. */
  language: string
  languages: Choice[]
  onLanguageChange: (language: string) => void
  /** The library's transliteration picked, by key, or the original. */
  transliteration: string
  /** The library's transliterations of the text; none when it has none. */
  transliterations?: Choice[]
  onTransliterationChange: (transliteration: string) => void
  translation: string
  translations: Choice[]
  onTranslationChange: (translation: string) => void
}) {
  const { t } = useTranslation()
  const textSizeLabel = useId()

  return (
    <div className="px-5 pb-4">
      {switcher && (
        <div className="flex justify-center border-b border-[#ECECEC] pb-4 pt-2">{switcher}</div>
      )}
      <Row label={t('eventView.liveText.theme')}>
        <div role="group" className="flex rounded-full bg-[#f3f1ee] p-1">
          {READING_THEMES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={option === theme}
              onClick={() => onThemeChange(option)}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm',
                option === theme ? 'bg-[#a9683f] font-semibold text-white' : 'text-[#222222]',
              )}
            >
              {t(`eventView.liveText.themes.${option}`)}
            </button>
          ))}
        </div>
      </Row>
      {/* Six steps don't fit beside the label on a phone: they go under it. */}
      <div className="flex flex-col gap-2 border-b border-[#ECECEC] py-3">
        <span id={textSizeLabel} className="text-[15px] text-[#3D3D3A]">
          {t('eventView.liveText.textSize')}
        </span>
        <div
          role="radiogroup"
          aria-labelledby={textSizeLabel}
          className="flex rounded-full bg-[#f3f1ee] p-1"
        >
          {TEXT_SIZE_LABELS.map((label, index) => (
            <button
              key={label}
              type="button"
              role="radio"
              aria-checked={index === textSize}
              onClick={() => onTextSizeChange(index)}
              className={cn(
                'min-w-0 flex-1 whitespace-nowrap rounded-full px-1 py-1.5 text-sm',
                index === textSize ? 'bg-[#a9683f] font-semibold text-white' : 'text-[#222222]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      {transliterations ? (
        <>
          <Row label={t('eventView.liveText.language')}>
            <Picker
              label={t('eventView.liveText.language')}
              value={language}
              options={languages}
              onChange={onLanguageChange}
            />
          </Row>
          <Row label={t('eventView.liveText.transliteration')}>
            <Picker
              label={t('eventView.liveText.transliteration')}
              value={transliteration}
              options={transliterations}
              onChange={onTransliterationChange}
            />
          </Row>
        </>
      ) : (
        <Row label={t('eventView.liveText.transliteration')}>
          <Picker
            label={t('eventView.liveText.transliteration')}
            value={language}
            options={languages}
            onChange={onLanguageChange}
          />
        </Row>
      )}
      <Row label={t('eventView.liveText.translation')}>
        <Picker
          label={t('eventView.liveText.translation')}
          value={translation}
          options={translations}
          onChange={onTranslationChange}
        />
      </Row>
    </div>
  )
}
