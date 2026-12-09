
import seasonalDecoratorService from './seasonalDecoratorService'
import seasonalEventService from './seasonalEventService'
import themeService from '../../theme/theme'

const THEME_EVENT = 'anime-vault:seasonal-theme-change'
const THEME_LOOKAHEAD_DAYS = 45

const IMPORTANCE_RANK = {
  major: 3,
  moderate: 2,
  informational: 1,
}

const BRAND_PRIMARY = '#FF6A00'
const BRAND_SECONDARY = '#FF8C42'

const DEFAULT_BACKGROUND = '#09090B'
const DEFAULT_SURFACE = '#151515'
const DEFAULT_SURFACE_ELEVATED = '#1D1D1F'

function getLocalDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function isHexColor(value) {
  return (
    typeof value === 'string' &&
    /^#[0-9a-fA-F]{6}$/.test(value.trim())
  )
}

function hasUsableColors(colors) {
  if (!colors || typeof colors !== 'object') {
    return false
  }

  return (
    isHexColor(colors.primary) &&
    (isHexColor(colors.secondary) || isHexColor(colors.accent))
  )
}

function isDefaultTheme(theme) {
  return (
    theme === 'default' ||
    theme?.id === 'default' ||
    theme?.themeId === 'default'
  )
}

function getImportance(event) {
  if (!event || typeof event !== 'object') {
    return 'informational'
  }

  return seasonalEventService.classifyImportance(event)
}

function normalizeManualImportance(theme) {
  if (!theme || typeof theme !== 'object') {
    return 'major'
  }

  return (
    seasonalEventService.normalizeImportance(
      theme.importance,
      'major',
    ) || 'major'
  )
}

function compareEvents(a, b) {
  const dateDifference = String(a.date || '').localeCompare(
    String(b.date || ''),
  )

  if (dateDifference !== 0) {
    return dateDifference
  }

  return (
    (IMPORTANCE_RANK[getImportance(b)] || 1) -
    (IMPORTANCE_RANK[getImportance(a)] || 1)
  )
}

/**
 * themeService.applyTheme() may return undefined on success.
 * Only an explicit success:false should be considered a failure.
 */
function isExplicitFailure(result) {
  return result === false || result?.success === false
}

function getAppliedTheme(result, fallbackTheme) {
  if (result?.theme && typeof result.theme === 'object') {
    return result.theme
  }

  if (
    result &&
    typeof result === 'object' &&
    result.colors &&
    typeof result.colors === 'object'
  ) {
    return result
  }

  return fallbackTheme
}

const seasonalThemeManager = {
  currentTheme: null,
  currentEvent: null,
  isInitialized: false,
  listeners: new Set(),
  requestId: 0,
  abortController: null,

  getRoot() {
    if (typeof document === 'undefined') {
      return null
    }

    return document.documentElement
  },

  isCurrentRequest(requestId, controller) {
    return (
      requestId === this.requestId &&
      !controller.signal.aborted
    )
  },

  async resolveSeasonalEvent() {
    const now = new Date()
    const currentYear = now.getFullYear()
    const today = getLocalDateKey(now)

    const lookaheadDate = new Date(now)
    lookaheadDate.setDate(
      lookaheadDate.getDate() + THEME_LOOKAHEAD_DAYS,
    )

    const lookahead = getLocalDateKey(lookaheadDate)

    try {
      const results = await Promise.all(
        [currentYear, currentYear + 1].map((year) =>
          seasonalEventService.getAllEvents({
            year,
            countryCode: 'NG',
          }),
        ),
      )

      const events = results.flatMap(
        (result) => result?.events || [],
      )

      const upcomingEvents = events
        .filter((event) => {
          if (!event?.date || !event?.title) {
            return false
          }

          const eventEnd = event.endDate || event.date

          return eventEnd >= today && event.date <= lookahead
        })
        .sort(compareEvents)

      const eligibleEvents = upcomingEvents.filter(
        (event) => getImportance(event) !== 'informational',
      )

      const event = eligibleEvents[0] || null

      return {
        event,
        seasonId: event
          ? seasonalEventService.getThemeId(event)
          : null,
        importance: event ? getImportance(event) : null,
        upcomingEvents,
      }
    } catch (error) {
      console.error(
        '[Seasonal Theme] Event detection failed:',
        error,
      )

      return {
        event: null,
        seasonId: null,
        importance: null,
        upcomingEvents: [],
        error,
      }
    }
  },

  getCurrentTheme() {
    if (!this.currentTheme) {
      return seasonalDecoratorService.getDefaultTheme()
    }

    return {
      ...this.currentTheme,
      colors: { ...(this.currentTheme.colors || {}) },
      effects: { ...(this.currentTheme.effects || {}) },
      decorations: [...(this.currentTheme.decorations || [])],
    }
  },

  notify() {
    const detail = {
      theme: this.getCurrentTheme(),
      event: this.currentEvent,
      timestamp: new Date().toISOString(),
    }

    this.listeners.forEach((listener) => {
      try {
        listener(detail)
      } catch (error) {
        console.error(
          '[Seasonal Theme] Listener error:',
          error,
        )
      }
    })

    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(THEME_EVENT, { detail }),
      )
    }
  },

  subscribe(listener) {
    if (typeof listener !== 'function') {
      return () => {}
    }

    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  },

  applyTheme(theme, { persist = false } = {}) {
    const root = this.getRoot()

    if (!root || !theme?.colors) {
      return {
        success: false,
        error: 'The page or seasonal theme is unavailable.',
      }
    }

    if (!hasUsableColors(theme.colors)) {
      return {
        success: false,
        error: 'The generated palette is incomplete.',
      }
    }

    try {
      const safeTheme = {
        ...theme,
        colors: {
          ...theme.colors,

          background: DEFAULT_BACKGROUND,
          surface: DEFAULT_SURFACE,
          surfaceElevated: DEFAULT_SURFACE_ELEVATED,

          textBrand: BRAND_PRIMARY,
          textBrandMuted: BRAND_SECONDARY,
        },
      }

      const result = seasonalDecoratorService.applyTheme(
        safeTheme,
        { persist },
      )

      // Do not mistake undefined for failure.
      if (isExplicitFailure(result)) {
        throw new Error(
          result?.error || 'The seasonal theme could not be applied.',
        )
      }

      const appliedTheme = getAppliedTheme(
        result,
        safeTheme,
      )

      root.dataset.seasonalTheme = safeTheme.id || 'seasonal'

      this.currentTheme = {
        ...safeTheme,
        ...appliedTheme,

        colors: {
          ...safeTheme.colors,
          ...(appliedTheme.colors || {}),

          background: DEFAULT_BACKGROUND,
          surface: DEFAULT_SURFACE,
          surfaceElevated: DEFAULT_SURFACE_ELEVATED,

          textBrand: BRAND_PRIMARY,
          textBrandMuted: BRAND_SECONDARY,
        },

        effects: {
          ...(safeTheme.effects || {}),
          ...(appliedTheme.effects || {}),
        },

        decorations: [
          ...(appliedTheme.decorations ||
            safeTheme.decorations ||
            []),
        ],

        active: true,
      }

      this.notify()

      console.info(
        '[Seasonal Theme] Applied:',
        this.currentTheme.name,
        this.currentTheme.importance,
      )

      return {
        success: true,
        theme: this.getCurrentTheme(),
        appliedTheme,
      }
    } catch (error) {
      console.error(
        '[Seasonal Theme] Failed to apply theme:',
        error,
      )

      return {
        success: false,
        error:
          error.message || 'Failed to apply seasonal theme.',
      }
    }
  },

  applyDefaultTheme({ mode = 'auto' } = {}) {
    try {
      const root = this.getRoot()

      if (!root) {
        return {
          success: false,
          error: 'The page is unavailable.',
        }
      }

      const defaultTheme = themeService.getDefaultTheme()

      themeService.setThemeMode(mode, {
        persist: false,
      })

      const result = themeService.applyTheme(
        defaultTheme,
        { persist: false },
      )

      // Some theme implementations return nothing on success.
      if (isExplicitFailure(result)) {
        throw new Error(
          result?.error || 'Could not restore the default theme.',
        )
      }

      const appliedTheme = getAppliedTheme(
        result,
        defaultTheme,
      )

      delete root.dataset.seasonalTheme

      this.currentTheme = {
        ...defaultTheme,
        ...appliedTheme,

        colors: {
          ...(defaultTheme.colors || {}),
          ...(appliedTheme.colors || {}),
        },

        effects: {
          ...(defaultTheme.effects || {}),
          ...(appliedTheme.effects || {}),
        },

        decorations: [
          ...(defaultTheme.decorations || []),
        ],

        active: false,
        importance: 'informational',
        reason: 'default',
      }

      this.currentEvent = null

      this.notify()

      console.info('[Seasonal Theme] Default theme restored.')

      return {
        success: true,
        theme: this.getCurrentTheme(),
        appliedTheme,
      }
    } catch (error) {
      console.error(
        '[Seasonal Theme] Default theme restoration failed:',
        error,
      )

      return {
        success: false,
        error:
          error.message || 'Could not restore the default theme.',
      }
    }
  },

  async updateTheme({
    activeSeason = null,
    seasonId = null,
    manualTheme = null,
    saveManualTheme = false,
    forceRefresh = false,
  } = {}) {
    const requestId = ++this.requestId

    this.abortController?.abort()

    const controller = new AbortController()
    this.abortController = controller

    try {
      let resolvedSeasonId = seasonId
      let resolvedActiveSeason = activeSeason

      if (
        !manualTheme &&
        !resolvedActiveSeason &&
        !resolvedSeasonId
      ) {
        const detected = await this.resolveSeasonalEvent()

        if (!this.isCurrentRequest(requestId, controller)) {
          return {
            success: false,
            cancelled: true,
          }
        }

        resolvedSeasonId = detected.seasonId
        resolvedActiveSeason = detected.event

        if (!resolvedActiveSeason && !resolvedSeasonId) {
          return this.applyDefaultTheme({ mode: 'auto' })
        }
      }

      if (manualTheme && isDefaultTheme(manualTheme)) {
        if (saveManualTheme) {
          const saved =
            seasonalDecoratorService.saveTheme('default')

          if (!saved.success) {
            return saved
          }
        }

        return this.applyDefaultTheme({ mode: 'manual' })
      }

      const event =
        resolvedActiveSeason ||
        manualTheme ||
        resolvedSeasonId

      if (!event) {
        return this.applyDefaultTheme({ mode: 'auto' })
      }

      const importance = manualTheme
        ? normalizeManualImportance(manualTheme)
        : resolvedActiveSeason
          ? getImportance(resolvedActiveSeason)
          : 'informational'

      if (!manualTheme && importance === 'informational') {
        return this.applyDefaultTheme({ mode: 'auto' })
      }

      const selectedTheme =
        await seasonalDecoratorService.getActiveTheme({
          activeSeason: resolvedActiveSeason,
          seasonId: resolvedSeasonId,
          manualTheme,
          forceRefresh,
          signal: controller.signal,
          importance,
        })

      if (!this.isCurrentRequest(requestId, controller)) {
        return {
          success: false,
          cancelled: true,
        }
      }

      if (!selectedTheme) {
        return {
          success: false,
          error: 'No theme could be selected.',
        }
      }

      const themeWithImportance = {
        ...selectedTheme,
        importance: manualTheme
          ? selectedTheme.importance || 'major'
          : importance,
      }

      if (
        !themeWithImportance.active ||
        !hasUsableColors(themeWithImportance.colors)
      ) {
        console.warn(
          '[Seasonal Theme] Palette unavailable; retaining current appearance.',
          themeWithImportance,
        )

        return {
          success: false,
          error:
            'No valid generated seasonal colors are available.',
          theme: themeWithImportance,
        }
      }

      if (manualTheme && saveManualTheme) {
        const themeToSave =
          typeof manualTheme === 'string'
            ? manualTheme
            : manualTheme.id || manualTheme.themeId

        if (!themeToSave) {
          return {
            success: false,
            error: 'The manual theme has no valid identifier.',
          }
        }

        const saved =
          seasonalDecoratorService.saveTheme(themeToSave)

        if (!saved.success) {
          return saved
        }
      }

      themeService.setThemeMode(
        manualTheme ? 'manual' : 'auto',
        { persist: false },
      )

      this.currentEvent = event

      return this.applyTheme(themeWithImportance)
    } catch (error) {
      if (
        controller.signal.aborted ||
        requestId !== this.requestId
      ) {
        return {
          success: false,
          cancelled: true,
        }
      }

      console.error(
        '[Seasonal Theme] Theme update failed:',
        error,
      )

      return {
        success: false,
        error:
          error.message || 'Unable to update seasonal theme.',
      }
    } finally {
      if (this.abortController === controller) {
        this.abortController = null
      }
    }
  },

  async applyAutomaticTheme({
    activeSeason = null,
    seasonId = null,
    force = false,
    forceRefresh = false,
  } = {}) {
    if (!force) {
      const savedTheme =
        seasonalDecoratorService.getSavedTheme()

      if (savedTheme) {
        if (savedTheme === 'default') {
          return this.applyDefaultTheme({ mode: 'manual' })
        }

        return this.updateTheme({
          manualTheme: savedTheme,
          forceRefresh,
        })
      }
    } else {
      seasonalDecoratorService.clearSavedTheme()
    }

    themeService.setThemeMode('auto', {
      persist: false,
    })

    let selectedEvent = activeSeason
    let selectedSeasonId = seasonId

    if (!selectedEvent && !selectedSeasonId) {
      const detected = await this.resolveSeasonalEvent()

      selectedEvent = detected.event
      selectedSeasonId = detected.seasonId

      if (!selectedEvent && !selectedSeasonId) {
        return this.applyDefaultTheme({ mode: 'auto' })
      }
    }

    return this.updateTheme({
      activeSeason: selectedEvent,
      seasonId: selectedSeasonId,
      forceRefresh,
    })
  },

  async setManualTheme(themeId, { save = true } = {}) {
    if (!themeId) {
      return {
        success: false,
        error: 'A theme identifier is required.',
      }
    }

    if (themeId === 'default') {
      if (save) {
        const saved =
          seasonalDecoratorService.saveTheme('default')

        if (!saved.success) {
          return saved
        }
      } else {
        seasonalDecoratorService.clearSavedTheme()
      }

      return this.applyDefaultTheme({ mode: 'manual' })
    }

    const theme =
      seasonalDecoratorService.getThemeById(themeId)

    if (!theme) {
      return {
        success: false,
        error:
          'This theme is not available through getThemeById().',
      }
    }

    if (save) {
      const result =
        seasonalDecoratorService.saveTheme(themeId)

      if (!result.success) {
        return result
      }
    } else {
      seasonalDecoratorService.clearSavedTheme()
    }

    return this.updateTheme({
      manualTheme: theme,
      saveManualTheme: false,
      forceRefresh: true,
    })
  },

  async restoreSavedTheme() {
    const savedTheme =
      seasonalDecoratorService.getSavedTheme()

    if (savedTheme === 'default') {
      return this.applyDefaultTheme({ mode: 'manual' })
    }

    if (savedTheme) {
      // Saved IDs are passed as manual event identifiers.
      // The decorator can generate a palette from a string ID.
      return this.updateTheme({
        manualTheme: savedTheme,
        forceRefresh: false,
      })
    }

    return this.applyAutomaticTheme({ force: true })
  },

  async resetToAutomatic({
    forceRefresh = true,
  } = {}) {
    seasonalDecoratorService.clearSavedTheme()

    themeService.setThemeMode('auto', {
      persist: false,
    })

    return this.applyAutomaticTheme({
      force: true,
      forceRefresh,
    })
  },

  async initialize({
    force = false,
    forceRefresh = false,
  } = {}) {
    if (this.isInitialized && !force) {
      return {
        success: true,
        theme: this.getCurrentTheme(),
        alreadyInitialized: true,
      }
    }

    try {
      themeService.initializeTheme()

      const savedTheme =
        seasonalDecoratorService.getSavedTheme()

      const result = savedTheme
        ? await this.restoreSavedTheme()
        : await this.applyAutomaticTheme({
            force: true,
            forceRefresh,
          })

      if (result?.success) {
        this.isInitialized = true
      }

      return result
    } catch (error) {
      console.error(
        '[Seasonal Theme] Initialization failed:',
        error,
      )

      return {
        success: false,
        error:
          error.message || 'Seasonal theme initialization failed.',
      }
    }
  },

  destroy() {
    this.requestId += 1

    this.abortController?.abort()
    this.abortController = null

    this.listeners.clear()

    this.isInitialized = false
    this.currentTheme = null
    this.currentEvent = null
  },

  getEventName() {
    return THEME_EVENT
  },

  getAvailableThemes() {
    return seasonalDecoratorService.getAvailableThemes()
  },

  getActiveTheme() {
    return this.getCurrentTheme()
  },
}

export default seasonalThemeManager
