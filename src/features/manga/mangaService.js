
import { supabase } from '../../lib/supabase'

const ANILIST_API = 'https://graphql.anilist.co'
const MANGA_LIBRARY_TABLE = 'manga_library'

const MANGA_FIELDS = `
  id
  idMal
  title {
    english
    romaji
    native
  }
  description(asHtml: false)
  coverImage {
    extraLarge
    large
    medium
    color
  }
  bannerImage
  format
  status
  chapters
  volumes
  startDate {
    year
    month
    day
  }
  endDate {
    year
    month
    day
  }
  genres
  averageScore
  meanScore
  popularity
  favourites
  countryOfOrigin
  isAdult
  siteUrl
`

const MANGA_LIST_QUERY = `
  query (
    $page: Int
    $perPage: Int
    $sort: [MediaSort]
    $search: String
    $genre: String
    $status: MediaStatus
    $format: MediaFormat
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        hasNextPage
        lastPage
        total
      }
      media(
        type: MANGA
        search: $search
        genre: $genre
        status: $status
        format: $format
        sort: $sort
        isAdult: false
      ) {
        ${MANGA_FIELDS}
      }
    }
  }
`

const MANGA_DETAILS_QUERY = `
  query ($id: Int) {
    Media(id: $id, type: MANGA, isAdult: false) {
      ${MANGA_FIELDS}

      staff(perPage: 8, sort: [ROLE, RELEVANCE]) {
        edges {
          role
          node {
            id
            name {
              full
            }
            image {
              large
            }
          }
        }
      }

      characters(perPage: 8, sort: [ROLE, RELEVANCE]) {
        edges {
          role
          node {
            id
            name {
              full
            }
            image {
              large
            }
          }
        }
      }

      recommendations(perPage: 10, sort: [RATING_DESC]) {
        nodes {
          mediaRecommendation {
            ${MANGA_FIELDS}
          }
        }
      }
    }
  }
`

const MANGA_BY_MAL_QUERY = `
  query ($idMal: Int) {
    Media(idMal: $idMal, type: MANGA, isAdult: false) {
      ${MANGA_FIELDS}
    }
  }
`

const MANGA_RECOMMENDATIONS_QUERY = `
  query ($id: Int, $page: Int, $perPage: Int) {
    Media(id: $id, type: MANGA, isAdult: false) {
      recommendations(
        page: $page
        perPage: $perPage
        sort: [RATING_DESC]
      ) {
        nodes {
          mediaRecommendation {
            ${MANGA_FIELDS}
          }
        }
      }
    }
  }
`

const normalizeManga = (manga) => {
  if (!manga) return null

  const title =
    manga.title?.english ||
    manga.title?.romaji ||
    manga.title?.native ||
    'Unknown Manga'

  const coverImage =
    manga.coverImage?.extraLarge ||
    manga.coverImage?.large ||
    manga.coverImage?.medium ||
    ''

  return {
    id: manga.id,
    mal_id: manga.idMal,

    title,
    title_english: manga.title?.english || '',
    title_romaji: manga.title?.romaji || '',
    title_native: manga.title?.native || '',

    description: manga.description || '',

    cover_image: coverImage,
    coverImage,
    cover_color: manga.coverImage?.color || null,
    banner_image: manga.bannerImage || '',

    format: manga.format || 'UNKNOWN',
    status: manga.status || 'UNKNOWN',

    chapters: manga.chapters || null,
    volumes: manga.volumes || null,

    start_date: manga.startDate || null,
    end_date: manga.endDate || null,

    genres: manga.genres || [],

    score: manga.averageScore || 0,
    average_score: manga.averageScore || 0,
    mean_score: manga.meanScore || 0,

    popularity: manga.popularity || 0,
    favourites: manga.favourites || 0,

    country: manga.countryOfOrigin || '',
    is_adult: Boolean(manga.isAdult),

    site_url: manga.siteUrl || '',

    staff:
      manga.staff?.edges?.map((edge) => ({
        id: edge.node?.id,
        name: edge.node?.name?.full || 'Unknown',
        role: edge.role || '',
        image: edge.node?.image?.large || '',
      })) || [],

    characters:
      manga.characters?.edges?.map((edge) => ({
        id: edge.node?.id,
        name: edge.node?.name?.full || 'Unknown',
        role: edge.role || '',
        image: edge.node?.image?.large || '',
      })) || [],

    recommendations:
      manga.recommendations?.nodes
        ?.map((item) => normalizeManga(item.mediaRecommendation))
        .filter(Boolean) || [],
  }
}

const requestAniList = async (query, variables = {}) => {
  const response = await fetch(ANILIST_API, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  })

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error(
        'AniList is receiving too many requests. Please try again shortly.',
      )
    }

    throw new Error(`AniList request failed (${response.status}).`)
  }

  const result = await response.json()

  if (result.errors?.length) {
    throw new Error(
      result.errors.map((error) => error.message).join(', '),
    )
  }

  return result.data
}

const getMangaList = async ({
  page = 1,
  perPage = 20,
  sort = ['POPULARITY_DESC'],
  search,
  genre,
  status,
  format,
} = {}) => {
  const data = await requestAniList(MANGA_LIST_QUERY, {
    page,
    perPage,
    sort,
    search,
    genre,
    status,
    format,
  })

  return {
    manga: (data?.Page?.media || [])
      .map(normalizeManga)
      .filter(Boolean),
    pageInfo: data?.Page?.pageInfo || {
      currentPage: page,
      hasNextPage: false,
      lastPage: 1,
      total: 0,
    },
  }
}

const searchManga = async (search, page = 1, perPage = 20) => {
  if (!search?.trim()) return []

  const result = await getMangaList({
    search: search.trim(),
    page,
    perPage,
    sort: ['SEARCH_MATCH'],
  })

  return result.manga
}

const getPopularManga = async (page = 1, perPage = 20) => {
  const result = await getMangaList({
    page,
    perPage,
    sort: ['POPULARITY_DESC'],
  })

  return result.manga
}

const getTrendingManga = async (page = 1, perPage = 20) => {
  const result = await getMangaList({
    page,
    perPage,
    sort: ['TRENDING_DESC'],
  })

  return result.manga
}

const getTopRatedManga = async (page = 1, perPage = 20) => {
  const result = await getMangaList({
    page,
    perPage,
    sort: ['SCORE_DESC'],
  })

  return result.manga
}

const getRecentlyUpdatedManga = async (page = 1, perPage = 20) => {
  const result = await getMangaList({
    page,
    perPage,
    sort: ['UPDATED_AT_DESC'],
  })

  return result.manga
}

const getMangaByGenre = async (
  genre,
  page = 1,
  perPage = 20,
) => {
  if (!genre) return []

  const result = await getMangaList({
    genre,
    page,
    perPage,
    sort: ['POPULARITY_DESC'],
  })

  return result.manga
}

const getMangaByStatus = async (
  status,
  page = 1,
  perPage = 20,
) => {
  if (!status) return []

  const result = await getMangaList({
    status,
    page,
    perPage,
    sort: ['POPULARITY_DESC'],
  })

  return result.manga
}

const getMangaByFormat = async (
  format,
  page = 1,
  perPage = 20,
) => {
  if (!format) return []

  const result = await getMangaList({
    format,
    page,
    perPage,
    sort: ['POPULARITY_DESC'],
  })

  return result.manga
}

const getMangaById = async (id) => {
  if (!id) return null

  const data = await requestAniList(MANGA_DETAILS_QUERY, {
    id: Number(id),
  })

  return normalizeManga(data?.Media)
}

const getMangaDetails = getMangaById

const getMangaByMalId = async (malId) => {
  if (!malId) return null

  const data = await requestAniList(MANGA_BY_MAL_QUERY, {
    idMal: Number(malId),
  })

  return normalizeManga(data?.Media)
}

const getMangaRecommendations = async (
  id,
  page = 1,
  perPage = 10,
) => {
  if (!id) return []

  const data = await requestAniList(
    MANGA_RECOMMENDATIONS_QUERY,
    {
      id: Number(id),
      page,
      perPage,
    },
  )

  return (
    data?.Media?.recommendations?.nodes
      ?.map((item) =>
        normalizeManga(item.mediaRecommendation),
      )
      .filter(Boolean) || []
  )
}

const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser()

  if (error) throw error

  return data?.user || null
}

const getMangaLibrary = async () => {
  const user = await getCurrentUser()

  if (!user) return []

  const { data, error } = await supabase
    .from(MANGA_LIBRARY_TABLE)
    .select('*')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })

  if (error) throw error

  return data || []
}

const getMangaLibraryEntry = async (mangaId) => {
  const user = await getCurrentUser()

  if (!user) return null

  const { data, error } = await supabase
    .from(MANGA_LIBRARY_TABLE)
    .select('*')
    .eq('user_id', user.id)
    .eq('manga_id', Number(mangaId))
    .maybeSingle()

  if (error) throw error

  return data || null
}

const addMangaToLibrary = async (
  manga,
  status = 'plan_to_read',
) => {
  const user = await getCurrentUser()

  if (!user) {
    throw new Error('Please sign in to add manga to your library.')
  }

  if (!manga?.id) {
    throw new Error('A valid manga is required.')
  }

  const normalized = normalizeManga(manga) || manga

  const payload = {
    user_id: user.id,
    manga_id: Number(normalized.id),
    title: normalized.title || 'Unknown Manga',
    cover_image:
      normalized.cover_image || normalized.coverImage || '',
    status,
    current_chapter: 0,
    current_page: 1,
    completed: false,
    score: 0,
    notes: '',
    updated_at: new Date().toISOString(),
  }

  const { data, error } = await supabase
    .from(MANGA_LIBRARY_TABLE)
    .upsert(payload, {
      onConflict: 'user_id,manga_id',
    })
    .select()
    .single()

  if (error) throw error

  return data
}

const updateMangaLibraryEntry = async (
  mangaId,
  updates = {},
) => {
  const user = await getCurrentUser()

  if (!user) {
    throw new Error('Please sign in to update your manga library.')
  }

  if (!mangaId) {
    throw new Error('A valid manga ID is required.')
  }

  const allowedFields = [
    'title',
    'cover_image',
    'status',
    'current_chapter',
    'current_page',
    'completed',
    'score',
    'notes',
  ]

  const safeUpdates = {}

  for (const field of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(updates, field)) {
      safeUpdates[field] = updates[field]
    }
  }

  if (!Object.keys(safeUpdates).length) {
    throw new Error('No valid manga updates were provided.')
  }

  safeUpdates.updated_at = new Date().toISOString()

  const { data, error } = await supabase
    .from(MANGA_LIBRARY_TABLE)
    .update(safeUpdates)
    .eq('user_id', user.id)
    .eq('manga_id', Number(mangaId))
    .select()
    .single()

  if (error) throw error

  return data
}

const removeMangaFromLibrary = async (mangaId) => {
  const user = await getCurrentUser()

  if (!user) {
    throw new Error('Please sign in to remove manga from your library.')
  }

  const { error } = await supabase
    .from(MANGA_LIBRARY_TABLE)
    .delete()
    .eq('user_id', user.id)
    .eq('manga_id', Number(mangaId))

  if (error) throw error

  return true
}

const saveMangaReadingProgress = async ({
  mangaId,
  chapter,
  page = 1,
  completed = false,
}) => {
  if (!mangaId) {
    throw new Error('A valid manga ID is required.')
  }

  return updateMangaLibraryEntry(mangaId, {
    current_chapter: Number(chapter) || 0,
    current_page: Number(page) || 1,
    completed: Boolean(completed),
    ...(completed ? { status: 'completed' } : {}),
  })
}

const getMangaReadingProgress = async (mangaId) => {
  const entry = await getMangaLibraryEntry(mangaId)

  if (!entry) {
    return {
      current_chapter: 0,
      current_page: 1,
      completed: false,
    }
  }

  return {
    current_chapter: entry.current_chapter || 0,
    current_page: entry.current_page || 1,
    completed: Boolean(entry.completed),
  }
}

const getMangaChapters = async (manga) => {
  const mangaId = typeof manga === 'object' ? manga?.id : manga
  const title =
    typeof manga === 'object'
      ? manga?.title || manga?.title_english || manga?.title_romaji
      : ''

  if (!mangaId || !title) {
    throw new Error('Manga ID and title are required.')
  }

  const { data, error } = await supabase.functions.invoke(
    'manga-provider',
    {
      body: {
        action: 'getChapters',
        anilistId: Number(mangaId),
        title,
      },
    },
  )

  if (error) {
    throw new Error(
      data?.error || error.message || 'Could not load manga chapters.',
    )
  }

  if (data?.error) {
    throw new Error(data.error)
  }

  return data
}

const getMangaChapterPages = async (chapterId) => {
  if (!chapterId) {
    throw new Error('A chapter ID is required.')
  }

  const { data, error } = await supabase.functions.invoke(
    'manga-provider',
    {
      body: {
        action: 'getPages',
        chapterId,
      },
    },
  )

  if (error) {
    throw new Error(
      data?.error || error.message || 'Could not load chapter pages.',
    )
  }

  if (data?.error) {
    throw new Error(data.error)
  }

  return data
}

const mangaService = {
  normalizeManga,
  requestAniList,

  getMangaList,
  searchManga,

  getPopularManga,
  getTrendingManga,
  getTopRatedManga,
  getRecentlyUpdatedManga,

  getMangaByGenre,
  getMangaByStatus,
  getMangaByFormat,

  getMangaById,
  getMangaDetails,
  getMangaByMalId,
  getMangaRecommendations,

  getCurrentUser,

  getMangaLibrary,
  getMangaLibraryEntry,
  addMangaToLibrary,
  updateMangaLibraryEntry,
  removeMangaFromLibrary,

  saveMangaReadingProgress,
  getMangaReadingProgress,

  getMangaChapters,
  getMangaChapterPages,
}

export {
  normalizeManga,
  requestAniList,
  getMangaList,
  searchManga,
  getPopularManga,
  getTrendingManga,
  getTopRatedManga,
  getRecentlyUpdatedManga,
  getMangaByGenre,
  getMangaByStatus,
  getMangaByFormat,
  getMangaById,
  getMangaDetails,
  getMangaByMalId,
  getMangaRecommendations,
  getCurrentUser,
  getMangaLibrary,
  getMangaLibraryEntry,
  addMangaToLibrary,
  updateMangaLibraryEntry,
  removeMangaFromLibrary,
  saveMangaReadingProgress,
  getMangaReadingProgress,
  getMangaChapters,
  getMangaChapterPages,
}

export default mangaService
