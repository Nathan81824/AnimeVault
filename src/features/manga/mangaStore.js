
import { create } from 'zustand'
import mangaService from './mangaService'

const initialState = {
  trendingManga: [],
  popularManga: [],
  topRatedManga: [],
  recentlyUpdatedManga: [],
  searchResults: [],
  recommendations: [],
  mangaLibrary: [],
  currentManga: null,
  currentLibraryEntry: null,

  pagination: {
    currentPage: 1,
    hasNextPage: false,
    total: 0,
  },

  loading: {
    trending: false,
    popular: false,
    topRated: false,
    recentlyUpdated: false,
    search: false,
    details: false,
    recommendations: false,
    library: false,
    libraryEntry: false,
    progress: false,
    action: false,
  },

  error: null,
}

const extractItems = (result) => {
  if (Array.isArray(result)) return result
  return Array.isArray(result?.items) ? result.items : []
}

const extractPageInfo = (result) => {
  const pageInfo = result?.pageInfo || result?.pagination || {}

  return {
    currentPage: pageInfo.currentPage ?? pageInfo.page ?? 1,
    hasNextPage: pageInfo.hasNextPage ?? false,
    total: pageInfo.total ?? pageInfo.totalCount ?? 0,
  }
}

const getMangaId = (item) =>
  item?.manga_id ??
  item?.mangaId ??
  item?.id ??
  item?.manga?.id

const setLoading = (set, key, value) =>
  set((state) => ({
    loading: {
      ...state.loading,
      [key]: value,
    },
  }))

const setError = (set, error) =>
  set({
    error: error?.message || String(error || 'Something went wrong'),
  })

const appendOrReplace = (previous, incoming, page) => {
  if (page === 1) return incoming

  const combined = [...previous]
  const existingIds = new Set(
    combined.map((item) => String(getMangaId(item))),
  )

  incoming.forEach((item) => {
    const id = getMangaId(item)

    if (!existingIds.has(String(id))) {
      combined.push(item)
      existingIds.add(String(id))
    }
  })

  return combined
}

const useMangaStore = create((set, get) => ({
  ...initialState,

  clearError: () => set({ error: null }),

  resetStore: () => set({ ...initialState }),

  /* DISCOVERY */

  fetchTrendingManga: async (page = 1, perPage = 20) => {
    setLoading(set, 'trending', true)
    set({ error: null })

    try {
      const result = await mangaService.getTrendingManga(page, perPage)
      const items = extractItems(result)

      set((state) => ({
        trendingManga: appendOrReplace(
          state.trendingManga,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'trending', false)
    }
  },

  fetchPopularManga: async (page = 1, perPage = 20) => {
    setLoading(set, 'popular', true)
    set({ error: null })

    try {
      const result = await mangaService.getPopularManga(page, perPage)
      const items = extractItems(result)

      set((state) => ({
        popularManga: appendOrReplace(
          state.popularManga,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'popular', false)
    }
  },

  fetchTopRatedManga: async (page = 1, perPage = 20) => {
    setLoading(set, 'topRated', true)
    set({ error: null })

    try {
      const result = await mangaService.getTopRatedManga(page, perPage)
      const items = extractItems(result)

      set((state) => ({
        topRatedManga: appendOrReplace(
          state.topRatedManga,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'topRated', false)
    }
  },

  fetchRecentlyUpdatedManga: async (page = 1, perPage = 20) => {
    setLoading(set, 'recentlyUpdated', true)
    set({ error: null })

    try {
      const result =
        await mangaService.getRecentlyUpdatedManga(page, perPage)

      const items = extractItems(result)

      set((state) => ({
        recentlyUpdatedManga: appendOrReplace(
          state.recentlyUpdatedManga,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'recentlyUpdated', false)
    }
  },

  /* SEARCH */

  searchManga: async (query, page = 1, perPage = 20) => {
    const cleanQuery = query?.trim()

    if (!cleanQuery) {
      set({ searchResults: [], error: null })
      return []
    }

    setLoading(set, 'search', true)
    set({ error: null })

    try {
      const result = await mangaService.searchManga(
        cleanQuery,
        page,
        perPage,
      )

      const items = extractItems(result)

      set((state) => ({
        searchResults: appendOrReplace(
          state.searchResults,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'search', false)
    }
  },

  clearSearch: () =>
    set({
      searchResults: [],
      pagination: initialState.pagination,
    }),

  /* DETAILS */

  fetchMangaDetails: async (id) => {
    if (!id) {
      set({ error: 'A manga ID is required.' })
      return null
    }

    setLoading(set, 'details', true)
    set({
      error: null,
      currentManga: null,
    })

    try {
      const manga = await mangaService.getMangaDetails(id)

      if (!manga) {
        throw new Error('Manga details could not be found.')
      }

      set({ currentManga: manga })

      return manga
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'details', false)
    }
  },

  clearCurrentManga: () =>
    set({
      currentManga: null,
      currentLibraryEntry: null,
    }),

  /* RECOMMENDATIONS */

  fetchRecommendations: async (id, page = 1, perPage = 20) => {
    setLoading(set, 'recommendations', true)
    set({ error: null })

    try {
      const result = await mangaService.getMangaRecommendations(
        id,
        page,
        perPage,
      )

      const items = extractItems(result)

      set((state) => ({
        recommendations: appendOrReplace(
          state.recommendations,
          items,
          page,
        ),
        pagination: extractPageInfo(result),
      }))

      return items
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'recommendations', false)
    }
  },

  /* PERSONAL LIBRARY */

  fetchMangaLibrary: async () => {
    setLoading(set, 'library', true)
    set({ error: null })

    try {
      const result = await mangaService.getMangaLibrary()
      const library = extractItems(result)

      set({ mangaLibrary: library })

      return library
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'library', false)
    }
  },

  addToMangaLibrary: async (mangaOrOptions) => {
    setLoading(set, 'action', true)
    set({ error: null })

    try {
      const entry =
        await mangaService.addMangaToLibrary(mangaOrOptions)

      if (!entry) {
        throw new Error('Could not add manga to your library.')
      }

      const entryId = getMangaId(entry)

      set((state) => ({
        mangaLibrary: [
          entry,
          ...state.mangaLibrary.filter(
            (item) => String(getMangaId(item)) !== String(entryId),
          ),
        ],
        currentLibraryEntry: entry,
      }))

      return entry
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'action', false)
    }
  },

  updateMangaLibrary: async (mangaId, updates) => {
    setLoading(set, 'action', true)
    set({ error: null })

    try {
      const entry = await mangaService.updateMangaLibraryEntry(
        mangaId,
        updates,
      )

      set((state) => ({
        mangaLibrary: state.mangaLibrary.map((item) =>
          String(getMangaId(item)) === String(mangaId)
            ? { ...item, ...entry }
            : item,
        ),

        currentLibraryEntry:
          String(getMangaId(state.currentLibraryEntry)) ===
          String(mangaId)
            ? { ...state.currentLibraryEntry, ...entry }
            : state.currentLibraryEntry,
      }))

      return entry
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'action', false)
    }
  },

  removeFromMangaLibrary: async (mangaId) => {
    setLoading(set, 'action', true)
    set({ error: null })

    try {
      await mangaService.removeMangaFromLibrary(mangaId)

      set((state) => ({
        mangaLibrary: state.mangaLibrary.filter(
          (item) =>
            String(getMangaId(item)) !== String(mangaId),
        ),

        currentLibraryEntry:
          String(getMangaId(state.currentLibraryEntry)) ===
          String(mangaId)
            ? null
            : state.currentLibraryEntry,
      }))

      return true
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'action', false)
    }
  },

  fetchMangaLibraryEntry: async (mangaId) => {
    setLoading(set, 'libraryEntry', true)
    set({ error: null })

    try {
      const entry =
        await mangaService.getMangaLibraryEntry(mangaId)

      set({ currentLibraryEntry: entry })

      return entry
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'libraryEntry', false)
    }
  },

  /* READING PROGRESS */

  saveReadingProgress: async ({
    mangaId,
    chapter,
    page = 1,
    completed = false,
  }) => {
    setLoading(set, 'progress', true)
    set({ error: null })

    try {
      const entry =
        await mangaService.saveMangaReadingProgress({
          mangaId,
          chapter,
          page,
          completed,
        })

      set((state) => ({
        mangaLibrary: state.mangaLibrary.map((item) =>
          String(getMangaId(item)) === String(mangaId)
            ? { ...item, ...entry }
            : item,
        ),
        currentLibraryEntry: entry,
      }))

      return entry
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'progress', false)
    }
  },

  fetchReadingProgress: async (mangaId) => {
    setLoading(set, 'progress', true)
    set({ error: null })

    try {
      return await mangaService.getMangaReadingProgress(mangaId)
    } catch (error) {
      setError(set, error)
      throw error
    } finally {
      setLoading(set, 'progress', false)
    }
  },

  /* COMPATIBILITY ALIAS */

  saveMangaReadingProgress: (options) =>
    get().saveReadingProgress(options),
}))

export default useMangaStore
export { useMangaStore }
