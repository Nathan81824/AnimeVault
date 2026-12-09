
import holidayService from './holidayService'
import internationalEventService from './internationalEventService'

const DEFAULT_COUNTRY = 'NG'

const IMPORTANCE_RANK = {
  informational: 1,
  moderate: 2,
  major: 3,
}

const OFFICIAL_HOLIDAY_TYPES = new Set([
  'public',
  'bank',
  'authorities',
])

const INFORMATIONAL_HOLIDAY_TYPES = new Set([
  'observance',
])

const normalizeText = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()

const normalizeDate = (value) => {
  if (!value) return null

  if (typeof value === 'string') {
    const match = value.match(/^(\d{4}-\d{2}-\d{2})/)

    if (match) return match[1]
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return null

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-')
}

const normalizeImportance = (value, fallback = null) => {
  if (value === null || value === undefined || value === '') {
    return fallback
  }

  if (typeof value === 'number') {
    if (value >= 3) return 'major'
    if (value === 2) return 'moderate'
    if (value <= 1) return 'informational'
  }

  const normalized = normalizeText(value)

  if (
    [
      'major',
      'high',
      'critical',
      'national',
      'primary',
      '3',
    ].includes(normalized)
  ) {
    return 'major'
  }

  if (
    [
      'moderate',
      'medium',
      'secondary',
      '2',
    ].includes(normalized)
  ) {
    return 'moderate'
  }

  if (
    [
      'informational',
      'information',
      'info',
      'low',
      'minor',
      'calendar',
      'observance',
      '1',
    ].includes(normalized)
  ) {
    return 'informational'
  }

  return fallback
}

const normalizeHolidayTypes = (value) => {
  if (!value) return []

  const values = Array.isArray(value)
    ? value
    : [value]

  return [
    ...new Set(
      values
        .map((item) => {
          if (typeof item === 'string') {
            return item.trim()
          }

          return ''
        })
        .filter(Boolean),
    ),
  ]
}

const getImportanceRank = (importance) =>
  IMPORTANCE_RANK[importance] || 0

const seasonalEventService = {
  normalizeImportance,

  classifyImportance(event = {}) {
    const explicitImportance = normalizeImportance(
      event.importance,
      null,
    )

    if (explicitImportance) {
      return explicitImportance
    }

    const category = normalizeText(
      event.category || event.type,
    )

    const holidayTypes = normalizeHolidayTypes(
      event.holidayTypes || event.types,
    ).map(normalizeText)

    const isPublicHoliday =
      category === 'public-holiday' ||
      category === 'public_holiday'

    const hasPublicType = holidayTypes.includes('public')

    const hasOfficialType = holidayTypes.some((type) =>
      OFFICIAL_HOLIDAY_TYPES.has(type),
    )

    const hasInformationalType = holidayTypes.some((type) =>
      INFORMATIONAL_HOLIDAY_TYPES.has(type),
    )

    if (event.nationalHoliday === true) {
      return 'major'
    }

    if (isPublicHoliday && hasPublicType) {
      if (event.global === true) {
        return 'major'
      }

      if (event.global === false) {
        return 'moderate'
      }

      return 'moderate'
    }

    if (isPublicHoliday && event.global === true) {
      return 'major'
    }

    if (hasInformationalType) {
      return 'informational'
    }

    if (hasOfficialType || isPublicHoliday) {
      return 'moderate'
    }

    return 'informational'
  },

  normalizeEvent(raw = {}, source = 'Unknown') {
    if (!raw || typeof raw !== 'object') {
      return null
    }

    const title = String(
      raw.title ||
      raw.name ||
      raw.localName ||
      '',
    ).trim()

    const date = normalizeDate(
      raw.date ||
      raw.startDate,
    )

    if (!title || !date) {
      return null
    }

    const endDate = normalizeDate(
      raw.endDate || raw.date || raw.startDate,
    )

    const category = normalizeText(
      raw.category ||
      raw.type ||
      'international',
    )

    const holidayTypes = normalizeHolidayTypes(
      raw.holidayTypes || raw.types,
    )

    const event = {
      ...raw,

      id: String(
        raw.id ||
        `${source}-${date}-${title}`,
      ),

      title,
      name: raw.name || title,
      description: raw.description || '',

      date,
      startDate: date,
      endDate: endDate || date,

      category,
      type: raw.type || category,

      source: raw.source || source,

      countryCode: raw.countryCode
        ? String(raw.countryCode).toUpperCase()
        : null,

      global:
        typeof raw.global === 'boolean'
          ? raw.global
          : null,

      nationalHoliday:
        typeof raw.nationalHoliday === 'boolean'
          ? raw.nationalHoliday
          : null,

      holidayTypes,

      counties: Array.isArray(raw.counties)
        ? raw.counties
        : null,

      subdivisionCodes: Array.isArray(raw.subdivisionCodes)
        ? raw.subdivisionCodes
        : null,

      tags: Array.isArray(raw.tags)
        ? raw.tags
        : [],

      importance: normalizeImportance(
        raw.importance,
        null,
      ),
    }

    event.importance = this.classifyImportance(event)

    return event
  },

  deduplicateEvents(events = []) {
    const uniqueEvents = new Map()

    events.forEach((event) => {
      if (!event?.date || !event?.title) return

      const key = [
        event.date,
        normalizeText(event.title),
        event.countryCode || 'GLOBAL',
      ].join('|')

      const existing = uniqueEvents.get(key)

      if (!existing) {
        uniqueEvents.set(key, { ...event })
        return
      }

      const existingImportance =
        this.classifyImportance(existing)

      const incomingImportance =
        this.classifyImportance(event)

      const importance =
        getImportanceRank(incomingImportance) >
        getImportanceRank(existingImportance)
          ? incomingImportance
          : existingImportance

      const merged = {
        ...existing,
        ...event,

        id: existing.id || event.id,

        title: existing.title || event.title,

        description:
          existing.description ||
          event.description ||
          '',

        date: existing.date || event.date,

        endDate:
          existing.endDate ||
          event.endDate ||
          existing.date,

        source: [
          ...new Set([
            ...(String(existing.source || '').split(',').filter(Boolean)),
            ...(String(event.source || '').split(',').filter(Boolean)),
          ]),
        ].join(', '),

        importance,

        global:
          typeof existing.global === 'boolean'
            ? existing.global
            : event.global,

        nationalHoliday:
          existing.nationalHoliday === true ||
          event.nationalHoliday === true
            ? true
            : existing.nationalHoliday === false ||
                event.nationalHoliday === false
              ? false
              : null,

        holidayTypes: normalizeHolidayTypes([
          ...(existing.holidayTypes || []),
          ...(event.holidayTypes || []),
        ]),

        tags: normalizeHolidayTypes([
          ...(existing.tags || []),
          ...(event.tags || []),
        ]),

        counties:
          existing.counties ||
          event.counties ||
          null,

        subdivisionCodes:
          existing.subdivisionCodes ||
          event.subdivisionCodes ||
          null,

        imageUrl:
          existing.imageUrl ||
          event.imageUrl ||
          event.image_url ||
          null,

        sourceUrl:
          existing.sourceUrl ||
          event.sourceUrl ||
          event.url ||
          null,
      }

      merged.importance = this.classifyImportance(merged)

      uniqueEvents.set(key, merged)
    })

    return [...uniqueEvents.values()]
  },

  async getAllEvents(options = {}) {
    const {
      year = new Date().getFullYear(),
      countryCode = DEFAULT_COUNTRY,
    } = options

    const selectedYear = Number(year)
    const selectedCountry = String(
      countryCode || DEFAULT_COUNTRY,
    ).toUpperCase()

    if (
      !Number.isInteger(selectedYear) ||
      selectedYear < 1900 ||
      selectedYear > 2200
    ) {
      return {
        success: false,
        year: selectedYear,
        countryCode: selectedCountry,
        count: 0,
        events: [],
        errors: ['A valid year is required.'],
        sources: [],
      }
    }

    const errors = []
    const sources = []

    const [holidayResult, internationalResult] =
      await Promise.allSettled([
        holidayService.getPublicHolidays(
          selectedYear,
          selectedCountry,
        ),

        internationalEventService.getEvents(
          selectedYear,
        ),
      ])

    let holidays = []
    let internationalEvents = []

    if (holidayResult.status === 'fulfilled') {
      holidays = Array.isArray(holidayResult.value)
        ? holidayResult.value
        : []

      sources.push('Nager.Date')
    } else {
      errors.push(
        holidayResult.reason?.message ||
        'Unable to load public holidays.',
      )
    }

    if (internationalResult.status === 'fulfilled') {
      const result = internationalResult.value

      internationalEvents = Array.isArray(result)
        ? result
        : Array.isArray(result?.events)
          ? result.events
          : []

      sources.push('International Events')
    } else {
      errors.push(
        internationalResult.reason?.message ||
        'Unable to load international events.',
      )
    }

    const normalizedHolidays = holidays
      .map((holiday) =>
        this.normalizeEvent(
          {
            ...holiday,
            category: 'public-holiday',
            countryCode:
              holiday.countryCode || selectedCountry,
          },
          'Nager.Date',
        ),
      )
      .filter(Boolean)

    const normalizedInternationalEvents =
      internationalEvents
        .map((event) =>
          this.normalizeEvent(
            {
              ...event,
              category:
                event.category ||
                event.type ||
                'international',
            },
            event.source || 'International Events',
          ),
        )
        .filter(Boolean)

    const allEvents = this.deduplicateEvents([
      ...normalizedHolidays,
      ...normalizedInternationalEvents,
    ])

    const filteredEvents = allEvents
      .filter((event) => {
        if (!event.date.startsWith(String(selectedYear))) {
          return false
        }

        if (
          event.countryCode &&
          event.countryCode !== selectedCountry
        ) {
          return false
        }

        return true
      })
      .sort((a, b) => {
        const dateDifference =
          a.date.localeCompare(b.date)

        if (dateDifference !== 0) {
          return dateDifference
        }

        return (
          getImportanceRank(b.importance) -
          getImportanceRank(a.importance)
        )
      })

    return {
      success: filteredEvents.length > 0,
      year: selectedYear,
      countryCode: selectedCountry,
      count: filteredEvents.length,
      events: filteredEvents,
      errors,
      sources,
    }
  },

  getThemeId(event) {
    if (!event) return null

    const title = String(
      event.title || event.name || '',
    )
      .toLowerCase()
      .trim()

    if (!title) return null

    return title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  },

  async getEventsForDate(date, options = {}) {
    const selectedDate = normalizeDate(date)

    if (!selectedDate) return []

    const year = Number(selectedDate.slice(0, 4))

    const result = await this.getAllEvents({
      year,
      countryCode: options.countryCode || DEFAULT_COUNTRY,
    })

    if (!result.events.length) return []

    return result.events.filter((event) => {
      return (
        selectedDate >= event.date &&
        selectedDate <= (event.endDate || event.date)
      )
    })
  },

  async getEventsForMonth(
    year,
    month,
    options = {},
  ) {
    const selectedYear = Number(year)
    const selectedMonth = Number(month)

    if (
      !Number.isInteger(selectedYear) ||
      !Number.isInteger(selectedMonth) ||
      selectedMonth < 1 ||
      selectedMonth > 12
    ) {
      return []
    }

    const result = await this.getAllEvents({
      year: selectedYear,
      countryCode: options.countryCode || DEFAULT_COUNTRY,
    })

    if (!result.events.length) return []

    const monthStart = [
      selectedYear,
      String(selectedMonth).padStart(2, '0'),
      '01',
    ].join('-')

    const nextMonth =
      selectedMonth === 12
        ? `${selectedYear + 1}-01-01`
        : `${selectedYear}-${String(selectedMonth + 1).padStart(2, '0')}-01`

    const monthEnd = new Date(
      `${nextMonth}T00:00:00`,
    )

    monthEnd.setDate(monthEnd.getDate() - 1)

    const lastDay = normalizeDate(monthEnd)

    return result.events.filter((event) => {
      const eventStart = event.date
      const eventEnd = event.endDate || event.date

      return (
        eventStart <= lastDay &&
        eventEnd >= monthStart
      )
    })
  },

  async getUpcomingEvents({
    limit = 10,
    daysAhead = 365,
    countryCode = DEFAULT_COUNTRY,
    year = new Date().getFullYear(),
  } = {}) {
    const result = await this.getAllEvents({
      year,
      countryCode,
    })

    if (!result.events.length) {
      return {
        ...result,
        events: [],
        count: 0,
      }
    }

    const today = holidayService.getLocalDateString()
    const todayDate = new Date(`${today}T00:00:00`)

    const endDate = new Date(todayDate)
    endDate.setDate(
      endDate.getDate() + Math.max(0, Number(daysAhead) || 0),
    )

    const endDateString = normalizeDate(endDate)
    const safeLimit = Math.max(0, Number(limit) || 0)

    const upcoming = result.events
      .filter((event) => {
        const eventEnd = event.endDate || event.date

        return (
          eventEnd >= today &&
          event.date <= endDateString
        )
      })
      .sort((a, b) => {
        const dateDifference =
          a.date.localeCompare(b.date)

        if (dateDifference !== 0) {
          return dateDifference
        }

        return (
          getImportanceRank(b.importance) -
          getImportanceRank(a.importance)
        )
      })
      .slice(0, safeLimit)

    return {
      ...result,
      events: upcoming,
      count: upcoming.length,
    }
  },
}

export {
  normalizeImportance,
  normalizeDate,
}

export default seasonalEventService
