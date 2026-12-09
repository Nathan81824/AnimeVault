
import { supabase } from '../../../lib/supabase'

const CACHE_KEY = 'anime-vault-color-discovery-v3'
const CACHE_DURATION = 6 * 60 * 60 * 1000
const REQUEST_TIMEOUT = 75000
const MAX_IMAGES = 6
const COLORS_PER_IMAGE = 5

function createAbortError() {
  return new DOMException('The operation was aborted.', 'AbortError')
}

function throwIfAborted(signal) {
  if (signal?.aborted) {
    throw createAbortError()
  }
}

const colorDiscoveryService = {
  cache: new Map(),

  normalizeEventName(event) {
    if (typeof event === 'string') {
      return event.trim()
    }

    return String(
      event?.title ||
      event?.name ||
      event?.themeName ||
      event?.description ||
      '',
    ).trim()
  },

  getCacheKey(eventName) {
    return `${CACHE_KEY}:${eventName.toLowerCase()}`
  },

  getCachedColors(eventName) {
    const key = this.getCacheKey(eventName)

    const memoryCache = this.cache.get(key)

    if (
      memoryCache &&
      Date.now() - memoryCache.timestamp <= CACHE_DURATION
    ) {
      return memoryCache.colors
    }

    try {
      if (typeof localStorage === 'undefined') {
        return null
      }

      const cached = localStorage.getItem(key)

      if (!cached) return null

      const parsed = JSON.parse(cached)

      if (
        !parsed ||
        !Array.isArray(parsed.colors) ||
        Date.now() - parsed.timestamp > CACHE_DURATION
      ) {
        localStorage.removeItem(key)
        return null
      }

      this.cache.set(key, parsed)

      return parsed.colors
    } catch {
      return null
    }
  },

  saveCachedColors(eventName, colors) {
    const key = this.getCacheKey(eventName)

    const entry = {
      timestamp: Date.now(),
      colors,
    }

    this.cache.set(key, entry)

    try {
      if (typeof localStorage === 'undefined') return

      localStorage.setItem(key, JSON.stringify(entry))
    } catch {
      // Storage may be unavailable.
    }
  },

  async searchImageReferences(eventName, signal) {
    throwIfAborted(signal)

    let timeoutId
    let abortHandler

    try {
      const request = supabase.functions.invoke(
        'color-image-search',
        {
          body: {
            eventName,
          },
        },
      )

      const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(
            new Error('Seasonal image search timed out.'),
          )
        }, REQUEST_TIMEOUT)
      })

      const aborted = new Promise((_, reject) => {
        if (!signal) return

        abortHandler = () => {
          reject(createAbortError())
        }

        signal.addEventListener('abort', abortHandler, {
          once: true,
        })
      })

      const result = await Promise.race([
        request,
        timeout,
        ...(signal ? [aborted] : []),
      ])

      throwIfAborted(signal)

      if (result.error) {
        throw new Error(
          result.error.message ||
          'Seasonal image search failed.',
        )
      }

      const data = result.data

      if (!data?.success || !Array.isArray(data.images)) {
        throw new Error(
          data?.message ||
          data?.error ||
          'No seasonal images were found.',
        )
      }

      return data.images
        .filter(
          (image) =>
            typeof image === 'string' &&
            image.startsWith('data:image/'),
        )
        .slice(0, MAX_IMAGES)
    } finally {
      clearTimeout(timeoutId)

      if (signal && abortHandler) {
        signal.removeEventListener('abort', abortHandler)
      }
    }
  },

  async fetchImage(url, signal) {
    throwIfAborted(signal)

    const response = await fetch(url, {
      signal,
      credentials: 'omit',
    })

    if (!response.ok) {
      throw new Error(
        `Image request failed: ${response.status}`,
      )
    }

    const blob = await response.blob()

    if (!blob.type.startsWith('image/')) {
      throw new Error('The response is not an image.')
    }

    throwIfAborted(signal)

    if (typeof createImageBitmap === 'function') {
      return createImageBitmap(blob)
    }

    return new Promise((resolve, reject) => {
      const image = new Image()
      const objectUrl = URL.createObjectURL(blob)

      const cleanup = () => {
        URL.revokeObjectURL(objectUrl)
        image.onload = null
        image.onerror = null
      }

      image.onload = () => {
        cleanup()
        resolve(image)
      }

      image.onerror = () => {
        cleanup()
        reject(new Error('Could not decode the image.'))
      }

      image.src = objectUrl

      if (signal) {
        const abortHandler = () => {
          cleanup()
          image.src = ''
          reject(createAbortError())
        }

        signal.addEventListener('abort', abortHandler, {
          once: true,
        })
      }
    })
  },

  async extractColorsFromImage(image, signal) {
    throwIfAborted(signal)

    if (!image?.width || !image?.height) {
      throw new Error('Invalid image dimensions.')
    }

    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d', {
      willReadFrequently: true,
    })

    if (!context) {
      throw new Error('Canvas is unavailable.')
    }

    const width = 100
    const height = Math.max(
      1,
      Math.round((image.height / image.width) * width),
    )

    canvas.width = width
    canvas.height = height

    context.drawImage(image, 0, 0, width, height)

    const pixels = context.getImageData(
      0,
      0,
      width,
      height,
    ).data

    const buckets = new Map()

    for (let i = 0; i < pixels.length; i += 4) {
      if (signal?.aborted) {
        throw createAbortError()
      }

      if (pixels[i + 3] < 200) continue

      const r = Math.min(
        255,
        Math.round(pixels[i] / 24) * 24,
      )

      const g = Math.min(
        255,
        Math.round(pixels[i + 1] / 24) * 24,
      )

      const b = Math.min(
        255,
        Math.round(pixels[i + 2] / 24) * 24,
      )

      const key = `${r},${g},${b}`

      buckets.set(
        key,
        (buckets.get(key) || 0) + 1,
      )
    }

    return [...buckets.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, COLORS_PER_IMAGE)
      .map(([rgb]) => {
        const [r, g, b] = rgb.split(',').map(Number)

        return {
          rgb: [r, g, b],
          hex: this.rgbToHex(r, g, b),
        }
      })
  },

  rgbToHex(r, g, b) {
    return (
      '#' +
      [r, g, b]
        .map((value) =>
          Math.max(0, Math.min(255, value))
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    ).toUpperCase()
  },

  rankColors(colorGroups) {
    const frequency = new Map()

    for (const group of colorGroups) {
      for (const color of group) {
        const key = color.rgb.join(',')

        frequency.set(
          key,
          (frequency.get(key) || 0) + 1,
        )
      }
    }

    return [...frequency.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([rgb]) =>
        rgb.split(',').map(Number),
      )
  },

  async discoverColors({
    event,
    imageUrls = [],
    forceRefresh = false,
    signal,
  } = {}) {
    const eventName = this.normalizeEventName(event)

    if (!eventName) {
      return {
        success: false,
        colors: [],
        rgb: [],
        source: null,
        error: 'An event name is required.',
      }
    }

    if (signal?.aborted) {
      return {
        success: false,
        cancelled: true,
        colors: [],
        rgb: [],
        source: null,
        error: 'Color discovery was cancelled.',
      }
    }

    if (!forceRefresh) {
      const cached = this.getCachedColors(eventName)

      if (cached?.length) {
        return {
          success: true,
          colors: cached.map((rgb) =>
            this.rgbToHex(...rgb),
          ),
          rgb: cached,
          source: 'cache',
          eventName,
        }
      }
    }

    if (typeof document === 'undefined') {
      return {
        success: false,
        colors: [],
        rgb: [],
        source: null,
        error: 'Image color extraction requires a browser.',
      }
    }

    const controller = new AbortController()

    const timeout = setTimeout(
      () => controller.abort(),
      REQUEST_TIMEOUT + 5000,
    )

    const abortRequest = () => controller.abort()

    signal?.addEventListener('abort', abortRequest, {
      once: true,
    })

    try {
      let references = Array.isArray(imageUrls)
        ? imageUrls
        : []

      if (!references.length) {
        references = await this.searchImageReferences(
          eventName,
          controller.signal,
        )
      }

      throwIfAborted(controller.signal)

      references = references
        .filter((url) => typeof url === 'string')
        .slice(0, MAX_IMAGES)

      if (!references.length) {
        return {
          success: false,
          colors: [],
          rgb: [],
          source: 'image-search',
          eventName,
          error: 'No usable seasonal images were returned.',
        }
      }

      const extractedGroups = []

      for (const url of references) {
        throwIfAborted(controller.signal)

        let image

        try {
          image = await this.fetchImage(
            url,
            controller.signal,
          )

          const extracted =
            await this.extractColorsFromImage(
              image,
              controller.signal,
            )

          if (extracted.length) {
            extractedGroups.push(extracted)
          }
        } catch (error) {
          if (error?.name === 'AbortError') {
            throw error
          }

          console.warn(
            'Could not extract colors from an image:',
            error?.message,
          )
        } finally {
          image?.close?.()
        }
      }

      throwIfAborted(controller.signal)

      const rgb = this.rankColors(extractedGroups)

      if (!rgb.length) {
        return {
          success: false,
          colors: [],
          rgb: [],
          source: 'image-analysis',
          eventName,
          error: 'Could not extract colors from the seasonal images.',
        }
      }

      this.saveCachedColors(eventName, rgb)

      return {
        success: true,
        colors: rgb.map((color) =>
          this.rgbToHex(...color),
        ),
        rgb,
        source: 'image-analysis',
        eventName,
      }
    } catch (error) {
      const cancelled =
        error?.name === 'AbortError' ||
        controller.signal.aborted

      return {
        success: false,
        cancelled,
        colors: [],
        rgb: [],
        source: null,
        eventName,
        error: cancelled
          ? 'Color discovery was cancelled.'
          : error?.message || 'Color discovery failed.',
      }
    } finally {
      clearTimeout(timeout)
      signal?.removeEventListener('abort', abortRequest)
    }
  },
}

export default colorDiscoveryService
