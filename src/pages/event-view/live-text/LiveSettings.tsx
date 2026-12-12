import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import { READING_THEMES, type ReadingTheme } from './reading-prefs'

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

/** The live text's settings: its theme, and the languages it is read in. */
export default function LiveSettings({
  theme,
  onThemeChange,
  language,
  languages,
  onLanguageChange,
  translation,
  translations,
  onTranslationChange,
}: {
  theme: ReadingTheme
  onThemeChange: (theme: ReadingTheme) => void
  /** The page's language, which also says how the text is spelled. */
  language: string
  languages: Choice[]
  onLanguageChange: (language: string) => void
  translation: string
  translations: Choice[]
  onTranslationChange: (translation: string) => void
}) {
  const { t } = useTranslation()

  return (
    <div className="px-5 pb-4">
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
      <Row label={t('eventView.liveText.transliteration')}>
        <Picker
          label={t('eventView.liveText.transliteration')}
          value={language}
          options={languages}
          onChange={onLanguageChange}
        />
      </Row>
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
