
const ANILIST_API = "https://graphql.anilist.co";
const CACHE_DURATION = 5 * 60 * 1000;
const MAX_CACHE_ENTRIES = 150;
const REQUEST_TIMEOUT = 15000;

const cache = new Map();
const pendingRequests = new Map();

/* ------------------------------ GraphQL Fields ----------------------------- */

const CARD_FIELDS = `
  id
  idMal
  type
  format
  status
  title {
    romaji
    english
    native
  }
  description
  season
  seasonYear
  episodes
  duration
  genres
  averageScore
  popularity
  favourites
  countryOfOrigin
  isAdult
  coverImage {
    extraLarge
    large
    medium
    color
  }
  bannerImage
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
  studios {
    nodes {
      id
      name
    }
  }
  nextAiringEpisode {
    airingAt
    timeUntilAiring
    episode
  }
  trailer {
    id
    site
    thumbnail
  }
`;

const ANIME_FIELDS = `
  ${CARD_FIELDS}
  siteUrl
  synonyms
  source
  hashtag
  updatedAt
  rankings {
    rank
    type
    format
    year
    season
    allTime
    context
  }
  streamingEpisodes {
    title
    thumbnail
    url
    site
  }
  airingSchedule(notYetAired: true, page: 1, perPage: 10) {
    nodes {
      id
      airingAt
      timeUntilAiring
      episode
    }
  }
  recommendations(page: 1, perPage: 12) {
    nodes {
      rating
      mediaRecommendation {
        ${CARD_FIELDS}
      }
    }
  }
  relations {
    edges {
      relationType
      node {
        ${CARD_FIELDS}
      }
    }
  }
  characters(sort: [ROLE, RELEVANCE], page: 1, perPage: 12) {
    edges {
      role
      node {
        id
        name {
          full
          native
        }
        image {
          large
          medium
        }
      }
      voiceActors(language: JAPANESE) {
        id
        name {
          full
        }
        image {
          large
          medium
        }
      }
    }
  }
  staff(sort: [RELEVANCE], page: 1, perPage: 12) {
    edges {
      role
      node {
        id
        name {
          full
        }
        image {
          large
          medium
        }
      }
    }
  }
`;

/* -------------------------------- Helpers -------------------------------- */

const cleanOptions = (options = {}) => ({
  page: Math.max(1, Math.floor(Number(options.page) || 1)),
  perPage: Math.min(
    25,
    Math.max(1, Math.floor(Number(options.perPage) || 20))
  ),
});

const getCache = (key) => {
  const entry = cache.get(key);

  if (!entry) return null;

  if (Date.now() - entry.timestamp > CACHE_DURATION) {
    cache.delete(key);
    return null;
  }

  cache.delete(key);
  cache.set(key, entry);

  return entry.value;
};

const setCache = (key, value) => {
  cache.delete(key);

  cache.set(key, {
    value,
    timestamp: Date.now(),
  });

  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey === undefined) break;
    cache.delete(oldestKey);
  }
};

/* ----------------------------- AniList Request ----------------------------- */

const requestAniList = async (query, variables = {}) => {
  const requestKey = JSON.stringify({ query, variables });

  const cached = getCache(requestKey);
  if (cached !== null) return cached;

  if (pendingRequests.has(requestKey)) {
    return pendingRequests.get(requestKey);
  }

  const request = (async () => {
    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT
    );

    try {
      const response = await fetch(ANILIST_API, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ query, variables }),
        signal: controller.signal,
      });

      let result;

      try {
        result = await response.json();
      } catch {
        throw new Error(
          `AniList returned an invalid response (${response.status}).`
        );
      }

      if (!response.ok || result.errors?.length) {
        const messages = result.errors
          ?.map((error) => {
            const location = error.locations?.[0];
            const path = error.path?.join(".");

            return [
              error.message,
              location
                ? `Line ${location.line}, column ${location.column}`
                : "",
              path ? `Path: ${path}` : "",
            ]
              .filter(Boolean)
              .join(" — ");
          })
          .filter(Boolean)
          .join("; ");

        throw new Error(
          messages || `AniList request failed (${response.status}).`
        );
      }

      if (!result.data) {
        throw new Error("AniList returned no data.");
      }

      setCache(requestKey, result.data);
      return result.data;
    } catch (error) {
      if (error.name === "AbortError") {
        throw new Error("AniList request timed out. Please try again.");
      }

      throw error;
    } finally {
      clearTimeout(timeout);
      pendingRequests.delete(requestKey);
    }
  })();

  pendingRequests.set(requestKey, request);

  return request;
};

/* ------------------------------ Normalization ----------------------------- */

const normalizeAnime = (anime) => {
  if (!anime) return null;

  const title = anime.title || {};

  const image =
    anime.coverImage?.extraLarge ||
    anime.coverImage?.large ||
    anime.coverImage?.medium ||
    "";

  const studioNodes = anime.studios?.nodes || [];
  const studios = studioNodes.map((studio) => studio.name);

  const recommendations =
    anime.recommendations?.nodes
      ?.map((item) => ({
        rating: item.rating,
        anime: normalizeAnime(item.mediaRecommendation),
      }))
      .filter((item) => item.anime) || [];

  const relations =
    anime.relations?.edges
      ?.map((edge) => ({
        relation: edge.relationType,
        anime: normalizeAnime(edge.node),
      }))
      .filter((item) => item.anime) || [];

  const characters =
    anime.characters?.edges?.map((edge) => ({
      id: edge.node?.id,
      name: edge.node?.name?.full || "",
      image:
        edge.node?.image?.large ||
        edge.node?.image?.medium ||
        "",
      role: edge.role,
      voiceActors:
        edge.voiceActors?.map((actor) => ({
          id: actor.id,
          name: actor.name?.full || "",
          image:
            actor.image?.large ||
            actor.image?.medium ||
            "",
        })) || [],
    })) || [];

  const staff =
    anime.staff?.edges?.map((edge) => ({
      id: edge.node?.id,
      name: edge.node?.name?.full || "",
      image:
        edge.node?.image?.large ||
        edge.node?.image?.medium ||
        "",
      role: edge.role,
    })) || [];

  const dateString = (date) =>
    date
      ? [date.year, date.month, date.day]
          .filter(Boolean)
          .join("-")
      : null;

  return {
    ...anime,

    title: {
      romaji: title.romaji || "",
      english: title.english || "",
      native: title.native || "",
    },

    title_english: title.english || "",
    title_japanese: title.native || "",
    title_romaji: title.romaji || "",
    titleEnglish: title.english || "",
    titleRomaji: title.romaji || "",

    image,

    images: {
      jpg: {
        image_url: anime.coverImage?.large || image,
        large_image_url: anime.coverImage?.extraLarge || image,
      },
    },

    synopsis: anime.description || "",
    score:
      anime.averageScore != null
        ? anime.averageScore / 10
        : null,

    episodes: anime.episodes ?? null,
    mal_id: anime.idMal ?? null,
    anilist_id: anime.id,

    studios: {
      nodes: studioNodes,
      names: studios,
    },

    airing: anime.status === "RELEASING",

    aired: {
      from: dateString(anime.startDate),
      to: dateString(anime.endDate),
    },

    trailer: anime.trailer
      ? {
          ...anime.trailer,
          youtubeId:
            anime.trailer.site?.toLowerCase() === "youtube"
              ? anime.trailer.id
              : null,
          url:
            anime.trailer.site?.toLowerCase() === "youtube"
              ? `https://www.youtube.com/watch?v=${anime.trailer.id}`
              : null,
        }
      : null,

    nextAiringEpisode: anime.nextAiringEpisode || null,
    airingSchedule: anime.airingSchedule?.nodes || [],
    streamingEpisodes: anime.streamingEpisodes || [],
    recommendations,
    relations,
    characters,
    staff,
  };
};

const normalizeList = (media) =>
  (media || []).map(normalizeAnime).filter(Boolean);

const buildPageInfo = (page) => ({
  currentPage: page?.pageInfo?.currentPage || 1,
  lastPage: page?.pageInfo?.lastPage || 1,
  hasNextPage: Boolean(page?.pageInfo?.hasNextPage),
  total: page?.pageInfo?.total || 0,
  perPage: page?.pageInfo?.perPage || 20,
});

/* ---------------------------------- Search -------------------------------- */

const SEARCH_QUERY = `
  query SearchAnime(
    $search: String,
    $page: Int,
    $perPage: Int,
    $sort: [MediaSort]
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        lastPage
        hasNextPage
        total
        perPage
      }
      media(
        search: $search
        type: ANIME
        sort: $sort
        isAdult: false
      ) {
        ${CARD_FIELDS}
      }
    }
  }
`;

export const searchAnime = async (query, options = {}) => {
  if (!query?.trim()) {
    return {
      results: [],
      pageInfo: buildPageInfo(null),
    };
  }

  const pagination = cleanOptions(options);

  const data = await requestAniList(SEARCH_QUERY, {
    search: query.trim(),
    ...pagination,
    sort: options.sort || ["SEARCH_MATCH", "POPULARITY_DESC"],
  });

  const page = data.Page;

  return {
    results: normalizeList(page.media),
    pageInfo: buildPageInfo(page),
  };
};

/* --------------------------------- Popular -------------------------------- */

const POPULAR_QUERY = `
  query PopularAnime($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        lastPage
        hasNextPage
        total
        perPage
      }
      media(
        type: ANIME
        sort: [POPULARITY_DESC]
        isAdult: false
      ) {
        ${CARD_FIELDS}
      }
    }
  }
`;

export const getPopularAnime = async (options = {}) => {
  const data = await requestAniList(
    POPULAR_QUERY,
    cleanOptions(options)
  );

  const page = data.Page;

  return {
    results: normalizeList(page.media),
    pageInfo: buildPageInfo(page),
  };
};

/* -------------------------------- Trending ------------------------------- */

const TRENDING_QUERY = `
  query TrendingAnime($page: Int, $perPage: Int) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        lastPage
        hasNextPage
        total
        perPage
      }
      media(
        type: ANIME
        sort: [TRENDING_DESC, POPULARITY_DESC]
        isAdult: false
      ) {
        ${CARD_FIELDS}
      }
    }
  }
`;

export const getTrendingAnime = async (options = {}) => {
  const data = await requestAniList(
    TRENDING_QUERY,
    cleanOptions(options)
  );

  const page = data.Page;

  return {
    results: normalizeList(page.media),
    pageInfo: buildPageInfo(page),
  };
};

/* -------------------------------- Seasonal -------------------------------- */

const SEASONAL_QUERY = `
  query SeasonalAnime(
    $page: Int
    $perPage: Int
    $season: MediaSeason
    $seasonYear: Int
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        lastPage
        hasNextPage
        total
        perPage
      }
      media(
        type: ANIME
        season: $season
        seasonYear: $seasonYear
        sort: [POPULARITY_DESC]
        isAdult: false
      ) {
        ${CARD_FIELDS}
      }
    }
  }
`;

export const getSeasonalAnime = async (
  season,
  year,
  options = {}
) => {
  const data = await requestAniList(SEASONAL_QUERY, {
    ...cleanOptions(options),
    season: String(season).toUpperCase(),
    seasonYear: Number(year),
  });

  const page = data.Page;

  return {
    results: normalizeList(page.media),
    pageInfo: buildPageInfo(page),
  };
};

/* -------------------------------- Details --------------------------------- */

const DETAILS_QUERY = `
  query AnimeDetails($id: Int) {
    Media(id: $id, type: ANIME) {
      ${ANIME_FIELDS}
    }
  }
`;

export const getAnimeDetails = async (id) => {
  const animeId = Number(id);

  if (!Number.isInteger(animeId) || animeId <= 0) {
    throw new Error("Invalid AniList anime ID.");
  }

  const data = await requestAniList(DETAILS_QUERY, {
    id: animeId,
  });

  return normalizeAnime(data.Media);
};

/* ------------------------------- MAL Lookup ------------------------------- */

const MAL_QUERY = `
  query AnimeByMalId($idMal: Int) {
    Media(idMal: $idMal, type: ANIME) {
      ${ANIME_FIELDS}
    }
  }
`;

export const getAnimeByMalId = async (id) => {
  const malId = Number(id);

  if (!Number.isInteger(malId) || malId <= 0) {
    throw new Error("Invalid MyAnimeList ID.");
  }

  const data = await requestAniList(MAL_QUERY, {
    idMal: malId,
  });

  return normalizeAnime(data.Media);
};

/* ---------------------------- Recommendations ---------------------------- */

export const getAnimeRecommendations = async (id) => {
  const anime = await getAnimeDetails(id);
  return anime?.recommendations || [];
};

/* ----------------------------- Airing Schedule ---------------------------- */

const AIRING_QUERY = `
  query AiringSchedule(
    $page: Int
    $perPage: Int
    $airingAt_greater: Int
    $airingAt_lesser: Int
  ) {
    Page(page: $page, perPage: $perPage) {
      pageInfo {
        currentPage
        lastPage
        hasNextPage
        total
        perPage
      }
      airingSchedules(
        airingAt_greater: $airingAt_greater
        airingAt_lesser: $airingAt_lesser
        sort: [TIME]
      ) {
        id
        airingAt
        timeUntilAiring
        episode
        media {
          ${CARD_FIELDS}
        }
      }
    }
  }
`;

export const getAiringSchedule = async (options = {}) => {
  const now = Math.floor(Date.now() / 1000);

  const data = await requestAniList(AIRING_QUERY, {
    ...cleanOptions(options),
    airingAt_greater: options.airingAt_greater ?? now,
    airingAt_lesser:
      options.airingAt_lesser ??
      now + 7 * 24 * 60 * 60,
  });

  const page = data.Page;

  return {
    results: (page.airingSchedules || []).map((schedule) => ({
      ...schedule,
      media: normalizeAnime(schedule.media),
    })),
    pageInfo: buildPageInfo(page),
  };
};

/* ---------------------------------- Cache --------------------------------- */

export const clearAnimeCache = () => {
  cache.clear();
};

export const clearAnimeCacheForId = (id) => {
  const numericId = Number(id);

  for (const key of cache.keys()) {
    if (
      key.includes(`"id":${numericId}`) ||
      key.includes(`"idMal":${numericId}`)
    ) {
      cache.delete(key);
    }
  }
};

/* -------------------------------- Exports --------------------------------- */

export { normalizeAnime };

export default {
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
};
