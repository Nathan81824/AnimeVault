
import { supabase } from '../../lib/supabase'

const ANILIST_API = 'https://graphql.anilist.co'

const TABLES = {
  progress: 'anime_watch_progress',
  reviews: 'anime_reviews',
  achievements: 'anime_achievements',
  parties: 'watch_parties',
  partyMembers: 'watch_party_members',
  profiles: 'profiles',
}

const JOIN_PARTY_FUNCTION = 'animevault_join_watch_party_v1'

const getErrorMessage = (error, fallback = 'Something went wrong.') =>
  error?.message || (typeof error === 'string' ? error : fallback)

const throwIfError = (error) => {
  if (error) throw new Error(getErrorMessage(error))
}

const requireText = (value, fieldName) => {
  const result = String(value ?? '').trim()

  if (!result) {
    throw new Error(`${fieldName} is required.`)
  }

  return result
}

const toPositiveNumber = (value, fallback = 0) => {
  const number = Number(value)

  return Number.isFinite(number) && number >= 0
    ? number
    : fallback
}

const toPositiveInteger = (value, fallback = 1) => {
  const number = Math.floor(Number(value))

  return Number.isInteger(number) && number >= 1
    ? number
    : fallback
}

const normalizeAnime = (anime) => {
  if (!anime) return null

  return {
    id: anime.id,
    mal_id: anime.idMal ?? null,
    title:
      anime.title?.english ||
      anime.title?.romaji ||
      anime.title?.native ||
      'Untitled',
    titles: anime.title || {},
    image:
      anime.coverImage?.extraLarge ||
      anime.coverImage?.large ||
      anime.coverImage?.medium ||
      '',
    coverImage: anime.coverImage || null,
    bannerImage: anime.bannerImage || null,
    description: anime.description || '',
    episodes: anime.episodes ?? null,
    status: anime.status || null,
    season: anime.season || null,
    seasonYear: anime.seasonYear ?? null,
    score: anime.averageScore ?? null,
    averageScore: anime.averageScore ?? null,
    popularity: anime.popularity ?? null,
    genres: anime.genres || [],
    format: anime.format || null,
    url: anime.siteUrl || null,
    trailer: anime.trailer || null,
    studios: anime.studios?.nodes || [],
    nextAiringEpisode: anime.nextAiringEpisode || null,
  }
}

const ANIME_FIELDS = `
  id
  idMal
  title {
    romaji
    english
    native
  }
  description
  episodes
  status
  season
  seasonYear
  averageScore
  popularity
  genres
  format
  siteUrl
  trailer {
    id
    site
    thumbnail
  }
  studios(isMain: true) {
    nodes {
      id
      name
      siteUrl
    }
  }
  nextAiringEpisode {
    airingAt
    timeUntilAiring
    episode
  }
  coverImage {
    extraLarge
    large
    medium
  }
  bannerImage
`

const anilistRequest = async (query, variables = {}) => {
  let response

  try {
    response = await fetch(ANILIST_API, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ query, variables }),
    })
  } catch {
    throw new Error('Unable to connect to AniList. Check your internet connection.')
  }

  let result

  try {
    result = await response.json()
  } catch {
    throw new Error('AniList returned an invalid response.')
  }

  if (!response.ok || result.errors?.length) {
    throw new Error(
      result.errors?.[0]?.message ||
      `AniList request failed (${response.status}).`
    )
  }

  if (!result.data) {
    throw new Error('AniList returned no data.')
  }

  return result.data
}

const normalizePagination = (options = {}, maxPerPage = 50) => ({
  page: Math.max(1, Math.floor(Number(options.page) || 1)),
  perPage: Math.min(
    maxPerPage,
    Math.max(1, Math.floor(Number(options.perPage) || 20))
  ),
})

const getCurrentUser = async () => {
  const { data, error } = await supabase.auth.getUser()

  throwIfError(error)

  if (!data?.user) {
    throw new Error('You must be signed in to perform this action.')
  }

  return data.user
}

const generateInviteCode = () => {
  if (!globalThis.crypto?.getRandomValues) {
    throw new Error('Secure invite code generation is unavailable.')
  }

  const bytes = new Uint8Array(6)
  globalThis.crypto.getRandomValues(bytes)

  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

const attachReviewProfiles = async (reviews) => {
  if (!reviews?.length) return []

  const userIds = [
    ...new Set(reviews.map((review) => review.user_id).filter(Boolean)),
  ]

  if (!userIds.length) return reviews

  const { data: profiles, error } = await supabase
    .from(TABLES.profiles)
    .select('id, username, display_name, avatar_url')
    .in('id', userIds)

  if (error) return reviews

  const profileMap = new Map(
    (profiles || []).map((profile) => [profile.id, profile])
  )

  return reviews.map((review) => ({
    ...review,
    profile: profileMap.get(review.user_id) || null,
  }))
}

const getPartyWithMembers = async (partyId) => {
  const { data: party, error } = await supabase
    .from(TABLES.parties)
    .select('*')
    .eq('id', partyId)
    .single()

  throwIfError(error)

  const { data: members, error: membersError } = await supabase
    .from(TABLES.partyMembers)
    .select('id, party_id, user_id, role, joined_at')
    .eq('party_id', partyId)
    .order('joined_at', { ascending: true })

  throwIfError(membersError)

  return {
    ...party,
    members: members || [],
  }
}

const animeService = {
  // ANILIST

  async searchAnime(search, options = {}) {
    const { page, perPage } = normalizePagination(options)

    const query = `
      query ($search: String, $page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          pageInfo {
            currentPage
            hasNextPage
            total
          }
          media(
            search: $search
            type: ANIME
            sort: SEARCH_MATCH
          ) {
            ${ANIME_FIELDS}
          }
        }
      }
    `

    const data = await anilistRequest(query, {
      search: String(search || '').trim() || undefined,
      page,
      perPage,
    })

    return {
      results: (data.Page.media || []).map(normalizeAnime),
      pageInfo: data.Page.pageInfo,
    }
  },

  async getPopularAnime(options = {}) {
    const { page, perPage } = normalizePagination(options)

    const query = `
      query ($page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          pageInfo {
            currentPage
            hasNextPage
            total
          }
          media(type: ANIME, sort: POPULARITY_DESC) {
            ${ANIME_FIELDS}
          }
        }
      }
    `

    const data = await anilistRequest(query, { page, perPage })

    return {
      results: (data.Page.media || []).map(normalizeAnime),
      pageInfo: data.Page.pageInfo,
    }
  },

  async getTrendingAnime(options = {}) {
    const { page, perPage } = normalizePagination(options)

    const query = `
      query ($page: Int, $perPage: Int) {
        Page(page: $page, perPage: $perPage) {
          pageInfo {
            currentPage
            hasNextPage
            total
          }
          media(type: ANIME, sort: TRENDING_DESC) {
            ${ANIME_FIELDS}
          }
        }
      }
    `

    const data = await anilistRequest(query, { page, perPage })

    return {
      results: (data.Page.media || []).map(normalizeAnime),
      pageInfo: data.Page.pageInfo,
    }
  },

  async getAnimeById(id) {
    const animeId = Number(id)

    if (!Number.isInteger(animeId) || animeId <= 0) {
      throw new Error('A valid AniList anime ID is required.')
    }

    const query = `
      query ($id: Int) {
        Media(id: $id, type: ANIME) {
          ${ANIME_FIELDS}
        }
      }
    `

    const data = await anilistRequest(query, { id: animeId })

    return normalizeAnime(data.Media)
  },

  async getAnimeDetails(id) {
    return this.getAnimeById(id)
  },

  async getAnimeByMalId(malId) {
    const id = Number(malId)

    if (!Number.isInteger(id) || id <= 0) {
      throw new Error('A valid MAL anime ID is required.')
    }

    const query = `
      query ($idMal: Int) {
        Media(idMal: $idMal, type: ANIME) {
          ${ANIME_FIELDS}
        }
      }
    `

    const data = await anilistRequest(query, { idMal: id })

    return normalizeAnime(data.Media)
  },

  async getAnimeRecommendations(id, options = {}) {
    const { page, perPage } = normalizePagination(options, 20)

    const query = `
      query ($id: Int, $page: Int, $perPage: Int) {
        Media(id: $id, type: ANIME) {
          recommendations(page: $page, perPage: $perPage, sort: RATING_DESC) {
            pageInfo {
              currentPage
              hasNextPage
              total
            }
            nodes {
              mediaRecommendation {
                ${ANIME_FIELDS}
              }
            }
          }
        }
      }
    `

    const data = await anilistRequest(query, {
      id: Number(id),
      page,
      perPage,
    })

    const recommendations = data.Media?.recommendations

    return {
      results: (recommendations?.nodes || [])
        .map((node) => normalizeAnime(node.mediaRecommendation))
        .filter(Boolean),
      pageInfo: recommendations?.pageInfo || null,
    }
  },

  // WATCH PROGRESS

  async getWatchProgress() {
    const user = await getCurrentUser()

    const { data, error } = await supabase
      .from(TABLES.progress)
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false })

    throwIfError(error)

    return data || []
  },

  async upsertWatchProgress(progress) {
    const user = await getCurrentUser()

    const animeId = requireText(progress.anime_id, 'Anime ID')
    const animeTitle = requireText(progress.anime_title, 'Anime title')
    const episodeNumber = toPositiveInteger(progress.episode_number)

    const payload = {
      user_id: user.id,
      anime_id: animeId,
      anime_title: animeTitle,
      anime_image: progress.anime_image || null,
      episode_number: episodeNumber,
      position_seconds: toPositiveNumber(progress.position_seconds),
      duration_seconds: toPositiveNumber(progress.duration_seconds),
      completed: Boolean(progress.completed),
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from(TABLES.progress)
      .upsert(payload, {
        onConflict: 'user_id,anime_id',
      })
      .select()
      .single()

    throwIfError(error)

    return data
  },

  async deleteWatchProgress(animeId) {
    const user = await getCurrentUser()

    const { error } = await supabase
      .from(TABLES.progress)
      .delete()
      .eq('user_id', user.id)
      .eq('anime_id', String(animeId))

    throwIfError(error)

    return true
  },

  // REVIEWS

  async getAnimeReviews(animeId = null) {
    let query = supabase
      .from(TABLES.reviews)
      .select('*')
      .order('created_at', { ascending: false })
      .limit(100)

    if (animeId !== null && animeId !== undefined) {
      query = query.eq('anime_id', String(animeId))
    }

    const { data, error } = await query

    throwIfError(error)

    return attachReviewProfiles(data || [])
  },

  async createAnimeReview(review) {
    const user = await getCurrentUser()

    const animeId = requireText(review.anime_id, 'Anime ID')
    const animeTitle = requireText(review.anime_title, 'Anime title')
    const reviewText = requireText(review.review, 'Review')
    const rating = Number(review.rating)

    if (!Number.isFinite(rating) || rating < 1 || rating > 10) {
      throw new Error('Rating must be between 1 and 10.')
    }

    const payload = {
      user_id: user.id,
      anime_id: animeId,
      anime_title: animeTitle,
      anime_image: review.anime_image || null,
      rating,
      review: reviewText,
      is_public: review.is_public !== false,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from(TABLES.reviews)
      .upsert(payload, { onConflict: 'user_id,anime_id' })
      .select()
      .single()

    throwIfError(error)

    const [withProfile] = await attachReviewProfiles([data])

    return withProfile
  },

  async updateAnimeReview(reviewId, updates = {}) {
    const user = await getCurrentUser()
    const payload = { updated_at: new Date().toISOString() }

    if (updates.rating !== undefined) {
      const rating = Number(updates.rating)

      if (!Number.isFinite(rating) || rating < 1 || rating > 10) {
        throw new Error('Rating must be between 1 and 10.')
      }

      payload.rating = rating
    }

    if (updates.review !== undefined) {
      payload.review = requireText(updates.review, 'Review')
    }

    if (updates.is_public !== undefined) {
      payload.is_public = Boolean(updates.is_public)
    }

    const { data, error } = await supabase
      .from(TABLES.reviews)
      .update(payload)
      .eq('id', reviewId)
      .eq('user_id', user.id)
      .select()
      .single()

    throwIfError(error)

    const [withProfile] = await attachReviewProfiles([data])

    return withProfile
  },

  async deleteAnimeReview(reviewId) {
    const user = await getCurrentUser()

    const { error } = await supabase
      .from(TABLES.reviews)
      .delete()
      .eq('id', reviewId)
      .eq('user_id', user.id)

    throwIfError(error)

    return true
  },

  // ACHIEVEMENTS

  async getAchievements() {
    const user = await getCurrentUser()

    const { data, error } = await supabase
      .from(TABLES.achievements)
      .select('*')
      .eq('user_id', user.id)
      .order('unlocked_at', { ascending: false })

    throwIfError(error)

    return data || []
  },

  async unlockAchievement(achievement) {
    const user = await getCurrentUser()
    const achievementKey = requireText(
      achievement.achievement_key,
      'Achievement key'
    )
    const title = requireText(achievement.title, 'Achievement title')

    const payload = {
      user_id: user.id,
      achievement_key: achievementKey,
      title,
      description: achievement.description || null,
      icon: achievement.icon || null,
    }

    const { data, error } = await supabase
      .from(TABLES.achievements)
      .upsert(payload, {
        onConflict: 'user_id,achievement_key',
        ignoreDuplicates: true,
      })
      .select()
      .maybeSingle()

    throwIfError(error)

    if (data) return data

    const { data: existing, error: existingError } = await supabase
      .from(TABLES.achievements)
      .select('*')
      .eq('user_id', user.id)
      .eq('achievement_key', achievementKey)
      .single()

    throwIfError(existingError)

    return existing
  },

  // WATCH PARTIES

  async getMyWatchParties() {
    const user = await getCurrentUser()

    const { data: memberships, error: membershipsError } = await supabase
      .from(TABLES.partyMembers)
      .select('party_id')
      .eq('user_id', user.id)

    throwIfError(membershipsError)

    const memberIds = (memberships || []).map((item) => item.party_id)

    const { data: hosted, error: hostedError } = await supabase
      .from(TABLES.parties)
      .select('*')
      .eq('host_id', user.id)
      .order('created_at', { ascending: false })

    throwIfError(hostedError)

    let joined = []

    if (memberIds.length) {
      const { data, error } = await supabase
        .from(TABLES.parties)
        .select('*')
        .in('id', memberIds)
        .order('created_at', { ascending: false })

      throwIfError(error)
      joined = data || []
    }

    const unique = new Map()

    ;[...(hosted || []), ...joined].forEach((party) => {
      unique.set(party.id, party)
    })

    return [...unique.values()].sort(
      (a, b) => new Date(b.created_at) - new Date(a.created_at)
    )
  },

  async createWatchParty(party) {
    const user = await getCurrentUser()

    const payload = {
      host_id: user.id,
      anime_id: requireText(party.anime_id, 'Anime ID'),
      anime_title: requireText(party.anime_title, 'Anime title'),
      episode_number: toPositiveInteger(party.episode_number),
      invite_code: generateInviteCode(),
      status: 'waiting',
      current_position_seconds: 0,
      is_private: party.is_private !== false,
    }

    const { data, error } = await supabase
      .from(TABLES.parties)
      .insert(payload)
      .select()
      .single()

    throwIfError(error)

    return { ...data, members: [] }
  },

  async joinWatchParty(inviteCode) {
    await getCurrentUser()

    const code = requireText(inviteCode, 'Invite code').toUpperCase()

    const { data: partyId, error } = await supabase.rpc(
      JOIN_PARTY_FUNCTION,
      { p_invite_code: code }
    )

    throwIfError(error)

    if (!partyId) {
      throw new Error('Could not join this watch party.')
    }

    return getPartyWithMembers(partyId)
  },

  async getWatchParty(partyId) {
    await getCurrentUser()
    return getPartyWithMembers(partyId)
  },

  async updateWatchParty(partyId, updates = {}) {
    const user = await getCurrentUser()
    const payload = {}

    if (updates.status !== undefined) {
      if (!['waiting', 'active', 'ended'].includes(updates.status)) {
        throw new Error('Invalid watch party status.')
      }

      payload.status = updates.status
    }

    if (updates.episode_number !== undefined) {
      payload.episode_number = toPositiveInteger(updates.episode_number)
    }

    if (updates.current_position_seconds !== undefined) {
      payload.current_position_seconds = toPositiveNumber(
        updates.current_position_seconds
      )
    }

    if (updates.is_private !== undefined) {
      payload.is_private = Boolean(updates.is_private)
    }

    if (updates.anime_title !== undefined) {
      payload.anime_title = requireText(updates.anime_title, 'Anime title')
    }

    if (updates.anime_id !== undefined) {
      payload.anime_id = requireText(updates.anime_id, 'Anime ID')
    }

    if (!Object.keys(payload).length) {
      throw new Error('No valid watch party updates were provided.')
    }

    payload.updated_at = new Date().toISOString()

    const { data, error } = await supabase
      .from(TABLES.parties)
      .update(payload)
      .eq('id', partyId)
      .eq('host_id', user.id)
      .select()
      .single()

    throwIfError(error)

    return getPartyWithMembers(data.id)
  },

  async leaveWatchParty(partyId) {
    const user = await getCurrentUser()

    const { data: party, error: partyError } = await supabase
      .from(TABLES.parties)
      .select('id, host_id')
      .eq('id', partyId)
      .single()

    throwIfError(partyError)

    if (party.host_id === user.id) {
      const { error } = await supabase
        .from(TABLES.parties)
        .update({
          status: 'ended',
          updated_at: new Date().toISOString(),
        })
        .eq('id', partyId)
        .eq('host_id', user.id)

      throwIfError(error)
      return true
    }

    const { error } = await supabase
      .from(TABLES.partyMembers)
      .delete()
      .eq('party_id', partyId)
      .eq('user_id', user.id)

    throwIfError(error)
    return true
  },
}

// Compatibility named exports for existing imports.
export const searchAnime = (...args) => animeService.searchAnime(...args)
export const getPopularAnime = (...args) => animeService.getPopularAnime(...args)
export const getTrendingAnime = (...args) => animeService.getTrendingAnime(...args)
export const getAnimeById = (...args) => animeService.getAnimeById(...args)
export const getAnimeDetails = (...args) => animeService.getAnimeDetails(...args)
export const getAnimeByMalId = (...args) => animeService.getAnimeByMalId(...args)
export const getAnimeRecommendations = (...args) =>
  animeService.getAnimeRecommendations(...args)

export { normalizeAnime }

export default animeService
