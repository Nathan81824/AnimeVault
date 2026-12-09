import musicProviderService from './musicProviderService'

const SEASONAL_MUSIC = {
  winter: {
    keywords: ['winter', 'snow', 'christmas', 'cozy'],
    queries: [
      'upbeat winter holiday music',
      'festive winter pop songs',
      'cozy winter acoustic music',
      'winter instrumental soundtrack',
    ],
  },
  spring: {
    keywords: ['spring', 'bloom', 'cherry blossom', 'nature'],
    queries: [
      'upbeat spring pop music',
      'cherry blossom soundtrack',
      'feel good spring songs',
      'bright spring instrumental music',
    ],
  },
  summer: {
    keywords: ['summer', 'beach', 'sunshine', 'vacation'],
    queries: [
      'upbeat summer pop hits',
      'summer beach party music',
      'feel good sunny songs',
      'summer anime soundtrack',
    ],
  },
  autumn: {
    keywords: ['autumn', 'fall', 'leaves', 'cozy'],
    queries: [
      'cozy autumn acoustic songs',
      'upbeat fall music',
      'autumn anime soundtrack',
      'warm autumn instrumental music',
    ],
  },
}

const SPECIAL_EVENTS = {
  christmas: {
    queries: [
      'classic upbeat christmas songs',
      'modern christmas pop music',
      'festive christmas instrumental',
    ],
    start: [12, 1],
    end: [12, 26],
  },
  halloween: {
    queries: [
      'fun halloween party music',
      'spooky halloween soundtrack',
      'halloween instrumental music',
    ],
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
  const current = (date.getMonth() + 1) * 100 + date.getDate()
  const startValue = start[0] * 100 + start[1]
  const endValue = end[0] * 100 + end[1]
  return startValue <= endValue
    ? current >= startValue && current <= endValue
    : current >= startValue || current <= endValue
}

function getActiveEvent(date = new Date()) {
  for (const [name, event] of Object.entries(SPECIAL_EVENTS)) {
    if (isWithinDateRange(date, event.start, event.end)) return { name, ...event }
  }
  return null
}

function getSeasonalMusicInfo(date = new Date()) {
  const event = getActiveEvent(date)
  if (event) return { type: 'event', name: event.name, queries: event.queries }

  const season = getSeason(date)
  const config = SEASONAL_MUSIC[season]
  return { type: 'season', name: season, queries: config.queries, keywords: config.keywords }
}

function scoreTrack(track, info, query) {
  const text = `${track.title || ''} ${track.artist || ''} ${track.album || ''}`.toLowerCase()
  let score = 0
  const terms = (info.keywords || []).filter(Boolean)
  for (const keyword of terms) if (text.includes(keyword.toLowerCase())) score += 5

  const queryTerms = query.toLowerCase().split(/\s+/).filter(word => word.length > 3 && !['music', 'songs', 'song'].includes(word))
  for (const term of queryTerms) if (text.includes(term)) score += 2

  if (/instrumental|ambient|background/i.test(text)) score -= 2
  if (/live|karaoke|tribute|cover|sleep|meditation|relaxation/i.test(text)) score -= 3
  if (/pop|hits|party|upbeat|feel good|soundtrack/i.test(text)) score += 2
  if (track.previewUrl) score += 2
  return score
}

async function fetchSeasonalMusic(date = new Date(), limit = 24) {
  const info = getSeasonalMusicInfo(date)
  const queries = info.queries || [info.query].filter(Boolean)
  const seen = new Set()
  const tracks = []

  try {
    // Multiple focused searches produce more variety than selecting the first result
    // from one broad query. Search requests are sequential to avoid provider bursts.
    for (const query of queries) {
      const results = await musicProviderService.searchMusic(query, Math.min(25, limit))
      for (const track of results || []) {
        if (!track?.previewUrl || !track.id || seen.has(track.id)) continue
        seen.add(track.id)
        tracks.push({ ...track, seasonalScore: scoreTrack(track, info, query), seasonalQuery: query })
      }
    }

    tracks.sort((a, b) => b.seasonalScore - a.seasonalScore)
    return {
      ...info,
      query: queries[0] || '',
      tracks: tracks.slice(0, limit),
      fetchedAt: new Date().toISOString(),
    }
  } catch (error) {
    console.error('Seasonal music fetch failed:', error)
    return {
      ...info,
      query: queries[0] || '',
      tracks: tracks.sort((a, b) => b.seasonalScore - a.seasonalScore).slice(0, limit),
      error: error?.message || 'Music search failed',
      fetchedAt: new Date().toISOString(),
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
