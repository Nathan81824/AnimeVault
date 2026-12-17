import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowUpDown,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Keyboard,
  List,
  LoaderCircle,
  Maximize,
  Minimize,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  X,
} from 'lucide-react'

import { FunctionsHttpError } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useAuthStore } from '../features/auth/authStore'
import mangaService from '../features/manga/mangaService'

/* ------------------------------------------------------------------ */
/* Constants and helpers                                               */
/* ------------------------------------------------------------------ */

const FUNCTION_NAME = 'manga-provider'
const SETTINGS_KEY = 'anime-vault-manga-reader-v1'
const PROGRESS_SAVE_DELAY = 1200
const SAVED_BADGE_MS = 2000

const DEFAULT_SETTINGS = {
  mode: 'page', // page | scroll
  fit: 'width', // width | height | original
  zoom: 100,
  direction: 'ltr', // ltr | rtl (paged mode)
  showPageNumber: true,
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

const readSettings = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')

    return {
      mode: parsed.mode === 'scroll' ? 'scroll' : 'page',
      fit: ['width', 'height', 'original'].includes(parsed.fit) ? parsed.fit : 'width',
      zoom: clamp(Number(parsed.zoom) || 100, 50, 200),
      direction: parsed.direction === 'rtl' ? 'rtl' : 'ltr',
      showPageNumber: parsed.showPageNumber !== false,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

const getChapterLabel = (chapter) => {
  if (!chapter) return 'Chapter'

  const number = chapter.chapter || 'One-shot'
  const title = chapter.title ? `: ${chapter.title}` : ''

  return `Chapter ${number}${title}`
}

const getChapterTile = (chapter) => (chapter?.chapter ? chapter.chapter : 'OS')

const sortChapters = (items = []) =>
  [...items].sort((a, b) => {
    const first = Number.parseFloat(a.chapter)
    const second = Number.parseFloat(b.chapter)

    if (Number.isNaN(first) && Number.isNaN(second)) return 0
    if (Number.isNaN(first)) return 1
    if (Number.isNaN(second)) return -1

    return first - second
  })

// MangaDex returns one entry per scanlation group, so a chapter number can repeat.
// Keep one entry per chapter number (the one with the most pages) so Next/Previous
// moves through the story instead of through duplicate translations.
const dedupeChapters = (items = []) => {
  const best = new Map()

  items.forEach((item) => {
    const key = item.chapter ? `n:${item.chapter}` : `id:${item.id}`
    const current = best.get(key)

    if (!current || (item.pages || 0) > (current.pages || 0)) best.set(key, item)
  })

  return sortChapters(Array.from(best.values()))
}

const getProviderError = async (error) => {
  if (error instanceof FunctionsHttpError) {
    let payload = null

    try {
      payload = await error.context.clone().json()
    } catch {
      payload = null
    }

    const code = payload?.code || ''

    // "Not available" answers (404/403) are expected, so they are not logged as errors.
    if (code === 'NOT_FOUND' || code === 'RESTRICTED') {
      console.info('[Manga Provider]', payload?.error)
    } else {
      console.error('[Manga Provider] HTTP error:', payload || error)
    }

    return {
      code,
      message:
        payload?.error ||
        payload?.message ||
        `Manga provider request failed (HTTP ${error.context.status}).`,
    }
  }

  console.error('[Manga Provider] Request error:', error)

  return {
    code: '',
    message: error?.message || 'Could not connect to the manga provider.',
  }
}

const getFriendlyError = (message, code = '') => {
  const value = String(message || '').toLowerCase()

  if (code === 'RATE_LIMITED') {
    return {
      type: 'temporary',
      title: 'MangaDex is busy',
      description:
        'MangaDex is receiving too many requests. Please wait a little and try again.',
    }
  }

  if (
    code === 'RESTRICTED' ||
    value.includes('not classified as safe') ||
    value.includes('content rating') ||
    value.includes('not available under the safe content filter')
  ) {
    return {
      type: 'restricted',
      title: 'Not in the safe reading catalogue',
      description:
        "This manga isn't available in AnimeVault's safe reading catalogue. You can return to Explore and choose another manga.",
    }
  }

  if (
    code === 'NOT_FOUND' ||
    value.includes('exact safe mangadex match') ||
    value.includes('could not find a mangadex match')
  ) {
    return {
      type: 'not-found',
      title: 'Manga not found',
      description:
        'We could not find a matching safe-rated MangaDex entry for this manga. Try another manga or check again later.',
    }
  }

  if (value.includes('no english safe-rated chapters')) {
    return {
      type: 'empty',
      title: 'No chapters available yet',
      description:
        'There are no English safe-rated chapters for this manga right now. Check back later or choose another manga.',
    }
  }

  if (value.includes('429') || value.includes('too many requests')) {
    return {
      type: 'temporary',
      title: 'MangaDex is busy',
      description:
        'MangaDex is receiving too many requests. Please wait a little and try again.',
    }
  }

  return {
    type: 'error',
    title: 'Could not load manga',
    description: message || 'Something went wrong while loading this manga.',
  }
}

// Page images are served by the Edge Function. A plain <img> cannot send auth headers,
// so if the function requires them the first load fails; this retries with headers.
const fetchAuthedImage = async (url) => {
  const { data } = await supabase.auth.getSession()
  const key = supabase.supabaseKey
  const headers = {}

  if (key) headers.apikey = key
  headers.Authorization = `Bearer ${data?.session?.access_token || key || ''}`

  const response = await fetch(url, { headers })

  if (!response.ok) throw new Error(`Image request failed (${response.status}).`)

  return URL.createObjectURL(await response.blob())
}

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

function PageImage({ src, alt, className, style, eager = false, onLoaded }) {
  const [status, setStatus] = useState('loading') // loading | ok | error
  const [blobUrl, setBlobUrl] = useState('')
  const [attempt, setAttempt] = useState(0)
  const triedAuthRef = useRef(false)
  const blobRef = useRef('')

  useEffect(
    () => () => {
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
    },
    [],
  )

  const handleError = async () => {
    if (triedAuthRef.current) {
      setStatus('error')
      return
    }

    triedAuthRef.current = true

    try {
      const url = await fetchAuthedImage(src)
      if (blobRef.current) URL.revokeObjectURL(blobRef.current)
      blobRef.current = url
      setBlobUrl(url)
    } catch (error) {
      console.error('[Manga Reader] Image error:', error)
      setStatus('error')
    }
  }

  const retry = (event) => {
    event.stopPropagation()
    triedAuthRef.current = false
    if (blobRef.current) URL.revokeObjectURL(blobRef.current)
    blobRef.current = ''
    setBlobUrl('')
    setStatus('loading')
    setAttempt((value) => value + 1)
  }

  if (status === 'error') {
    return (
      <div className="mr-image-error" role="alert">
        <span className="mr-image-error-icon">
          <AlertCircle size={24} aria-hidden="true" />
        </span>
        <p>This page could not be loaded.</p>
        <button type="button" className="mr-btn mr-btn-primary" onClick={retry}>
          <RefreshCw size={15} aria-hidden="true" />
          Retry page
        </button>
      </div>
    )
  }

  return (
    <>
      {status === 'loading' && (
        <div className="mr-image-loading" aria-hidden="true">
          <span className="mr-shimmer" />
          <LoaderCircle size={26} className="mr-spin" />
        </div>
      )}
      <img
        key={attempt}
        src={blobUrl || src}
        alt={alt}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        draggable={false}
        onLoad={() => {
          setStatus('ok')
          onLoaded?.()
        }}
        onError={handleError}
        className={`${className} ${status === 'ok' ? 'is-ready' : 'is-pending'}`}
        style={style}
      />
    </>
  )
}

function LoadingSkeleton() {
  return (
    <div className="mr-page" aria-busy="true">
      <div className="mr-header mr-header-skeleton">
        <div className="mr-header-inner">
          <div className="mr-header-left">
            <span className="mr-skel mr-skel-btn" />
            <div className="mr-skel-lines">
              <span className="mr-skel mr-skel-line" style={{ width: 180 }} />
              <span className="mr-skel mr-skel-line" style={{ width: 120 }} />
            </div>
          </div>
          <span className="mr-skel mr-skel-btn" />
        </div>
      </div>

      <div className="mr-main">
        <div className="mr-skel-page">
          <span className="mr-shimmer" />
          <div className="mr-skel-status" role="status">
            <LoaderCircle size={30} className="mr-spin mr-brand" aria-hidden="true" />
            <p>Loading manga and chapters...</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Segmented({ label, value, options, onChange, disabled = false }) {
  return (
    <div className={`mr-segment ${disabled ? 'is-disabled' : ''}`} role="group" aria-label={label}>
      {options.map(([optionValue, optionLabel]) => (
        <button
          key={optionValue}
          type="button"
          disabled={disabled}
          aria-pressed={value === optionValue}
          className={value === optionValue ? 'is-active' : ''}
          onClick={() => onChange(optionValue)}
        >
          {optionLabel}
        </button>
      ))}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function MangaRead() {
  const { id, chapter: chapterParam } = useParams()
  const navigate = useNavigate()
  const userId = useAuthStore((state) => state.user?.id)

  const readerRef = useRef(null)
  const settingsRef = useRef(null)
  const mountedRef = useRef(true)
  const pagesRequestRef = useRef(0)
  const resumeRef = useRef(null)
  const pendingPageRef = useRef(null)
  const saveTimerRef = useRef(null)
  const savedBadgeTimerRef = useRef(null)
  const drawerCloseRef = useRef(null)

  const [manga, setManga] = useState(null)
  const [chapters, setChapters] = useState([])
  const [currentChapter, setCurrentChapter] = useState(null)
  const [pages, setPages] = useState([])
  const [currentPage, setCurrentPage] = useState(0)
  const [readChapter, setReadChapter] = useState(0)

  const [loading, setLoading] = useState(true)
  const [loadingPages, setLoadingPages] = useState(false)
  const [savingProgress, setSavingProgress] = useState(false)
  const [progressSaved, setProgressSaved] = useState(false)

  const [error, setError] = useState('')
  const [errorCode, setErrorCode] = useState('')
  const [pageError, setPageError] = useState('')
  const [catalogTick, setCatalogTick] = useState(0)
  const [pagesTick, setPagesTick] = useState(0)

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [chaptersOpen, setChaptersOpen] = useState(false)
  const [fullscreen, setFullscreen] = useState(false)
  const [controlsHidden, setControlsHidden] = useState(false)
  const [settings, setSettings] = useState(readSettings)

  const [chapterFilter, setChapterFilter] = useState('')
  const [newestFirst, setNewestFirst] = useState(false)

  const { mode, fit, zoom, direction, showPageNumber } = settings
  const scrollMode = mode === 'scroll'
  const rtl = !scrollMode && direction === 'rtl'

  const mangaTitle = manga?.title_english || manga?.title || manga?.title_romaji || 'Manga Reader'
  const totalPages = pages.length

  const updateSettings = useCallback((patch) => {
    setSettings((current) => {
      const next = { ...current, ...patch }

      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(next))
      } catch {
        /* storage unavailable: the setting still works for this visit */
      }

      return next
    })
  }, [])

  const resetSettings = () => updateSettings(DEFAULT_SETTINGS)

  const currentChapterIndex = useMemo(
    () => (currentChapter ? chapters.findIndex((item) => item.id === currentChapter.id) : -1),
    [chapters, currentChapter],
  )

  const previousChapter = currentChapterIndex > 0 ? chapters[currentChapterIndex - 1] : null
  const nextChapter =
    currentChapterIndex >= 0 && currentChapterIndex < chapters.length - 1
      ? chapters[currentChapterIndex + 1]
      : null

  const friendlyError = getFriendlyError(error, errorCode)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
      window.clearTimeout(saveTimerRef.current)
      window.clearTimeout(savedBadgeTimerRef.current)
    }
  }, [])

  const getProviderData = useCallback(async (body) => {
    const { data, error: functionError } = await supabase.functions.invoke(FUNCTION_NAME, { body })

    if (functionError) {
      const { message, code } = await getProviderError(functionError)
      const providerError = new Error(message)
      providerError.code = code
      throw providerError
    }
    if (!data) throw new Error('The manga provider returned an empty response.')
    if (data.error) throw new Error(data.error)

    return data
  }, [])

  /* ---------------- Load manga + chapter list (once per manga) ---------------- */

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError('')
      setErrorCode('')
      setPageError('')
      setPages([])
      setChapters([])
      setCurrentChapter(null)
      resumeRef.current = null

      try {
        const mangaId = Number(id)

        if (!id || !Number.isFinite(mangaId) || mangaId <= 0) {
          throw new Error('Manga ID is missing.')
        }

        const mangaData = await mangaService.getMangaById(mangaId)

        if (!mangaData) throw new Error('Could not find this manga on AniList.')
        if (cancelled) return

        setManga(mangaData)

        // Every known title, so the provider can match whichever one MangaDex uses.
        const searchTitles = [
          mangaData.title_english,
          mangaData.title_romaji,
          mangaData.title,
          mangaData.title_native,
        ].filter(Boolean)

        const [chapterData, progress] = await Promise.all([
          getProviderData({
            action: 'getChapters',
            anilistId: mangaId,
            title: searchTitles[0] || '',
            titles: searchTitles,
          }),
          userId
            ? mangaService.getMangaReadingProgress(mangaId).catch(() => null)
            : Promise.resolve(null),
        ])

        if (cancelled) return

        const available = dedupeChapters(chapterData.chapters || [])

        if (!available.length) {
          throw new Error('No English safe-rated chapters are currently available for this manga.')
        }

        if (progress?.current_chapter > 0) {
          resumeRef.current = {
            chapter: Number(progress.current_chapter),
            page: Math.max(1, Number(progress.current_page) || 1),
          }
          setReadChapter(Number(progress.current_chapter))
        }

        setChapters(available)
      } catch (loadError) {
        if (cancelled) return

        console.error('[Manga Reader] Manga loading error:', loadError)
        setError(loadError.message || 'Could not load this manga.')
        setErrorCode(loadError.code || '')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [id, userId, catalogTick, getProviderData])

  /* ---------------- Pick the chapter from the URL (no refetching) ---------------- */

  useEffect(() => {
    if (!chapters.length) return

    let selected = null

    if (chapterParam) {
      selected =
        chapters.find((item) => item.id === chapterParam) ||
        chapters.find((item) => String(item.chapter) === String(chapterParam)) ||
        null
    } else if (resumeRef.current) {
      selected = chapters.find((item) => Number(item.chapter) === resumeRef.current.chapter) || null
    }

    if (!selected) selected = chapters[0]

    setCurrentChapter((current) => (current?.id === selected.id ? current : selected))
  }, [chapters, chapterParam])

  // Reading a chapter marks the ones before it as read.
  useEffect(() => {
    const number = Number.parseFloat(currentChapter?.chapter)

    if (!Number.isNaN(number)) setReadChapter((value) => Math.max(value, number))
  }, [currentChapter])

  /* ---------------- Load the pages of the selected chapter ---------------- */

  useEffect(() => {
    if (!currentChapter) return

    const requestId = ++pagesRequestRef.current
    const chapter = currentChapter

    setLoadingPages(true)
    setPageError('')
    setPages([])
    setCurrentPage(0)

    const load = async () => {
      try {
        if (!chapter.id) throw new Error('This chapter does not have a valid chapter ID.')

        const data = await getProviderData({ action: 'getPages', chapterId: chapter.id })

        if (requestId !== pagesRequestRef.current || !mountedRef.current) return

        if (!Array.isArray(data.pages) || data.pages.length === 0) {
          throw new Error('No readable pages were found for this chapter.')
        }

        // Where to start: end of chapter (came back from the next one), saved page, or the top.
        let startPage = 0
        const resume = resumeRef.current

        if (pendingPageRef.current === 'last') {
          startPage = data.pages.length - 1
        } else if (resume && Number(chapter.chapter) === resume.chapter) {
          startPage = resume.page - 1
        }

        pendingPageRef.current = null
        resumeRef.current = null

        setPages(data.pages)
        setCurrentPage(clamp(startPage, 0, data.pages.length - 1))
      } catch (loadError) {
        if (requestId !== pagesRequestRef.current || !mountedRef.current) return

        console.error('[Manga Reader] Page loading error:', loadError)
        setPageError(loadError.message || 'Could not load chapter pages.')
      } finally {
        if (requestId === pagesRequestRef.current && mountedRef.current) setLoadingPages(false)
      }
    }

    load()
  }, [currentChapter, pagesTick, getProviderData])

  /* ---------------- Fullscreen state ---------------- */

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === readerRef.current)

    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  /* ---------------- Close the settings panel on outside click ---------------- */

  useEffect(() => {
    if (!settingsOpen) return undefined

    const handlePointerDown = (event) => {
      if (settingsRef.current && !settingsRef.current.contains(event.target)) {
        setSettingsOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [settingsOpen])

  /* ---------------- Progress saving (debounced) ---------------- */

  const lastPage = totalPages > 0 && currentPage >= totalPages - 1
  const finishedManga = lastPage && !nextChapter

  useEffect(() => {
    if (!userId || !id || !currentChapter || !totalPages) return undefined

    window.clearTimeout(saveTimerRef.current)

    saveTimerRef.current = window.setTimeout(async () => {
      try {
        setSavingProgress(true)
        setProgressSaved(false)

        await mangaService.saveMangaReadingProgress({
          mangaId: Number(id),
          chapter: Number(currentChapter.chapter) || 1,
          page: currentPage + 1,
          completed: finishedManga,
        })

        if (!mountedRef.current) return

        setProgressSaved(true)
        window.clearTimeout(savedBadgeTimerRef.current)
        savedBadgeTimerRef.current = window.setTimeout(() => {
          if (mountedRef.current) setProgressSaved(false)
        }, SAVED_BADGE_MS)
      } catch (saveError) {
        // Usually means the manga is not in the library yet; reading must not be interrupted.
        console.error('[Manga Reader] Progress save error:', saveError)
      } finally {
        if (mountedRef.current) setSavingProgress(false)
      }
    }, PROGRESS_SAVE_DELAY)

    return () => window.clearTimeout(saveTimerRef.current)
  }, [userId, id, currentChapter, currentPage, totalPages, finishedManga])

  /* ---------------- Navigation ---------------- */

  const scrollToTop = useCallback(() => {
    const reader = readerRef.current

    if (document.fullscreenElement === reader) reader.scrollTo({ top: 0, behavior: 'auto' })
    else window.scrollTo({ top: 0, behavior: 'auto' })
  }, [])

  const goToPage = useCallback(
    (index) => {
      if (!totalPages) return

      const safe = clamp(index, 0, totalPages - 1)
      setCurrentPage(safe)

      if (scrollMode) {
        readerRef.current
          ?.querySelector(`[data-page="${safe}"]`)
          ?.scrollIntoView({ block: 'start', behavior: 'smooth' })
      } else {
        scrollToTop()
      }
    },
    [totalPages, scrollMode, scrollToTop],
  )

  const openChapter = useCallback(
    (selected, { atEnd = false } = {}) => {
      if (!selected) return

      pendingPageRef.current = atEnd ? 'last' : null
      resumeRef.current = null
      setChaptersOpen(false)

      if (selected.id === currentChapter?.id) return

      scrollToTop()
      navigate(`/manga/${id}/read/${selected.chapter || selected.id}`)
    },
    [currentChapter?.id, id, navigate, scrollToTop],
  )

  const goToPreviousPage = useCallback(() => {
    if (currentPage > 0) goToPage(currentPage - 1)
    else if (previousChapter) openChapter(previousChapter, { atEnd: true })
  }, [currentPage, goToPage, previousChapter, openChapter])

  const goToNextPage = useCallback(() => {
    if (currentPage < totalPages - 1) goToPage(currentPage + 1)
    else if (nextChapter) openChapter(nextChapter)
  }, [currentPage, totalPages, goToPage, nextChapter, openChapter])

  const retry = () => {
    if (!chapters.length) setCatalogTick((value) => value + 1)
    else setPagesTick((value) => value + 1)
  }

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await readerRef.current?.requestFullscreen()
      else await document.exitFullscreen()
    } catch (fullscreenError) {
      console.error('[Manga Reader] Fullscreen error:', fullscreenError)
    }
  }, [])

  // Tap zones (paged mode): outer thirds turn pages, the middle shows or hides the controls.
  const handleStageClick = (event) => {
    if (loadingPages || !totalPages) return

    const rect = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - rect.left) / rect.width

    if (ratio < 0.3) {
      if (rtl) goToNextPage()
      else goToPreviousPage()
    } else if (ratio > 0.7) {
      if (rtl) goToPreviousPage()
      else goToNextPage()
    } else {
      setControlsHidden((value) => !value)
    }
  }

  /* ---------------- Keyboard ---------------- */

  useEffect(() => {
    const handleKeys = (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (event.target.closest?.('input, textarea, select')) return

      if (event.key === 'Escape') {
        if (chaptersOpen) setChaptersOpen(false)
        else if (settingsOpen) setSettingsOpen(false)
        return
      }

      if (chaptersOpen) return

      const key = event.key.toLowerCase()

      if (key === 'c') {
        setChaptersOpen(true)
        return
      }

      if (loadingPages || pageError || !totalPages) return

      if (key === 'f') {
        toggleFullscreen()
        return
      }

      if (key === 'h') {
        setControlsHidden((value) => !value)
        return
      }

      // In scroll mode the arrow keys keep their normal scrolling behaviour.
      if (scrollMode) return

      const forward = rtl ? 'arrowleft' : 'arrowright'
      const backward = rtl ? 'arrowright' : 'arrowleft'

      if (key === forward) {
        event.preventDefault()
        goToNextPage()
      } else if (key === backward) {
        event.preventDefault()
        goToPreviousPage()
      } else if (event.key === ' ' && !event.target.closest?.('button, a')) {
        event.preventDefault()
        if (event.shiftKey) goToPreviousPage()
        else goToNextPage()
      }
    }

    window.addEventListener('keydown', handleKeys)
    return () => window.removeEventListener('keydown', handleKeys)
  }, [
    chaptersOpen,
    settingsOpen,
    loadingPages,
    pageError,
    totalPages,
    scrollMode,
    rtl,
    goToNextPage,
    goToPreviousPage,
    toggleFullscreen,
  ])

  /* ---------------- Preload the next page (paged mode) ---------------- */

  useEffect(() => {
    if (scrollMode || !pages[currentPage + 1]) return

    const preload = new Image()
    preload.src = pages[currentPage + 1].url
  }, [scrollMode, pages, currentPage])

  /* ---------------- Track the visible page (scroll mode) ---------------- */

  useEffect(() => {
    if (!scrollMode || !pages.length || loadingPages) return undefined
    if (typeof IntersectionObserver === 'undefined') return undefined

    const nodes = readerRef.current?.querySelectorAll('[data-page]')
    if (!nodes?.length) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setCurrentPage(Number(entry.target.dataset.page))
        })
      },
      { rootMargin: '-45% 0px -50% 0px' },
    )

    nodes.forEach((node) => observer.observe(node))
    return () => observer.disconnect()
  }, [scrollMode, pages, loadingPages])

  /* ---------------- Chapter drawer ---------------- */

  useEffect(() => {
    if (!chaptersOpen) {
      setChapterFilter('')
      return
    }

    drawerCloseRef.current?.focus()
    readerRef.current
      ?.querySelector('[data-active-chapter="true"]')
      ?.scrollIntoView({ block: 'center' })
  }, [chaptersOpen])

  const visibleChapters = useMemo(() => {
    const query = chapterFilter.trim().toLowerCase()

    let list = query
      ? chapters.filter(
          (item) =>
            String(item.chapter || '').toLowerCase().includes(query) ||
            String(item.title || '').toLowerCase().includes(query) ||
            (!item.chapter && 'oneshot one-shot'.includes(query)),
        )
      : chapters

    if (newestFirst) list = [...list].reverse()

    return list
  }, [chapters, chapterFilter, newestFirst])

  const getChapterStatus = (item) => {
    if (item.id === currentChapter?.id) return 'current'

    const number = Number.parseFloat(item.chapter)

    if (!Number.isNaN(number) && readChapter > 0) {
      if (number < readChapter) return 'read'
      if (number === readChapter) return 'continue'
    }

    return ''
  }

  /* ---------------- Render: states ---------------- */

  if (loading) {
    return (
      <>
        <LoadingSkeleton />
        <style>{styles}</style>
      </>
    )
  }

  if (error) {
    const restricted = friendlyError.type === 'restricted'
    const retryable = !['restricted', 'not-found', 'empty'].includes(friendlyError.type)

    return (
      <div className="mr-page mr-center">
        <div className="mr-error-card" role="alert">
          <div className={`mr-error-icon ${restricted ? 'is-warn' : 'is-danger'}`}>
            {restricted ? <ShieldAlert size={28} aria-hidden="true" /> : <AlertCircle size={28} aria-hidden="true" />}
          </div>

          <h1>{friendlyError.title}</h1>
          <p>{friendlyError.description}</p>

          <div className="mr-error-actions">
            {retryable && (
              <button type="button" className="mr-btn mr-btn-primary" onClick={retry}>
                <RefreshCw size={16} aria-hidden="true" />
                Try again
              </button>
            )}
            <Link to={`/manga/${id}`} className="mr-btn mr-btn-ghost">
              Back to manga
            </Link>
            <Link to="/manga" className="mr-btn mr-btn-ghost">
              Explore manga
            </Link>
          </div>
        </div>
        <style>{styles}</style>
      </div>
    )
  }

  const progressPercent = totalPages ? ((currentPage + 1) / totalPages) * 100 : 0

  const imageStyle =
    fit === 'width'
      ? { width: `${zoom}%`, maxWidth: scrollMode || zoom > 100 ? 'none' : '100%' }
      : fit === 'height'
        ? { width: 'auto', maxHeight: `${(85 * zoom) / 100}vh`, maxWidth: '100%' }
        : { width: 'auto', maxWidth: 'none' }

  const previousIcon = rtl ? <ChevronRight size={19} aria-hidden="true" /> : <ChevronLeft size={19} aria-hidden="true" />
  const nextIcon = rtl ? <ChevronLeft size={19} aria-hidden="true" /> : <ChevronRight size={19} aria-hidden="true" />

  const immersive = controlsHidden && !settingsOpen

  /* ---------------- Render: reader ---------------- */

  return (
    <div
      ref={readerRef}
      className={`mr-page ${fullscreen ? 'is-fullscreen' : ''} ${immersive ? 'is-immersive' : ''}`}
    >
      <div className="mr-progress" aria-hidden="true">
        <span style={{ width: `${progressPercent}%` }} />
      </div>

      <header className="mr-header">
        <div className="mr-header-inner">
          <div className="mr-header-left">
            <Link to={`/manga/${id}`} className="mr-icon-btn" aria-label="Back to manga">
              <ArrowLeft size={19} aria-hidden="true" />
            </Link>

            <div className="mr-title">
              <h1>{mangaTitle}</h1>
              <p>{getChapterLabel(currentChapter)}</p>
            </div>
          </div>

          <div className="mr-header-right" ref={settingsRef}>
            <button type="button" className="mr-btn mr-btn-ghost mr-btn-compact" onClick={() => setChaptersOpen(true)}>
              <List size={17} aria-hidden="true" />
              <span className="mr-hide-sm">Chapters</span>
            </button>

            <button
              type="button"
              className={`mr-icon-btn ${settingsOpen ? 'is-active' : ''}`}
              onClick={() => setSettingsOpen((value) => !value)}
              aria-label="Reader settings"
              aria-expanded={settingsOpen}
              aria-controls="mr-settings"
            >
              <Settings2 size={19} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="mr-icon-btn"
              onClick={toggleFullscreen}
              aria-label={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
            >
              {fullscreen ? <Minimize size={19} aria-hidden="true" /> : <Maximize size={19} aria-hidden="true" />}
            </button>

            {settingsOpen && (
              <section className="mr-settings" id="mr-settings" aria-label="Reader settings">
                <div className="mr-settings-head">
                  <h2>Reader settings</h2>
                  <button type="button" className="mr-icon-btn mr-icon-btn-sm" onClick={() => setSettingsOpen(false)} aria-label="Close settings">
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>

                <div className="mr-setting">
                  <p className="mr-setting-label">Reading mode</p>
                  <Segmented
                    label="Reading mode"
                    value={mode}
                    options={[
                      ['page', 'Paged'],
                      ['scroll', 'Long strip'],
                    ]}
                    onChange={(value) => updateSettings({ mode: value })}
                  />
                </div>

                <div className="mr-setting">
                  <p className="mr-setting-label">Reading direction</p>
                  <Segmented
                    label="Reading direction"
                    value={direction}
                    disabled={scrollMode}
                    options={[
                      ['ltr', 'Left to right'],
                      ['rtl', 'Right to left'],
                    ]}
                    onChange={(value) => updateSettings({ direction: value })}
                  />
                  <p className="mr-setting-hint">
                    {scrollMode ? 'Only used in paged mode.' : 'Choose right to left for Japanese manga.'}
                  </p>
                </div>

                <div className="mr-setting">
                  <p className="mr-setting-label">Page fit</p>
                  <Segmented
                    label="Page fit"
                    value={fit}
                    options={[
                      ['width', 'Width'],
                      ['height', 'Height'],
                      ['original', 'Original'],
                    ]}
                    onChange={(value) => updateSettings({ fit: value })}
                  />
                </div>

                <div className="mr-setting">
                  <div className="mr-setting-row">
                    <label className="mr-setting-label" htmlFor="mr-zoom">Zoom</label>
                    <output className="mr-zoom-value" htmlFor="mr-zoom">{fit === 'original' ? '—' : `${zoom}%`}</output>
                  </div>
                  <input
                    id="mr-zoom"
                    type="range"
                    className="mr-slider"
                    min={50}
                    max={200}
                    step={10}
                    value={zoom}
                    disabled={fit === 'original'}
                    onChange={(event) => updateSettings({ zoom: Number(event.target.value) })}
                    style={{ '--mr-fill': `${((zoom - 50) / 150) * 100}%` }}
                  />
                </div>

                <div className="mr-setting mr-setting-row">
                  <label className="mr-setting-label mr-setting-label-flat" htmlFor="mr-page-number">Show page number</label>
                  <button
                    id="mr-page-number"
                    type="button"
                    role="switch"
                    aria-checked={showPageNumber}
                    className={`mr-switch ${showPageNumber ? 'is-on' : ''}`}
                    onClick={() => updateSettings({ showPageNumber: !showPageNumber })}
                  >
                    <span />
                  </button>
                </div>

                <div className="mr-shortcuts">
                  <p className="mr-setting-label">
                    <Keyboard size={13} aria-hidden="true" /> Shortcuts
                  </p>
                  <dl>
                    <div><dt>← →</dt><dd>Turn page</dd></div>
                    <div><dt>Space</dt><dd>Next page</dd></div>
                    <div><dt>C</dt><dd>Chapters</dd></div>
                    <div><dt>H</dt><dd>Hide controls</dd></div>
                    <div><dt>F</dt><dd>Fullscreen</dd></div>
                  </dl>
                </div>

                <button type="button" className="mr-btn mr-btn-ghost mr-btn-block" onClick={resetSettings}>
                  <RotateCcw size={15} aria-hidden="true" />
                  Reset to defaults
                </button>
              </section>
            )}
          </div>
        </div>
      </header>

      <main className="mr-main">
        {currentChapter && (
          <div className="mr-chapter-bar">
            <div>
              <h2>{getChapterLabel(currentChapter)}</h2>
              <p>Translation: {currentChapter.scanlationGroup || 'Unknown group'}</p>
            </div>

            <div className="mr-chapter-meta" aria-live="polite">
              {savingProgress && (
                <span className="mr-muted">
                  <LoaderCircle size={12} className="mr-spin" aria-hidden="true" />
                  Saving
                </span>
              )}

              {progressSaved && (
                <span className="mr-ok">
                  <Check size={12} aria-hidden="true" />
                  Progress saved
                </span>
              )}

              {currentChapter.sourceUrl && (
                <a href={currentChapter.sourceUrl} target="_blank" rel="noopener noreferrer" className="mr-source">
                  MangaDex
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        )}

        {loadingPages ? (
          <div className="mr-skel-page" role="status">
            <span className="mr-shimmer" />
            <div className="mr-skel-status">
              <LoaderCircle size={30} className="mr-spin mr-brand" aria-hidden="true" />
              <p>Loading chapter pages...</p>
            </div>
          </div>
        ) : pageError ? (
          <div className="mr-state" role="alert">
            <span className="mr-image-error-icon">
              <AlertCircle size={26} aria-hidden="true" />
            </span>
            <h2>Could not load this chapter</h2>
            <p className="mr-state-text">{pageError}</p>
            <button type="button" className="mr-btn mr-btn-primary" onClick={retry}>
              <RefreshCw size={16} aria-hidden="true" />
              Retry
            </button>
          </div>
        ) : totalPages === 0 ? (
          <div className="mr-state">
            <p>No pages available.</p>
          </div>
        ) : scrollMode ? (
          <div className="mr-strip" onClick={() => setControlsHidden((value) => !value)}>
            {pages.map((page, index) => (
              <div
                key={`${currentChapter?.id}-${page.index ?? index}`}
                data-page={index}
                className="mr-strip-page"
              >
                <PageImage
                  src={page.url}
                  alt={`${mangaTitle} page ${index + 1}`}
                  eager={index < 2}
                  className="mr-image"
                  style={imageStyle}
                />
              </div>
            ))}

            <div className="mr-end-card" onClick={(event) => event.stopPropagation()}>
              <p className="mr-end-eyebrow">End of chapter</p>
              <h2>{getChapterLabel(currentChapter)}</h2>
              <div className="mr-end-actions">
                {nextChapter ? (
                  <button type="button" className="mr-btn mr-btn-primary" onClick={() => openChapter(nextChapter)}>
                    Next chapter
                    <ChevronRight size={17} aria-hidden="true" />
                  </button>
                ) : (
                  <p className="mr-muted">You are up to date with the latest chapter.</p>
                )}
                <Link to={`/manga/${id}`} className="mr-btn mr-btn-ghost">
                  Back to manga
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="mr-single">
            <div
              className="mr-single-frame"
              onClick={handleStageClick}
              data-direction={rtl ? 'rtl' : 'ltr'}
            >
              <PageImage
                key={`${currentChapter?.id}-${currentPage}`}
                src={pages[currentPage]?.url}
                alt={`${mangaTitle} page ${currentPage + 1}`}
                eager
                className="mr-image"
                style={imageStyle}
              />
            </div>

            {showPageNumber && (
              <p className="mr-page-number">
                Page {currentPage + 1} of {totalPages}
              </p>
            )}

            {lastPage && (
              <div className="mr-end-card">
                <p className="mr-end-eyebrow">{finishedManga ? 'Latest chapter' : 'Chapter complete'}</p>
                <h2>{getChapterLabel(currentChapter)}</h2>
                <div className="mr-end-actions">
                  {nextChapter ? (
                    <button type="button" className="mr-btn mr-btn-primary" onClick={() => openChapter(nextChapter)}>
                      Read next chapter
                      <ChevronRight size={17} aria-hidden="true" />
                    </button>
                  ) : (
                    <p className="mr-muted">You are up to date with the latest chapter.</p>
                  )}
                  <button type="button" className="mr-btn mr-btn-ghost" onClick={() => setChaptersOpen(true)}>
                    <List size={16} aria-hidden="true" />
                    All chapters
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="mr-footer">
        <div className="mr-footer-inner" style={{ flexDirection: rtl ? 'row-reverse' : 'row' }}>
          <button
            type="button"
            className="mr-btn mr-btn-ghost mr-nav-btn"
            onClick={goToPreviousPage}
            disabled={loadingPages || (currentPage === 0 && !previousChapter)}
            aria-label="Previous page"
          >
            {previousIcon}
            <span className="mr-hide-sm">Previous</span>
          </button>

          <div className="mr-footer-center">
            <p className="mr-footer-chapter">
              Chapter {currentChapter?.chapter || 'One-shot'}
              {chapters.length > 0 && currentChapterIndex >= 0 && (
                <span> · {currentChapterIndex + 1} of {chapters.length}</span>
              )}
            </p>

            {totalPages > 1 ? (
              <div className="mr-slider-row">
                <input
                  type="range"
                  className="mr-slider"
                  min={1}
                  max={totalPages}
                  value={currentPage + 1}
                  onChange={(event) => goToPage(Number(event.target.value) - 1)}
                  style={{ '--mr-fill': `${progressPercent}%`, direction: rtl ? 'rtl' : 'ltr' }}
                  aria-label="Page"
                  aria-valuetext={`Page ${currentPage + 1} of ${totalPages}`}
                />
                <span>
                  {currentPage + 1} / {totalPages}
                </span>
              </div>
            ) : (
              <p className="mr-footer-count">{totalPages ? `${currentPage + 1} / ${totalPages}` : 'No pages'}</p>
            )}
          </div>

          <button
            type="button"
            className="mr-btn mr-btn-primary mr-nav-btn"
            onClick={goToNextPage}
            disabled={loadingPages || (currentPage >= totalPages - 1 && !nextChapter)}
            aria-label="Next page"
          >
            <span className="mr-hide-sm">Next</span>
            {nextIcon}
          </button>
        </div>
      </footer>

      {chaptersOpen && (
        <div className="mr-drawer-backdrop" onClick={() => setChaptersOpen(false)}>
          <aside
            className="mr-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mr-chapters-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mr-drawer-head">
              <div>
                <h2 id="mr-chapters-title">Chapters</h2>
                <p>{chapters.length} available</p>
              </div>

              <button
                ref={drawerCloseRef}
                type="button"
                className="mr-icon-btn"
                onClick={() => setChaptersOpen(false)}
                aria-label="Close chapters"
              >
                <X size={19} aria-hidden="true" />
              </button>
            </div>

            <div className="mr-drawer-tools">
              <label className="mr-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="text"
                  value={chapterFilter}
                  onChange={(event) => setChapterFilter(event.target.value)}
                  placeholder="Find a chapter"
                  aria-label="Find a chapter"
                />
                {chapterFilter && (
                  <button type="button" onClick={() => setChapterFilter('')} aria-label="Clear filter">
                    <X size={14} aria-hidden="true" />
                  </button>
                )}
              </label>

              <button
                type="button"
                className="mr-btn mr-btn-ghost mr-btn-compact"
                onClick={() => setNewestFirst((value) => !value)}
                aria-pressed={newestFirst}
              >
                <ArrowUpDown size={15} aria-hidden="true" />
                {newestFirst ? 'Newest' : 'Oldest'}
              </button>
            </div>

            <ul className="mr-drawer-list">
              {visibleChapters.length === 0 && (
                <li className="mr-drawer-empty">No chapters match “{chapterFilter}”.</li>
              )}

              {visibleChapters.map((item) => {
                const status = getChapterStatus(item)

                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      data-active-chapter={status === 'current' ? 'true' : undefined}
                      aria-current={status === 'current' ? 'true' : undefined}
                      className={`mr-chapter ${status ? `is-${status}` : ''}`}
                      onClick={() => openChapter(item)}
                    >
                      <span className="mr-chapter-tile" aria-hidden="true">{getChapterTile(item)}</span>

                      <span className="mr-drawer-text">
                        <strong>{getChapterLabel(item)}</strong>
                        <small>
                          {item.pages || 0} pages
                          {item.scanlationGroup ? ` · ${item.scanlationGroup}` : ''}
                        </small>
                      </span>

                      {status === 'current' && <span className="mr-pill mr-pill-primary">Reading</span>}
                      {status === 'continue' && <span className="mr-pill">Continue</span>}
                      {status === 'read' && (
                        <span className="mr-read" aria-label="Read">
                          <Check size={16} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  </li>
                )
              })}
            </ul>

            <p className="mr-drawer-note">
              <BookOpen size={14} aria-hidden="true" />
              Chapters provided by MangaDex. Please support the original creators and translation groups.
            </p>
          </aside>
        </div>
      )}

      <style>{styles}</style>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Styles (Anime Vault theme variables)                                */
/* ------------------------------------------------------------------ */

// Each foreground colour is paired with its own background through the contrast-aware
// tokens theme.js calculates (--theme-text-on-*), so text stays readable on every theme.
const styles = `
.mr-page {
  --mr-primary: var(--theme-primary, #ff6a00);
  --mr-secondary: var(--theme-secondary, #ff8c42);
  --mr-bg: var(--theme-background, #09090b);
  --mr-surface: var(--theme-surface, #151515);
  --mr-elevated: var(--theme-surface-elevated, #1d1d1f);
  --mr-border: var(--theme-border, rgba(255,255,255,.1));
  --mr-glow: var(--theme-glow, rgba(255,106,0,.25));
  --mr-on-bg: var(--theme-text-on-background, #ffffff);
  --mr-on-surface: var(--theme-text-on-surface, #ffffff);
  --mr-on-elevated: var(--theme-text-on-elevated, #ffffff);
  --mr-on-primary: var(--theme-text-on-primary, #18181b);
  --mr-muted: var(--theme-text-muted, #a1a1aa);
  --mr-brand: var(--theme-text-brand, #ff6a00);
  --mr-hover: color-mix(in srgb, var(--mr-on-bg) 8%, transparent);
  --mr-tint: color-mix(in srgb, var(--mr-primary) 14%, transparent);
  --mr-ok: #4ade80;
  --mr-danger: #f87171;

  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  background: var(--mr-bg);
  color: var(--mr-on-bg);
}
.mr-page.is-fullscreen { height: 100vh; overflow-y: auto; }

.mr-page,
.mr-page *,
.mr-page *::before,
.mr-page *::after { box-sizing: border-box; }
.mr-page h1, .mr-page h2, .mr-page p, .mr-page ul, .mr-page dl, .mr-page dd { margin: 0; padding: 0; }
.mr-page ul { list-style: none; }

.mr-center { display: flex; align-items: center; justify-content: center; padding: 20px; }
.mr-brand { color: var(--mr-primary); }
.mr-muted { color: var(--mr-muted); }
.mr-ok { color: var(--mr-ok); }
.mr-spin { animation: mr-rotate 1s linear infinite; }
@keyframes mr-rotate { to { transform: rotate(360deg); } }

/* Loading shimmer + skeletons */
.mr-shimmer {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, transparent 20%, color-mix(in srgb, var(--mr-on-bg) 7%, transparent) 50%, transparent 80%);
  background-size: 220% 100%;
  animation: mr-shimmer 1.5s linear infinite;
}
@keyframes mr-shimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.mr-skel { position: relative; overflow: hidden; display: block; border-radius: 10px; background: var(--mr-elevated); }
.mr-skel-btn { width: 44px; height: 44px; flex: none; }
.mr-skel-line { height: 12px; border-radius: 6px; }
.mr-skel-lines { display: flex; flex-direction: column; gap: 8px; }
.mr-skel-page {
  position: relative;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 720px;
  min-height: 70vh;
  margin: 0 auto;
  border: 1px solid var(--mr-border);
  border-radius: 18px;
  background: var(--mr-surface);
}
.mr-skel-status { position: relative; display: flex; flex-direction: column; align-items: center; gap: 12px; color: var(--mr-muted); font-size: 14px; }

.mr-state { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14px; min-height: 55vh; padding: 20px; color: var(--mr-muted); font-size: 14px; text-align: center; }
.mr-state h2 { color: var(--mr-on-bg); font-size: 18px; font-weight: 800; }
.mr-state-text { max-width: 440px; line-height: 1.6; }

/* Buttons */
.mr-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid transparent;
  border-radius: 12px;
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  text-decoration: none;
  cursor: pointer;
  transition: background .2s, border-color .2s, color .2s, box-shadow .2s;
}
.mr-btn:disabled { opacity: .35; cursor: not-allowed; }
.mr-btn-primary { background: var(--mr-primary); color: var(--mr-on-primary); }
.mr-btn-primary:hover:not(:disabled) { background: var(--mr-secondary); box-shadow: 0 8px 22px -10px var(--mr-glow); }
.mr-btn-ghost { border-color: var(--mr-border); background: transparent; color: var(--mr-on-surface); }
.mr-btn-ghost:hover:not(:disabled) { background: var(--mr-hover); border-color: color-mix(in srgb, var(--mr-primary) 45%, var(--mr-border)); }
.mr-btn-compact { padding: 0 14px; }
.mr-btn-block { width: 100%; }

.mr-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  flex: none;
  border: 1px solid var(--mr-border);
  border-radius: 12px;
  background: transparent;
  color: var(--mr-on-surface);
  text-decoration: none;
  cursor: pointer;
  transition: background .2s, border-color .2s, color .2s;
}
.mr-icon-btn:hover:not(:disabled), .mr-icon-btn.is-active { background: var(--mr-tint); border-color: color-mix(in srgb, var(--mr-primary) 55%, transparent); }
.mr-icon-btn:disabled { opacity: .35; cursor: not-allowed; }
.mr-icon-btn-sm { width: 32px; height: 32px; border-radius: 9px; }

.mr-page a:focus-visible,
.mr-page button:focus-visible,
.mr-page input:focus-visible { outline: 2px solid var(--mr-brand); outline-offset: 2px; }

@media (max-width: 639px) { .mr-hide-sm { display: none; } }

/* Error card */
.mr-error-card { width: 100%; max-width: 480px; padding: 30px; border: 1px solid var(--mr-border); border-radius: 22px; background: var(--mr-surface); color: var(--mr-on-surface); text-align: center; box-shadow: 0 30px 80px -30px rgba(0,0,0,.7); }
.mr-error-icon { display: flex; align-items: center; justify-content: center; width: 58px; height: 58px; margin: 0 auto 18px; border-radius: 50%; }
.mr-error-icon.is-warn { background: var(--mr-tint); color: var(--mr-brand); }
.mr-error-icon.is-danger { background: color-mix(in srgb, var(--mr-danger) 14%, transparent); color: var(--mr-danger); }
.mr-error-card h1 { font-size: 20px; font-weight: 800; }
.mr-error-card p { margin-top: 10px; color: var(--mr-muted); font-size: 14px; line-height: 1.7; }
.mr-error-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; margin-top: 24px; }

/* Reading progress: always visible, even with the controls hidden */
.mr-progress { position: fixed; top: 0; left: 0; right: 0; z-index: 60; height: 3px; background: color-mix(in srgb, var(--mr-on-bg) 8%, transparent); pointer-events: none; }
.mr-progress span { display: block; height: 100%; background: var(--mr-primary); box-shadow: 0 0 12px var(--mr-glow); transition: width .25s ease; }
.mr-page.is-fullscreen .mr-progress { position: sticky; }

/* Header */
.mr-header {
  position: sticky;
  top: 0;
  z-index: 40;
  border-bottom: 1px solid var(--mr-border);
  background: color-mix(in srgb, var(--mr-surface) 92%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  transition: transform .3s ease, opacity .3s ease;
}
.mr-header-skeleton { position: relative; }
.mr-header-inner { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: 1600px; margin: 0 auto; padding: 10px 12px; }
@media (min-width: 640px) { .mr-header-inner { padding: 10px 20px; } }
.mr-header-left { display: flex; align-items: center; gap: 12px; min-width: 0; }
.mr-header-right { display: flex; align-items: center; gap: 6px; flex: none; }
.mr-title { min-width: 0; }
.mr-title h1 { overflow: hidden; font-size: 15px; font-weight: 800; text-overflow: ellipsis; white-space: nowrap; }
.mr-title p { overflow: hidden; margin-top: 2px; color: var(--mr-muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }

/* Settings popover */
.mr-settings {
  position: absolute;
  top: calc(100% + 10px);
  right: 0;
  z-index: 45;
  width: min(360px, calc(100vw - 24px));
  max-height: calc(100dvh - 90px);
  overflow-y: auto;
  padding: 18px;
  border: 1px solid var(--mr-border);
  border-radius: 18px;
  background: var(--mr-elevated);
  color: var(--mr-on-elevated);
  box-shadow: 0 30px 80px -24px rgba(0,0,0,.8);
  animation: mr-pop .18s ease-out both;
}
@keyframes mr-pop { from { opacity: 0; transform: translateY(-6px) scale(.98); } to { opacity: 1; transform: none; } }
.mr-settings-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px; }
.mr-settings-head h2 { font-size: 15px; font-weight: 800; }
.mr-setting { margin-bottom: 18px; }
.mr-setting-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.mr-setting-label { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; color: var(--mr-muted); font-size: 11px; font-weight: 800; letter-spacing: .1em; text-transform: uppercase; }
.mr-setting-label-flat { margin: 0; color: var(--mr-on-elevated); font-size: 14px; font-weight: 600; letter-spacing: 0; text-transform: none; }
.mr-setting-hint { margin-top: 8px; color: var(--mr-muted); font-size: 12px; }
.mr-setting-row .mr-setting-label { margin-bottom: 0; }
.mr-zoom-value { font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
.mr-setting .mr-slider { width: 100%; margin-top: 8px; }

.mr-segment { display: flex; gap: 4px; padding: 4px; border: 1px solid var(--mr-border); border-radius: 12px; background: var(--mr-surface); }
.mr-segment button { flex: 1; min-height: 38px; padding: 0 10px; border: 0; border-radius: 8px; background: transparent; color: var(--mr-muted); font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; transition: background .2s, color .2s; }
.mr-segment button:hover:not(.is-active):not(:disabled) { color: var(--mr-on-surface); background: var(--mr-hover); }
.mr-segment button.is-active { background: var(--mr-primary); color: var(--mr-on-primary); }
.mr-segment.is-disabled { opacity: .5; }
.mr-segment button:disabled { cursor: not-allowed; }

.mr-switch { position: relative; width: 44px; height: 26px; flex: none; border: 1px solid var(--mr-border); border-radius: 999px; background: var(--mr-surface); cursor: pointer; transition: background .2s, border-color .2s; }
.mr-switch span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%; background: var(--mr-muted); transition: transform .2s, background .2s; }
.mr-switch.is-on { background: var(--mr-primary); border-color: var(--mr-primary); }
.mr-switch.is-on span { transform: translateX(18px); background: var(--mr-on-primary); }

.mr-shortcuts { margin-bottom: 18px; padding: 14px; border: 1px solid var(--mr-border); border-radius: 12px; background: var(--mr-surface); }
.mr-shortcuts dl { display: grid; gap: 8px; }
.mr-shortcuts dl div { display: flex; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; }
.mr-shortcuts dt { min-width: 44px; padding: 3px 8px; border: 1px solid var(--mr-border); border-radius: 7px; background: var(--mr-elevated); font-size: 11px; font-weight: 800; text-align: center; }
.mr-shortcuts dd { color: var(--mr-muted); }

/* Main */
.mr-main { max-width: 1600px; margin: 0 auto; padding: 16px 8px 140px; transition: padding .3s ease; }
@media (min-width: 640px) { .mr-main { padding: 20px 20px 140px; } }
.mr-page.is-immersive .mr-main { padding-top: 8px; }

.mr-chapter-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; max-width: 900px; margin: 0 auto 16px; padding: 0 8px; }
.mr-chapter-bar h2 { font-size: 14px; font-weight: 700; }
.mr-chapter-bar p { margin-top: 4px; color: var(--mr-muted); font-size: 12px; }
.mr-chapter-meta { display: flex; align-items: center; gap: 14px; font-size: 12px; }
.mr-chapter-meta span { display: inline-flex; align-items: center; gap: 4px; }
.mr-source { display: inline-flex; align-items: center; gap: 4px; min-height: 32px; color: var(--mr-muted); text-decoration: none; }
.mr-source:hover { color: var(--mr-brand); }

.mr-single { display: flex; flex-direction: column; align-items: center; }
.mr-single-frame { position: relative; display: flex; justify-content: center; width: 100%; min-height: 55vh; overflow: hidden; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.mr-single-frame[data-direction="ltr"] { cursor: default; }
.mr-page-number { margin-top: 14px; padding: 5px 14px; border: 1px solid var(--mr-border); border-radius: 999px; background: var(--mr-surface); color: var(--mr-muted); font-size: 12px; font-variant-numeric: tabular-nums; }

.mr-strip { display: flex; flex-direction: column; align-items: center; gap: 4px; }
.mr-strip-page { position: relative; display: flex; justify-content: center; width: 100%; min-height: 40vh; }

.mr-image { display: block; height: auto; object-fit: contain; transition: opacity .3s ease; background: var(--mr-surface); user-select: none; -webkit-user-select: none; }
.mr-image.is-pending { opacity: 0; position: absolute; pointer-events: none; }
.mr-image.is-ready { opacity: 1; position: static; }

.mr-image-loading { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--mr-primary); }
.mr-image-error { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 48px 20px; color: var(--mr-muted); font-size: 14px; text-align: center; }
.mr-image-error-icon { display: flex; align-items: center; justify-content: center; width: 52px; height: 52px; border-radius: 50%; background: color-mix(in srgb, var(--mr-danger) 14%, transparent); color: var(--mr-danger); }

/* End of chapter */
.mr-end-card { width: 100%; max-width: 520px; margin: 28px auto 0; padding: 26px 22px; border: 1px solid var(--mr-border); border-radius: 20px; background: var(--mr-surface); color: var(--mr-on-surface); text-align: center; box-shadow: 0 24px 60px -30px rgba(0,0,0,.7); animation: mr-pop .3s ease-out both; }
.mr-end-eyebrow { color: var(--mr-brand); font-size: 11px; font-weight: 800; letter-spacing: .14em; text-transform: uppercase; }
.mr-end-card h2 { margin-top: 8px; font-size: 18px; font-weight: 800; }
.mr-end-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 10px; margin-top: 20px; font-size: 13px; }

/* Footer */
.mr-footer {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 30;
  padding: 10px 12px calc(10px + env(safe-area-inset-bottom));
  border-top: 1px solid var(--mr-border);
  background: color-mix(in srgb, var(--mr-surface) 92%, transparent);
  backdrop-filter: blur(18px) saturate(140%);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  transition: transform .3s ease, opacity .3s ease;
}
.mr-footer-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; max-width: 820px; margin: 0 auto; }
.mr-nav-btn { min-width: 44px; padding: 0 14px; }
.mr-footer-center { min-width: 0; flex: 1; text-align: center; }
.mr-footer-chapter { overflow: hidden; color: var(--mr-on-surface); font-size: 12px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.mr-footer-chapter span { color: var(--mr-muted); font-weight: 500; }
.mr-footer-count { margin-top: 4px; color: var(--mr-muted); font-size: 11px; }
.mr-slider-row { display: flex; align-items: center; gap: 10px; margin-top: 2px; color: var(--mr-muted); font-size: 11px; font-variant-numeric: tabular-nums; }

/* Hide the chrome while reading; the thin progress line stays */
.mr-page.is-immersive .mr-header { transform: translateY(-100%); opacity: 0; pointer-events: none; }
.mr-page.is-immersive .mr-footer { transform: translateY(100%); opacity: 0; pointer-events: none; }

.mr-slider { flex: 1; min-width: 0; height: 24px; appearance: none; -webkit-appearance: none; background: transparent; cursor: pointer; }
.mr-slider:disabled { opacity: .4; cursor: not-allowed; }
.mr-slider::-webkit-slider-runnable-track { height: 4px; border-radius: 999px; background: linear-gradient(to right, var(--mr-primary) var(--mr-fill, 0%), color-mix(in srgb, var(--mr-on-bg) 18%, transparent) var(--mr-fill, 0%)); }
.mr-slider::-moz-range-track { height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--mr-on-bg) 18%, transparent); }
.mr-slider::-moz-range-progress { height: 4px; border-radius: 999px; background: var(--mr-primary); }
.mr-slider::-webkit-slider-thumb { -webkit-appearance: none; width: 16px; height: 16px; margin-top: -6px; border-radius: 50%; background: var(--mr-primary); border: 2px solid var(--mr-on-bg); box-shadow: 0 2px 8px rgba(0,0,0,.4); }
.mr-slider::-moz-range-thumb { width: 14px; height: 14px; border-radius: 50%; background: var(--mr-primary); border: 2px solid var(--mr-on-bg); }

/* Chapters drawer */
.mr-drawer-backdrop { position: fixed; inset: 0; z-index: 70; display: flex; justify-content: flex-end; background: rgba(0,0,0,.65); backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); animation: mr-fade .2s ease both; }
@keyframes mr-fade { from { opacity: 0; } to { opacity: 1; } }
.mr-drawer { display: flex; flex-direction: column; width: 100%; max-width: 440px; height: 100%; border-left: 1px solid var(--mr-border); background: var(--mr-surface); color: var(--mr-on-surface); box-shadow: -24px 0 70px rgba(0,0,0,.55); animation: mr-slide .28s cubic-bezier(.2,.8,.2,1) both; }
@keyframes mr-slide { from { transform: translateX(32px); opacity: 0; } to { transform: none; opacity: 1; } }
.mr-drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 18px 20px; border-bottom: 1px solid var(--mr-border); }
.mr-drawer-head h2 { font-size: 18px; font-weight: 800; }
.mr-drawer-head p { margin-top: 4px; color: var(--mr-muted); font-size: 12px; }

.mr-drawer-tools { display: flex; gap: 8px; padding: 14px 16px 6px; }
.mr-search { position: relative; display: flex; align-items: center; flex: 1; min-width: 0; }
.mr-search > svg { position: absolute; left: 12px; color: var(--mr-muted); pointer-events: none; }
.mr-search input { width: 100%; min-height: 44px; padding: 0 36px 0 38px; border: 1px solid var(--mr-border); border-radius: 12px; background: var(--mr-elevated); color: var(--mr-on-elevated); font: inherit; font-size: 14px; }
.mr-search input::placeholder { color: var(--mr-muted); }
.mr-search input:focus-visible { outline: 0; border-color: var(--mr-primary); box-shadow: 0 0 0 3px var(--mr-tint); }
.mr-search button { position: absolute; right: 6px; display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 8px; background: transparent; color: var(--mr-muted); cursor: pointer; }
.mr-search button:hover { background: var(--mr-hover); color: var(--mr-on-surface); }

.mr-drawer-list { flex: 1; padding: 10px 12px 12px; overflow-y: auto; overscroll-behavior: contain; }
.mr-drawer-list li + li { margin-top: 6px; }
.mr-drawer-empty { padding: 32px 12px; color: var(--mr-muted); font-size: 14px; text-align: center; }

.mr-chapter {
  display: flex;
  width: 100%;
  align-items: center;
  gap: 12px;
  min-height: 62px;
  padding: 10px 14px 10px 10px;
  border: 1px solid var(--mr-border);
  border-radius: 14px;
  background: transparent;
  color: var(--mr-on-surface);
  font: inherit;
  text-align: left;
  cursor: pointer;
  transition: background .2s, border-color .2s, transform .2s;
}
.mr-chapter:hover { background: var(--mr-hover); border-color: color-mix(in srgb, var(--mr-primary) 40%, var(--mr-border)); }
.mr-chapter.is-current { border-color: color-mix(in srgb, var(--mr-primary) 65%, transparent); background: var(--mr-tint); }
.mr-chapter.is-read { opacity: .72; }
.mr-chapter.is-read:hover { opacity: 1; }

.mr-chapter-tile { display: grid; place-items: center; width: 42px; height: 42px; flex: none; overflow: hidden; border-radius: 11px; background: var(--mr-elevated); color: var(--mr-on-elevated); font-size: 13px; font-weight: 800; font-variant-numeric: tabular-nums; }
.mr-chapter.is-current .mr-chapter-tile { background: var(--mr-primary); color: var(--mr-on-primary); }

.mr-drawer-text { display: flex; flex-direction: column; flex: 1; gap: 4px; min-width: 0; }
.mr-drawer-text strong { overflow: hidden; font-size: 14px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.mr-drawer-text small { overflow: hidden; color: var(--mr-muted); font-size: 12px; text-overflow: ellipsis; white-space: nowrap; }

.mr-pill { flex: none; padding: 4px 10px; border: 1px solid var(--mr-border); border-radius: 999px; background: var(--mr-elevated); color: var(--mr-on-elevated); font-size: 11px; font-weight: 800; }
.mr-pill-primary { border-color: var(--mr-primary); background: var(--mr-primary); color: var(--mr-on-primary); }
.mr-read { display: grid; place-items: center; width: 26px; height: 26px; flex: none; border-radius: 50%; background: color-mix(in srgb, var(--mr-ok) 16%, transparent); color: var(--mr-ok); }

.mr-drawer-note { display: flex; align-items: flex-start; justify-content: center; gap: 8px; padding: 14px 20px calc(14px + env(safe-area-inset-bottom)); border-top: 1px solid var(--mr-border); color: var(--mr-muted); font-size: 12px; line-height: 1.6; text-align: left; }
.mr-drawer-note svg { flex: none; margin-top: 2px; color: var(--mr-brand); }

@media (prefers-reduced-motion: reduce) {
  .mr-page *, .mr-page *::before, .mr-page *::after,
  .mr-drawer-backdrop, .mr-drawer {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`