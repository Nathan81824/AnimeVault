
import { useEffect, useState } from 'react'
import {
  Globe2,
  Clock3,
  MapPin,
  Sun,
  Moon,
  Sunrise,
  Sunset,
  RefreshCw,
  CalendarDays,
} from 'lucide-react'
import timezoneService from '../../features/seasonal/utils/timezone'

const COUNTRY_NAMES = {
  NG: 'Nigeria',
  GH: 'Ghana',
  KE: 'Kenya',
  EG: 'Egypt',
  ZA: 'South Africa',
  MA: 'Morocco',
  UG: 'Uganda',
  TZ: 'Tanzania',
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

function getPeriodIcon(period) {
  if (period === 'morning') return Sunrise
  if (period === 'afternoon') return Sun
  if (period === 'evening') return Sunset

  return Moon
}

export default function TimezonePanel() {
  const [now, setNow] = useState(() => new Date())
  const [refreshing, setRefreshing] = useState(false)

  const timezone = timezoneService.getTimezone()
  const countryCode = timezoneService.getCountryCode(timezone)
  const countryName = countryCode
    ? COUNTRY_NAMES[countryCode] || countryCode
    : 'Country not identified'

  const timeParts = timezoneService.getTimeParts(now, timezone)
  const period = timezoneService.getDayPeriod(now, timezone)
  const PeriodIcon = getPeriodIcon(period)

  const theme = timezoneService.getThemeByTime(now, timezone)

  const localTime = timezoneService.formatTime(now, timezone, {
    hour12: true,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })

  const localDate = timezoneService.formatDate(now, timezone)

  const offset = timezoneService.getTimezoneOffset(now, timezone)

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date())
    }, 1000)

    return () => clearInterval(interval)
  }, [])

  function refreshTime() {
    setRefreshing(true)
    setNow(new Date())

    window.setTimeout(() => {
      setRefreshing(false)
    }, 500)
  }

  return (
    <section className="relative overflow-hidden rounded-3xl border border-orange-500/20 bg-[#100c09] p-5 shadow-[0_0_35px_rgba(249,115,22,0.06)] sm:p-6">
      <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-orange-500/10 blur-3xl" />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-orange-400">
            <Globe2 size={15} />
            Local timezone
          </div>

          <h2 className="mt-2 text-xl font-black text-white">
            Your world, your time
          </h2>
        </div>

        <button
          type="button"
          onClick={refreshTime}
          aria-label="Refresh local time"
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 text-stone-400 transition hover:border-orange-500/40 hover:bg-orange-500/10 hover:text-orange-300"
        >
          <RefreshCw
            size={17}
            className={refreshing ? 'animate-spin' : ''}
          />
        </button>
      </div>

      <div className="relative z-10 mt-6 grid gap-4 lg:grid-cols-[1.2fr_0.8fr]">
        <div className="rounded-2xl border border-orange-500/20 bg-gradient-to-br from-orange-500/10 to-transparent p-5">
          <div className="flex items-center gap-2 text-sm text-stone-400">
            <PeriodIcon size={17} className="text-orange-400" />
            <span className="capitalize">{period}</span>
            <span className="text-stone-600">•</span>
            <span>{theme === 'dark' ? 'Dark mode hours' : 'Light mode hours'}</span>
          </div>

          <div className="mt-3 flex items-end gap-2">
            <span className="text-4xl font-black tabular-nums tracking-tight text-white sm:text-5xl">
              {localTime}
            </span>
          </div>

          <div className="mt-3 flex items-center gap-2 text-sm text-stone-400">
            <CalendarDays size={15} className="text-orange-400" />
            {localDate}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
            <MapPin size={17} className="text-orange-400" />

            <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Country
            </p>

            <p className="mt-1 text-sm font-bold text-white">
              {countryName}
            </p>
          </div>

          <div className="rounded-2xl border border-white/5 bg-white/[0.03] p-4">
            <Clock3 size={17} className="text-orange-400" />

            <p className="mt-3 text-[10px] font-bold uppercase tracking-wider text-stone-500">
              UTC offset
            </p>

            <p className="mt-1 text-sm font-bold text-white">
              {offset}
            </p>
          </div>

          <div className="col-span-2 rounded-2xl border border-white/5 bg-white/[0.03] p-4">
            <p className="text-[10px] font-bold uppercase tracking-wider text-stone-500">
              Detected timezone
            </p>

            <p className="mt-1 break-all text-sm font-semibold text-orange-200">
              {timezone}
            </p>
          </div>
        </div>
      </div>

      <div className="relative z-10 mt-4 flex items-center gap-2 rounded-xl border border-white/5 bg-white/[0.02] px-4 py-3 text-xs text-stone-500">
        <Globe2 size={14} className="shrink-0 text-orange-400" />
        <span>
          Time is detected from this device. No GPS permission is required.
        </span>
      </div>
    </section>
  )
}
