import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/atom/select'
import { nativeLanguageName } from '@/i18n/language-names'
import { transliterationKey, type Transliteration } from '@/lib/transliterations'

interface TransliterationSelectProps {
  /** Labels by value of what the page can show by itself. */
  own: Record<string, string>
  /** The library's, offered after those. */
  options: Transliteration[]
  value: string
  onChange: (value: string) => void
}

/** Named by the readers it is for, as the library names no transliteration. */
const nameOf = ({ phonetics_for, source, script }: Transliteration): string =>
  phonetics_for?.trim()
    ? nativeLanguageName(phonetics_for.trim())
    : source || script

/** Picks the script a text is read in. */
const TransliterationSelect = ({
  own,
  options,
  value,
  onChange,
}: TransliterationSelectProps) => {
  const { t } = useTranslation()

  const labelOf = (option: Transliteration): string => {
    const name = nameOf(option)
    const shared = options.filter((other) => nameOf(other) === name).length > 1
    return [
      name,
      shared && option.source !== name ? option.source : null,
      option.stale ? t('transliteration.stale') : null,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="min-w-32" aria-label={t('transliteration.label')}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {Object.entries(own).map(([key, label]) => (
          <SelectItem key={key} value={key}>
            {label}
          </SelectItem>
        ))}
        {options.map((option) => (
          <SelectItem key={option.id} value={transliterationKey(option)}>
            {labelOf(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default TransliterationSelect
