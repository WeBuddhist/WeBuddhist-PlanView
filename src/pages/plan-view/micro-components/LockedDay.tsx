import { format } from 'date-fns'
import { LockIcon } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useDateLocale } from '@/i18n/use-date-locale'
import type { DayLock } from '@/lib/day-lock'

/** Shown in place of a day's tasks when the API refused it as locked. */
export function LockedDayState({ lock }: { lock: DayLock }) {
  const { t } = useTranslation()
  const dateLocale = useDateLocale()

  return (
    <div
      role="status"
      className="flex flex-col items-center gap-2 w-full justify-center py-10 text-center"
    >
      <span className="mb-2 flex size-12 items-center justify-center rounded-full bg-[#F2F0EB] text-[#3D3D3A]">
        <LockIcon className="size-5" aria-hidden="true" />
      </span>
      <h2 className="font-serif text-2xl tracking-[-0.02em] text-[#1a1a1a]">
        {t('planDayView.dayLocked')}
      </h2>
      <p className="max-w-sm text-sm leading-relaxed text-[#707070]">
        {lock.lockMode === 'LOCKED_UNTIL' && lock.unlocksAt
          ? t('planDayView.dayOpensOn', {
              date: format(lock.unlocksAt, 'EEEE, MMMM d, p', { locale: dateLocale }),
            })
          : t('planDayView.dayLockedBody')}
      </p>
    </div>
  )
}
