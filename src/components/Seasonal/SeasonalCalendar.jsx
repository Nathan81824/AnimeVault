
import { useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Sparkles,
} from 'lucide-react'

import EventCard from './EventCard'

import timezoneService from '../../features/seasonal/utils/timezone'
import seasonalEventService from '../../features/seasonal/services/seasonalEventService'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

function getDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

function getLocalToday() {
  return timezoneService.getCalendarDate()
}

export default function SeasonalCalendar({
  events = [],
  onDateSelect,
  selectedDate: controlledSelectedDate,
}) {
  const today = getLocalToday()

  const [visibleMonth, setVisibleMonth] = useState(() => {
    const parts = timezoneService.getDateParts()

    return {
      year: parts.year,
      month: parts.month - 1,
    }
  })

  const [internalSelectedDate, setInternalSelectedDate] = useState(today)

  const selectedDate = controlledSelectedDate || internalSelectedDate

  const monthDetails = useMemo(
    () =>
      timezoneService.getMonthDetails(
        visibleMonth.year,
        visibleMonth.month,
      ),
    [visibleMonth],
  )

  const monthEvents = useMemo(
    () =>
      seasonalEventService.getEventsForMonth(
        events,
        visibleMonth.year,
        visibleMonth.month,
      ),
    [events, visibleMonth],
  )

  const eventDates = useMemo(
    () => new Set(monthEvents.map((event) => event.date)),
    [monthEvents],
  )

  const selectedEvents = useMemo(
    () =>
      events.filter((event) => event.date === selectedDate),
    [events, selectedDate],
  )

  const calendarDays = useMemo(() => {
    const days = []

    for (
      let index = 0;
      index < monthDetails.firstWeekday;
      index += 1
    ) {
      days.push(null)
    }

    for (
      let day = 1;
      day <= monthDetails.daysInMonth;
      day += 1
    ) {
      days.push(day)
    }

    return days
  }, [monthDetails])

  const monthLabel = new Intl.DateTimeFormat(undefined, {
    month: 'long',
    year: 'numeric',
  }).format(
    new Date(visibleMonth.year, visibleMonth.month, 1),
  )

  function changeMonth(direction) {
    setVisibleMonth((current) => {
      const date = new Date(
        current.year,
        current.month + direction,
        1,
      )

      return {
        year: date.getFullYear(),
        month: date.getMonth(),
      }
    })
  }

  function selectDate(day) {
    if (!day) return

    const nextDate = getDateKey(
      visibleMonth.year,
      visibleMonth.month,
      day,
    )

    setInternalSelectedDate(nextDate)
    onDateSelect?.(nextDate)
  }

  function goToToday() {
    const parts = timezoneService.getDateParts()

    setVisibleMonth({
      year: parts.year,
      month: parts.month - 1,
    })

    setInternalSelectedDate(today)
    onDateSelect?.(today)
  }

  return (
    <section className="w-full space-y-5">
      <div className="overflow-hidden rounded-3xl border border-orange-500/20 bg-[#100c09] shadow-[0_0_45px_rgba(249,115,22,0.06)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/5 p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
              <CalendarDays size={15} />
              Seasonal calendar
            </div>

            <h2 className="mt-2 text-2xl font-black text-white">
              {monthLabel}
            </h2>

            <p className="mt-1 text-sm text-stone-500">
              Explore important days and upcoming events.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={goToToday}
              className="rounded-xl border border-orange-500/20 px-3 py-2 text-xs font-semibold text-orange-300 transition hover:bg-orange-500/10"
            >
              Today
            </button>

            <button
              type="button"
              onClick={() => changeMonth(-1)}
              aria-label="Previous month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-stone-300 transition hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-orange-300"
            >
              <ChevronLeft size={19} />
            </button>

            <button
              type="button"
              onClick={() => changeMonth(1)}
              aria-label="Next month"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-stone-300 transition hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-orange-300"
            >
              <ChevronRight size={19} />
            </button>
          </div>
        </div>

        <div className="p-3 sm:p-5">
          <div className="grid grid-cols-7 gap-1 sm:gap-2">
            {WEEKDAYS.map((weekday) => (
              <div
                key={weekday}
                className="py-2 text-center text-[10px] font-bold uppercase tracking-wider text-stone-500 sm:text-xs"
              >
                {weekday}
              </div>
            ))}

            {calendarDays.map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    className="aspect-square"
                  />
                )
              }

              const dateKey = getDateKey(
                visibleMonth.year,
                visibleMonth.month,
                day,
              )

              const isToday = dateKey === today
              const isSelected = dateKey === selectedDate
              const hasEvent = eventDates.has(dateKey)

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => selectDate(day)}
                  aria-label={`${dateKey}${hasEvent ? ', has events' : ''}`}
                  aria-pressed={isSelected}
                  className={`
                    relative flex aspect-square flex-col
                    items-center justify-center gap-1
                    rounded-xl border text-sm font-semibold
                    transition-all duration-200
                    sm:rounded-2xl sm:text-base
                    ${
                      isSelected
                        ? 'border-orange-400 bg-orange-500 text-black shadow-[0_0_22px_rgba(249,115,22,0.25)]'
                        : isToday
                          ? 'border-orange-500/50 bg-orange-500/10 text-orange-300'
                          : 'border-transparent text-stone-300 hover:border-orange-500/30 hover:bg-orange-500/10'
                    }
                  `}
                >
                  {day}

                  {hasEvent && (
                    <span
                      className={`
                        h-1.5 w-1.5 rounded-full
                        ${
                          isSelected
                            ? 'bg-black'
                            : 'bg-orange-400 shadow-[0_0_7px_rgba(249,115,22,0.8)]'
                        }
                      `}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 border-t border-white/5 px-5 py-4 text-[11px] text-stone-500">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-400" />
            Event day
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full border border-orange-400 bg-orange-500/20" />
            Today
          </div>

          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
            Selected
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-orange-400">
              <Sparkles size={14} />
              Selected date
            </div>

            <h3 className="mt-1 text-lg font-bold text-white">
              {new Intl.DateTimeFormat(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric',
              }).format(
                new Date(`${selectedDate}T12:00:00`),
              )}
            </h3>
          </div>

          <span className="rounded-full border border-orange-500/20 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-300">
            {selectedEvents.length}{' '}
            {selectedEvents.length === 1 ? 'event' : 'events'}
          </span>
        </div>

        {selectedEvents.length > 0 ? (
          <div className="grid gap-3 md:grid-cols-2">
            {selectedEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                compact
                selected
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-5 py-8 text-center">
            <CalendarDays
              size={27}
              className="mx-auto text-stone-600"
            />

            <p className="mt-3 font-semibold text-stone-300">
              No events on this date
            </p>

            <p className="mt-1 text-sm text-stone-500">
              Select another date to explore its events.
            </p>
          </div>
        )}
      </div>
    </section>
  )
}
