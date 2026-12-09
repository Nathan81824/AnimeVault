
const TIMEZONE_COUNTRY_MAP = {
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Nairobi': 'KE',
  'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Casablanca': 'MA',
  'Africa/Kampala': 'UG',
  'Africa/Dar_es_Salaam': 'TZ',

  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Amsterdam': 'NL',
  'Europe/Moscow': 'RU',

  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Mexico_City': 'MX',
  'America/Sao_Paulo': 'BR',

  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Kolkata': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Shanghai': 'CN',
  'Asia/Singapore': 'SG',
  'Asia/Jakarta': 'ID',
  'Asia/Manila': 'PH',

  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Pacific/Auckland': 'NZ',
}

const timezoneService = {
  getTimezone() {
    try {
      return (
        Intl.DateTimeFormat().resolvedOptions().timeZone ||
        'UTC'
      )
    } catch {
      return 'UTC'
    }
  },

  getCountryCode(timezone = this.getTimezone()) {
    return TIMEZONE_COUNTRY_MAP[timezone] || null
  },

  getCurrentDate() {
    return new Date()
  },

  getDateParts(date = new Date(), timezone = this.getTimezone()) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date)

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    )

    return {
      year: Number(values.year),
      month: Number(values.month),
      day: Number(values.day),
    }
  },

  getTimeParts(date = new Date(), timezone = this.getTimezone()) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)

    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    )

    return {
      hours: Number(values.hour),
      minutes: Number(values.minute),
      seconds: Number(values.second),
    }
  },

  formatTime(
    date = new Date(),
    timezone = this.getTimezone(),
    options = {},
  ) {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      ...options,
    }).format(date)
  },

  formatDate(
    date = new Date(),
    timezone = this.getTimezone(),
    options = {},
  ) {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      ...options,
    }).format(date)
  },

  formatShortDate(
    date = new Date(),
    timezone = this.getTimezone(),
  ) {
    return new Intl.DateTimeFormat(undefined, {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(date)
  },

  getTimezoneOffset(date = new Date(), timezone = this.getTimezone()) {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      timeZoneName: 'longOffset',
    }).formatToParts(date)

    return (
      parts.find((part) => part.type === 'timeZoneName')?.value ||
      'GMT'
    )
  },

  getTimezoneLabel(timezone = this.getTimezone()) {
    return timezone.replaceAll('_', ' ').replaceAll('/', ' / ')
  },

  getDayPeriod(date = new Date(), timezone = this.getTimezone()) {
    const hours = this.getTimeParts(date, timezone).hours

    if (hours >= 5 && hours < 12) return 'morning'
    if (hours >= 12 && hours < 17) return 'afternoon'
    if (hours >= 17 && hours < 21) return 'evening'

    return 'night'
  },

  getThemeByTime(
    date = new Date(),
    timezone = this.getTimezone(),
    settings = {},
  ) {
    const {
      darkStart = 19,
      lightStart = 7,
    } = settings

    const hours = this.getTimeParts(date, timezone).hours

    return hours >= darkStart || hours < lightStart
      ? 'dark'
      : 'light'
  },

  getGreeting(date = new Date(), timezone = this.getTimezone()) {
    const period = this.getDayPeriod(date, timezone)

    const greetings = {
      morning: 'Good morning',
      afternoon: 'Good afternoon',
      evening: 'Good evening',
      night: 'Good night',
    }

    return greetings[period]
  },

  getCalendarDate(date = new Date(), timezone = this.getTimezone()) {
    const { year, month, day } = this.getDateParts(date, timezone)

    return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  },

  getMonthDetails(year, month) {
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)

    return {
      year,
      month,
      daysInMonth: lastDay.getDate(),
      firstWeekday: firstDay.getDay(),
      monthName: new Intl.DateTimeFormat(undefined, {
        month: 'long',
      }).format(firstDay),
    }
  },

  getNextMidnight(timezone = this.getTimezone()) {
    const now = new Date()
    const current = this.getDateParts(now, timezone)

    let low = now.getTime()
    let high = low + 36 * 60 * 60 * 1000

    const isNextDay = (timestamp) => {
      const parts = this.getDateParts(
        new Date(timestamp),
        timezone,
      )

      return (
        parts.year !== current.year ||
        parts.month !== current.month ||
        parts.day !== current.day
      )
    }

    while (high - low > 1000) {
      const middle = Math.floor((low + high) / 2)

      if (isNextDay(middle)) {
        high = middle
      } else {
        low = middle
      }
    }

    return new Date(high)
  },

  getSupportedTimezones() {
    try {
      return Intl.supportedValuesOf('timeZone')
    } catch {
      return [
        'Africa/Lagos',
        'Europe/London',
        'Europe/Paris',
        'America/New_York',
        'America/Los_Angeles',
        'Asia/Tokyo',
        'Asia/Kolkata',
        'Australia/Sydney',
        'Pacific/Auckland',
        'UTC',
      ]
    }
  },
}

export default timezoneService
