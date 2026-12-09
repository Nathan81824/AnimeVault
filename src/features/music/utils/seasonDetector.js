
const SEASONS = {
  winter: [12, 1, 2],
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
}

const SEASON_METADATA = {
  winter: {
    label: 'Winter',
    theme: 'snow',
    musicQuery: 'winter instrumental music',
  },
  spring: {
    label: 'Spring',
    theme: 'cherry-blossom',
    musicQuery: 'spring instrumental music',
  },
  summer: {
    label: 'Summer',
    theme: 'sunshine',
    musicQuery: 'summer instrumental music',
  },
  autumn: {
    label: 'Autumn',
    theme: 'falling-leaves',
    musicQuery: 'autumn instrumental music',
  },
}

function detectSeason(date = new Date()) {
  const month = date.getMonth() + 1

  for (const [season, months] of Object.entries(SEASONS)) {
    if (months.includes(month)) {
      return season
    }
  }

  return 'winter'
}

function getSeasonMetadata(date = new Date()) {
  const season = detectSeason(date)

  return {
    season,
    ...SEASON_METADATA[season],
  }
}

function getSeasonChange(date = new Date()) {
  const season = detectSeason(date)

  return {
    season,
    detectedAt: date.toISOString(),
    metadata: SEASON_METADATA[season],
  }
}

function getNextSeason(date = new Date()) {
  const seasons = ['winter', 'spring', 'summer', 'autumn']
  const currentSeason = detectSeason(date)
  const currentIndex = seasons.indexOf(currentSeason)

  return seasons[(currentIndex + 1) % seasons.length]
}

function getDaysUntilNextSeason(date = new Date()) {
  const currentSeason = detectSeason(date)
  const year = date.getFullYear()
  const month = date.getMonth()

  const seasonStartMonths = {
    winter: 11,
    spring: 2,
    summer: 5,
    autumn: 8,
  }

  let nextSeasonMonth = seasonStartMonths[getNextSeason(date)]
  let nextSeasonYear = year

  if (nextSeasonMonth <= month) {
    nextSeasonYear += 1
  }

  const nextSeasonDate = new Date(
    nextSeasonYear,
    nextSeasonMonth,
    1
  )

  const millisecondsPerDay = 1000 * 60 * 60 * 24

  return Math.ceil(
    (nextSeasonDate - date) / millisecondsPerDay
  )
}

const seasonDetector = {
  detectSeason,
  getSeasonMetadata,
  getSeasonChange,
  getNextSeason,
  getDaysUntilNextSeason,
}

export default seasonDetector
