
import { create } from 'zustand'
import creatorMangaService from './services/creatorMangaService'

const useStudioStore = create((set, get) => ({
  manga: [],
  chapters: [],
  pages: [],
  currentManga: null,
  currentChapter: null,

  loading: false,
  uploading: false,
  error: null,
  success: null,

  clearMessages: () => {
    set({ error: null, success: null })
  },

  setError: (error) => {
    set({
      error: error?.message || String(error),
      success: null,
    })
  },

  setSuccess: (success) => {
    set({
      success,
      error: null,
    })
  },

  loadManga: async () => {
    set({ loading: true, error: null })

    try {
      const manga = await creatorMangaService.listMyManga()

      set({
        manga,
        loading: false,
      })

      return manga
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to load manga.',
      })

      throw error
    }
  },

  createManga: async (payload) => {
    set({ loading: true, error: null, success: null })

    try {
      const created = await creatorMangaService.createManga(payload)

      set((state) => ({
        manga: [created, ...state.manga],
        currentManga: created,
        loading: false,
        success: 'Manga created successfully.',
      }))

      return created
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to create manga.',
      })

      throw error
    }
  },

  updateManga: async (mangaId, updates) => {
    set({ loading: true, error: null, success: null })

    try {
      const updated = await creatorMangaService.updateManga(
        mangaId,
        updates
      )

      set((state) => ({
        manga: state.manga.map((item) =>
          item.id === mangaId ? { ...item, ...updated } : item
        ),
        currentManga:
          state.currentManga?.id === mangaId
            ? { ...state.currentManga, ...updated }
            : state.currentManga,
        loading: false,
        success: 'Manga updated successfully.',
      }))

      return updated
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to update manga.',
      })

      throw error
    }
  },

  uploadCover: async (mangaId, file) => {
    set({ uploading: true, error: null, success: null })

    try {
      const updated = await creatorMangaService.uploadMangaCover(
        mangaId,
        file
      )

      const refreshed = await creatorMangaService.getManga(mangaId)

      set((state) => ({
        manga: state.manga.map((item) =>
          item.id === mangaId ? refreshed : item
        ),
        currentManga:
          state.currentManga?.id === mangaId
            ? refreshed
            : state.currentManga,
        uploading: false,
        success: 'Cover uploaded successfully.',
      }))

      return updated
    } catch (error) {
      set({
        uploading: false,
        error: error.message || 'Cover upload failed.',
      })

      throw error
    }
  },

  selectManga: async (mangaId) => {
    set({
      loading: true,
      error: null,
      currentManga: null,
      chapters: [],
      currentChapter: null,
      pages: [],
    })

    try {
      const manga = await creatorMangaService.getManga(mangaId)
      const chapters = await creatorMangaService.listChapters(mangaId)

      set({
        currentManga: manga,
        chapters,
        loading: false,
      })

      return manga
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to load manga.',
      })

      throw error
    }
  },

  createChapter: async (payload) => {
    set({ loading: true, error: null, success: null })

    try {
      const chapter = await creatorMangaService.createChapter(payload)

      set((state) => ({
        chapters: [...state.chapters, chapter].sort(
          (a, b) => a.chapter_number - b.chapter_number
        ),
        loading: false,
        success: 'Chapter created successfully.',
      }))

      return chapter
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to create chapter.',
      })

      throw error
    }
  },

  updateChapter: async (chapterId, updates) => {
    set({ loading: true, error: null, success: null })

    try {
      const updated = await creatorMangaService.updateChapter(
        chapterId,
        updates
      )

      set((state) => ({
        chapters: state.chapters.map((chapter) =>
          chapter.id === chapterId ? { ...chapter, ...updated } : chapter
        ),
        currentChapter:
          state.currentChapter?.id === chapterId
            ? { ...state.currentChapter, ...updated }
            : state.currentChapter,
        loading: false,
        success: 'Chapter updated successfully.',
      }))

      return updated
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to update chapter.',
      })

      throw error
    }
  },

  selectChapter: async (chapterId) => {
    set({
      loading: true,
      error: null,
      currentChapter: null,
      pages: [],
    })

    try {
      const chapter = get().chapters.find(
        (item) => item.id === chapterId
      )

      if (!chapter) {
        throw new Error('Chapter not found.')
      }

      const pages = await creatorMangaService.listChapterPages(chapterId)

      set({
        currentChapter: chapter,
        pages,
        loading: false,
      })

      return pages
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to load chapter pages.',
      })

      throw error
    }
  },

  uploadPage: async (chapterId, file, pageNumber) => {
    set({ uploading: true, error: null, success: null })

    try {
      await creatorMangaService.uploadChapterPage(
        chapterId,
        file,
        pageNumber
      )

      const pages = await creatorMangaService.listChapterPages(chapterId)

      set({
        pages,
        uploading: false,
        success: 'Chapter page uploaded.',
      })

      return pages
    } catch (error) {
      set({
        uploading: false,
        error: error.message || 'Page upload failed.',
      })

      throw error
    }
  },

  deletePage: async (pageId) => {
    set({ loading: true, error: null, success: null })

    try {
      await creatorMangaService.deleteChapterPage(pageId)

      set((state) => ({
        pages: state.pages.filter((page) => page.id !== pageId),
        loading: false,
        success: 'Page deleted.',
      }))
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to delete page.',
      })

      throw error
    }
  },

  publishManga: async (mangaId) => {
    set({ loading: true, error: null, success: null })

    try {
      const published = await creatorMangaService.publishManga(mangaId)

      set((state) => ({
        manga: state.manga.map((item) =>
          item.id === mangaId ? { ...item, ...published } : item
        ),
        currentManga:
          state.currentManga?.id === mangaId
            ? { ...state.currentManga, ...published }
            : state.currentManga,
        loading: false,
        success: 'Manga published!',
      }))

      return published
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Publishing failed.',
      })

      throw error
    }
  },

  unpublishManga: async (mangaId) => {
    set({ loading: true, error: null, success: null })

    try {
      const updated = await creatorMangaService.unpublishManga(mangaId)

      set((state) => ({
        manga: state.manga.map((item) =>
          item.id === mangaId ? { ...item, ...updated } : item
        ),
        currentManga:
          state.currentManga?.id === mangaId
            ? { ...state.currentManga, ...updated }
            : state.currentManga,
        loading: false,
        success: 'Manga moved to drafts.',
      }))

      return updated
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to unpublish manga.',
      })

      throw error
    }
  },

  deleteManga: async (mangaId) => {
    set({ loading: true, error: null, success: null })

    try {
      await creatorMangaService.deleteManga(mangaId)

      set((state) => ({
        manga: state.manga.filter((item) => item.id !== mangaId),
        currentManga:
          state.currentManga?.id === mangaId
            ? null
            : state.currentManga,
        loading: false,
        success: 'Manga deleted.',
      }))
    } catch (error) {
      set({
        loading: false,
        error: error.message || 'Failed to delete manga.',
      })

      throw error
    }
  },

  reset: () => {
    set({
      manga: [],
      chapters: [],
      pages: [],
      currentManga: null,
      currentChapter: null,
      loading: false,
      uploading: false,
      error: null,
      success: null,
    })
  },
}))

export default useStudioStore
