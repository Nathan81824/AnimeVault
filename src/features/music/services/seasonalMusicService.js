
import musicProviderService from './musicProviderService'

const SEASONAL_MUSIC = {
  winter: {
    keywords: ['winter', 'snow', 'christmas', 'cozy'],
    query: 'winter instrumental music',
  },
  spring: {
    keywords: ['spring', 'bloom', 'cherry blossom', 'nature'],
    query: 'spring instrumental music',
  },
  summer: {
    keywords: ['summer', 'beach', 'sunshine', 'vacation'],
    query: 'summer instrumental music',
  },
  autumn: {
    keywords: ['autumn', 'fall', 'leaves', 'cozy'],
    query: 'autumn instrumental music',
  },
}

const SPECIAL_EVENTS = {
  christmas: {
    query: 'christmas instrumental music',
    start: [12, 1],
    end: [12, 26],
  },
  halloween: {
    query: 'halloween instrumental music',
    start: [10, 1],
    end: [11, 1],
  },
}

function getSeason(date = new Date()) {
  const month = date.getMonth() + 1

  if ([12, 1, 2].includes(month)) return 'winter'
  if ([3, 4, 5].includes(month)) return 'spring'
  if ([6, 7, 8].includes(month)) return 'summer'

  return 'autumn'
}

function isWithinDateRange(date, start, end) {
  const month = date.getMonth() + 1
  const day = date.getDate()

  const current = month * 100 + day
  const startValue = start[0] * 100 + start[1]
  const endValue = end[0] * 100 + end[1]

  if (startValue <= endValue) {
    return current >= startValue && current <= endValue
  }

  return current >= startValue || current <= endValue
}

function getActiveEvent(date = new Date()) {
  for (const [name, event] of Object.entries(SPECIAL_EVENTS)) {
    if (isWithinDateRange(date, event.start, event.end)) {
      return { name, ...event }
    }
  }

  return null
}

function getSeasonalMusicInfo(date = new Date()) {
  const event = getActiveEvent(date)

  if (event) {
    return {
      type: 'event',
      name: event.name,
      query: event.query,
    }
  }

  const season = getSeason(date)
  const config = SEASONAL_MUSIC[season]

  return {
    type: 'season',
    name: season,
    query: config.query,
    keywords: config.keywords,
  }
}

async function fetchSeasonalMusic(date = new Date()) {
  const info = getSeasonalMusicInfo(date)

  try {
    const results = await musicProviderService.searchMusic(info.query)

    return {
      ...info,
      tracks: results || [],
      fetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    console.error('Seasonal music fetch failed:', error)

    return {
      ...info,
      tracks: [],
      error: error.message,
    }
  }
}

const seasonalMusicService = {
  getSeason,
  getActiveEvent,
  getSeasonalMusicInfo,
  fetchSeasonalMusic,
}

export default seasonalMusicService
