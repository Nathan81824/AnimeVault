
import {
  CalendarDays,
  Clock,
  Globe2,
  Sparkles,
  Tv,
  Landmark,
  ArrowUpRight,
} from 'lucide-react'

const CATEGORY_CONFIG = {
  'public-holiday': {
    label: 'Public Holiday',
    icon: Landmark,
    color: 'text-orange-400',
    background: 'bg-orange-500/10',
    border: 'border-orange-500/20',
  },
  international: {
    label: 'International',
    icon: Globe2,
    color: 'text-amber-300',
    background: 'bg-amber-500/10',
    border: 'border-amber-500/20',
  },
  'anime-vault': {
    label: 'Anime Vault',
    icon: Tv,
    color: 'text-orange-300',
    background: 'bg-orange-600/15',
    border: 'border-orange-400/30',
  },
  seasonal: {
    label: 'Seasonal',
    icon: Sparkles,
    color: 'text-yellow-300',
    background: 'bg-yellow-500/10',
    border: 'border-yellow-500/20',
  },
}

function formatEventDate(date) {
  if (!date) return 'Date to be announced'

  const parsedDate = new Date(`${date}T00:00:00`)

  if (Number.isNaN(parsedDate.getTime())) {
    return date
  }

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(parsedDate)
}

function getDaysUntil(date) {
  if (!date) return null

  const now = new Date()
  const target = new Date(`${date}T00:00:00`)

  if (Number.isNaN(target.getTime())) return null

  now.setHours(0, 0, 0, 0)

  const difference = target.getTime() - now.getTime()

  return Math.ceil(difference / (1000 * 60 * 60 * 24))
}

export default function EventCard({
  event,
  compact = false,
  onClick,
  selected = false,
}) {
  if (!event) return null

  const category =
    CATEGORY_CONFIG[event.category] ||
    CATEGORY_CONFIG.international

  const CategoryIcon = category.icon
  const daysUntil = getDaysUntil(event.date)

  const countdown =
    daysUntil === null
      ? 'Date pending'
      : daysUntil === 0
        ? 'Today'
        : daysUntil === 1
          ? 'Tomorrow'
          : daysUntil < 0
            ? 'Past event'
            : `In ${daysUntil} days`

  return (
    <article
      onClick={onClick}
      onKeyDown={(eventKey) => {
        if (!onClick) return

        if (
          eventKey.key === 'Enter' ||
          eventKey.key === ' '
        ) {
          eventKey.preventDefault()
          onClick()
        }
      }}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      className={`
        group relative overflow-hidden rounded-2xl border
        bg-[#110d0a] p-4 transition-all duration-300
        ${category.border}
        ${onClick ? 'cursor-pointer hover:-translate-y-1 hover:border-orange-400/50 hover:bg-[#1a100a]' : ''}
        ${selected ? 'ring-2 ring-orange-500/50 border-orange-400/60' : ''}
        ${compact ? 'p-3' : 'p-5'}
      `}
    >
      <div className="absolute -right-12 -top-12 h-32 w-32 rounded-full bg-orange-500/5 blur-3xl transition-all duration-500 group-hover:bg-orange-500/15" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className={`
              flex h-11 w-11 shrink-0 items-center justify-center
              rounded-xl ${category.background} ${category.color}
            `}
          >
            <CategoryIcon size={21} />
          </div>

          <div className="min-w-0">
            <span
              className={`
                inline-flex items-center gap-1.5 rounded-full
                px-2.5 py-1 text-[10px] font-bold uppercase
                tracking-wider ${category.background} ${category.color}
              `}
            >
              <CategoryIcon size={11} />
              {category.label}
            </span>

            <h3 className="mt-2 truncate text-base font-bold text-white">
              {event.emoji && (
                <span className="mr-1.5">{event.emoji}</span>
              )}
              {event.title || event.name || 'Untitled Event'}
            </h3>
          </div>
        </div>

        {onClick && (
          <ArrowUpRight
            size={18}
            className="shrink-0 text-orange-400 opacity-50 transition-all group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
          />
        )}
      </div>

      {!compact && (
        <p className="relative z-10 mt-3 text-sm leading-6 text-stone-400">
          {event.description ||
            'An important date on the seasonal calendar.'}
        </p>
      )}

      <div className="relative z-10 mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/5 pt-3">
        <div className="flex items-center gap-2 text-xs text-stone-400">
          <CalendarDays size={14} className="text-orange-400" />
          <span>{formatEventDate(event.date)}</span>
        </div>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-orange-300">
          <Clock size={13} />
          {countdown}
        </div>
      </div>

      {event.global === true && (
        <div className="relative z-10 mt-3 flex items-center gap-1.5 text-[11px] text-emerald-400">
          <Globe2 size={12} />
          Observed nationally
        </div>
      )}

      {event.source && (
        <div className="relative z-10 mt-2 text-[10px] text-stone-600">
          Source: {event.source}
        </div>
      )}
    </article>
  )
}
