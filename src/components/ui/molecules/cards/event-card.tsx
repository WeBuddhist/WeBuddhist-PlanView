import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Calendar, CalendarDays, Clock } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../../atom/card'
import { contentLanguageFontClass } from '../ContentLanguageSelect'
import type { EventCardView } from '@/lib/event-utils'

interface EventCardProps {
  card: EventCardView
}

/** An event: its image, name, days and hours, and the space hosting it.
 * The whole card opens the event. */
const EventCard = ({ card }: EventCardProps) => {
  const { t } = useTranslation()
  const fontClass = contentLanguageFontClass(card.titleLanguage)
  return (
    <Link to={card.href} className="group block h-full rounded-xl focus-visible:outline-2">
      <Card className="h-full gap-0 py-0 transition-shadow group-hover:shadow-md">
        <CardHeader className="relative overflow-hidden p-0">
          {card.imageUrl ? (
            <img
              className="h-48 w-full object-cover transition-transform duration-300 group-hover:scale-105"
              src={card.imageUrl}
              alt=""
              loading="lazy"
            />
          ) : (
            // No image of its own or its series': the same frame, so a row
            // of cards keeps one height.
            <div className="flex h-48 w-full items-center justify-center bg-linear-to-br from-[#f6dcc4] to-[#efe6da] text-[#a9683f]">
              <CalendarDays className="size-10" aria-hidden="true" />
            </div>
          )}
          {card.isLive && (
            <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-rose-600 px-2.5 py-1 text-xs font-semibold tracking-wide text-white uppercase shadow-sm">
              <span className="relative flex size-1.5" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex size-1.5 rounded-full bg-white" />
              </span>
              {t('homepage.live')}
            </span>
          )}
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-3 p-4">
          <CardTitle
            lang={card.titleLanguage}
            className={`line-clamp-2 text-lg ${fontClass} ${card.titleLanguage === 'bo' ? 'text-2xl' : ''}`}
          >
            {card.title}
          </CardTitle>

          <div className="flex flex-col gap-1 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
              {card.date}
            </span>
            {card.time && (
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
                {card.time}
              </span>
            )}
          </div>

          {card.space && (
            <div className="mt-auto flex items-center gap-2 border-t pt-3 text-sm text-[#3D3D3A]">
              {card.space.avatarUrl && (
                <img
                  src={card.space.avatarUrl}
                  alt=""
                  className="size-6 shrink-0 rounded-full object-cover"
                  loading="lazy"
                />
              )}
              <span className="truncate">{card.space.name}</span>
            </div>
          )}
        </CardContent>
      </Card>
    </Link>
  )
}

export default EventCard
