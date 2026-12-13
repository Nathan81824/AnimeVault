
import {
  searchAnime,
  getPopularAnime,
  getTrendingAnime,
  getSeasonalAnime,
  getAnimeDetails,
  getAnimeByMalId,
  getAnimeRecommendations,
  getAiringSchedule,
  normalizeAnime,
  clearAnimeCache,
  clearAnimeCacheForId,
} from './anilist'

export const getAnime = async (id) => {
  return getAnimeByMalId(id)
}

export const getAnimeById = async (id) => {
  return getAnimeDetails(id)
}

export const getAnimeByMalID = async (id) => {
  return getAnimeByMalId(id)
}

export const getAnimeSearch = async (query, options = {}) => {
  const response = await searchAnime(query, options)

  return {
    data: response?.results || [],
    pagination: response?.pageInfo || null,
  }
}

export const getAnimeList = async (options = {}) => {
  const response = await getPopularAnime(options)

  return {
    data: response?.results || [],
    pagination: response?.pageInfo || null,
  }
}

export const getTopAnime = getAnimeList

export const getTrending = async (options = {}) => {
  const response = await getTrendingAnime(options)

  return {
    data: response?.results || [],
    pagination: response?.pageInfo || null,
  }
}

export const getSeasonAnime = async (season, year, options = {}) => {
  const response = await getSeasonalAnime(season, year, options)

  return {
    data: response?.results || [],
    pagination: response?.pageInfo || null,
  }
}

const getCurrentSeason = () => {
  const month = new Date().getMonth()

  if (month === 11 || month <= 1) return 'WINTER'
  if (month <= 4) return 'SPRING'
  if (month <= 7) return 'SUMMER'

  return 'FALL'
}

const getCurrentSeasonYear = () => {
  const date = new Date()
  const month = date.getMonth()

  return month === 11
    ? date.getFullYear() + 1
    : date.getFullYear()
}

export const getCurrentSeasonAnime = async (options = {}) => {
  return getSeasonAnime(
    getCurrentSeason(),
    getCurrentSeasonYear(),
    options
  )
}

export const getRecommendations = async (id) => {
  const response = await getAnimeRecommendations(id)

  return {
    data: Array.isArray(response)
      ? response
      : response?.results || [],
  }
}

export const getAnimeCharacters = async (id) => {
  const anime = await getAnimeDetails(id)

  return {
    data: anime?.characters || [],
  }
}

export const getAnimeStaff = async (id) => {
  const anime = await getAnimeDetails(id)

  return {
    data: anime?.staff || [],
  }
}

export const getAnimeRelations = async (id) => {
  const anime = await getAnimeDetails(id)

  return {
    data: anime?.relations || [],
  }
}

export const getAnimeEpisodes = async (id) => {
  const anime = await getAnimeDetails(id)

  return {
    data: [],
    totalEpisodes: anime?.episodes || null,
    message:
      'AniList provides episode counts, but not a complete episode catalog.',
  }
}

export const getAnimeSchedule = async (options = {}) => {
  const response = await getAiringSchedule(options)

  return {
    data: response?.results || [],
    pagination: response?.pageInfo || null,
  }
}

export const getAnimeSeason = getSeasonAnime

export const clearCache = () => {
  clearAnimeCache()
}

export {
  searchAnime,
  getPopularAnime,
  getTrendingAnime,
  getSeasonalAnime,
  getAnimeDetails,
  getAnimeByMalId,
  getAnimeRecommendations,
  getAiringSchedule,
  normalizeAnime,
  clearAnimeCache,
  clearAnimeCacheForId,
}

export default {
  getAnime,
  getAnimeById,
  getAnimeByMalID,
  getAnimeSearch,
  getAnimeList,
  getTopAnime,
  getTrending,
  getSeasonAnime,
  getCurrentSeasonAnime,
  getRecommendations,
  getAnimeCharacters,
  getAnimeStaff,
  getAnimeRelations,
  getAnimeEpisodes,
  getAnimeSchedule,
  getAnimeSeason,
  clearCache,
}
