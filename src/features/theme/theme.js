
const STORAGE_KEYS = {
  theme: 'anime-vault-theme',
  mode: 'anime-vault-theme-mode',
}

const DEFAULT_THEME = {
  id: 'default',
  name: 'Anime Vault',
  colors: {
    primary: '#FF6A00',
    secondary: '#FF8C42',
    accent: '#FFB36B',
    background: '#09090B',
    surface: '#151515',
    surfaceElevated: '#1D1D1F',
    text: '#FFFFFF',
    textMuted: '#A1A1AA',
    textBrand: '#FF6A00',
    textBrandMuted: '#FF8C42',
    border: 'rgba(255, 255, 255, 0.1)',
    glow: 'rgba(255, 106, 0, 0.25)',
  },
}

const COLOR_ROLES = Object.keys(DEFAULT_THEME.colors)

const DERIVED_TEXT_ROLES = {
  textOnBackground: 'background',
  textOnSurface: 'surface',
  textOnElevated: 'surfaceElevated',
  textOnPrimary: 'primary',
  textOnSecondary: 'secondary',
  textOnAccent: 'accent',
}

const MINIMUM_TEXT_CONTRAST = 4.5
const COLOR_FALLBACK = '#09090B'
const DARK_TEXT = '#18181B'
const LIGHT_TEXT = '#FFFFFF'

const BRAND_PRIMARY = '#FF6A00'
const BRAND_SECONDARY = '#FF8C42'

const listeners = new Set()

let activeTheme = cloneTheme(DEFAULT_THEME)
let themeMode = 'auto'
let initialized = false

function cloneTheme(theme) {
  return {
    id: theme?.id || 'default',
    name: theme?.name || 'Anime Vault',
    colors: {
      ...DEFAULT_THEME.colors,
      ...(theme?.colors || {}),
    },
  }
}

function isBrowser() {
  return (
    typeof window !== 'undefined' &&
    typeof document !== 'undefined'
  )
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

function isValidColor(value) {
  if (typeof value !== 'string') return false

  const color = value.trim()

  if (!color || color.length > 100) return false

  if (typeof CSS !== 'undefined' && CSS.supports) {
    return CSS.supports('color', color)
  }

  return (
    /^#[0-9a-f]{3,8}$/i.test(color) ||
    /^rgba?\(.+\)$/i.test(color) ||
    /^hsla?\(.+\)$/i.test(color) ||
    /^transparent$/i.test(color) ||
    /^[a-z]+$/i.test(color)
  )
}

function clamp(value, min = 0, max = 255) {
  return Math.max(min, Math.min(max, value))
}

function compositeChannel(foreground, alpha, background) {
  return Math.round(
    foreground * alpha +
    background * (1 - alpha),
  )
}

function compositeColor(color, alpha, background) {
  return {
    r: compositeChannel(color.r, alpha, background.r),
    g: compositeChannel(color.g, alpha, background.g),
    b: compositeChannel(color.b, alpha, background.b),
  }
}

function parseAlpha(value) {
  if (value === undefined) return 1

  const alpha = value.endsWith('%')
    ? parseFloat(value) / 100
    : parseFloat(value)

  return Number.isFinite(alpha)
    ? Math.max(0, Math.min(1, alpha))
    : 1
}

function parseHexColor(value) {
  const match = value.match(/^#([0-9a-f]{3,8})$/i)

  if (!match) return null

  let hex = match[1]

  if (hex.length === 3 || hex.length === 4) {
    hex = hex
      .split('')
      .map((character) => character + character)
      .join('')
  }

  if (hex.length !== 6 && hex.length !== 8) {
    return null
  }

  const color = {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  }

  if (hex.length === 8) {
    const alpha = parseInt(hex.slice(6, 8), 16) / 255

    return compositeColor(
      color,
      alpha,
      parseHexColor(COLOR_FALLBACK),
    )
  }

  return color
}

function parseRgbColor(value) {
  const match = value.match(/^rgba?\((.+)\)$/i)

  if (!match) return null

  const parts = match[1]
    .replace(/,/g, ' ')
    .replace(/\//g, ' ')
    .trim()
    .split(/\s+/)

  if (parts.length < 3) return null

  function parseChannel(channel) {
    if (channel.endsWith('%')) {
      return clamp(
        (parseFloat(channel) / 100) * 255,
      )
    }

    return clamp(parseFloat(channel))
  }

  const color = {
    r: parseChannel(parts[0]),
    g: parseChannel(parts[1]),
    b: parseChannel(parts[2]),
  }

  if (
    !Number.isFinite(color.r) ||
    !Number.isFinite(color.g) ||
    !Number.isFinite(color.b)
  ) {
    return null
  }

  const alpha = parseAlpha(parts[3])

  return alpha < 1
    ? compositeColor(
        color,
        alpha,
        parseHexColor(COLOR_FALLBACK),
      )
    : color
}

function parseHslColor(value) {
  const match = value.match(/^hsla?\((.+)\)$/i)

  if (!match) return null

  const parts = match[1]
    .replace(/,/g, ' ')
    .replace(/\//g, ' ')
    .trim()
    .split(/\s+/)

  if (parts.length < 3) return null

  const hue = ((parseFloat(parts[0]) % 360) + 360) % 360
  const saturation = clamp(parseFloat(parts[1]), 0, 100) / 100
  const lightness = clamp(parseFloat(parts[2]), 0, 100) / 100

  if (
    !Number.isFinite(hue) ||
    !Number.isFinite(saturation) ||
    !Number.isFinite(lightness) ||
    !parts[1].endsWith('%') ||
    !parts[2].endsWith('%')
  ) {
    return null
  }

  const chroma =
    (1 - Math.abs(2 * lightness - 1)) * saturation

  const section = hue / 60

  const secondary =
    chroma * (1 - Math.abs((section % 2) - 1))

  let r = 0
  let g = 0
  let b = 0

  if (section < 1) {
    r = chroma
    g = secondary
  } else if (section < 2) {
    r = secondary
    g = chroma
  } else if (section < 3) {
    g = chroma
    b = secondary
  } else if (section < 4) {
    g = secondary
    b = chroma
  } else if (section < 5) {
    r = secondary
    b = chroma
  } else {
    r = chroma
    b = secondary
  }

  const offset = lightness - chroma / 2

  const color = {
    r: Math.round((r + offset) * 255),
    g: Math.round((g + offset) * 255),
    b: Math.round((b + offset) * 255),
  }

  const alpha = parseAlpha(parts[3])

  return alpha < 1
    ? compositeColor(
        color,
        alpha,
        parseHexColor(COLOR_FALLBACK),
      )
    : color
}

function parseNamedColor(value) {
  if (!isBrowser()) return null

  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('2d')

    if (!context) return null

    context.fillStyle = '#010203'
    context.fillStyle = value

    const normalized = context.fillStyle

    if (/^#[0-9a-f]{3,8}$/i.test(normalized)) {
      return parseHexColor(normalized)
    }

    return parseRgbColor(normalized)
  } catch {
    return null
  }
}

function parseColor(value) {
  if (typeof value !== 'string') return null

  const color = value.trim().toLowerCase()

  if (!color) return null

  if (color === 'transparent') {
    return parseHexColor(COLOR_FALLBACK)
  }

  return (
    parseHexColor(color) ||
    parseRgbColor(color) ||
    parseHslColor(color) ||
    parseNamedColor(color)
  )
}

function getLuminance(color) {
  const channels = [
    color.r,
    color.g,
    color.b,
  ].map((channel) => {
    const value = clamp(channel) / 255

    return value <= 0.04045
      ? value / 12.92
      : Math.pow((value + 0.055) / 1.055, 2.4)
  })

  return (
    0.2126 * channels[0] +
    0.7152 * channels[1] +
    0.0722 * channels[2]
  )
}

function getContrastRatio(first, second) {
  const firstLuminance = getLuminance(first)
  const secondLuminance = getLuminance(second)

  const lighter = Math.max(
    firstLuminance,
    secondLuminance,
  )

  const darker = Math.min(
    firstLuminance,
    secondLuminance,
  )

  return (lighter + 0.05) / (darker + 0.05)
}

function getBestTextColor(background) {
  const parsedBackground =
    typeof background === 'string'
      ? parseColor(background)
      : background

  if (!parsedBackground) return LIGHT_TEXT

  const black = parseHexColor(DARK_TEXT)
  const white = parseHexColor(LIGHT_TEXT)

  const blackContrast = getContrastRatio(
    black,
    parsedBackground,
  )

  const whiteContrast = getContrastRatio(
    white,
    parsedBackground,
  )

  return blackContrast >= whiteContrast
    ? DARK_TEXT
    : LIGHT_TEXT
}

function getReadableColor(
  preferredColor,
  background,
  minimumContrast = MINIMUM_TEXT_CONTRAST,
) {
  const parsedBackground = parseColor(background)
  const parsedPreferred = parseColor(preferredColor)

  if (!parsedBackground) {
    return LIGHT_TEXT
  }

  if (
    parsedPreferred &&
    getContrastRatio(
      parsedPreferred,
      parsedBackground,
    ) >= minimumContrast
  ) {
    return preferredColor
  }

  return getBestTextColor(parsedBackground)
}

function normalizeTextColors(colors) {
  Object.entries(DERIVED_TEXT_ROLES).forEach(
    ([textRole, backgroundRole]) => {
      colors[textRole] = getReadableColor(
        LIGHT_TEXT,
        colors[backgroundRole],
        MINIMUM_TEXT_CONTRAST,
      )
    },
  )

  colors.text = getReadableColor(
    LIGHT_TEXT,
    colors.background,
    MINIMUM_TEXT_CONTRAST,
  )

  colors.textMuted = getReadableColor(
    '#A1A1AA',
    colors.background,
    MINIMUM_TEXT_CONTRAST,
  )

  // Brand colors remain independent of seasonal palette colors.
  colors.textBrand = getReadableColor(
    BRAND_PRIMARY,
    colors.background,
    MINIMUM_TEXT_CONTRAST,
  )

  colors.textBrandMuted = getReadableColor(
    BRAND_SECONDARY,
    colors.background,
    MINIMUM_TEXT_CONTRAST,
  )

  return colors
}

function createSeasonalTheme(
  firstColor,
  secondColor,
  options = {},
) {
  if (!isValidColor(firstColor)) {
    throw new Error(
      'A valid first seasonal color is required.',
    )
  }

  if (!isValidColor(secondColor)) {
    throw new Error(
      'A valid second seasonal color is required.',
    )
  }

  const baseTheme = cloneTheme(
    options.baseTheme || activeTheme || DEFAULT_THEME,
  )

  const colors = {
    ...baseTheme.colors,

    primary: firstColor.trim(),
    secondary: secondColor.trim(),
    accent: secondColor.trim(),

    background: DEFAULT_THEME.colors.background,
    surface: DEFAULT_THEME.colors.surface,
    surfaceElevated: DEFAULT_THEME.colors.surfaceElevated,

    border: `color-mix(in srgb, ${firstColor.trim()} 22%, transparent)`,
    glow: `color-mix(in srgb, ${firstColor.trim()} 28%, transparent)`,

    textBrand: BRAND_PRIMARY,
    textBrandMuted: BRAND_SECONDARY,
  }

  normalizeTextColors(colors)

  return {
    id: options.id || 'seasonal',
    name: options.name || 'Anime Vault Seasonal Theme',
    colors,
  }
}

function normalizeTheme(theme) {
  if (!theme || typeof theme !== 'object') {
    throw new TypeError('Theme must be an object.')
  }

  if (
    !theme.colors ||
    typeof theme.colors !== 'object' ||
    Array.isArray(theme.colors)
  ) {
    throw new TypeError(
      'Theme must contain a colors object.',
    )
  }

  const colors = {
    ...DEFAULT_THEME.colors,
  }

  for (const role of COLOR_ROLES) {
    const value = theme.colors[role]

    if (
      value === undefined ||
      value === null ||
      value === ''
    ) {
      continue
    }

    if (!isValidColor(value)) {
      throw new Error(
        `Invalid color for theme role "${role}".`,
      )
    }

    colors[role] = value.trim()
  }

  // Prevent incoming theme data from changing protected brand colors.
  colors.textBrand = BRAND_PRIMARY
  colors.textBrandMuted = BRAND_SECONDARY

  normalizeTextColors(colors)

  return {
    id: String(theme.id || 'custom').replace(
      /[^a-z0-9-_]/gi,
      '-',
    ),
    name: String(theme.name || 'Custom Theme'),
    colors,
  }
}

function toCSSVariable(role) {
  return `--theme-${role.replace(
    /[A-Z]/g,
    (letter) => `-${letter.toLowerCase()}`,
  )}`
}

function emitThemeEvent() {
  if (!isBrowser()) return

  window.dispatchEvent(
    new CustomEvent('anime-vault:theme-change', {
      detail: {
        theme: cloneTheme(activeTheme),
        mode: themeMode,
        timestamp: Date.now(),
      },
    }),
  )
}

function notifySubscribers() {
  const state = {
    theme: cloneTheme(activeTheme),
    mode: themeMode,
  }

  listeners.forEach((listener) => {
    try {
      listener(state)
    } catch (error) {
      console.error(
        '[Theme] Subscriber error:',
        error,
      )
    }
  })
}

function applyThemeToDOM(theme) {
  if (!isBrowser()) return

  const root = document.documentElement

  COLOR_ROLES.forEach((role) => {
    root.style.setProperty(
      toCSSVariable(role),
      theme.colors[role],
    )
  })

  Object.keys(DERIVED_TEXT_ROLES).forEach(
    (textRole) => {
      root.style.setProperty(
        toCSSVariable(textRole),
        theme.colors[textRole],
      )
    },
  )

  // CSS brand-text variables used by theme.css.
  root.style.setProperty(
    '--theme-text-brand',
    theme.colors.textBrand,
  )

  root.style.setProperty(
    '--theme-text-brand-muted',
    theme.colors.textBrandMuted,
  )

  const background = parseColor(
    theme.colors.background,
  )

  if (background) {
    root.style.colorScheme =
      getLuminance(background) > 0.5
        ? 'light'
        : 'dark'
  }

  root.dataset.theme = theme.id
  root.dataset.themeMode = themeMode
}

function persistTheme() {
  const storage = getStorage()

  if (!storage) return

  try {
    storage.setItem(
      STORAGE_KEYS.theme,
      JSON.stringify(activeTheme),
    )

    storage.setItem(
      STORAGE_KEYS.mode,
      themeMode,
    )
  } catch (error) {
    console.warn(
      '[Theme] Could not persist theme:',
      error,
    )
  }
}

function applyTheme(theme, options = {}) {
  const normalized = normalizeTheme(theme)

  activeTheme = normalized
  initialized = true

  applyThemeToDOM(activeTheme)

  if (options.persist !== false) {
    persistTheme()
  }

  emitThemeEvent()
  notifySubscribers()

  return cloneTheme(activeTheme)
}

function applySeasonalColors(
  firstColor,
  secondColor,
  options = {},
) {
  const seasonalTheme = createSeasonalTheme(
    firstColor,
    secondColor,
    options,
  )

  return applyTheme(seasonalTheme, options)
}

function setThemeMode(mode, options = {}) {
  if (!['auto', 'manual'].includes(mode)) {
    throw new Error(
      'Theme mode must be "auto" or "manual".',
    )
  }

  themeMode = mode

  if (isBrowser()) {
    document.documentElement.dataset.themeMode = mode
  }

  if (options.persist !== false) {
    persistTheme()
  }

  emitThemeEvent()
  notifySubscribers()

  return themeMode
}

function getThemeMode() {
  return themeMode
}

function getActiveTheme() {
  return cloneTheme(activeTheme)
}

function getDefaultTheme() {
  return cloneTheme(
    normalizeTheme(DEFAULT_THEME),
  )
}

function getPresetThemes() {
  return {
    default: getDefaultTheme(),
  }
}

function getThemeById(id) {
  if (id === 'default') {
    return getDefaultTheme()
  }

  return null
}

function setPresetTheme(id, options = {}) {
  const theme = getThemeById(id)

  if (!theme) {
    console.warn(
      `[Theme] Unknown preset theme "${id}".`,
    )

    return getActiveTheme()
  }

  return applyTheme(theme, options)
}

function setCustomTheme(theme, options = {}) {
  return applyTheme(theme, options)
}

function resetTheme(options = {}) {
  return applyTheme(DEFAULT_THEME, options)
}

function subscribe(listener) {
  if (typeof listener !== 'function') {
    throw new TypeError(
      'Theme subscriber must be a function.',
    )
  }

  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

function restoreSavedTheme() {
  const storage = getStorage()

  if (!storage) {
    initialized = true

    return applyTheme(DEFAULT_THEME, {
      persist: false,
    })
  }

  try {
    const savedMode = storage.getItem(
      STORAGE_KEYS.mode,
    )

    if (
      savedMode === 'auto' ||
      savedMode === 'manual'
    ) {
      themeMode = savedMode
    }

    const savedTheme = storage.getItem(
      STORAGE_KEYS.theme,
    )

    if (savedTheme) {
      const parsed = JSON.parse(savedTheme)

      const restoredTheme = applyTheme(parsed, {
        persist: false,
      })

      initialized = true

      return restoredTheme
    }
  } catch (error) {
    console.warn(
      '[Theme] Saved theme restoration failed:',
      error,
    )
  }

  initialized = true

  return applyTheme(DEFAULT_THEME, {
    persist: false,
  })
}

function initializeTheme() {
  if (initialized) {
    applyThemeToDOM(activeTheme)

    return getActiveTheme()
  }

  return restoreSavedTheme()
}

function isInitialized() {
  return initialized
}

const themeService = {
  DEFAULT_THEME,
  COLOR_ROLES,

  initializeTheme,
  restoreSavedTheme,

  applyTheme,
  applySeasonalColors,
  createSeasonalTheme,

  setPresetTheme,
  setCustomTheme,
  resetTheme,

  setThemeMode,
  getThemeMode,

  getActiveTheme,
  getDefaultTheme,
  getPresetThemes,
  getThemeById,

  subscribe,
  normalizeTheme,
  isInitialized,
}

export default themeService

export {
  DEFAULT_THEME,
  COLOR_ROLES,

  initializeTheme,
  restoreSavedTheme,

  applyTheme,
  applySeasonalColors,
  createSeasonalTheme,

  setPresetTheme,
  setCustomTheme,
  resetTheme,

  setThemeMode,
  getThemeMode,

  getActiveTheme,
  getDefaultTheme,
  getPresetThemes,
  getThemeById,

  subscribe,
  normalizeTheme,
  isInitialized,
}
