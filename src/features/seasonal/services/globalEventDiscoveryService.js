
const DEFAULT_TIMEOUT = 12000
const DEFAULT_LOOKAHEAD_DAYS = 120
const DEFAULT_MAX_EVENTS = 250
const MAX_LOOKAHEAD_DAYS = 366

const DEFAULT_PROVIDER_URL =
  import.meta.env.VITE_GLOBAL_EVENTS_API_URL || ''

const CATEGORY_ALIASES = {
  global: 'global-celebration',
  celebration: 'global-celebration',
  'global celebration': 'global-celebration',
  international: 'international',
  cultural: 'cultural',
  religious: 'religious',
  national: 'public-holiday',
  holiday: 'public-holiday',
  'public holiday': 'public-holiday',
  seasonal: 'seasonal',
  'anime vault': 'anime-vault',
  'anime-vault': 'anime-vault',
}

const IMPORTANCE_RANK = {
  major: 3,
  moderate: 2,
  informational: 1,
}

function safeString(value, fallback = '') {
  if (typeof value !== 'string') return fallback
  return value.trim() || fallback
}

function normalizeDate(value) {
  if (!value) return null

  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null

    return value.toISOString().slice(0, 10)
  }

  if (typeof value !== 'string') return null

  const trimmed = value.trim()

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(`${trimmed}T00:00:00Z`)

    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === trimmed
      ? trimmed
      : null
  }

  const parsed = new Date(trimmed)

  if (Number.isNaN(parsed.getTime())) return null

  return parsed.toISOString().slice(0, 10)
}

function normalizeCategory(value) {
  const category = safeString(value, 'international')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .trim()

  return CATEGORY_ALIASES[category] ||
    category.replace(/\s+/g, '-')
}

function normalizeImportance(value, fallback = 'informational') {
  if (typeof value === 'number') {
    if (value >= 8) return 'major'
    if (value >= 5) return 'moderate'

    return 'informational'
  }

  const importance = safeString(value).toLowerCase()

  if (
    ['major', 'high', 'critical', 'national'].includes(importance)
  ) {
    return 'major'
  }

  if (['moderate', 'medium'].includes(importance)) {
    return 'moderate'
  }

  if (
    ['informational', 'low', 'minor', 'optional'].includes(importance)
  ) {
    return 'informational'
  }

  return fallback
}

function getProviderImportance(raw, category) {
  const supplied =
    raw.importance ??
    raw.significance ??
    raw.priority ??
    raw.impact

  if (supplied !== undefined && supplied !== null && supplied !== '') {
    return normalizeImportance(supplied)
  }

  const nationalHoliday =
    raw.nationalHoliday === true ||
    raw.national_holiday === true ||
    raw.isNationalHoliday === true

  const holidayTypes = Array.isArray(raw.holidayTypes)
    ? raw.holidayTypes.map((type) =>
        String(type).toLowerCase().replace(/[_\s]+/g, '-'),
      )
    : Array.isArray(raw.holiday_types)
      ? raw.holiday_types.map((type) =>
          String(type).toLowerCase().replace(/[_\s]+/g, '-'),
        )
      : []

  if (
    category === 'public-holiday' &&
    nationalHoliday
  ) {
    return 'major'
  }

  if (
    category === 'public-holiday' &&
    holidayTypes.includes('public')
  ) {
    return 'moderate'
  }

  return 'informational'
}

function normalizeEvent(raw, sourceName = 'provider') {
  if (!raw || typeof raw !== 'object') return null

  const title = safeString(
    raw.title || raw.name || raw.localName || raw.summary,
  )

  const date = normalizeDate(
    raw.date || raw.startDate || raw.start || raw.datetime,
  )

  if (!title || !date) return null

  const endDate = normalizeDate(raw.endDate || raw.end)

  const countryCode = safeString(
    raw.countryCode || raw.country_code || raw.country,
  ).toUpperCase() || null

  const category = normalizeCategory(
    raw.category || raw.type || raw.kind,
  )

  const global =
    raw.global === true ||
    raw.isGlobal === true ||
    raw.is_global === true ||
    ['global-celebration', 'international'].includes(category)

  const tags = Array.isArray(raw.tags)
    ? raw.tags
        .filter((tag) => typeof tag === 'string')
        .slice(0, 20)
    : []

  return {
    id: safeString(raw.id) ||
      `${date}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title,
    name: title,
    date,
    startDate: date,
    endDate: endDate && endDate >= date ? endDate : date,
    category,
    type: category,
    importance: getProviderImportance(raw, category),
    countryCode,
    global,
    description: safeString(raw.description),
    source: safeString(raw.source, sourceName),
    sourceUrl: safeString(raw.sourceUrl || raw.url),
    imageUrl: safeString(raw.imageUrl || raw.image),
    tags,
  }
}

function addDays(dateString, days) {
  const date = new Date(`${dateString}T00:00:00Z`)

  date.setUTCDate(date.getUTCDate() + days)

  return date.toISOString().slice(0, 10)
}

function getDateRange(options = {}) {
  const lookaheadDays = Math.min(
    MAX_LOOKAHEAD_DAYS,
    Math.max(
      1,
      Number(options.lookaheadDays) || DEFAULT_LOOKAHEAD_DAYS,
    ),
  )

  const explicitYear = Number(options.year)

  const validYear =
    Number.isInteger(explicitYear) &&
    explicitYear >= 1970 &&
    explicitYear <= 9999

  const from = normalizeDate(options.from) ||
    (validYear
      ? `${explicitYear}-01-01`
      : new Date().toISOString().slice(0, 10))

  const to = normalizeDate(options.to) ||
    (validYear && !options.from
      ? `${explicitYear}-12-31`
      : addDays(from, lookaheadDays))

  if (!from || !to || to < from) {
    throw new Error('Invalid event date range.')
  }

  const days =
    (Date.parse(`${to}T00:00:00Z`) -
      Date.parse(`${from}T00:00:00Z`)) /
    86400000

  if (days > MAX_LOOKAHEAD_DAYS) {
    throw new Error('Event date range cannot exceed 366 days.')
  }

  return { from, to }
}

function unwrapProviderResponse(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.events)) return payload.events
  if (Array.isArray(payload?.data)) return payload.data
  if (Array.isArray(payload?.results)) return payload.results
  if (Array.isArray(payload?.holidays)) return payload.holidays

  return []
}

function eventIdentity(event) {
  return [
    event.date,
    event.title.toLowerCase().replace(/\s+/g, ' ').trim(),
    event.countryCode || 'GLOBAL',
  ].join('|')
}

function deduplicateEvents(events) {
  const map = new Map()

  for (const event of events) {
    const key = eventIdentity(event)
    const existing = map.get(key)

    if (!existing) {
      map.set(key, {
        ...event,
        sources: [event.source],
      })

      continue
    }

    existing.sources = [
      ...new Set([...existing.sources, event.source]),
    ]

    if (
      (IMPORTANCE_RANK[event.importance] || 1) >
      (IMPORTANCE_RANK[existing.importance] || 1)
    ) {
      existing.importance = event.importance
    }

    if (!existing.description && event.description) {
      existing.description = event.description
    }

    if (!existing.imageUrl && event.imageUrl) {
      existing.imageUrl = event.imageUrl
    }

    if (!existing.sourceUrl && event.sourceUrl) {
      existing.sourceUrl = event.sourceUrl
    }

    existing.global = existing.global || event.global
  }

  return [...map.values()]
}

function filterEventsByRange(events, from, to, countryCode) {
  const country = safeString(countryCode).toUpperCase()

  return events.filter((event) => {
    const eventEnd = event.endDate || event.date

    if (eventEnd < from || event.date > to) {
      return false
    }

    if (!country) return true

    return event.global || event.countryCode === country
  })
}

function buildProviderUrl(providerUrl, from, to, countryCode) {
  const url = new URL(providerUrl)

  url.searchParams.set('from', from)
  url.searchParams.set('to', to)

  if (countryCode) {
    url.searchParams.set('countryCode', countryCode)
  }

  return url.toString()
}

async function fetchWithTimeout(url, timeout, signal) {
  const controller = new AbortController()

  const timeoutId = setTimeout(
    () => controller.abort(),
    timeout,
  )

  const abortHandler = () => controller.abort()

  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', abortHandler, {
        once: true,
      })
    }
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
      },
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(
        `Event provider returned ${response.status}`,
      )
    }

    return await response.json()
  } finally {
    clearTimeout(timeoutId)

    if (signal) {
      signal.removeEventListener('abort', abortHandler)
    }
  }
}

async function fetchProviderEvents(options) {
  const providerUrl = safeString(
    options.providerUrl,
    DEFAULT_PROVIDER_URL,
  )

  if (!providerUrl) {
    return {
      events: [],
      error: 'No global event provider URL configured.',
    }
  }

  let url

  try {
    url = buildProviderUrl(
      providerUrl,
      options.from,
      options.to,
      options.countryCode,
    )
  } catch {
    return {
      events: [],
      error: 'Invalid global event provider URL.',
    }
  }

  try {
    const payload = await fetchWithTimeout(
      url,
      options.timeout,
      options.signal,
    )

    const events = unwrapProviderResponse(payload)
      .map((event) =>
        normalizeEvent(event, 'global-provider'),
      )
      .filter(Boolean)

    return {
      events,
      error: null,
    }
  } catch (error) {
    return {
      events: [],
      error: error?.name === 'AbortError'
        ? options.signal?.aborted
          ? 'Global event request was cancelled.'
          : 'Global event request timed out.'
        : error?.message || 'Global event provider failed.',
    }
  }
}

async function discoverEvents(options = {}) {
  const range = getDateRange(options)

  const maxEvents = Math.max(
    1,
    Math.min(
      DEFAULT_MAX_EVENTS,
      Number(options.maxEvents) || DEFAULT_MAX_EVENTS,
    ),
  )

  const countryCode = safeString(
    options.countryCode,
  ).toUpperCase() || null

  const timeout = Math.max(
    1000,
    Number(options.timeout) || DEFAULT_TIMEOUT,
  )

  const providerResult = options.includeGlobal === false
    ? {
        events: [],
        error: null,
      }
    : await fetchProviderEvents({
        ...range,
        countryCode,
        providerUrl: options.providerUrl,
        timeout,
        signal: options.signal,
      })

  if (options.signal?.aborted) {
    return {
      success: false,
      range,
      countryCode,
      count: 0,
      events: [],
      error: 'Global event discovery was cancelled.',
      source: 'Global Event Discovery',
    }
  }

  const additionalEvents = Array.isArray(
    options.additionalEvents,
  )
    ? options.additionalEvents
        .map((event) =>
          normalizeEvent(event, 'additional'),
        )
        .filter(Boolean)
    : []

  const events = deduplicateEvents([
    ...providerResult.events,
    ...additionalEvents,
  ])

  const filtered = filterEventsByRange(
    events,
    range.from,
    range.to,
    countryCode,
  )

  filtered.sort((a, b) => {
    if (a.date !== b.date) {
      return a.date.localeCompare(b.date)
    }

    return (
      (IMPORTANCE_RANK[b.importance] || 1) -
      (IMPORTANCE_RANK[a.importance] || 1)
    )
  })

  return {
    success: !providerResult.error,
    range,
    countryCode,
    count: Math.min(filtered.length, maxEvents),
    events: filtered.slice(0, maxEvents),
    error: providerResult.error,
    source: 'Global Event Discovery',
  }
}

function toSeasonalEventShape(event) {
  return {
    ...event,
    id: event.id,
    title: event.title,
    name: event.title,
    date: event.date,
    category: event.category,
    type: event.category,
    importance: event.importance,
  }
}

const globalEventDiscoveryService = {
  discoverEvents,
  normalizeEvent,
  normalizeDate,
  normalizeCategory,
  normalizeImportance,
  deduplicateEvents,
  filterEventsByRange,
  getDateRange,
  toSeasonalEventShape,
}

export {
  discoverEvents,
  normalizeEvent,
  normalizeDate,
  normalizeCategory,
  normalizeImportance,
  deduplicateEvents,
  filterEventsByRange,
  getDateRange,
  toSeasonalEventShape,
}

export default globalEventDiscoveryService
