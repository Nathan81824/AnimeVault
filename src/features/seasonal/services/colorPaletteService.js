
import { supabase } from '../../../lib/supabase'
import colorDiscoveryService from './colorDiscoveryService'

const FUNCTION_NAME = 'color-palette'

const CACHE_KEY = 'anime-vault-color-palettes-v9'
const CACHE_DURATION = 6 * 60 * 60 * 1000
const REQUEST_TIMEOUT = 20000
const MAX_CACHE_ENTRIES = 50

function createAbortError(message = 'Palette generation was cancelled.') {
  const error = new Error(message)
  error.name = 'AbortError'
  return error
}

function createTimeoutError(message = 'The color palette request timed out.') {
  const error = new Error(message)
  error.name = 'TimeoutError'
  return error
}

function normalizeHex(value) {
  if (typeof value !== 'string') return null

  let hex = value.trim().replace(/^#/, '')

  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex
      .split('')
      .map((character) => character + character)
      .join('')
  }

  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return null
  }

  return `#${hex.toLowerCase()}`
}

function hexToRgb(hex) {
  const normalized = normalizeHex(hex)

  if (!normalized) return null

  const value = normalized.slice(1)

  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

function rgbToHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) {
    return null
  }

  const channels = rgb.slice(0, 3).map((channel) => {
    const number = Number(channel)

    if (!Number.isFinite(number)) return null

    return Math.max(0, Math.min(255, Math.round(number)))
  })

  if (channels.some((channel) => channel === null)) {
    return null
  }

  return `#${channels
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

function normalizePalette(palette) {
  if (!Array.isArray(palette)) return []

  return palette
    .map((color) => {
      if (Array.isArray(color)) {
        return rgbToHex(color)
      }

      if (color && typeof color === 'object') {
        if (Array.isArray(color.rgb)) {
          return rgbToHex(color.rgb)
        }

        if (typeof color.hex === 'string') {
          return normalizeHex(color.hex)
        }

        if (typeof color.color === 'string') {
          return normalizeHex(color.color)
        }
      }

      return normalizeHex(color)
    })
    .filter(Boolean)
    .slice(0, 5)
}

function normalizeSeedColors(seedColors = []) {
  if (!Array.isArray(seedColors)) return []

  return seedColors
    .map((color) => {
      if (Array.isArray(color)) {
        const channels = color.slice(0, 3).map((channel) => {
          const number = Number(channel)

          if (!Number.isFinite(number)) return null

          return Math.max(0, Math.min(255, Math.round(number)))
        })

        return channels.length === 3 &&
          channels.every((channel) => channel !== null)
          ? channels
          : null
      }

      if (color && typeof color === 'object') {
        if (Array.isArray(color.rgb)) {
          return normalizeSeedColors([color.rgb])[0] || null
        }

        if (typeof color.hex === 'string') {
          return hexToRgb(color.hex)
        }

        if (typeof color.color === 'string') {
          return hexToRgb(color.color)
        }
      }

      const hex = normalizeHex(color)

      return hex ? hexToRgb(hex) : null
    })
    .filter(
      (color) =>
        Array.isArray(color) &&
        color.length === 3 &&
        color.every(Number.isFinite),
    )
    .slice(0, 5)
}

function getStorage() {
  try {
    return typeof localStorage !== 'undefined'
      ? localStorage
      : null
  } catch {
    return null
  }
}

function readCache() {
  const storage = getStorage()

  if (!storage) return {}

  try {
    const cache = JSON.parse(storage.getItem(CACHE_KEY) || '{}')

    return cache &&
      typeof cache === 'object' &&
      !Array.isArray(cache)
      ? cache
      : {}
  } catch {
    return {}
  }
}

function writeCache(cache) {
  const storage = getStorage()

  if (!storage) return

  try {
    storage.setItem(CACHE_KEY, JSON.stringify(cache))
  } catch (error) {
    console.warn('[Color Palette] Cache unavailable:', error)
  }
}

function createSeedSignature(seedColors) {
  return seedColors.length
    ? seedColors.map((rgb) => rgb.join(',')).join('|')
    : 'random'
}

function getCacheKey(model, eventId, seedColors) {
  return [
    String(model || 'default'),
    String(eventId || 'general'),
    createSeedSignature(seedColors),
  ].join(':')
}

function getCachedPalette(key) {
  const cache = readCache()
  const entry = cache[key]

  if (
    !entry ||
    !Array.isArray(entry.palette) ||
    typeof entry.timestamp !== 'number'
  ) {
    return null
  }

  if (Date.now() - entry.timestamp > CACHE_DURATION) {
    delete cache[key]
    writeCache(cache)
    return null
  }

  const palette = normalizePalette(entry.palette)

  return palette.length >= 3 ? palette : null
}

function saveCachedPalette(key, palette) {
  const cache = readCache()

  cache[key] = {
    palette: normalizePalette(palette),
    timestamp: Date.now(),
  }

  const entries = Object.entries(cache)
    .sort((a, b) => b[1].timestamp - a[1].timestamp)
    .slice(0, MAX_CACHE_ENTRIES)

  writeCache(Object.fromEntries(entries))
}

function buildThemeColors(palette = []) {
  const colors = normalizePalette(palette)

  if (colors.length < 3) {
    return {}
  }

  const [primary, secondary, accent, highlight, surfaceAccent] = colors

  return {
    primary,
    secondary,
    accent,
    ...(highlight && { highlight }),
    ...(surfaceAccent && { surfaceAccent }),
  }
}

function createColormindInput(seedColors) {
  const input = Array(5).fill('N')

  seedColors.slice(0, 5).forEach((rgb, index) => {
    input[index] = rgb
  })

  return input
}

function extractPalette(data) {
  const candidates = [
    data?.result,
    data?.palette,
    data?.colors,
    data?.data?.result,
    data?.data?.palette,
  ]

  for (const candidate of candidates) {
    const palette = normalizePalette(candidate)

    if (palette.length >= 3) {
      return palette
    }
  }

  return []
}

async function requestPalette({ model, seedColors, signal }) {
  if (signal?.aborted) {
    throw createAbortError()
  }

  let timeoutId
  let abortHandler

  const requestPromise = supabase.functions.invoke(FUNCTION_NAME, {
    body: {
      model,
      input: createColormindInput(seedColors),
    },
  })

  const timeoutPromise = new Promise((resolve, reject) => {
    timeoutId = setTimeout(() => {
      reject(createTimeoutError())
    }, REQUEST_TIMEOUT)

    if (signal) {
      abortHandler = () => {
        reject(createAbortError())
      }

      signal.addEventListener('abort', abortHandler, {
        once: true,
      })

      if (signal.aborted) {
        reject(createAbortError())
      }
    }
  })

  try {
    const result = await Promise.race([
      requestPromise,
      timeoutPromise,
    ])

    if (signal?.aborted) {
      throw createAbortError()
    }

    if (result?.error) {
      throw result.error
    }

    const data = result?.data

    if (!data) {
      throw new Error('The palette service returned an empty response.')
    }

    if (data.success === false) {
      throw new Error(
        data.error || 'The palette service could not generate colors.',
      )
    }

    const palette = extractPalette(data)

    if (palette.length < 3) {
      throw new Error(
        'The palette service returned fewer than three valid colors.',
      )
    }

    return palette
  } finally {
    clearTimeout(timeoutId)

    if (signal && abortHandler) {
      signal.removeEventListener('abort', abortHandler)
    }
  }
}

function createResult({
  success = false,
  palette = [],
  source = 'unavailable',
  model = 'default',
  eventId = null,
  eventName = null,
  seedColors = [],
  discovery = null,
  error = null,
}) {
  const normalizedPalette = normalizePalette(palette)

  return {
    success,
    palette: normalizedPalette,
    colors: buildThemeColors(normalizedPalette),
    source,
    model,
    eventId,
    eventName,
    seedColors,
    ...(discovery && { discovery }),
    ...(error && { error }),
  }
}

const colorPaletteService = {
  async generatePalette({
    model = 'default',
    eventId = null,
    eventName = null,
    seedColors = [],
    imageUrls = [],
    discoverColors = false,
    forceRefresh = false,
    signal,
  } = {}) {
    let normalizedSeeds = normalizeSeedColors(seedColors)
    let discoveryResult = null

    if (signal?.aborted) {
      return createResult({
        source: 'cancelled',
        model,
        eventId,
        eventName,
        seedColors: normalizedSeeds,
        error: createAbortError(),
      })
    }

    if (discoverColors && normalizedSeeds.length === 0) {
      if (!eventName) {
        return createResult({
          source: 'unavailable',
          model,
          eventId,
          eventName,
          seedColors: [],
          error: new Error(
            'An event name is required for seasonal color discovery.',
          ),
        })
      }

      try {
        discoveryResult =
          await colorDiscoveryService.discoverColors({
            event: eventName,
            imageUrls,
            forceRefresh,
            signal,
          })
      } catch (error) {
        return createResult({
          source: signal?.aborted ? 'cancelled' : 'discovery-failed',
          model,
          eventId,
          eventName,
          seedColors: [],
          error: signal?.aborted ? createAbortError() : error,
        })
      }

      if (signal?.aborted) {
        return createResult({
          source: 'cancelled',
          model,
          eventId,
          eventName,
          discovery: discoveryResult,
          error: createAbortError(),
        })
      }

      if (!discoveryResult?.success) {
        return createResult({
          source: 'discovery-failed',
          model,
          eventId,
          eventName,
          discovery: discoveryResult,
          error: new Error(
            discoveryResult?.error ||
              'Seasonal image color discovery failed.',
          ),
        })
      }

      normalizedSeeds = normalizeSeedColors(
        discoveryResult.rgb ||
          discoveryResult.colors ||
          discoveryResult.palette,
      )

      if (!normalizedSeeds.length) {
        return createResult({
          source: 'discovery-failed',
          model,
          eventId,
          eventName,
          discovery: discoveryResult,
          error: new Error(
            'Image discovery did not return usable colors.',
          ),
        })
      }
    }

    if (signal?.aborted) {
      return createResult({
        source: 'cancelled',
        model,
        eventId,
        eventName,
        seedColors: normalizedSeeds,
        discovery: discoveryResult,
        error: createAbortError(),
      })
    }

    const cacheKey = getCacheKey(
      model,
      eventId || eventName,
      normalizedSeeds,
    )

    if (!forceRefresh) {
      const cachedPalette = getCachedPalette(cacheKey)

      if (cachedPalette) {
        return createResult({
          success: true,
          palette: cachedPalette,
          source: 'cache',
          model,
          eventId,
          eventName,
          seedColors: normalizedSeeds,
          discovery: discoveryResult,
        })
      }
    }

    try {
      const palette = await requestPalette({
        model,
        seedColors: normalizedSeeds,
        signal,
      })

      if (signal?.aborted) {
        throw createAbortError()
      }

      saveCachedPalette(cacheKey, palette)

      return createResult({
        success: true,
        palette,
        source: 'colormind-edge-function',
        model,
        eventId,
        eventName,
        seedColors: normalizedSeeds,
        discovery: discoveryResult,
      })
    } catch (error) {
      if (error?.name === 'AbortError' || signal?.aborted) {
        return createResult({
          source: 'cancelled',
          model,
          eventId,
          eventName,
          seedColors: normalizedSeeds,
          discovery: discoveryResult,
          error: createAbortError(),
        })
      }

      const cachedPalette = getCachedPalette(cacheKey)

      if (cachedPalette) {
        return createResult({
          success: true,
          palette: cachedPalette,
          source: 'cache-fallback',
          model,
          eventId,
          eventName,
          seedColors: normalizedSeeds,
          discovery: discoveryResult,
          error,
        })
      }

      return createResult({
        source: 'unavailable',
        model,
        eventId,
        eventName,
        seedColors: normalizedSeeds,
        discovery: discoveryResult,
        error,
      })
    }
  },

  async generateEventPalette({
    event,
    eventId,
    imageUrls = [],
    forceRefresh = false,
    signal,
  } = {}) {
    const eventName =
      typeof event === 'string'
        ? event.trim()
        : event?.title ||
          event?.name ||
          event?.description

    if (!eventName) {
      return createResult({
        source: 'unavailable',
        error: new Error('Event name is required.'),
      })
    }

    return colorPaletteService.generatePalette({
      model: 'default',
      eventId: eventId || event?.id || eventName,
      eventName,
      imageUrls,
      discoverColors: true,
      forceRefresh,
      signal,
    })
  },

  getPalette(options = {}) {
    return colorPaletteService.generatePalette(options)
  },

  buildThemeColors,

  normalizeSeedColors,

  normalizePalette,

  clearCache() {
    const storage = getStorage()

    if (!storage) return

    try {
      storage.removeItem(CACHE_KEY)
    } catch (error) {
      console.warn(
        '[Color Palette] Could not clear cache:',
        error,
      )
    }
  },
}

export default colorPaletteService
