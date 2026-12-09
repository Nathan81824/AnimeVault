
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const MAX_IMAGES = 6
const MAX_IMAGE_SIZE = 400000
const SEARCH_TIMEOUT = 15000
const IMAGE_TIMEOUT = 10000

const ALLOWED_IMAGE_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]

const jsonResponse = (data: unknown, status = 200) => {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  })
}

const toBase64 = (bytes: Uint8Array) => {
  let binary = ''
  const chunkSize = 8192

  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(
      ...bytes.subarray(i, i + chunkSize),
    )
  }

  return btoa(binary)
}

type WikimediaImage = {
  title?: string
  imageinfo?: Array<{
    thumburl?: string
    descriptionurl?: string
    extmetadata?: {
      LicenseShortName?: { value?: string }
      Artist?: { value?: string }
    }
  }>
}

type ImageReference = {
  title: string
  pageUrl: string
  license: string
  artist: string
}

async function searchWikimedia(query: string) {
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '6',
    gsrlimit: '12',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '320',
    iiextmetadatafilter: 'LicenseShortName|Artist',
    format: 'json',
    origin: '*',
  })

  const controller = new AbortController()

  const timeout = setTimeout(
    () => controller.abort(),
    SEARCH_TIMEOUT,
  )

  try {
    const response = await fetch(
      `https://commons.wikimedia.org/w/api.php?${params.toString()}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AnimeVaultSeasonalTheme/2.0',
        },
        signal: controller.signal,
      },
    )

    if (!response.ok) {
      throw new Error(
        `Wikimedia search failed: ${response.status}`,
      )
    }

    const data = await response.json()

    return Object.values(
      data.query?.pages ?? {},
    ) as WikimediaImage[]
  } finally {
    clearTimeout(timeout)
  }
}

async function downloadImage(
  imageUrl: string,
): Promise<string | null> {
  if (!imageUrl.startsWith('https://upload.wikimedia.org/')) {
    return null
  }

  const controller = new AbortController()

  const timeout = setTimeout(
    () => controller.abort(),
    IMAGE_TIMEOUT,
  )

  try {
    const response = await fetch(imageUrl, {
      signal: controller.signal,
    })

    if (!response.ok) return null

    const contentType = (
      response.headers.get('content-type') || ''
    )
      .split(';')[0]
      .trim()
      .toLowerCase()

    if (!ALLOWED_IMAGE_TYPES.includes(contentType)) {
      return null
    }

    const contentLength = Number(
      response.headers.get('content-length') || 0,
    )

    if (contentLength > MAX_IMAGE_SIZE) {
      return null
    }

    const buffer = await response.arrayBuffer()

    if (
      buffer.byteLength === 0 ||
      buffer.byteLength > MAX_IMAGE_SIZE
    ) {
      return null
    }

    const base64 = toBase64(new Uint8Array(buffer))

    return `data:${contentType};base64,${base64}`
  } catch (error) {
    console.warn(
      'Could not download Wikimedia image:',
      error,
    )

    return null
  } finally {
    clearTimeout(timeout)
  }
}

async function collectImages(
  pages: WikimediaImage[],
  images: string[],
  references: ImageReference[],
) {
  for (const page of pages) {
    if (images.length >= MAX_IMAGES) break

    const info = page.imageinfo?.[0]
    const imageUrl = info?.thumburl

    if (!imageUrl) continue

    const image = await downloadImage(imageUrl)

    if (!image) continue

    images.push(image)

    references.push({
      title: page.title || 'Wikimedia image',
      pageUrl: info?.descriptionurl || '',
      license:
        info?.extmetadata?.LicenseShortName?.value ||
        'See file page',
      artist:
        info?.extmetadata?.Artist?.value ||
        'See file page',
    })
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      headers: corsHeaders,
    })
  }

  if (req.method !== 'POST') {
    return jsonResponse(
      { success: false, error: 'Method not allowed' },
      405,
    )
  }

  try {
    const body = await req.json()
    const eventName =
      typeof body?.eventName === 'string'
        ? body.eventName.trim()
        : ''

    if (!eventName || eventName.length > 150) {
      return jsonResponse(
        {
          success: false,
          error: 'A valid eventName is required.',
        },
        400,
      )
    }

    const searchQueries = [
      `${eventName} decorations`,
      `${eventName} celebration`,
    ]

    const images: string[] = []
    const references: ImageReference[] = []
    const attemptedQueries: string[] = []

    for (const query of searchQueries) {
      if (images.length >= MAX_IMAGES) break

      attemptedQueries.push(query)

      try {
        const pages = await searchWikimedia(query)

        await collectImages(
          pages,
          images,
          references,
        )
      } catch (error) {
        console.warn(
          `Image search failed for "${query}":`,
          error,
        )
      }
    }

    if (images.length === 0) {
      return jsonResponse({
        success: false,
        images: [],
        references: [],
        query: attemptedQueries,
        count: 0,
        source: 'Wikimedia Commons',
        message: 'No usable seasonal images were found.',
      })
    }

    return jsonResponse({
      success: true,
      images,
      references,
      query: attemptedQueries,
      count: images.length,
      source: 'Wikimedia Commons',
    })
  } catch (error) {
    console.error('Color image search error:', error)

    return jsonResponse(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Unexpected image search error.',
      },
      500,
    )
  }
})
