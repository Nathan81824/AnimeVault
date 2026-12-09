
const API_BASE = 'https://date.nager.at/api/v3'

const TIMEZONE_COUNTRY_MAP = {
  'Africa/Lagos': 'NG',
  'Africa/Accra': 'GH',
  'Africa/Nairobi': 'KE',
  'Africa/Cairo': 'EG',
  'Africa/Johannesburg': 'ZA',
  'Europe/London': 'GB',
  'Europe/Paris': 'FR',
  'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Moscow': 'RU',
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Sao_Paulo': 'BR',
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Kolkata': 'IN',
  'Asia/Dubai': 'AE',
  'Asia/Shanghai': 'CN',
  'Asia/Singapore': 'SG',
  'Australia/Sydney': 'AU',
  'Pacific/Auckland': 'NZ',
}

const REQUEST_TIMEOUT = 15000

const holidayService = {
  getTimezone() {
    try {
      return (
        Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
      )
    } catch {
      return 'UTC'
    }
  },

  getLocalTime() {
    return new Date()
  },

  getLocalDateParts(date = new Date(), timezone = this.getTimezone()) {
    try {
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
        timezone,
      }
    } catch {
      return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth() + 1,
        day: date.getUTCDate(),
        timezone: 'UTC',
      }
    }
  },

  getLocalDateString(date = new Date(), timezone = this.getTimezone()) {
    const parts = this.getLocalDateParts(date, timezone)

    return [
      parts.year,
      String(parts.month).padStart(2, '0'),
      String(parts.day).padStart(2, '0'),
    ].join('-')
  },

  getCountryFromTimezone(timezone = this.getTimezone()) {
    return TIMEZONE_COUNTRY_MAP[timezone] || null
  },

  async request(endpoint) {
    const controller = new AbortController()
    const timeoutId = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT,
    )

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
        },
        signal: controller.signal,
      })

      if (response.status === 204) {
        return []
      }

      if (!response.ok) {
        throw new Error(
          `Holiday API request failed (${response.status}).`,
        )
      }

      const data = await response.json()

      if (!Array.isArray(data)) {
        throw new Error('The holiday API returned an invalid response.')
      }

      return data
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('Holiday request timed out. Please try again.')
      }

      throw error
    } finally {
      clearTimeout(timeoutId)
    }
  },

  async getAvailableCountries() {
    const countries = await this.request('/AvailableCountries')

    return countries
      .filter(
        (country) =>
          country?.countryCode && country?.name,
      )
      .sort((a, b) => a.name.localeCompare(b.name))
  },

  normalizeHoliday(holiday, countryCode = null) {
    if (!holiday?.date || !holiday?.name) return null

    const resolvedCountry =
      holiday.countryCode || countryCode || null

    return {
      id: [
        resolvedCountry || 'WORLD',
        holiday.date,
        holiday.name,
      ].join('-'),
      title: holiday.localName || holiday.name,
      name: holiday.name,
      date: holiday.date,
      countryCode: resolvedCountry,
      type: 'public-holiday',
      global:
        typeof holiday.global === 'boolean'
          ? holiday.global
          : holiday.nationalHoliday ?? null,
      nationalHoliday: holiday.nationalHoliday ?? null,
      counties: holiday.counties || null,
      subdivisionCodes: holiday.subdivisionCodes || null,
      holidayTypes: holiday.types || holiday.holidayTypes || [],
      description: holiday.name,
      source: 'Nager.Date',
    }
  },

  async getPublicHolidays(year, countryCode) {
    const selectedYear = Number(year)
    const selectedCountry = String(countryCode || '').toUpperCase()

    if (
      !Number.isInteger(selectedYear) ||
      selectedYear < 1900 ||
      selectedYear > 2200
    ) {
      throw new Error('A valid year is required.')
    }

    if (!/^[A-Z]{2}$/.test(selectedCountry)) {
      throw new Error('A valid two-letter country code is required.')
    }

    const holidays = await this.request(
      `/PublicHolidays/${selectedYear}/${selectedCountry}`,
    )

    return holidays
      .map((holiday) =>
        this.normalizeHoliday(holiday, selectedCountry),
      )
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date))
  },

  async getNextPublicHolidaysWorldwide() {
    const holidays = await this.request(
      '/NextPublicHolidaysWorldwide',
    )

    return holidays
      .map((holiday) => this.normalizeHoliday(holiday))
      .filter(Boolean)
      .sort((a, b) => a.date.localeCompare(b.date))
  },

  async getWorldwideUpcomingEvents() {
    try {
      const events = await this.getNextPublicHolidaysWorldwide()

      return {
        events,
        error: null,
        source: 'Nager.Date',
      }
    } catch (error) {
      console.error(
        '[Seasonal Holiday Service] Worldwide events failed:',
        error,
      )

      return {
        events: [],
        error: error.message || 'Unable to load worldwide holidays.',
        source: 'Nager.Date',
      }
    }
  },

  async getYearEvents(year, countryCode) {
    try {
      const holidays = await this.getPublicHolidays(
        year,
        countryCode,
      )

      return {
        events: holidays,
        error: null,
        year: Number(year),
        countryCode: String(countryCode || '').toUpperCase(),
      }
    } catch (error) {
      console.error(
        '[Seasonal Holiday Service]',
        error,
      )

      return {
        events: [],
        error: error.message || 'Unable to load holidays.',
        year: Number(year),
        countryCode: String(countryCode || '').toUpperCase(),
      }
    }
  },

  async getUpcomingEvents({
    countryCode,
    limit = 10,
    year = this.getLocalDateParts().year,
    timezone = this.getTimezone(),
  } = {}) {
    const result = await this.getYearEvents(year, countryCode)

    if (result.error) {
      return result
    }

    const today = this.getLocalDateString(new Date(), timezone)
    const safeLimit = Math.max(0, Number(limit) || 0)

    const upcoming = result.events
      .filter((event) => event.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, safeLimit)

    return {
      events: upcoming,
      error: null,
      year: Number(year),
      countryCode: String(countryCode || '').toUpperCase(),
    }
  },
}

export default holidayService
