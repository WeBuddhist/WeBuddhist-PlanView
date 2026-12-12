import { useTranslation } from 'react-i18next'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/atom/select'
import { transliterationLabel } from '@/lib/transliteration-label'
import { transliterationKey, type Transliteration } from '@/lib/transliterations'

interface TransliterationSelectProps {
  /** Labels by value of what the page can show by itself. */
  own: Record<string, string>
  /** The library's, offered after those. */
  options: Transliteration[]
  value: string
  onChange: (value: string) => void
}

/** Picks the script a text is read in. */
const TransliterationSelect = ({
  own,
  options,
  value,
  onChange,
}: TransliterationSelectProps) => {
  const { t } = useTranslation()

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
            {transliterationLabel(option, options, t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

export default TransliterationSelect
