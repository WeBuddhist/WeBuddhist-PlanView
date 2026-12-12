import { MapPin, MonitorPlay } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'
import type { Attendance } from './attendance'

const CHOICES = {
  online: { icon: MonitorPlay, label: 'eventView.format.online' },
  'in-person': { icon: MapPin, label: 'eventView.format.offline' },
} as const

/** Online or in person. It takes the live text's colours when it is in it. */
export default function AttendanceSwitch({
  options,
  value,
  onChange,
}: {
  options: Attendance[]
  value: Attendance
  onChange: (value: Attendance) => void
}) {
  const { t } = useTranslation()

  return (
    <div
      role="group"
      aria-label={t('eventView.format.hybrid')}
      className="inline-flex max-w-full rounded-full bg-[var(--lt-lens,#f3f1ee)] p-1 text-sm"
    >
      {options.map((option) => {
        const { icon: Icon, label } = CHOICES[option]
        const on = option === value
        return (
          <button
            key={option}
            type="button"
            aria-pressed={on}
            onClick={() => !on && onChange(option)}
            className={cn(
              'flex h-8 min-w-0 items-center gap-1.5 rounded-full px-4 transition-colors',
              on
                ? 'bg-[#a9683f] font-semibold text-white'
                : 'text-[var(--lt-ink,#222222)] opacity-80 hover:opacity-100',
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            <span className="truncate">{t(label)}</span>
          </button>
        )
      })}
    </div>
  )
}
