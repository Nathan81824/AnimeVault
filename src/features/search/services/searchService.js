import { supabase } from '../../../lib/supabase'
import { getPopularAnime, normalizeAnime } from '../../../lib/jikan'

const ANILIST_API = 'https://graphql.anilist.co'
const CACHE_TTL = 5 * 60 * 1000
const MAX_CACHE_ENTRIES = 150

export const SEARCH_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'anime', label: 'Anime' },
  { id: 'shorts', label: 'Shorts' },
  { id: 'creators', label: 'Creators' },
  { id: 'characters', label: 'Characters' },
  { id: 'studios', label: 'Studios' },
]

export const SORT_OPTIONS = [
  { id: 'relevance', label: 'Relevance' },
  { id: 'popularity', label: 'Most popular' },
  { id: 'rating', label: 'Top rated' },
  { id: 'newest', label: 'Newest' },
]

// AniList's genre list (adult genres are excluded; adult titles are filtered out below).
export const ANIME_GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror',
  'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological',
  'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

export function normalizeQuery(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

const abortError = () => new DOMException('The search was cancelled.', 'AbortError')

function uniqueById(items) {
  const seen = new Set()

  return items.filter((item) => {
    const key = item?.id

    if (key === undefined || key === null || seen.has(String(key))) return false

    seen.add(String(key))
    return true
  })
}

function getYoutubeId(value) {
  if (!value) return null

  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const parts = url.pathname.split('/').filter(Boolean)
    let id = null

    if (host === 'youtu.be') id = parts[0]
    else if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v')
      else if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) id = parts[1]
    }

    return id && /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

/* -------------------------------------------------------------------------- */
/*                                   AniList                                  */
/* -------------------------------------------------------------------------- */

const cache = new Map()

async function anilist(query, variables, signal) {
  const key = JSON.stringify([query, variables])
  const hit = cache.get(key)

  if (hit && Date.now() - hit.at < CACHE_TTL) return hit.data

  const response = await fetch(ANILIST_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal,
  })

  const result = await response.json().catch(() => null)

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error('Search is busy right now. Please try again in a moment.')
    }

    throw new Error(result?.errors?.[0]?.message || 'Anime search is unavailable right now.')
  }

  if (result?.errors?.length || !result?.data) {
    throw new Error(result?.errors?.[0]?.message || 'Anime search is unavailable right now.')
  }

  cache.set(key, { data: result.data, at: Date.now() })

  if (cache.size > MAX_CACHE_ENTRIES) {
    cache.delete(cache.keys().next().value)
  }

  return result.data
}

const ANIME_SEARCH_QUERY = `
  query SearchAnime($search: String, $page: Int, $perPage: Int, $sort: [MediaSort], $genres: [String]) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage currentPage }
      media(search: $search, type: ANIME, sort: $sort, genre_in: $genres, isAdult: false) {
        id
        idMal
        title { romaji english native }
        description(asHtml: false)
        episodes
        format
        status
        seasonYear
        genres
        averageScore
        popularity
        coverImage { extraLarge large medium color }
        studios(isMain: true) { nodes { id name } }
      }
    }
  }
`

const SUGGEST_ANIME_QUERY = `
  query SuggestAnime($search: String) {
    Page(page: 1, perPage: 5) {
      media(search: $search, type: ANIME, sort: [SEARCH_MATCH, POPULARITY_DESC], isAdult: false) {
        id
        title { romaji english }
        format
        seasonYear
        coverImage { medium }
      }
    }
  }
`

const CHARACTER_QUERY = `
  query SearchCharacters($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      characters(search: $search, sort: [SEARCH_MATCH, FAVOURITES_DESC]) {
        id
        name { full native }
        image { large medium }
        favourites
        media(perPage: 1, sort: [POPULARITY_DESC], type: ANIME) {
          nodes { id title { romaji english } }
        }
      }
    }
  }
`

const STUDIO_QUERY = `
  query SearchStudios($search: String, $page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo { total hasNextPage }
      studios(search: $search, sort: [SEARCH_MATCH]) {
        id
        name
        isAnimationStudio
        media(perPage: 4, sort: [POPULARITY_DESC], isMain: true) {
          nodes { id title { romaji english } coverImage { medium } }
        }
      }
    }
  }
`

const TRENDING_TITLES_QUERY = `
  query TrendingTitles {
    Page(page: 1, perPage: 8) {
      media(type: ANIME, sort: [TRENDING_DESC, POPULARITY_DESC], isAdult: false) {
        id
        title { romaji english }
      }
    }
  }
`

const animeTitle = (title) => title?.english || title?.romaji || title?.native || 'Unknown anime'

function getAnimeSort(sort, hasQuery) {
  if (sort === 'popularity') return ['POPULARITY_DESC']
  if (sort === 'rating') return ['SCORE_DESC']
  if (sort === 'newest') return ['START_DATE_DESC']

  return hasQuery ? ['SEARCH_MATCH', 'POPULARITY_DESC'] : ['POPULARITY_DESC']
}

export async function searchAnimeList({ q, genre, sort, page = 1, perPage = 12, signal }) {
  const search = normalizeQuery(q)

  const data = await anilist(
    ANIME_SEARCH_QUERY,
    {
      search: search || undefined,
      page,
      perPage,
      sort: getAnimeSort(sort, Boolean(search)),
      genres: genre ? [genre] : undefined,
    },
    signal,
  )

  const items = uniqueById(
    (data.Page?.media || []).map(normalizeAnime).filter(Boolean),
  )

  const info = data.Page?.pageInfo || {}

  return {
    items,
    total: Number(info.total ?? items.length),
    hasMore: Boolean(info.hasNextPage),
  }
}

export async function searchCharactersList({ q, page = 1, perPage = 12, signal }) {
  const data = await anilist(
    CHARACTER_QUERY,
    { search: normalizeQuery(q), page, perPage },
    signal,
  )

  const items = uniqueById(
    (data.Page?.characters || [])
      .filter((character) => character?.id && character?.name?.full)
      .map((character) => {
        const media = character.media?.nodes?.[0]

        return {
          id: character.id,
          name: character.name.full,
          nativeName: character.name.native || null,
          image: character.image?.large || character.image?.medium || null,
          favourites: Number(character.favourites ?? 0),
          animeId: media?.id ?? null,
          animeTitle: media ? animeTitle(media.title) : null,
        }
      }),
  )

  const info = data.Page?.pageInfo || {}

  return {
    items,
    total: Number(info.total ?? items.length),
    hasMore: Boolean(info.hasNextPage),
  }
}

export async function searchStudiosList({ q, page = 1, perPage = 8, signal }) {
  const data = await anilist(
    STUDIO_QUERY,
    { search: normalizeQuery(q), page, perPage },
    signal,
  )

  const items = uniqueById(
    (data.Page?.studios || [])
      .filter((studio) => studio?.id && studio?.name && studio.media?.nodes?.length)
      .sort((a, b) => Number(b.isAnimationStudio) - Number(a.isAnimationStudio))
      .map((studio) => ({
        id: studio.id,
        name: studio.name,
        isAnimationStudio: Boolean(studio.isAnimationStudio),
        anime: studio.media.nodes.map((node) => ({
          id: node.id,
          title: animeTitle(node.title),
          image: node.coverImage?.medium || null,
        })),
      })),
  )

  const info = data.Page?.pageInfo || {}

  return {
    items,
    total: Number(info.total ?? items.length),
    hasMore: Boolean(info.hasNextPage),
  }
}

/* -------------------------------------------------------------------------- */
/*                                  Supabase                                  */
/* -------------------------------------------------------------------------- */

async function rpc(name, args, signal) {
  if (!supabase) throw new Error('Search is not configured.')

  let request = supabase.rpc(name, args)

  if (signal) request = request.abortSignal(signal)

  const { data, error } = await request

  if (error) throw error

  return data ?? []
}

function mapShort(row) {
  if (!row?.id) return null

  const youtubeId = getYoutubeId(row.video_url)
  const creatorName = row.display_name || row.username || 'AnimeVault creator'

  return {
    id: row.id,
    userId: row.user_id,
    title: row.title || 'Untitled Short',
    caption: row.caption || '',
    videoUrl: row.video_url || '',
    thumbnail:
      row.thumbnail_url ||
      (youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : ''),
    animeTitle: row.anime_title || '',
    publishedAt: row.published_at || row.created_at || null,
    views: Number(row.view_count ?? 0),
    likes: Number(row.like_count ?? 0),
    creator: {
      id: row.user_id,
      name: creatorName,
      username: row.username ? `@${row.username}` : '',
      avatarUrl: row.avatar_url || '',
      initial: creatorName.trim().charAt(0).toUpperCase() || 'A',
    },
  }
}

export async function searchShortsList({ q, sort, page = 1, perPage = 12, signal }) {
  const rows = await rpc(
    'search_shorts',
    {
      p_query: normalizeQuery(q),
      p_sort: sort === 'popularity' || sort === 'newest' ? sort : 'relevance',
      p_limit: perPage,
      p_offset: (page - 1) * perPage,
    },
    signal,
  )

  const items = uniqueById(rows.map(mapShort).filter(Boolean))
  const total = Number(rows[0]?.total_count ?? 0)

  return { items, total, hasMore: page * perPage < total }
}

export async function searchCreatorsList({ q, sort, page = 1, perPage = 12, signal }) {
  const rows = await rpc(
    'search_creators',
    {
      p_query: normalizeQuery(q),
      p_sort: sort === 'popularity' || sort === 'newest' ? sort : 'relevance',
      p_limit: perPage,
      p_offset: (page - 1) * perPage,
    },
    signal,
  )

  const items = uniqueById(
    rows
      .map((row) => {
        const name = row.channel_name || row.display_name || row.username

        if (!row.user_id || !name) return null

        return {
          id: row.user_id,
          name,
          username: row.username ? `@${row.username}` : row.handle || '',
          avatarUrl: row.avatar_url || '',
          bio: row.bio || '',
          shortCount: Number(row.short_count ?? 0),
          initial: name.trim().charAt(0).toUpperCase() || 'A',
        }
      })
      .filter(Boolean),
  )

  const total = Number(rows[0]?.total_count ?? 0)

  return { items, total, hasMore: page * perPage < total }
}

/* -------------------------------------------------------------------------- */
/*                         Suggestions, trending, history                     */
/* -------------------------------------------------------------------------- */

export async function getSuggestions(rawQuery, signal) {
  const q = normalizeQuery(rawQuery)

  if (q.length < 2) return []

  const [animeResult, databaseResult] = await Promise.allSettled([
    anilist(SUGGEST_ANIME_QUERY, { search: q }, signal),
    rpc('search_suggestions', { p_query: q, p_limit: 6 }, signal),
  ])

  if (signal?.aborted) throw abortError()

  if (animeResult.status === 'rejected' && databaseResult.status === 'rejected') {
    throw animeResult.reason
  }

  const anime =
    animeResult.status === 'fulfilled'
      ? (animeResult.value.Page?.media || []).slice(0, 4).map((media) => ({
          key: `anime-${media.id}`,
          kind: 'anime',
          label: animeTitle(media.title),
          meta: [media.format?.replaceAll('_', ' '), media.seasonYear].filter(Boolean).join(' · '),
          image: media.coverImage?.medium || null,
          href: `/anime/${media.id}`,
        }))
      : []

  const database = databaseResult.status === 'fulfilled' ? databaseResult.value : []

  const shorts = database
    .filter((row) => row.kind === 'short')
    .slice(0, 2)
    .map((row) => ({
      key: `short-${row.ref_id}`,
      kind: 'short',
      label: row.label,
      meta: 'Short',
      image: null,
      href: `/shorts/${row.ref_id}`,
    }))

  const creators = database
    .filter((row) => row.kind === 'creator')
    .slice(0, 2)
    .map((row) => ({
      key: `creator-${row.ref_id}`,
      kind: 'creator',
      label: row.label,
      meta: 'Creator',
      image: null,
      href: `/channel/${row.ref_id}`,
    }))

  return [...anime, ...shorts, ...creators]
}

let trendingCache = { at: 0, data: null }

export async function getTrendingSearches(signal) {
  if (trendingCache.data && Date.now() - trendingCache.at < CACHE_TTL) {
    return trendingCache.data
  }

  let result = null

  try {
    const rows = await rpc('get_trending_searches', { p_limit: 8 }, signal)

    if (rows.length) {
      result = {
        source: 'searches',
        items: rows.map((row) => ({ label: row.query })),
      }
    }
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    // Fall through to trending anime if the function is not installed yet.
  }

  if (!result) {
    const data = await anilist(TRENDING_TITLES_QUERY, {}, signal)

    result = {
      source: 'anime',
      items: (data.Page?.media || []).map((media) => ({
        label: animeTitle(media.title),
        href: `/anime/${media.id}`,
      })),
    }
  }

  trendingCache = { at: Date.now(), data: result }

  return result
}

export async function getPopularPicks(signal) {
  const data = await getPopularAnime({ page: 1, perPage: 12 })

  if (signal?.aborted) throw abortError()

  return Array.isArray(data?.results) ? data.results : []
}

let lastLogged = { query: '', at: 0 }

// Fire-and-forget: logging must never slow down or break a search.
export function logSearch(rawQuery) {
  const query = normalizeQuery(rawQuery)

  if (!supabase || query.length < 2 || query.length > 80) return
  if (/https?:\/\//i.test(query)) return

  const now = Date.now()

  if (lastLogged.query === query.toLowerCase() && now - lastLogged.at < 30000) return

  lastLogged = { query: query.toLowerCase(), at: now }

  supabase
    .from('search_logs')
    .insert({ query })
    .then(({ error }) => {
      if (error) console.debug('Search log skipped:', error.message)
    })
}