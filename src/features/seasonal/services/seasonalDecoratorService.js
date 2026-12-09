
import colorPaletteService from './colorPaletteService'
import seasonalEventService from './seasonalEventService'
import themeService from '../../theme/theme'

const DEFAULT_THEME = {
  id: 'default',
  name: 'Anime Vault',
  description: 'Anime Vault original appearance.',
  colors: {},
  effects: {
    particles: false,
    snowfall: false,
    floatingElements: false,
    glow: false,
  },
  decorations: [],
}

const THEME_STORAGE_KEY = 'anime-vault-seasonal-theme-v1'

const clone = (value) => JSON.parse(JSON.stringify(value))

function createThemeId(event) {
  const value =
    typeof event === 'string'
      ? event
      : event?.themeId ||
        event?.id ||
        event?.title ||
        event?.name

  if (!value) return 'default'

  return (
    String(value)
      .trim()
      .replace(/([a-z])([A-Z])/g, '$1-$2')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'default'
  )
}

function getThemeName(event) {
  if (typeof event === 'string') return event.trim()

  return (
    event?.title ||
    event?.name ||
    event?.themeName ||
    'Seasonal Theme'
  )
}

function getEventDescription(event) {
  if (typeof event === 'object' && event?.description) {
    return event.description
  }

  return 'A dynamically generated Anime Vault seasonal appearance.'
}

function getEventIdentifier(event) {
  if (typeof event === 'string') return event

  return (
    event?.id ||
    event?.themeId ||
    event?.title ||
    event?.name ||
    'general'
  )
}

function normalizeImportance(
  event,
  suppliedImportance = null,
  manualTheme = false,
) {
  if (manualTheme) {
    return (
      seasonalEventService.normalizeImportance(
        suppliedImportance || event?.importance,
        'major',
      ) || 'major'
    )
  }

  const supplied = seasonalEventService.normalizeImportance(
    suppliedImportance,
    null,
  )

  if (supplied) return supplied

  if (typeof event === 'object' && event !== null) {
    return seasonalEventService.classifyImportance(event)
  }

  return 'informational'
}

function normalizeGeneratedColors(colors = {}) {
  const normalized = {}

  const allowedColors = [
    'primary',
    'secondary',
    'accent',
    'highlight',
    'surfaceAccent',
  ]

  for (const key of allowedColors) {
    const value = colors[key]

    if (
      typeof value === 'string' &&
      /^#[0-9a-fA-F]{6}$/.test(value.trim())
    ) {
      normalized[key] = value.trim()
    }
  }

  return normalized
}

function hasValidPalette(result) {
  const colors = normalizeGeneratedColors(result?.colors)

  return Boolean(
    result?.success &&
      Array.isArray(result.palette) &&
      result.palette.length >= 3 &&
      colors.primary &&
      (colors.secondary || colors.accent),
  )
}

function blendColorWithNeutral(hex, amount = 0.55) {
  if (!/^#[0-9a-fA-F]{6}$/.test(hex || '')) {
    return hex
  }

  const value = hex.slice(1)

  const channels = [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]

  const blended = channels.map((channel) =>
    Math.round(channel * (1 - amount) + 128 * amount),
  )

  return `#${blended
    .map((channel) => channel.toString(16).padStart(2, '0'))
    .join('')}`
}

function createSubtlePalette(colors) {
  const result = { ...colors }

  for (const key of [
    'primary',
    'secondary',
    'accent',
    'highlight',
    'surfaceAccent',
  ]) {
    if (result[key]) {
      result[key] = blendColorWithNeutral(
        result[key],
        0.55,
      )
    }
  }

  return result
}

function getSeasonalAccentColors(colors) {
  const primary = colors.primary
  const secondary = colors.secondary || colors.accent

  return {
    primary,
    secondary,
  }
}

function createSeasonalTheme(event, colors, importance, isManual) {
  const accents = getSeasonalAccentColors(colors)

  const baseTheme = themeService.createSeasonalTheme(
    accents.primary,
    accents.secondary,
    {
      id: createThemeId(event),
      name: getThemeName(event),
    },
  )

  return {
    ...baseTheme,

    description: getEventDescription(event),

    colors: {
      ...baseTheme.colors,

      primary: accents.primary,
      secondary: accents.secondary,
      accent: colors.accent || accents.secondary,

      highlight: colors.highlight || accents.primary,
      surfaceAccent: colors.surfaceAccent || accents.secondary,

      background: '#09090B',
      surface: '#151515',
      surfaceElevated: '#1D1D1F',

      textBrand: '#FF6A00',
      textBrandMuted: '#FF8C42',
    },

    effects: {
      particles: false,
      snowfall: false,
      floatingElements: false,
      glow: false,
    },

    decorations: [],

    active: true,
    importance,

    reason: isManual
      ? 'manual'
      : importance === 'moderate'
        ? 'subtle-seasonal'
        : 'seasonal-clock',
  }
}

const seasonalDecoratorService = {
  getDefaultTheme() {
    return clone(DEFAULT_THEME)
  },

  getAvailableThemes() {
    return [this.getDefaultTheme()]
  },

  getThemeById(themeId) {
    if (!themeId || themeId === 'default') {
      return this.getDefaultTheme()
    }

    return null
  },

  async getActiveTheme({
    seasonId = null,
    activeSeason = null,
    manualTheme = null,
    forceRefresh = false,
    imageUrls = [],
    signal,
    importance: suppliedImportance = null,
  } = {}) {
    const event = activeSeason || seasonId || manualTheme

    if (!event) {
      return {
        ...this.getDefaultTheme(),
        active: true,
        reason: 'default',
        paletteSource: 'default',
      }
    }

    const isManual = Boolean(manualTheme)

    const themeId = createThemeId(event)
    const eventName = getThemeName(event)
    const eventId = getEventIdentifier(event)

    const importance = normalizeImportance(
      event,
      suppliedImportance,
      isManual,
    )

    if (importance === 'informational' && !isManual) {
      return {
        ...this.getDefaultTheme(),
        id: themeId,
        name: eventName,
        description: getEventDescription(event),
        active: false,
        importance,
        reason: 'calendar-only',
        paletteSource: 'not-required',
      }
    }

    if (signal?.aborted) {
      return {
        ...this.getDefaultTheme(),
        id: themeId,
        name: eventName,
        active: false,
        importance,
        reason: 'cancelled',
        paletteSource: 'unavailable',
      }
    }

    try {
      const result =
        await colorPaletteService.generateEventPalette({
          event,
          eventId,
          imageUrls,
          forceRefresh,
          signal,
        })

      if (!hasValidPalette(result)) {
        return {
          ...this.getDefaultTheme(),
          id: themeId,
          name: eventName,
          description: getEventDescription(event),
          active: false,
          importance,
          reason: 'palette-unavailable',
          paletteSource: result?.source || 'unavailable',
          discovery: result?.discovery || null,
        }
      }

      let colors = normalizeGeneratedColors(result.colors)

      if (importance === 'moderate' && !isManual) {
        colors = createSubtlePalette(colors)
      }

      const seasonalTheme = createSeasonalTheme(
        event,
        colors,
        importance,
        isManual,
      )

      return {
        ...seasonalTheme,

        paletteSource: result.source || 'colormind',
        palette: result.palette,
        seedColors: result.seedColors || [],
        discovery: result.discovery || null,
      }
    } catch (error) {
      if (signal?.aborted) {
        return {
          ...this.getDefaultTheme(),
          id: themeId,
          name: eventName,
          active: false,
          importance,
          reason: 'cancelled',
          paletteSource: 'unavailable',
        }
      }

      console.error(
        '[Seasonal Theme] Palette generation failed:',
        error,
      )

      return {
        ...this.getDefaultTheme(),
        id: themeId,
        name: eventName,
        description: getEventDescription(event),
        active: false,
        importance,
        reason: 'palette-error',
        paletteSource: 'unavailable',
        error: error?.message || 'Palette generation failed.',
      }
    }
  },

  applyTheme(theme, options = {}) {
    if (!theme?.active || !theme?.colors?.primary) {
      return themeService.resetTheme(options)
    }

    const defaultColors =
      themeService.getDefaultTheme().colors

    const safeTheme = {
      id: theme.id,
      name: theme.name,

      colors: {
        ...defaultColors,
        ...theme.colors,

        background: defaultColors.background,
        surface: defaultColors.surface,
        surfaceElevated: defaultColors.surfaceElevated,

        textBrand: defaultColors.textBrand,
        textBrandMuted: defaultColors.textBrandMuted,
      },
    }

    return themeService.applyTheme(
      safeTheme,
      options,
    )
  },

  getThemeStyles(theme) {
    const colors = theme?.colors || {}
    const activeColors = theme?.active ? colors : {}

    return {
      '--av-seasonal-primary': activeColors.primary || '',
      '--av-seasonal-secondary': activeColors.secondary || '',
      '--av-seasonal-accent': activeColors.accent || '',
      '--av-seasonal-highlight': activeColors.highlight || '',
      '--av-seasonal-surface-accent': activeColors.surfaceAccent || '',

      '--av-seasonal-background': '#09090B',
      '--av-seasonal-surface': '#151515',
      '--av-seasonal-surface-elevated': '#1D1D1F',

      '--av-seasonal-text': 'var(--theme-text-on-background, #FFFFFF)',
      '--av-seasonal-brand-text': 'var(--theme-text-brand, #FF6A00)',
      '--av-seasonal-brand-muted': 'var(--theme-text-brand-muted, #FF8C42)',
    }
  },

  saveTheme(themeId) {
    try {
      localStorage.setItem(
        THEME_STORAGE_KEY,
        String(themeId),
      )

      return {
        success: true,
        themeId,
      }
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unable to save the theme.',
      }
    }
  },

  getSavedTheme() {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) || null
    } catch {
      return null
    }
  },

  clearSavedTheme() {
    try {
      localStorage.removeItem(THEME_STORAGE_KEY)

      return { success: true }
    } catch (error) {
      return {
        success: false,
        error: error.message || 'Unable to clear the saved theme.',
      }
    }
  },

  resetTheme() {
    this.clearSavedTheme()
    themeService.resetTheme()

    return this.getDefaultTheme()
  },
}

export default seasonalDecoratorService
