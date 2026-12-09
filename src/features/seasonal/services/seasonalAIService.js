
import seasonalEventService from './seasonalEventService'
import timezoneService from '../utils/timezone'

const DEFAULT_LOOK_AHEAD_MONTHS = 3

const DEFAULT_PREPARATION_DAYS = {
  'public-holiday': 14,
  international: 21,
  seasonal: 21,
  'anime-vault': 14,
  'global-celebration': 21,
  'cultural-religious': 21,
  default: 14,
}

const PREPARATION_STAGES = [
  {
    id: 'detection',
    title: 'Event detected',
    description: 'Identify the upcoming event and its date.',
    daysBefore: 30,
  },
  {
    id: 'planning',
    title: 'Theme planning',
    description: 'Plan colors, decorations, animations and page changes.',
    daysBefore: 21,
  },
  {
    id: 'asset-generation',
    title: 'Asset preparation',
    description: 'Prepare artwork, backgrounds, icons and visual assets.',
    daysBefore: 14,
  },
  {
    id: 'review',
    title: 'Review and testing',
    description: 'Check the theme and make sure everything works.',
    daysBefore: 7,
  },
  {
    id: 'activation',
    title: 'Theme activation',
    description: 'Activate the prepared seasonal experience.',
    daysBefore: 0,
  },
]

const CATEGORY_BASE_SCORES = {
  seasonal: 70,
  'global-celebration': 75,
  'cultural-religious': 60,
  'national-celebration': 55,
  international: 40,
  'public-holiday': 45,
  'anime-vault': 60,
  default: 30,
}

const DECORATION_LEVELS = {
  FULL: 'full',
  LIGHT: 'light',
  INFORMATIONAL: 'informational',
}

const DAY_MS = 86400000

const parseDate = (date) => {
  if (!date) return null

  const match = String(date).match(/^(\d{4})-(\d{2})-(\d{2})$/)

  if (match) {
    const [, year, month, day] = match
    const result = new Date(
      Number(year),
      Number(month) - 1,
      Number(day)
    )

    if (
      result.getFullYear() !== Number(year) ||
      result.getMonth() !== Number(month) - 1 ||
      result.getDate() !== Number(day)
    ) {
      return null
    }

    return result
  }

  const result = new Date(date)

  if (Number.isNaN(result.getTime())) return null

  return new Date(
    result.getFullYear(),
    result.getMonth(),
    result.getDate()
  )
}

const getDateOnly = (date) => {
  return parseDate(date) || new Date(NaN)
}

const addDays = (date, days) => {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

const getDifferenceInDays = (start, end) => {
  const first = getDateOnly(start).getTime()
  const second = getDateOnly(end).getTime()

  return Math.round((second - first) / DAY_MS)
}

const formatDate = (date) => {
  const value = new Date(date)

  const year = value.getFullYear()
  const month = String(value.getMonth() + 1).padStart(2, '0')
  const day = String(value.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

const getPreparationDays = (event) => {
  return (
    event.preparationDays ??
    DEFAULT_PREPARATION_DAYS[event.type] ??
    DEFAULT_PREPARATION_DAYS.default
  )
}

const getEventPreparationDate = (event) => {
  return addDays(
    getDateOnly(event.date),
    -getPreparationDays(event)
  )
}

const getEventEndDate = (event) => {
  return getDateOnly(event.endDate || event.date)
}

const getEventStatus = (event, now = new Date()) => {
  const eventDate = getDateOnly(event.date)
  const eventEndDate = getEventEndDate(event)
  const today = getDateOnly(now)

  const daysUntilEvent = getDifferenceInDays(today, eventDate)
  const preparationDate = getEventPreparationDate(event)
  const daysUntilPreparation = getDifferenceInDays(
    today,
    preparationDate
  )

  if (today > eventEndDate) {
    return {
      status: 'completed',
      label: 'Completed',
      daysUntilEvent,
      daysUntilPreparation,
    }
  }

  if (today >= eventDate && today <= eventEndDate) {
    return {
      status: 'active',
      label: 'Happening today',
      daysUntilEvent,
      daysUntilPreparation,
    }
  }

  if (daysUntilPreparation > 0) {
    return {
      status: 'upcoming',
      label: 'Waiting for preparation date',
      daysUntilEvent,
      daysUntilPreparation,
    }
  }

  return {
    status: 'detected',
    label: 'Ready for preparation',
    daysUntilEvent,
    daysUntilPreparation,
  }
}

const createPreparationPlan = (event, now = new Date()) => {
  const preparationDate = getEventPreparationDate(event)
  const eventDate = getDateOnly(event.date)

  const stages = PREPARATION_STAGES.map((stage) => {
    const scheduledDate = addDays(
      eventDate,
      -stage.daysBefore
    )

    return {
      ...stage,
      scheduledDate: formatDate(scheduledDate),
      status:
        getDateOnly(now) >= getDateOnly(scheduledDate)
          ? 'ready'
          : 'scheduled',
    }
  })

  return {
    id: `preparation-${event.id}`,
    eventId: event.id,
    eventTitle: event.title,
    eventType: event.type,
    eventDate: event.date,
    preparationDate: formatDate(preparationDate),
    createdAt: now.toISOString(),
    status: getEventStatus(event, now).status,
    stages,
  }
}

const getLookAheadDate = (now, months) => {
  const result = new Date(now)
  result.setMonth(result.getMonth() + months)
  return result
}

const normalizeCategory = (event) => {
  const suppliedCategory = String(
    event.category || event.eventCategory || ''
  )
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, '-')

  const type = String(event.type || '')
    .toLowerCase()
    .trim()
    .replace(/[_\s]+/g, '-')

  const knownCategories = Object.keys(CATEGORY_BASE_SCORES)

  if (knownCategories.includes(suppliedCategory)) {
    return suppliedCategory
  }

  if (knownCategories.includes(type)) {
    return type
  }

  if (
    ['religious', 'cultural', 'cultural-event'].includes(
      suppliedCategory
    )
  ) {
    return 'cultural-religious'
  }

  if (
    ['national', 'national-day', 'independence'].includes(
      suppliedCategory
    )
  ) {
    return 'national-celebration'
  }

  if (
    ['global', 'worldwide', 'major-celebration'].includes(
      suppliedCategory
    )
  ) {
    return 'global-celebration'
  }

  return 'default'
}

const getImportanceBonus = (importance) => {
  if (typeof importance === 'number') {
    return Math.max(0, Math.min(30, importance * 0.3))
  }

  const value = String(importance || '').toLowerCase()

  if (['major', 'high', 'critical'].includes(value)) return 25
  if (['moderate', 'medium'].includes(value)) return 10
  if (['minor', 'low'].includes(value)) return 0

  return 0
}

const classifyEvent = (event) => {
  const category = normalizeCategory(event)

  let score = CATEGORY_BASE_SCORES[category] ??
    CATEGORY_BASE_SCORES.default

  if (event.global === true || event.isGlobal === true) {
    score += 15
  }

  if (event.isMajor === true || event.major === true) {
    score += 20
  }

  if (event.isOfficial === true) {
    score += 5
  }

  if (event.isLocal === true || event.isRegional === true) {
    score -= 10
  }

  score += getImportanceBonus(
    event.importance ?? event.significance
  )

  if (typeof event.priority === 'number') {
    score += Math.max(-20, Math.min(20, event.priority))
  }

  score = Math.round(Math.max(0, Math.min(100, score)))

  let decorationLevel = DECORATION_LEVELS.INFORMATIONAL

  if (score >= 80) {
    decorationLevel = DECORATION_LEVELS.FULL
  } else if (score >= 55) {
    decorationLevel = DECORATION_LEVELS.LIGHT
  }

  if (event.decorationLevel) {
    const requestedLevel = String(
      event.decorationLevel
    ).toLowerCase()

    if (
      Object.values(DECORATION_LEVELS).includes(requestedLevel)
    ) {
      decorationLevel = requestedLevel
    }
  }

  if (event.decorationsEligible === false) {
    decorationLevel = DECORATION_LEVELS.INFORMATIONAL
  }

  return {
    category,
    importanceScore: score,
    importance:
      score >= 80
        ? 'major'
        : score >= 55
          ? 'moderate'
          : 'informational',
    decorationLevel,
    themeEligible:
      decorationLevel === DECORATION_LEVELS.FULL,
    decorationsEligible:
      decorationLevel !== DECORATION_LEVELS.INFORMATIONAL,
  }
}

const enrichEvent = (event) => ({
  ...event,
  ...classifyEvent(event),
})

const getEventPriority = (event) => {
  return event.importanceScore ?? 0
}

const getEventStartAndEnd = (event) => ({
  start: getDateOnly(event.date),
  end: getEventEndDate(event),
})

const isEventActive = (event, today) => {
  const { start, end } = getEventStartAndEnd(event)

  return today >= start && today <= end
}

const isEventWithinLookAhead = (event, today, lookAhead) => {
  const eventDate = getDateOnly(event.date)

  return (
    eventDate >= today &&
    eventDate <= getDateOnly(lookAhead)
  )
}

const seasonalAIService = {
  getPreparationStages() {
    return PREPARATION_STAGES
  },

  getDecorationLevels() {
    return DECORATION_LEVELS
  },

  classifyEvent(event) {
    if (!event?.date || !event?.title) {
      throw new Error('A valid event with a title and date is required.')
    }

    return enrichEvent(event)
  },

  classifyEvents(events = []) {
    return events
      .filter((event) => event?.date && event?.title)
      .map(enrichEvent)
  },

  rankEvents(events = []) {
    return this.classifyEvents(events).sort((a, b) => {
      return (
        getEventPriority(b) - getEventPriority(a) ||
        a.date.localeCompare(b.date)
      )
    })
  },

  getBestThemeEvent(
    events = [],
    {
      now = new Date(),
      lookAheadDays = 45,
      countryCode = null,
    } = {}
  ) {
    const today = getDateOnly(now)
    const lookAhead = addDays(today, lookAheadDays)

    const candidates = this.classifyEvents(events)
      .filter((event) => {
        if (!event.themeEligible) return false

        const eventDate = getDateOnly(event.date)

        if (Number.isNaN(eventDate.getTime())) return false

        const eventEndDate = getEventEndDate(event)

        if (today > eventEndDate) return false

        if (eventDate > lookAhead) return false

        if (
          countryCode &&
          event.countryCode &&
          event.global !== true &&
          event.countryCode !== countryCode
        ) {
          return false
        }

        return true
      })
      .sort((a, b) => {
        const aActive = isEventActive(a, today)
        const bActive = isEventActive(b, today)

        if (aActive !== bActive) {
          return aActive ? -1 : 1
        }

        return (
          getEventPriority(b) - getEventPriority(a) ||
          a.date.localeCompare(b.date)
        )
      })

    return candidates[0] || null
  },

  getDecorationEvents(
    events = [],
    {
      now = new Date(),
      lookAheadDays = 45,
      countryCode = null,
    } = {}
  ) {
    const today = getDateOnly(now)
    const lookAhead = addDays(today, lookAheadDays)

    return this.classifyEvents(events)
      .filter((event) => {
        if (
          event.decorationLevel ===
          DECORATION_LEVELS.INFORMATIONAL
        ) {
          return false
        }

        const eventDate = getDateOnly(event.date)
        const eventEndDate = getEventEndDate(event)

        if (today > eventEndDate) return false
        if (eventDate > lookAhead) return false

        if (
          countryCode &&
          event.countryCode &&
          event.global !== true &&
          event.countryCode !== countryCode
        ) {
          return false
        }

        return true
      })
      .sort((a, b) => {
        const aActive = isEventActive(a, today)
        const bActive = isEventActive(b, today)

        if (aActive !== bActive) {
          return aActive ? -1 : 1
        }

        return (
          getEventPriority(b) - getEventPriority(a) ||
          a.date.localeCompare(b.date)
        )
      })
  },

  getPreparationDate(event) {
    return formatDate(getEventPreparationDate(event))
  },

  getEventStatus(event, now = new Date()) {
    return getEventStatus(event, now)
  },

  createPreparationPlan(event, now = new Date()) {
    if (!event?.id || !event?.date || !event?.title) {
      throw new Error(
        'A valid event with an id, title and date is required.'
      )
    }

    return createPreparationPlan(enrichEvent(event), now)
  },

  getEventsToPrepare(
    events = [],
    {
      now = new Date(),
      lookAheadMonths = DEFAULT_LOOK_AHEAD_MONTHS,
    } = {}
  ) {
    const today = getDateOnly(now)
    const lookAhead = getLookAheadDate(now, lookAheadMonths)

    return this.classifyEvents(events)
      .filter((event) => {
        if (!event?.date || !event?.id) return false
        if (!event.decorationsEligible) return false

        const eventDate = getDateOnly(event.date)
        const preparationDate = getEventPreparationDate(event)

        return (
          eventDate >= today &&
          eventDate <= getDateOnly(lookAhead) &&
          preparationDate <= today
        )
      })
      .map((event) => ({
        ...event,
        preparation: createPreparationPlan(event, now),
        preparationStatus: getEventStatus(event, now),
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
  },

  getUpcomingPreparationEvents(
    events = [],
    {
      now = new Date(),
      lookAheadMonths = DEFAULT_LOOK_AHEAD_MONTHS,
    } = {}
  ) {
    const today = getDateOnly(now)
    const lookAhead = getLookAheadDate(now, lookAheadMonths)

    return this.classifyEvents(events)
      .filter((event) => {
        if (!event?.date || !event?.id) return false
        if (!event.decorationsEligible) return false

        return isEventWithinLookAhead(event, today, lookAhead)
      })
      .map((event) => {
        const preparationDate = getEventPreparationDate(event)

        return {
          ...event,
          preparationDate: formatDate(preparationDate),
          preparationStatus: getEventStatus(event, now),
          daysUntilPreparation: getDifferenceInDays(
            today,
            preparationDate
          ),
          daysUntilEvent: getDifferenceInDays(
            today,
            getDateOnly(event.date)
          ),
        }
      })
      .sort((a, b) => a.date.localeCompare(b.date))
  },

  async scanForUpcomingEvents({
    year,
    countryCode = 'NG',
    customEvents = [],
    lookAheadMonths = DEFAULT_LOOK_AHEAD_MONTHS,
    now = new Date(),
  } = {}) {
    const currentYear = year || now.getFullYear()

    const years = [
      currentYear,
      currentYear + 1,
    ]

    const results = await Promise.all(
      years.map((eventYear) =>
        seasonalEventService.getAllEvents({
          year: eventYear,
          countryCode,
          customEvents,
        })
      )
    )

    const allEvents = results.flatMap(
      (result) => result.events || []
    )

    const uniqueEvents = [
      ...new Map(
        allEvents
          .filter((event) => event?.id && event?.date)
          .map((event) => [
            `${event.date}-${String(event.title || '').toLowerCase().trim()}`,
            event,
          ])
      ).values(),
    ]

    const classifiedEvents = this.classifyEvents(uniqueEvents)

    const upcoming = this.getUpcomingPreparationEvents(
      classifiedEvents,
      {
        now,
        lookAheadMonths,
      }
    )

    const toPrepare = upcoming.filter(
      (event) => event.preparationStatus.status === 'detected'
    )

    const themeEvent = this.getBestThemeEvent(
      classifiedEvents,
      {
        now,
        countryCode,
      }
    )

    return {
      scannedAt: now.toISOString(),
      countryCode,
      timezone: timezoneService.getTimezone(),
      lookAheadMonths,
      totalEventsFound: uniqueEvents.length,
      totalUpcomingEvents: upcoming.length,
      totalEventsToPrepare: toPrepare.length,
      totalFullThemeEvents: classifiedEvents.filter(
        (event) => event.decorationLevel === DECORATION_LEVELS.FULL
      ).length,
      totalLightDecorationEvents: classifiedEvents.filter(
        (event) => event.decorationLevel === DECORATION_LEVELS.LIGHT
      ).length,
      totalInformationalEvents: classifiedEvents.filter(
        (event) =>
          event.decorationLevel === DECORATION_LEVELS.INFORMATIONAL
      ).length,
      themeEvent,
      upcomingEvents: upcoming,
      eventsToPrepare: toPrepare,
      allEvents: classifiedEvents,
    }
  },

  getPreparationSummary(events = [], now = new Date()) {
    const summary = {
      total: events.length,
      upcoming: 0,
      detected: 0,
      active: 0,
      completed: 0,
    }

    events.forEach((event) => {
      const status = getEventStatus(event, now).status

      if (summary[status] !== undefined) {
        summary[status] += 1
      }
    })

    return summary
  },
}

export default seasonalAIService
