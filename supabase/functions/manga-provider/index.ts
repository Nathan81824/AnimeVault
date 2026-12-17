const MANGADEX_API = "https://api.mangadex.org"
const USER_AGENT = "AnimeVault/1.0 (manga reader)"

// Content ratings AnimeVault is willing to show. Keep ["safe"] for the strict catalogue.
// Adding "suggestive" also lists ecchi series (for example Chained Soldier).
// "erotica" and "pornographic" should stay out.
const ALLOWED_RATINGS = ["safe"]

// Matching a manga by title can try this many different titles (English, romaji, native).
const MAX_TITLES = 4

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
}

// Verified AniList ID -> MangaDex ID mapping.
const MANGADEX_ID_OVERRIDES: Record<string, string> = {
  "149332": "85a8ebda-9959-4244-ad03-a2d9f6a746a2",
}

type MangaDexResponse<T = any> = {
  result?: string
  data?: T
  total?: number
  errors?: Array<{ title?: string; detail?: string }>
  // The at-home endpoint returns these at the top level.
  chapter?: any
  baseUrl?: string
  [key: string]: any
}

// Every failure carries a machine-readable code and a matching HTTP status,
// so the app can tell "not available" apart from "the server broke".
type ErrorCode =
  | "BAD_REQUEST"
  | "NOT_FOUND"
  | "RESTRICTED"
  | "RATE_LIMITED"
  | "UPSTREAM"
  | "INTERNAL"

const STATUS_BY_CODE: Record<ErrorCode, number> = {
  BAD_REQUEST: 400,
  NOT_FOUND: 404,
  RESTRICTED: 403,
  RATE_LIMITED: 429,
  UPSTREAM: 502,
  INTERNAL: 500,
}

class ProviderError extends Error {
  code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.code = code
  }
}

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
    },
  })
}

function errorResponse(error: unknown) {
  if (error instanceof ProviderError) {
    return jsonResponse(
      { error: error.message, code: error.code, source: "MangaDex" },
      STATUS_BY_CODE[error.code],
    )
  }

  const message =
    error instanceof Error ? error.message : "An unexpected error occurred."

  return jsonResponse(
    { error: message, code: "INTERNAL", source: "MangaDex" },
    500,
  )
}

async function mangaDexRequest<T = any>(
  path: string,
): Promise<MangaDexResponse<T>> {
  const response = await fetch(`${MANGADEX_API}${path}`, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
    },
  })

  const text = await response.text()

  let result: MangaDexResponse<T>

  try {
    result = JSON.parse(text)
  } catch {
    throw new ProviderError(
      "UPSTREAM",
      `MangaDex returned an invalid response (HTTP ${response.status}).`,
    )
  }

  if (!response.ok) {
    const detail = result.errors
      ?.map((item) => item.detail || item.title)
      .filter(Boolean)
      .join("; ")

    if (response.status === 429) {
      throw new ProviderError(
        "RATE_LIMITED",
        "MangaDex is receiving too many requests. Please try again shortly.",
      )
    }

    if (response.status === 404) {
      throw new ProviderError("NOT_FOUND", detail || "MangaDex could not find that item.")
    }

    throw new ProviderError(
      "UPSTREAM",
      detail || `MangaDex request failed with HTTP ${response.status}.`,
    )
  }

  return result
}

function normalizeTitle(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]/g, "")
}

function isAllowedManga(manga: any) {
  return ALLOWED_RATINGS.includes(manga?.attributes?.contentRating)
}

function appendAllowedRatings(params: URLSearchParams) {
  ALLOWED_RATINGS.forEach((rating) => params.append("contentRating[]", rating))
}

// Every title a MangaDex entry is known by (main title plus alternative titles).
function getEntryTitles(manga: any): string[] {
  const attributes = manga?.attributes || {}
  const main = Object.values(attributes.title || {})
  const alternatives = (attributes.altTitles || []).flatMap(
    (entry: Record<string, string>) => Object.values(entry),
  )

  return [...main, ...alternatives].filter(
    (value): value is string => typeof value === "string",
  )
}

// Accepts the new `titles` list and the old single `title`, removes blanks and duplicates.
function collectTitles(body: any): string[] {
  const raw: unknown[] = [
    ...(Array.isArray(body?.titles) ? body.titles : []),
    body?.title,
  ]

  const seen = new Set<string>()
  const titles: string[] = []

  for (const value of raw) {
    if (typeof value !== "string") continue

    const trimmed = value.trim()
    const key = normalizeTitle(trimmed)

    if (!trimmed || !key || seen.has(key)) continue

    seen.add(key)
    titles.push(trimmed)
  }

  return titles.slice(0, MAX_TITLES)
}

async function searchByTitle(title: string, ratings: string[]) {
  const params = new URLSearchParams()
  params.set("title", title)
  params.set("limit", "100")
  ratings.forEach((rating) => params.append("contentRating[]", rating))
  params.append("includes[]", "cover_art")

  const response = await mangaDexRequest(`/manga?${params.toString()}`)

  return (response.data || []) as any[]
}

// Prefers an exact AniList link, then an exact title match against any supplied title.
function pickMatch(results: any[], anilistId: number, titles: string[]) {
  const linked = results.find(
    (item) => String(item.attributes?.links?.al || "") === String(anilistId),
  )

  if (linked) return linked

  const targets = new Set(titles.map(normalizeTitle))

  return results.find((item) =>
    getEntryTitles(item).some((candidate) => targets.has(normalizeTitle(candidate))),
  )
}

async function findManga(anilistId: number, titles: string[]) {
  const mappedId = MANGADEX_ID_OVERRIDES[String(anilistId)]

  // First, use a known MangaDex ID when one exists.
  if (mappedId) {
    const response = await mangaDexRequest(
      `/manga/${mappedId}?includes[]=cover_art`,
    )

    const manga = response.data

    if (!manga?.id) {
      throw new ProviderError(
        "NOT_FOUND",
        "The mapped MangaDex manga could not be found.",
      )
    }

    if (!isAllowedManga(manga)) {
      throw new ProviderError(
        "RESTRICTED",
        "This manga is not classified as safe on MangaDex, so AnimeVault cannot show its chapters.",
      )
    }

    return manga
  }

  if (!titles.length) {
    throw new ProviderError("BAD_REQUEST", "A manga title is required.")
  }

  // Search each known title until one gives a match. Results are collected,
  // so an exact title match can be found even if an earlier title missed.
  const collected = new Map<string, any>()

  for (const title of titles) {
    const results = await searchByTitle(title, ALLOWED_RATINGS)

    results.forEach((item) => collected.set(item.id, item))

    const match = pickMatch(Array.from(collected.values()), anilistId, titles)

    if (match) return match
  }

  // Nothing allowed matched. Check whether the manga exists under a stricter rating,
  // so the app can say "not in the catalogue" instead of "not found".
  const allRatings = ["safe", "suggestive", "erotica", "pornographic"]

  for (const title of titles) {
    const results = await searchByTitle(title, allRatings)
    const match = pickMatch(results, anilistId, titles)

    if (match) {
      throw new ProviderError(
        "RESTRICTED",
        "This manga is not classified as safe on MangaDex, so AnimeVault cannot show its chapters.",
      )
    }
  }

  throw new ProviderError(
    "NOT_FOUND",
    `Could not find an exact safe MangaDex match for "${titles[0]}".`,
  )
}

function getCoverFile(manga: any) {
  const cover = manga?.relationships?.find(
    (relationship: any) => relationship.type === "cover_art",
  )

  return cover?.attributes?.fileName || null
}

function normalizeChapter(chapter: any) {
  const attributes = chapter.attributes || {}

  const group = chapter.relationships?.find(
    (relationship: any) => relationship.type === "scanlation_group",
  )

  const manga = chapter.relationships?.find(
    (relationship: any) => relationship.type === "manga",
  )

  return {
    id: chapter.id,
    chapter: attributes.chapter || "",
    title: attributes.title || "",
    volume: attributes.volume || "",
    pages: attributes.pages || 0,
    translatedLanguage: attributes.translatedLanguage || "",
    publishAt: attributes.publishAt || null,
    readableAt: attributes.readableAt || null,
    externalUrl: attributes.externalUrl || null,
    scanlationGroup: group?.attributes?.name || "Unknown group",
    scanlationGroupId: group?.id || null,
    mangaId: manga?.id || null,
    source: "MangaDex",
    sourceUrl: `https://mangadex.org/chapter/${chapter.id}`,
  }
}

async function getChapters(anilistId: number, titles: string[]) {
  if (!Number.isFinite(anilistId) || anilistId <= 0) {
    throw new ProviderError("BAD_REQUEST", "A valid AniList manga ID is required.")
  }

  const manga = await findManga(anilistId, titles)

  const chapters: any[] = []
  const limit = 100
  let offset = 0
  let total = 0

  // MangaDex supports up to 100 chapters per feed request.
  // Continue through the pages until all available results are loaded.
  while (true) {
    const params = new URLSearchParams()

    params.set("limit", String(limit))
    params.set("offset", String(offset))
    params.set("order[chapter]", "asc")

    params.append("translatedLanguage[]", "en")
    appendAllowedRatings(params)
    params.append("includes[]", "scanlation_group")
    params.append("includes[]", "manga")
    params.set("includeUnavailable", "0")
    params.set("includeExternalUrl", "0")

    const response = await mangaDexRequest(
      `/manga/${manga.id}/feed?${params.toString()}`,
    )

    const batch = response.data || []

    total = response.total || 0

    if (!batch.length) break

    chapters.push(...batch.map(normalizeChapter))

    offset += batch.length

    if (offset >= total || batch.length < limit) break

    // Avoid an accidental unbounded pagination loop.
    if (offset >= 5000) break
  }

  return {
    mangaId: manga.id,
    mangaTitle:
      manga.attributes?.title?.en ||
      Object.values(manga.attributes?.title || {})[0] ||
      titles[0],
    coverFile: getCoverFile(manga),
    chapters,
    total: chapters.length,
    source: "MangaDex",
    sourceUrl: `https://mangadex.org/title/${manga.id}`,
  }
}

async function getChapterPages(chapterId: string) {
  if (!chapterId) {
    throw new ProviderError("BAD_REQUEST", "A chapter ID is required.")
  }

  const response = await mangaDexRequest(
    `/at-home/server/${encodeURIComponent(chapterId)}`,
  )

  const chapter = response.chapter
  const baseUrl = response.baseUrl

  if (!chapter || !baseUrl) {
    throw new ProviderError(
      "UPSTREAM",
      "MangaDex did not return chapter image information.",
    )
  }

  const files: string[] = chapter.dataSaver || []

  if (!files.length) {
    throw new ProviderError(
      "NOT_FOUND",
      "No readable pages were returned for this chapter.",
    )
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")

  if (!supabaseUrl) {
    throw new ProviderError(
      "INTERNAL",
      "SUPABASE_URL is not configured in the Edge Function.",
    )
  }

  const pages = files.map((fileName, index) => ({
    page: index + 1,
    index,
    fileName,
    url:
      `${supabaseUrl}/functions/v1/manga-provider` +
      `?action=image` +
      `&chapterId=${encodeURIComponent(chapterId)}` +
      `&page=${index}`,
  }))

  return {
    chapterId,
    pages,
    total: pages.length,
    source: "MangaDex",
    sourceUrl: `https://mangadex.org/chapter/${chapterId}`,
  }
}

async function proxyChapterImage(chapterId: string, pageIndex: number) {
  if (!chapterId) {
    return new Response("Missing chapter ID.", {
      status: 400,
      headers: corsHeaders,
    })
  }

  if (!Number.isInteger(pageIndex) || pageIndex < 0) {
    return new Response("Invalid page number.", {
      status: 400,
      headers: corsHeaders,
    })
  }

  const response = await mangaDexRequest(
    `/at-home/server/${encodeURIComponent(chapterId)}`,
  )

  const chapter = response.chapter
  const baseUrl = response.baseUrl
  const files: string[] = chapter?.dataSaver || []

  if (!baseUrl || !files[pageIndex]) {
    return new Response("Chapter page not found.", {
      status: 404,
      headers: corsHeaders,
    })
  }

  const fileName = files[pageIndex]
  const imageUrl =
    `${baseUrl}/data-saver/${chapter.hash}/${encodeURIComponent(fileName)}`

  const imageResponse = await fetch(imageUrl, {
    headers: {
      "User-Agent": USER_AGENT,
    },
  })

  if (!imageResponse.ok) {
    return new Response("Could not load the manga page from MangaDex.", {
      status: imageResponse.status,
      headers: corsHeaders,
    })
  }

  const contentType =
    imageResponse.headers.get("content-type") || "image/jpeg"

  return new Response(imageResponse.body, {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600",
    },
  })
}

Deno.serve(async (request: Request) => {
  // Handle browser CORS preflight.
  if (request.method === "OPTIONS") {
    return new Response("ok", {
      headers: corsHeaders,
    })
  }

  try {
    const url = new URL(request.url)

    // Image requests use GET.
    if (request.method === "GET") {
      const action = url.searchParams.get("action")

      if (action === "image") {
        const chapterId = url.searchParams.get("chapterId") || ""
        const page = Number(url.searchParams.get("page"))

        return await proxyChapterImage(chapterId, page)
      }

      return jsonResponse(
        { error: "Unknown GET action.", code: "BAD_REQUEST" },
        400,
      )
    }

    if (request.method !== "POST") {
      return jsonResponse(
        { error: "Method not allowed.", code: "BAD_REQUEST" },
        405,
      )
    }

    const body = await request.json()
    const action = body?.action

    if (action === "getChapters") {
      const anilistId = Number(body.anilistId)
      const titles = collectTitles(body)

      return jsonResponse(await getChapters(anilistId, titles))
    }

    if (action === "getPages") {
      const chapterId = String(body.chapterId || "").trim()

      return jsonResponse(await getChapterPages(chapterId))
    }

    return jsonResponse(
      {
        error: "Unknown action. Use getChapters or getPages.",
        code: "BAD_REQUEST",
      },
      400,
    )
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)

    console.error("[Manga Provider]", message)

    return errorResponse(error)
  }
})