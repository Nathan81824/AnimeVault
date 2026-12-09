
import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CalendarDays,
  Clock3,
  RefreshCw,
  Sparkles,
  Globe2,
  AlertCircle,
  BrainCircuit,
  CalendarClock,
  CheckCircle2,
  WandSparkles,
  Rocket,
  ChevronDown,
  ChevronUp,
  Sun,
} from 'lucide-react'

import Clock3D from './Clock3D'
import TimezonePanel from './TimezonePanel'
import SeasonalCalendar from './SeasonalCalendar'
import EventCard from './EventCard'

import holidayService from '../../features/seasonal/services/holidayService'
import seasonalEventService from '../../features/seasonal/services/seasonalEventService'
import seasonalAIService from '../../features/seasonal/services/seasonalAIService'
import seasonalThemeManager from '../../features/seasonal/services/seasonalThemeManager'
import timezoneService from '../../features/seasonal/utils/timezone'
import seasonalMusicService from '../../features/music/services/seasonalMusicService'
import musicProviderService from '../../features/music/services/musicProviderService'
import seasonDetector from '../../features/music/utils/seasonDetector'

const COUNTRY_NAMES = {
  NG: 'Nigeria',
  GH: 'Ghana',
  KE: 'Kenya',
  EG: 'Egypt',
  ZA: 'South Africa',
  GB: 'United Kingdom',
  FR: 'France',
  DE: 'Germany',
  ES: 'Spain',
  IT: 'Italy',
  NL: 'Netherlands',
  RU: 'Russia',
  US: 'United States',
  CA: 'Canada',
  MX: 'Mexico',
  BR: 'Brazil',
  JP: 'Japan',
  KR: 'South Korea',
  IN: 'India',
  AE: 'United Arab Emirates',
  CN: 'China',
  SG: 'Singapore',
  ID: 'Indonesia',
  PH: 'Philippines',
  AU: 'Australia',
  NZ: 'New Zealand',
}

const PREPARATION_DAYS = 45

const THEME = {
  background: 'var(--theme-background, #090014)',
  surface: 'var(--theme-surface, #15100c)',
  elevated: 'var(--theme-surface-elevated, #21170f)',
  primary: 'var(--theme-primary, #f97316)',
  secondary: 'var(--theme-secondary, #ea580c)',
  accent: 'var(--theme-accent, #fb923c)',
  text: 'var(--theme-text, #ffffff)',
  muted: 'var(--theme-text-muted, #a8a29e)',
  border: 'var(--theme-border, rgba(255,255,255,0.1))',
  glow: 'var(--theme-glow, rgba(249,115,22,0.2))',
}

function getInitialCountry() {
  return holidayService.getCountryFromTimezone() || 'NG'
}

function getDaysUntilDate(date, today) {
  if (!date || !today) return null

  const eventTime = Date.parse(`${date}T00:00:00Z`)
  const todayTime = Date.parse(`${today}T00:00:00Z`)

  if (
    Number.isNaN(eventTime) ||
    Number.isNaN(todayTime)
  ) {
    return null
  }

  return Math.round(
    (eventTime - todayTime) / (1000 * 60 * 60 * 24),
  )
}

function mergeEvents(...eventGroups) {
  const uniqueEvents = new Map()

  eventGroups.flat().forEach((event) => {
    if (!event?.date || !event?.title) return

    const title = String(event.title)
      .toLowerCase()
      .trim()
      .replace(/\s+/g, ' ')

    const key = `${event.date}|${title}`

    if (!uniqueEvents.has(key)) {
      uniqueEvents.set(key, event)
      return
    }

    const existing = uniqueEvents.get(key)

    uniqueEvents.set(key, {
      ...existing,
      ...event,
      id: existing.id || event.id,
      global:
        existing.global === true || event.global === true
          ? true
          : existing.global === false && event.global === false
            ? false
            : null,
      nationalHoliday:
        existing.nationalHoliday === true ||
        event.nationalHoliday === true
          ? true
          : existing.nationalHoliday === false &&
              event.nationalHoliday === false
            ? false
            : null,
      holidayTypes: [
        ...new Set([
          ...(existing.holidayTypes || []),
          ...(event.holidayTypes || []),
        ]),
      ],
      counties: [
        ...new Set([
          ...(existing.counties || []),
          ...(event.counties || []),
        ]),
      ],
      subdivisionCodes: [
        ...new Set([
          ...(existing.subdivisionCodes || []),
          ...(event.subdivisionCodes || []),
        ]),
      ],
    })
  })

  return Array.from(uniqueEvents.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  )
}

function PreparationCard({ event }) {
  const [expanded, setExpanded] = useState(false)

  const preparation = event.preparation
  const status = event.preparationStatus
  const stages = preparation?.stages || []

  const completedStages = stages.filter(
    (stage) => stage.status === 'ready',
  ).length

  const statusLabel =
    status?.status === 'detected'
      ? 'Preparation detected'
      : status?.status === 'active'
        ? 'Event is active'
        : 'Upcoming event'

  return (
    <article
      className="overflow-hidden rounded-2xl border transition"
      style={{
        backgroundColor: THEME.surface,
        borderColor: THEME.border,
        color: THEME.text,
      }}
    >
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
              style={{
                backgroundColor:
                  'var(--theme-primary-bg, rgba(249,115,22,0.15))',
                color: THEME.primary,
              }}
            >
              <Sparkles size={21} />
            </div>

            <div className="min-w-0">
              <h3 className="truncate font-black">
                {event.title}
              </h3>

              <p
                className="mt-1 text-xs"
                style={{ color: THEME.primary }}
              >
                {event.date}
              </p>
            </div>
          </div>

          <span
            className="rounded-full border px-3 py-1 text-[10px] font-bold"
            style={{
              borderColor: THEME.border,
              backgroundColor:
                'var(--theme-primary-bg, rgba(249,115,22,0.1))',
              color: THEME.primary,
            }}
          >
            {statusLabel}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3">
          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: THEME.background }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: THEME.muted }}
            >
              Preparation date
            </p>

            <p className="mt-1 text-sm font-bold">
              {preparation?.preparationDate ||
                event.preparationDate ||
                'Not scheduled'}
            </p>
          </div>

          <div
            className="rounded-xl p-3"
            style={{ backgroundColor: THEME.background }}
          >
            <p
              className="text-[10px] font-bold uppercase tracking-wider"
              style={{ color: THEME.muted }}
            >
              Days remaining
            </p>

            <p
              className="mt-1 text-sm font-bold"
              style={{ color: THEME.primary }}
            >
              {status?.daysUntilEvent === 0
                ? 'Today'
                : `${status?.daysUntilEvent ?? event.daysUntilEvent ?? 0} days`}
            </p>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span
              className="font-semibold"
              style={{ color: THEME.muted }}
            >
              Preparation stages
            </span>

            <span
              className="font-bold"
              style={{ color: THEME.primary }}
            >
              {completedStages}/{stages.length}
            </span>
          </div>

          <div
            className="h-2 overflow-hidden rounded-full"
            style={{ backgroundColor: THEME.border }}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${
                  stages.length
                    ? (completedStages / stages.length) * 100
                    : 0
                }%`,
                backgroundColor: THEME.primary,
              }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((value) => !value)}
          className="mt-4 flex w-full items-center justify-between rounded-xl border px-4 py-3 text-xs font-bold transition"
          style={{
            borderColor: THEME.border,
            color: THEME.primary,
          }}
          aria-expanded={expanded}
        >
          {expanded ? 'Hide preparation plan' : 'View preparation plan'}

          {expanded ? (
            <ChevronUp size={16} />
          ) : (
            <ChevronDown size={16} />
          )}
        </button>

        {expanded && (
          <div className="mt-4 space-y-3">
            {stages.length > 0 ? (
              stages.map((stage, index) => (
                <div
                  key={stage.id || index}
                  className="flex items-start gap-3"
                >
                  <div
                    className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                    style={{
                      backgroundColor:
                        stage.status === 'ready'
                          ? THEME.primary
                          : THEME.background,
                      color:
                        stage.status === 'ready'
                          ? THEME.background
                          : THEME.muted,
                    }}
                  >
                    {stage.status === 'ready' ? (
                      <CheckCircle2 size={15} />
                    ) : (
                      <span className="text-[10px] font-black">
                        {index + 1}
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-bold">
                        {stage.title}
                      </p>

                      <span
                        className="text-[10px] font-semibold"
                        style={{ color: THEME.primary }}
                      >
                        {stage.scheduledDate}
                      </span>
                    </div>

                    <p
                      className="mt-1 text-xs leading-5"
                      style={{ color: THEME.muted }}
                    >
                      {stage.description}
                    </p>

                    <p
                      className="mt-1 text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: THEME.muted }}
                    >
                      {stage.status === 'ready'
                        ? 'Date reached'
                        : 'Scheduled'}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p
                className="text-xs"
                style={{ color: THEME.muted }}
              >
                No preparation stages are available yet.
              </p>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

function SectionHeading({
  icon: Icon,
  eyebrow,
  title,
  description,
}) {
  return (
    <div>
      <div
        className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
        style={{ color: THEME.primary }}
      >
        <Icon size={15} />
        {eyebrow}
      </div>

      <h2 className="mt-2 text-2xl font-black">
        {title}
      </h2>

      {description && (
        <p
          className="mt-1 text-sm"
          style={{ color: THEME.muted }}
        >
          {description}
        </p>
      )}
    </div>
  )
}

function MapPinIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" />
      <circle cx="12" cy="10" r="2.5" />
    </svg>
  )
}

export default function SeasonalClock() {
  const [now, setNow] = useState(() => new Date())
  const [countryCode, setCountryCode] = useState(getInitialCountry)
  const [countries, setCountries] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [countryLoading, setCountryLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedDate, setSelectedDate] = useState(() =>
    timezoneService.getCalendarDate(),
  )
  const [refreshKey, setRefreshKey] = useState(0)
  const [musicEnabled, setMusicEnabled] = useState(false)
  const [musicLoading, setMusicLoading] = useState(false)
  const [musicError, setMusicError] = useState('')
  const [seasonalTracks, setSeasonalTracks] = useState([])
  const [currentTrack, setCurrentTrack] = useState(null)

  const timezone = timezoneService.getTimezone()

  const currentYear = Number(
    timezoneService.getDateParts(now, timezone).year,
  )

  const today = timezoneService.getCalendarDate(now, timezone)

  const surfaceStyle = {
    backgroundColor: THEME.surface,
    borderColor: THEME.border,
    color: THEME.text,
  }

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date())
    }, 1000)

    return () => window.clearInterval(interval)
  }, [])

  useEffect(() => {
    let active = true

    async function loadCountries() {
      setCountryLoading(true)

      try {
        const result = await holidayService.getAvailableCountries()

        if (!active) return

        setCountries(
          [...(Array.isArray(result) ? result : [])].sort(
            (a, b) =>
              String(a.name || '').localeCompare(
                String(b.name || ''),
              ),
          ),
        )
      } catch (error) {
        console.error(
          '[Seasonal Clock] Country loading failed:',
          error,
        )
      } finally {
        if (active) {
          setCountryLoading(false)
        }
      }
    }

    loadCountries()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    async function loadEvents() {
      setLoading(true)
      setError(null)

      try {
        const years = [
          currentYear - 1,
          currentYear,
          currentYear + 1,
        ]

        const [countryResults, worldwideResult] = await Promise.all([
          Promise.all(
            years.map((year) =>
              seasonalEventService.getAllEvents({
                year,
                countryCode,
              }),
            ),
          ),
          holidayService.getWorldwideUpcomingEvents(),
        ])

        if (!active) return

        const countryEvents = countryResults.flatMap(
          (result) => result?.events || [],
        )

        const worldwideEvents = worldwideResult?.events || []

        const combinedEvents = mergeEvents(
          countryEvents,
          worldwideEvents,
        )

        setEvents(combinedEvents)

        const hasCountryError = countryResults.some(
          (result) => result?.error,
        )

        if (hasCountryError && worldwideResult?.error) {
          setError(
            'Some event sources could not be reached. Please check your connection and try again.',
          )
        } else if (hasCountryError) {
          setError(
            'Some country-specific public holidays could not be loaded. Worldwide upcoming events may still appear.',
          )
        } else if (worldwideResult?.error) {
          setError(
            'Worldwide upcoming holidays could not be loaded. Country-specific events are still available.',
          )
        }
      } catch (error) {
        console.error(
          '[Seasonal Clock] Event loading failed:',
          error,
        )

        if (active) {
          setError(
            'Unable to load events. Please check your connection and try again.',
          )
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadEvents()

    return () => {
      active = false
    }
  }, [countryCode, currentYear, refreshKey])

  const upcomingEvents = useMemo(
    () =>
      seasonalEventService.getUpcomingEvents(
        events,
        6,
        today,
      ),
    [events, today],
  )

  const todayEvents = useMemo(
    () =>
      seasonalEventService.getEventsForDate(
        events,
        today,
      ),
    [events, today],
  )

  const selectedDateEvents = useMemo(
    () =>
      seasonalEventService.getEventsForDate(
        events,
        selectedDate,
      ),
    [events, selectedDate],
  )

  const preparationEvents = useMemo(() => {
    const eventsWithPreparationWindow = events.map((event) => ({
      ...event,
      preparationDays:
        event.preparationDays ?? PREPARATION_DAYS,
    }))

    return seasonalAIService.getUpcomingPreparationEvents(
      eventsWithPreparationWindow,
      {
        now,
        lookAheadMonths: 3,
      },
    )
  }, [events, now])

  const eventsToPrepare = useMemo(
    () =>
      preparationEvents.filter(
        (event) =>
          event.preparationStatus?.status === 'detected',
      ),
    [preparationEvents],
  )

  const activeThemeEvent = useMemo(() => {
    return (
      events
        .map((event) => {
          const importance =
            seasonalEventService.classifyImportance(event)

          return {
            ...event,
            importance,
            daysUntilEvent: getDaysUntilDate(
              event.date,
              today,
            ),
          }
        })
        .filter(
          (event) =>
            event.importance !== 'informational' &&
            event.daysUntilEvent !== null &&
            event.daysUntilEvent >= 0 &&
            event.daysUntilEvent <= PREPARATION_DAYS,
        )
        .sort((a, b) => {
          const importanceRank = {
            major: 0,
            moderate: 1,
            informational: 2,
          }

          const importanceDifference =
            importanceRank[a.importance] -
            importanceRank[b.importance]

          if (importanceDifference !== 0) {
            return importanceDifference
          }

          return a.daysUntilEvent - b.daysUntilEvent
        })[0] || null
    )
  }, [events, today])

  useEffect(() => {
    if (loading) return

    let active = true

    async function applySeasonalTheme() {
      try {
        const seasonId = activeThemeEvent
          ? seasonalEventService.getThemeId(activeThemeEvent)
          : null

        await seasonalThemeManager.applyAutomaticTheme({
          activeSeason: activeThemeEvent,
          seasonId,
        })

        if (!active) return

        console.info(
          '[Seasonal Clock] Theme selection:',
          activeThemeEvent?.title || 'default',
          activeThemeEvent?.importance || 'none',
          seasonId || '',
        )
      } catch (error) {
        if (!active) return

        console.error(
          '[Seasonal Clock] Theme application failed:',
          error,
        )
      }
    }

    applySeasonalTheme()

    return () => {
      active = false
    }
  }, [activeThemeEvent, loading])

  const currentTime = timezoneService.formatTime(
    now,
    timezone,
    {
      hour12: true,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    },
  )

  const currentDate = timezoneService.formatDate(
    now,
    timezone,
  )

  const countryName =
    countries.find(
      (country) => country.countryCode === countryCode,
    )?.name ||
    COUNTRY_NAMES[countryCode] ||
    countryCode

  async function toggleSeasonalMusic() {
    setMusicError('')

    if (musicEnabled) {
      musicProviderService.pauseMusic()
      setMusicEnabled(false)
      return
    }

    setMusicLoading(true)

    try {
      let tracks = seasonalTracks
      const detectedSeason = seasonDetector.detectSeason(new Date())

      if (!tracks.length) {
        const result = await seasonalMusicService.fetchSeasonalMusic(new Date())
        tracks = Array.isArray(result?.tracks) ? result.tracks : []
        setSeasonalTracks(tracks)
      }

      if (!tracks.length) {
        throw new Error(`No playable ${detectedSeason} music previews were found.`)
      }

      const playableTrack = tracks.find((track) => track?.previewUrl)

      if (!playableTrack) {
        throw new Error('The seasonal music provider returned no playable previews.')
      }

      await musicProviderService.playTrack(playableTrack)
      setCurrentTrack(playableTrack)
      setMusicEnabled(true)
    } catch (musicPlaybackError) {
      setMusicError(
        musicPlaybackError?.message || 'Unable to start seasonal music.',
      )
    } finally {
      setMusicLoading(false)
    }
  }

  function refreshEvents() {
    setRefreshKey((current) => current + 1)
  }

  function goHome() {
    window.location.hash = '#/'
  }

  return (
    <main
      className="relative min-h-screen overflow-hidden transition-colors duration-500"
      style={{
        backgroundColor: THEME.background,
        color: THEME.text,
      }}
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className="absolute -left-40 top-20 h-96 w-96 rounded-full blur-[130px]"
          style={{ backgroundColor: THEME.glow }}
        />

        <div
          className="absolute -right-40 top-[45%] h-96 w-96 rounded-full blur-[130px]"
          style={{
            backgroundColor:
              'var(--theme-primary-bg, rgba(249,115,22,0.08))',
          }}
        />
      </div>

      <div className="relative z-10 mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-10">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goHome}
              aria-label="Return to Anime Vault"
              className="flex h-11 w-11 items-center justify-center rounded-xl border transition"
              style={{
                borderColor: THEME.border,
                backgroundColor: THEME.surface,
                color: THEME.text,
              }}
            >
              <ArrowLeft size={19} />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <div
                  className="flex h-8 w-8 items-center justify-center rounded-lg"
                  style={{
                    backgroundColor: THEME.primary,
                    color: THEME.background,
                  }}
                >
                  <Clock3 size={18} />
                </div>

                <span className="text-lg font-black tracking-tight">
                  ANIME VAULT
                  <span
                    className="ml-1"
                    style={{ color: THEME.primary }}
                  >
                    CLOCK
                  </span>
                </span>
              </div>

              <p
                className="mt-1 text-xs"
                style={{ color: THEME.muted }}
              >
                Time, seasons, and important days
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
              style={{
                borderColor: THEME.border,
                backgroundColor: THEME.surface,
                color: THEME.primary,
              }}
            >
              <Sparkles size={15} />
              Global seasonal theme
            </div>

            <button
              type="button"
              onClick={toggleSeasonalMusic}
              disabled={musicLoading}
              aria-pressed={musicEnabled}
              aria-label={musicEnabled ? 'Pause seasonal music' : 'Play seasonal music'}
              title={`Clock-detected ${seasonDetector.detectSeason(now)} music`}
              className="flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-bold transition hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
              style={{
                borderColor: THEME.border,
                backgroundColor: musicEnabled ? THEME.primary : THEME.surface,
                color: musicEnabled ? THEME.background : THEME.primary,
              }}
            >
              <Sun size={16} className={musicLoading ? 'animate-spin' : ''} />
              {musicLoading
                ? 'Loading music…'
                : musicEnabled
                  ? 'Pause seasonal music'
                  : 'Play seasonal music'}
            </button>
          </div>
        </header>

        {(currentTrack || musicError) && (
          <div
            className="mb-6 rounded-xl border px-4 py-3 text-xs"
            style={{
              borderColor: THEME.border,
              backgroundColor: THEME.surface,
              color: musicError ? '#f87171' : THEME.muted,
            }}
          >
            {musicError ? (
              musicError
            ) : (
              <span>
                {musicEnabled ? 'Now playing' : 'Paused'}: {currentTrack?.title}
                {currentTrack?.artist ? ` — ${currentTrack.artist}` : ''}
              </span>
            )}
          </div>
        )}

        <section className="mb-8 grid gap-6 lg:grid-cols-[1fr_0.9fr] lg:items-center">
          <div>
            <div
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.18em]"
              style={{
                borderColor: THEME.border,
                backgroundColor: THEME.surface,
                color: THEME.primary,
              }}
            >
              <Sparkles size={13} />
              Seasonal system
            </div>

            <h1 className="mt-5 text-4xl font-black leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              Every moment
              <br />
              has its{' '}
              <span style={{ color: THEME.primary }}>
                season.
              </span>
            </h1>

            <p
              className="mt-4 max-w-xl text-sm leading-7 sm:text-base"
              style={{ color: THEME.muted }}
            >
              Discover the time around you, explore important
              dates, and see what's happening throughout the
              year.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div
                className="rounded-xl border px-4 py-3"
                style={surfaceStyle}
              >
                <div
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: THEME.muted }}
                >
                  Your local time
                </div>

                <div
                  className="mt-1 text-xl font-black tabular-nums"
                  style={{ color: THEME.primary }}
                >
                  {currentTime}
                </div>
              </div>

              <div
                className="rounded-xl border px-4 py-3"
                style={surfaceStyle}
              >
                <div
                  className="text-[10px] font-bold uppercase tracking-widest"
                  style={{ color: THEME.muted }}
                >
                  Your date
                </div>

                <div className="mt-1 text-sm font-bold">
                  {currentDate}
                </div>
              </div>
            </div>
          </div>

          <div className="relative">
            <Clock3D />
          </div>
        </section>

        <section className="mb-8">
          <TimezonePanel />
        </section>

        <section
          className="mb-8 rounded-3xl border p-5 sm:p-6"
          style={surfaceStyle}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
                style={{ color: THEME.primary }}
              >
                <Globe2 size={15} />
                Regional events
              </div>

              <h2 className="mt-2 text-xl font-black">
                Choose your country
              </h2>

              <p
                className="mt-1 text-sm"
                style={{ color: THEME.muted }}
              >
                Public holidays are fetched for this country,
                alongside upcoming worldwide public holidays.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={countryCode}
                onChange={(event) =>
                  setCountryCode(event.target.value)
                }
                disabled={countryLoading}
                aria-label="Select country for public holidays"
                className="min-w-[190px] rounded-xl border px-4 py-3 text-sm font-semibold outline-none"
                style={{
                  borderColor: THEME.border,
                  backgroundColor: THEME.elevated,
                  color: THEME.text,
                }}
              >
                {countries.length > 0 ? (
                  countries.map((country) => (
                    <option
                      key={country.countryCode}
                      value={country.countryCode}
                    >
                      {country.name}
                    </option>
                  ))
                ) : (
                  <option value={countryCode}>
                    {countryName}
                  </option>
                )}
              </select>

              <button
                type="button"
                onClick={refreshEvents}
                disabled={loading}
                aria-label="Refresh events"
                className="flex h-12 w-12 items-center justify-center rounded-xl border transition disabled:opacity-50"
                style={{
                  borderColor: THEME.border,
                  backgroundColor: THEME.surface,
                  color: THEME.primary,
                }}
              >
                <RefreshCw
                  size={17}
                  className={loading ? 'animate-spin' : ''}
                />
              </button>
            </div>
          </div>

          <div
            className="mt-4 flex flex-wrap items-center gap-2 text-xs"
            style={{ color: THEME.muted }}
          >
            <MapPinIcon />
            <span>
              Showing public holidays for {countryName} and
              upcoming worldwide holidays
            </span>
          </div>
        </section>

        {error && (
          <div
            className="mb-6 flex items-start gap-3 rounded-2xl border p-4 text-sm"
            style={{
              borderColor: THEME.border,
              backgroundColor: THEME.surface,
              color: THEME.primary,
            }}
          >
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <p>{error}</p>
          </div>
        )}

        <section className="mb-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <SectionHeading
              icon={CalendarDays}
              eyebrow="Explore the year"
              title="Seasonal calendar"
              description="Select a date to see what's happening."
            />

            {loading && (
              <div
                className="flex items-center gap-2 text-xs font-semibold"
                style={{ color: THEME.primary }}
              >
                <RefreshCw size={14} className="animate-spin" />
                Loading events...
              </div>
            )}
          </div>

          <SeasonalCalendar
            events={events}
            selectedDate={selectedDate}
            onDateSelect={setSelectedDate}
          />

          {selectedDateEvents.length > 0 && (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {selectedDateEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  compact
                />
              ))}
            </div>
          )}
        </section>

        <section className="mb-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <SectionHeading
              icon={Sparkles}
              eyebrow="Coming up"
              title="Upcoming important days"
              description="The next events in your calendar."
            />

            <span
              className="rounded-full border px-3 py-1.5 text-xs font-bold"
              style={{
                borderColor: THEME.border,
                backgroundColor: THEME.surface,
                color: THEME.primary,
              }}
            >
              {events.length} events loaded
            </span>
          </div>

          {upcomingEvents.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {upcomingEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  onClick={() => setSelectedDate(event.date)}
                />
              ))}
            </div>
          ) : (
            <div
              className="rounded-2xl border p-8 text-center"
              style={surfaceStyle}
            >
              <CalendarDays
                size={28}
                className="mx-auto"
                style={{ color: THEME.primary }}
              />

              <p className="mt-3 font-semibold">
                {loading
                  ? 'Loading upcoming events...'
                  : 'No upcoming events found'}
              </p>

              <p
                className="mt-1 text-sm"
                style={{ color: THEME.muted }}
              >
                Try refreshing the event list.
              </p>
            </div>
          )}
        </section>

        <section className="mb-10">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <SectionHeading
              icon={BrainCircuit}
              eyebrow="Early detection system"
              title="Seasonal preparation centre"
              description="Anime Vault looks ahead to upcoming events and prepares a schedule for future seasonal experiences."
            />

            <span
              className="rounded-full border px-3 py-1.5 text-xs font-bold"
              style={{
                borderColor: THEME.border,
                backgroundColor: THEME.surface,
                color: THEME.primary,
              }}
            >
              45-day early detection
            </span>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            <div
              className="rounded-2xl border p-4"
              style={surfaceStyle}
            >
              <div
                className="flex items-center gap-2"
                style={{ color: THEME.primary }}
              >
                <CalendarClock size={17} />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Events scanned
                </span>
              </div>

              <p className="mt-3 text-3xl font-black">
                {preparationEvents.length}
              </p>

              <p
                className="mt-1 text-xs"
                style={{ color: THEME.muted }}
              >
                Events in the next three months
              </p>
            </div>

            <div
              className="rounded-2xl border p-4"
              style={surfaceStyle}
            >
              <div
                className="flex items-center gap-2"
                style={{ color: THEME.primary }}
              >
                <WandSparkles size={17} />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Detected for preparation
                </span>
              </div>

              <p className="mt-3 text-3xl font-black">
                {eventsToPrepare.length}
              </p>

              <p
                className="mt-1 text-xs"
                style={{ color: THEME.muted }}
              >
                Events whose preparation window has started
              </p>
            </div>

            <div
              className="rounded-2xl border p-4"
              style={surfaceStyle}
            >
              <div
                className="flex items-center gap-2"
                style={{ color: THEME.primary }}
              >
                <Rocket size={17} />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Preparation window
                </span>
              </div>

              <p className="mt-3 text-3xl font-black">
                45{' '}
                <span
                  className="text-base"
                  style={{ color: THEME.primary }}
                >
                  days
                </span>
              </p>

              <p
                className="mt-1 text-xs"
                style={{ color: THEME.muted }}
              >
                Time reserved before an event
              </p>
            </div>
          </div>

          {eventsToPrepare.length > 0 ? (
            <>
              <div
                className="mb-4 flex items-center gap-2 text-sm font-bold"
                style={{ color: THEME.primary }}
              >
                <Sparkles size={17} />
                Events ready for preparation
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                {eventsToPrepare.map((event) => (
                  <PreparationCard
                    key={event.id}
                    event={event}
                  />
                ))}
              </div>
            </>
          ) : (
            <div
              className="rounded-2xl border p-8 text-center"
              style={surfaceStyle}
            >
              <BrainCircuit
                size={30}
                className="mx-auto"
                style={{ color: THEME.primary }}
              />

              <h3 className="mt-3 font-bold">
                No events need preparation yet
              </h3>

              <p
                className="mx-auto mt-2 max-w-lg text-sm leading-6"
                style={{ color: THEME.muted }}
              >
                The system is checking events up to three months
                ahead. When an event enters its 45-day preparation
                window, it will appear here.
              </p>
            </div>
          )}

          <div
            className="mt-5 rounded-2xl border p-4"
            style={surfaceStyle}
          >
            <div className="flex items-start gap-3">
              <div
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                style={{
                  backgroundColor:
                    'var(--theme-primary-bg, rgba(249,115,22,0.15))',
                  color: THEME.primary,
                }}
              >
                <BrainCircuit size={20} />
              </div>

              <div>
                <h3 className="font-bold">
                  AI preparation status
                </h3>

                <p
                  className="mt-1 text-sm leading-6"
                  style={{ color: THEME.muted }}
                >
                  The preparation planner creates event schedules
                  and preparation stages. Actual AI-generated
                  decorations, artwork and automatic website
                  changes require the connected AI backend.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          className="mb-8 rounded-3xl border p-5 sm:p-6"
          style={surfaceStyle}
        >
          <div
            className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest"
            style={{ color: THEME.primary }}
          >
            <Sun size={15} />
            Today's events
          </div>

          <h2 className="mt-2 text-xl font-black">
            What's happening today?
          </h2>

          {todayEvents.length > 0 ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {todayEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  compact
                />
              ))}
            </div>
          ) : (
            <p
              className="mt-3 text-sm"
              style={{ color: THEME.muted }}
            >
              No special events are listed for today.
            </p>
          )}
        </section>

        <footer
          className="border-t py-6 text-center"
          style={{ borderColor: THEME.border }}
        >
          <div className="flex items-center justify-center gap-2 text-sm font-bold">
            <span style={{ color: THEME.primary }}>
              ANIME VAULT
            </span>

            <span style={{ color: THEME.muted }}>
              Seasonal System
            </span>
          </div>

          <p
            className="mt-2 text-xs"
            style={{ color: THEME.muted }}
          >
            Local time detection · Public holidays · Seasonal calendar · Early preparation
          </p>

          <p
            className="mt-1 text-[10px]"
            style={{ color: THEME.muted }}
          >
            Public holiday data provided by Nager.Date.
          </p>
        </footer>
      </div>
    </main>
  )
}
