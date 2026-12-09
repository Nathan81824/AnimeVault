import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { Link } from 'react-router-dom'
import {
  Clapperboard,
  LoaderCircle,
  RefreshCw,
  Upload,
  X,
  Sparkles,
} from 'lucide-react'

import { useAuthStore } from '../features/auth/authStore'
import { useShortStore } from '../features/shorts/shortsStore'
import shortService from '../features/shorts/services/shortsService'

import ShortCard from '../components/shorts/ShortCard'
import CommentSection from '../components/comments/CommentSection'

const PAGE_SIZE = 20
const PREFETCH_AHEAD = 3
const FEED_CACHE_TTL = 5 * 60 * 1000
const SEEN_SHORTS_KEY = 'anime-vault-seen-shorts-v1'
const SLOW_LOADING_MS = 6000
const MAX_ANIME_CHIPS = 12

// Remembers that this page already loaded a feed, so coming back to
// Shorts shortly afterwards doesn't flash a skeleton or refetch.
const feedCache = { loadedAt: 0, nextOffset: 0, hasMore: true }

function canReuseFeed() {
  return (
    feedCache.loadedAt > 0 &&
    Date.now() - feedCache.loadedAt < FEED_CACHE_TTL &&
    useShortStore.getState().shorts.length > 0
  )
}

const stars = Array.from({ length: 64 }, (_, i) => ({
  id: i,
  left: (i * 47.31 + 13.7) % 100,
  top: (i * 29.73 + 7.4) % 100,
  size: i % 11 === 0 ? 3 : i % 4 === 0 ? 2 : 1,
  duration: 3 + ((i * 13) % 60) / 10,
  delay: ((i * 17) % 50) / 10,
}))

function readSeenShortIds() {
  try {
    const saved = JSON.parse(
      window.localStorage.getItem(SEEN_SHORTS_KEY) || '[]',
    )
    return new Set(Array.isArray(saved) ? saved.map(String) : [])
  } catch {
    return new Set()
  }
}

function saveSeenShortIds(ids) {
  try {
    window.localStorage.setItem(
      SEEN_SHORTS_KEY,
      JSON.stringify([...ids].slice(-1000)),
    )
  } catch {}
}

function rememberSeenShort(id) {
  if (!id) return
  const seen = readSeenShortIds()
  seen.add(String(id))
  saveSeenShortIds(seen)
}

function shuffle(items) {
  const result = [...items]

  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }

  return result
}

function shuffleForThisVisit(items) {
  if (!items.length) return []

  const seen = readSeenShortIds()
  const unseen = items.filter((item) => !seen.has(String(item.id)))
  const watched = items.filter((item) => seen.has(String(item.id)))

  if (!unseen.length) {
    try {
      window.localStorage.removeItem(SEEN_SHORTS_KEY)
    } catch {}
    return shuffle(items)
  }

  return [...shuffle(unseen), ...shuffle(watched)]
}

function getAnimeTitle(short) {
  const title = short?.animeTitle || short?.anime_title || ''
  return typeof title === 'string' ? title.trim() : ''
}

function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

/* ------------------------------------------------------------------ */
/* Small presentational pieces                                         */
/* ------------------------------------------------------------------ */

function FeedSkeleton({ slow }) {
  return (
    <div
      className="shorts-feed"
      role="status"
      aria-busy="true"
      aria-live="polite"
    >
      <span className="shorts-sr-only">Loading Shorts</span>

      <div className="shorts-skeleton-row" aria-hidden="true">
        <div className="shorts-skeleton-frame">
          <div className="shorts-skeleton-chip" />
          <div className="shorts-skeleton-info">
            <div className="shorts-skeleton-creator">
              <span className="shorts-skeleton-avatar" />
              <span className="shorts-skeleton-line is-short" />
            </div>
            <span className="shorts-skeleton-line" />
            <span className="shorts-skeleton-line is-medium" />
          </div>
        </div>

        <div className="shorts-skeleton-rail">
          <span />
          <span />
          <span />
          <span />
        </div>
      </div>

      <p className="shorts-skeleton-hint" aria-hidden={!slow}>
        {slow
          ? 'Still loading. Your connection may be slow.'
          : ' '}
      </p>
    </div>
  )
}

function StateView({ icon, title, message, children }) {
  return (
    <div className="shorts-state">
      <span className="shorts-state-icon">{icon}</span>
      <h2>{title}</h2>
      <p>{message}</p>
      <div className="shorts-state-actions">{children}</div>
    </div>
  )
}

const FeedItem = memo(function FeedItem({
  short,
  index,
  isActive,
  shouldLoad,
  isLiked,
  isSaved,
  muted,
  commentsOpen,
  canGoPrevious,
  canGoNext,
  registerRef,
  onLike,
  onUnlike,
  onSave,
  onComments,
  onNext,
  onPrevious,
  onView,
  onToggleMute,
  onAutoplayBlocked,
  onCloseComments,
}) {
  const shortId = short.id

  const setRef = useCallback(
    (element) => registerRef(index, element),
    [registerRef, index],
  )

  return (
    <article
      ref={setRef}
      data-short-index={index}
      className={`shorts-feed-item ${isActive ? 'is-active' : ''} ${
        commentsOpen ? 'has-comments' : ''
      }`}
    >
      <div className="shorts-video-column">
        <ShortCard
          short={short}
          isActive={isActive}
          shouldLoad={shouldLoad}
          isLiked={isLiked}
          isSaved={isSaved}
          muted={muted}
          commentsOpen={commentsOpen}
          canGoPrevious={canGoPrevious}
          canGoNext={canGoNext}
          showInlineMessages={false}
          onLike={onLike}
          onUnlike={onUnlike}
          onSave={onSave}
          onComments={onComments}
          onNext={onNext}
          onPrevious={onPrevious}
          onView={onView}
          onToggleMute={onToggleMute}
          onAutoplayBlocked={onAutoplayBlocked}
        />
      </div>

      {commentsOpen && (
        <aside
          className="shorts-comments-panel"
          aria-label="Comments"
        >
          <div className="shorts-comments-header">
            <div>
              <span className="shorts-eyebrow">COMMUNITY</span>
              <h3>Comments</h3>
            </div>
            <button
              type="button"
              onClick={onCloseComments}
              aria-label="Close comments"
            >
              <X size={19} aria-hidden="true" />
            </button>
          </div>
          <CommentSection shortId={shortId} onClose={onCloseComments} />
        </aside>
      )}
    </article>
  )
})

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Shorts() {
  const user = useAuthStore((state) => state.user)

  const shorts = useShortStore((state) => state.shorts)
  const error = useShortStore((state) => state.error)
  const likedShortIds = useShortStore((state) => state.likedShortIds)

  const fetchShorts = useShortStore((state) => state.fetchShorts)
  const recordView = useShortStore((state) => state.recordView)
  const checkLiked = useShortStore((state) => state.checkLiked)
  const likeShort = useShortStore((state) => state.likeShort)
  const unlikeShort = useShortStore((state) => state.unlikeShort)
  const fetchComments = useShortStore((state) => state.fetchComments)

  const [activeIndex, setActiveIndex] = useState(0)
  const [commentsShortId, setCommentsShortId] = useState(null)
  const [muted, setMuted] = useState(false)
  const [initialDone, setInitialDone] = useState(() => canReuseFeed())
  const [slowLoading, setSlowLoading] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [loadMoreError, setLoadMoreError] = useState(false)
  const [hasMore, setHasMore] = useState(() =>
    canReuseFeed() ? feedCache.hasMore : true,
  )
  const [savedShortIds, setSavedShortIds] = useState([])
  const [animeFilter, setAnimeFilter] = useState(null)
  const [toast, setToast] = useState(null)

  const mountedRef = useRef(false)
  const initialPromiseRef = useRef(null)
  const cardRefs = useRef(new Map())
  const viewRecordedRef = useRef(new Set())
  const checkedLikesRef = useRef(new Set())
  const touchStartRef = useRef(null)
  const activeIndexRef = useRef(0)
  const navigationTargetRef = useRef(null)
  const navigationTimeoutRef = useRef(null)
  const likeRequestsRef = useRef(new Set())
  const saveRequestsRef = useRef(new Set())
  const loadingMoreRef = useRef(false)
  const hasMoreRef = useRef(hasMore)
  const nextOffsetRef = useRef(canReuseFeed() ? feedCache.nextOffset : 0)
  const commentsRequestRef = useRef(0)
  const commentsShortIdRef = useRef(null)
  const savedIdsRef = useRef([])
  const toastTimerRef = useRef(null)
  const previousFilterRef = useRef(null)

  commentsShortIdRef.current = commentsShortId
  savedIdsRef.current = savedShortIds

  /* ---------------------------- derived data ---------------------------- */

  const animeOptions = useMemo(() => {
    const counts = new Map()

    shorts.forEach((short) => {
      const title = getAnimeTitle(short)
      if (title) counts.set(title, (counts.get(title) || 0) + 1)
    })

    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, MAX_ANIME_CHIPS)
      .map(([title, count]) => ({ title, count }))
  }, [shorts])

  const visibleShorts = useMemo(
    () =>
      animeFilter
        ? shorts.filter((short) => getAnimeTitle(short) === animeFilter)
        : shorts,
    [shorts, animeFilter],
  )

  const visibleShortsRef = useRef(visibleShorts)
  visibleShortsRef.current = visibleShorts

  const likedSet = useMemo(
    () => new Set(likedShortIds.map(String)),
    [likedShortIds],
  )

  const savedSet = useMemo(() => new Set(savedShortIds), [savedShortIds])

  const showChips = animeOptions.length >= 2
  const activeShort = visibleShorts[activeIndex]

  /* ------------------------------ helpers ------------------------------ */

  const showToast = useCallback((message, type = 'info') => {
    if (!message) return

    setToast({ id: Date.now(), message, type })

    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)

    toastTimerRef.current = window.setTimeout(
      () => setToast(null),
      type === 'error' ? 5000 : 3200,
    )
  }, [])

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    setToast(null)
  }, [])

  const updateHasMore = useCallback((value) => {
    hasMoreRef.current = value
    feedCache.hasMore = value
    setHasMore(value)
  }, [])

  const registerRef = useCallback((index, element) => {
    if (element) cardRefs.current.set(index, element)
    else cardRefs.current.delete(index)
  }, [])

  /* ------------------------------ lifecycle ----------------------------- */

  useEffect(() => {
    activeIndexRef.current = activeIndex
  }, [activeIndex])

  useEffect(
    () => () => {
      if (navigationTimeoutRef.current) {
        window.clearTimeout(navigationTimeoutRef.current)
      }
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current)
    },
    [],
  )

  // Saved Shorts (user specific)
  useEffect(() => {
    let cancelled = false

    async function loadSavedShorts() {
      if (!user?.id) {
        setSavedShortIds([])
        return
      }

      try {
        const result = await shortService.getSavedShorts()
        if (cancelled) return

        if (!result?.success) {
          console.error('Unable to load saved Shorts:', result?.error)
          return
        }

        setSavedShortIds(
          (result.shorts || [])
            .map((item) => item.short_id || item.id)
            .filter(Boolean)
            .map(String),
        )
      } catch (err) {
        if (!cancelled) {
          console.error('Unable to load saved Shorts:', err)
        }
      }
    }

    loadSavedShorts()
    return () => {
      cancelled = true
    }
  }, [user?.id])

  // Initial load. A single in-flight promise guards against duplicate
  // requests (React strict mode, rapid retries).
  const loadInitial = useCallback(() => {
    if (initialPromiseRef.current) return initialPromiseRef.current

    const run = async () => {
      setLoadError('')
      setInitialDone(false)
      setAnimeFilter(null)
      setCommentsShortId(null)
      setLoadMoreError(false)

      activeIndexRef.current = 0
      navigationTargetRef.current = null
      setActiveIndex(0)

      viewRecordedRef.current.clear()
      checkedLikesRef.current.clear()
      nextOffsetRef.current = 0
      updateHasMore(true)

      try {
        const result = await fetchShorts({
          limit: PAGE_SIZE,
          offset: 0,
          append: false,
        })

        if (!mountedRef.current) return

        if (!result?.success) {
          setLoadError(result?.error || 'Unable to load Anime Shorts.')
          return
        }

        const received = result.shorts || []

        nextOffsetRef.current = received.length
        feedCache.nextOffset = received.length
        updateHasMore(received.length >= PAGE_SIZE)

        if (received.length) {
          useShortStore.setState({
            shorts: shuffleForThisVisit(received),
          })
        }

        feedCache.loadedAt = Date.now()
      } catch (err) {
        if (mountedRef.current) {
          setLoadError(err?.message || 'Unable to load Anime Shorts.')
        }
      } finally {
        if (mountedRef.current) setInitialDone(true)
      }
    }

    const promise = run().finally(() => {
      initialPromiseRef.current = null
    })

    initialPromiseRef.current = promise
    return promise
  }, [fetchShorts, updateHasMore])

  useEffect(() => {
    mountedRef.current = true

    if (canReuseFeed()) {
      // Returning shortly after a previous visit: reuse what we have and
      // just reorder it so unseen Shorts come first.
      const current = useShortStore.getState().shorts
      useShortStore.setState({ shorts: shuffleForThisVisit(current) })
      setInitialDone(true)
    } else {
      loadInitial()
    }

    return () => {
      mountedRef.current = false
    }
  }, [loadInitial])

  // "Still loading" hint for slow connections
  useEffect(() => {
    if (initialDone) {
      setSlowLoading(false)
      return undefined
    }

    const timer = window.setTimeout(
      () => setSlowLoading(true),
      SLOW_LOADING_MS,
    )

    return () => window.clearTimeout(timer)
  }, [initialDone])

  // Like status is only requested once per Short, and only for Shorts
  // close to the one being watched.
  useEffect(() => {
    checkedLikesRef.current.clear()
  }, [user?.id])

  useEffect(() => {
    if (!user?.id || !visibleShorts.length) return

    const start = Math.max(0, activeIndex - 1)
    const end = Math.min(visibleShorts.length, activeIndex + 5)

    for (let i = start; i < end; i += 1) {
      const id = visibleShorts[i]?.id
      if (!id) continue

      const key = String(id)
      if (checkedLikesRef.current.has(key)) continue

      checkedLikesRef.current.add(key)
      Promise.resolve(checkLiked(id)).catch(() => {
        checkedLikesRef.current.delete(key)
      })
    }
  }, [user?.id, visibleShorts, activeIndex, checkLiked])

  /* ------------------------------ pagination ----------------------------- */

  const loadMoreShorts = useCallback(async () => {
    if (loadingMoreRef.current || !hasMoreRef.current) return

    loadingMoreRef.current = true
    setLoadingMore(true)
    setLoadMoreError(false)

    try {
      const knownIds = new Set(
        useShortStore.getState().shorts.map((item) => String(item.id)),
      )

      const result = await fetchShorts({
        limit: PAGE_SIZE,
        offset: nextOffsetRef.current,
        append: true,
      })

      if (!mountedRef.current) return

      if (!result?.success) {
        setLoadMoreError(true)
        showToast(result?.error || 'Unable to load more Shorts.', 'error')
        return
      }

      const received = result.shorts || []

      nextOffsetRef.current += received.length
      feedCache.nextOffset = nextOffsetRef.current
      updateHasMore(received.length >= PAGE_SIZE)

      // The store appended the page; shuffle only the new tail.
      useShortStore.setState((state) => {
        const head = state.shorts.filter((item) =>
          knownIds.has(String(item.id)),
        )
        const tail = state.shorts.filter(
          (item) => !knownIds.has(String(item.id)),
        )

        return tail.length
          ? { shorts: [...head, ...shuffleForThisVisit(tail)] }
          : {}
      })
    } catch (err) {
      if (mountedRef.current) {
        setLoadMoreError(true)
        showToast(err?.message || 'Unable to load more Shorts.', 'error')
      }
    } finally {
      loadingMoreRef.current = false
      if (mountedRef.current) setLoadingMore(false)
    }
  }, [fetchShorts, showToast, updateHasMore])

  // Load the next page before the viewer actually reaches the end.
  useEffect(() => {
    if (
      !initialDone ||
      !hasMore ||
      loadingMore ||
      loadMoreError ||
      !visibleShorts.length
    ) {
      return
    }

    if (visibleShorts.length - activeIndex <= PREFETCH_AHEAD + 1) {
      loadMoreShorts()
    }
  }, [
    initialDone,
    hasMore,
    loadingMore,
    loadMoreError,
    visibleShorts.length,
    activeIndex,
    loadMoreShorts,
  ])

  /* ------------------------------ navigation ----------------------------- */

  const goToShort = useCallback((index) => {
    const count = visibleShortsRef.current.length
    if (!count) return

    const safeIndex = Math.max(0, Math.min(index, count - 1))
    const target = cardRefs.current.get(safeIndex)
    if (!target) return

    if (navigationTimeoutRef.current) {
      window.clearTimeout(navigationTimeoutRef.current)
    }

    activeIndexRef.current = safeIndex
    navigationTargetRef.current = safeIndex
    setActiveIndex(safeIndex)

    target.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    })

    navigationTimeoutRef.current = window.setTimeout(() => {
      if (navigationTargetRef.current === safeIndex) {
        navigationTargetRef.current = null
      }
    }, 1800)
  }, [])

  const goNext = useCallback(() => {
    const nextIndex = activeIndexRef.current + 1

    if (nextIndex < visibleShortsRef.current.length) {
      goToShort(nextIndex)
      return
    }

    if (hasMoreRef.current && !loadingMoreRef.current) loadMoreShorts()
  }, [goToShort, loadMoreShorts])

  const goPrevious = useCallback(() => {
    const previousIndex = activeIndexRef.current - 1
    if (previousIndex >= 0) goToShort(previousIndex)
  }, [goToShort])

  // Active Short detection
  useEffect(() => {
    if (!visibleShorts.length) return undefined

    const ratios = new Map()

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const index = Number(entry.target.dataset.shortIndex)
          const viewportHeight =
            entry.rootBounds?.height || window.innerHeight
          const denominator = Math.min(
            entry.boundingClientRect.height,
            viewportHeight,
          )

          ratios.set(
            index,
            entry.isIntersecting && denominator > 0
              ? entry.intersectionRect.height / denominator
              : 0,
          )
        }

        if (navigationTargetRef.current !== null) {
          const targetIndex = navigationTargetRef.current

          const targetEntry = entries.find(
            (entry) =>
              Number(entry.target.dataset.shortIndex) === targetIndex,
          )

          if (targetEntry?.isIntersecting) {
            navigationTargetRef.current = null

            if (navigationTimeoutRef.current) {
              window.clearTimeout(navigationTimeoutRef.current)
              navigationTimeoutRef.current = null
            }
          } else {
            return
          }
        }

        let bestIndex = -1
        let bestRatio = 0

        ratios.forEach((ratio, index) => {
          if (ratio > bestRatio) {
            bestRatio = ratio
            bestIndex = index
          }
        })

        if (
          bestIndex >= 0 &&
          bestRatio > 0.15 &&
          bestIndex !== activeIndexRef.current
        ) {
          activeIndexRef.current = bestIndex
          setActiveIndex(bestIndex)
        }
      },
      {
        root: null,
        rootMargin: '0px',
        threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
      },
    )

    cardRefs.current.forEach((element) => {
      if (element) observer.observe(element)
    })

    return () => observer.disconnect()
  }, [visibleShorts.length, animeFilter])

  // Reset the viewer when the anime filter changes
  useEffect(() => {
    if (previousFilterRef.current === animeFilter) return
    previousFilterRef.current = animeFilter

    navigationTargetRef.current = null
    activeIndexRef.current = 0
    setActiveIndex(0)
    setCommentsShortId(null)

    window.requestAnimationFrame(() => {
      cardRefs.current.get(0)?.scrollIntoView({
        behavior: 'auto',
        block: 'start',
      })
    })
  }, [animeFilter])

  // Drop a filter whose anime is no longer in the list
  useEffect(() => {
    if (
      animeFilter &&
      initialDone &&
      !animeOptions.some((option) => option.title === animeFilter)
    ) {
      setAnimeFilter(null)
    }
  }, [animeFilter, animeOptions, initialDone])

  // Record the view and remember the Short once it becomes active
  useEffect(() => {
    if (!activeShort?.id) return

    const id = String(activeShort.id)
    if (viewRecordedRef.current.has(id)) return

    viewRecordedRef.current.add(id)
    rememberSeenShort(id)

    Promise.resolve(recordView(activeShort.id)).catch((err) => {
      console.error('Unable to record Short view:', err)
    })
  }, [activeShort?.id, recordView])

  /* ------------------------------- actions ------------------------------- */

  const performLike = useCallback(
    async (shortId, wantLiked) => {
      if (!shortId) return { success: false, error: 'Missing Short.' }

      if (!user?.id) {
        const message = 'Please sign in to like a Short.'
        showToast(message, 'error')
        return { success: false, error: message }
      }

      const id = String(shortId)

      if (likeRequestsRef.current.has(id)) {
        return {
          success: false,
          error: 'Your previous like is still saving.',
        }
      }

      likeRequestsRef.current.add(id)

      try {
        const result = wantLiked
          ? await likeShort(shortId)
          : await unlikeShort(shortId)

        if (!result?.success) {
          const message = result?.error || 'Unable to update your like.'
          showToast(message, 'error')
          return { success: false, error: message }
        }

        return result
      } catch (err) {
        const message = err?.message || 'Unable to update your like.'
        showToast(message, 'error')
        return { success: false, error: message }
      } finally {
        likeRequestsRef.current.delete(id)
      }
    },
    [user?.id, likeShort, unlikeShort, showToast],
  )

  const handleLike = useCallback(
    (shortId) => performLike(shortId, true),
    [performLike],
  )

  const handleUnlike = useCallback(
    (shortId) => performLike(shortId, false),
    [performLike],
  )

  const handleSave = useCallback(
    async (shortId) => {
      if (!shortId) return { success: false, error: 'Missing Short.' }

      if (!user?.id) {
        const message = 'Please sign in to save Shorts to My Vault.'
        showToast(message, 'error')
        return { success: false, error: message }
      }

      const id = String(shortId)

      if (savedIdsRef.current.includes(id)) {
        showToast('This Short is already saved in your My Vault.', 'info')
        return { success: true }
      }

      if (saveRequestsRef.current.has(id)) {
        return { success: false, error: 'Saving is already in progress.' }
      }

      saveRequestsRef.current.add(id)

      try {
        const result = await shortService.saveShort(shortId)

        if (!result?.success) {
          const message = result?.error || 'Unable to save this Short.'
          showToast(message, 'error')
          return { success: false, error: message }
        }

        setSavedShortIds((previous) =>
          previous.includes(id) ? previous : [...previous, id],
        )

        showToast(result?.message || 'Short saved to My Vault.', 'success')
        return result
      } catch (err) {
        const message = err?.message || 'Unable to save this Short.'
        showToast(message, 'error')
        return { success: false, error: message }
      } finally {
        saveRequestsRef.current.delete(id)
      }
    },
    [user?.id, showToast],
  )

  const handleView = useCallback(
    (shortId) => {
      const id = String(shortId)

      if (viewRecordedRef.current.has(id)) {
        // Already counted when the Short became active.
        return { success: true, alreadyRecorded: true }
      }

      viewRecordedRef.current.add(id)
      rememberSeenShort(id)

      return Promise.resolve(recordView(shortId)).catch((err) => {
        console.error('Unable to record Short view:', err)
      })
    },
    [recordView],
  )

  const closeComments = useCallback(() => {
    commentsRequestRef.current += 1
    setCommentsShortId(null)
  }, [])

  const openComments = useCallback(
    async (shortId) => {
      if (!shortId) return

      if (commentsShortIdRef.current === shortId) {
        closeComments()
        return
      }

      const requestId = ++commentsRequestRef.current
      setCommentsShortId(shortId)

      try {
        await fetchComments(shortId)
        if (requestId !== commentsRequestRef.current) return
      } catch (err) {
        if (requestId === commentsRequestRef.current) {
          showToast(err?.message || 'Unable to load comments.', 'error')
        }
      }
    },
    [fetchComments, closeComments, showToast],
  )

  const toggleMute = useCallback(() => setMuted((previous) => !previous), [])

  const handleAutoplayBlocked = useCallback(() => {
    setMuted(true)
    showToast('Autoplay with sound was blocked. Tap the speaker to unmute.', 'info')
  }, [showToast])

  const selectAnime = useCallback((title) => {
    setAnimeFilter((previous) => (previous === title ? null : title))
  }, [])

  const shuffleAgain = useCallback(() => {
    const current = useShortStore.getState().shorts
    useShortStore.setState({ shorts: shuffleForThisVisit(current) })

    setAnimeFilter(null)
    activeIndexRef.current = 0
    navigationTargetRef.current = 0
    setActiveIndex(0)

    window.requestAnimationFrame(() => {
      cardRefs.current.get(0)?.scrollIntoView({
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start',
      })
    })
  }, [])

  /* ------------------------------- input -------------------------------- */

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target

      if (
        target instanceof HTMLElement &&
        (
          target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
        )
      ) return

      if (event.key === 'ArrowDown' || event.key === 'j') {
        event.preventDefault()
        goNext()
      } else if (event.key === 'ArrowUp' || event.key === 'k') {
        event.preventDefault()
        goPrevious()
      } else if (event.key === 'm' || event.key === 'M') {
        toggleMute()
      } else if (event.key === 'Escape') {
        closeComments()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [goNext, goPrevious, closeComments, toggleMute])

  const handleTouchStart = useCallback((event) => {
    if (
      event.touches.length !== 1 ||
      event.target.closest?.('.shorts-comments-panel')
    ) {
      touchStartRef.current = null
      return
    }

    touchStartRef.current = {
      x: event.touches[0].clientX,
      y: event.touches[0].clientY,
    }
  }, [])

  const handleTouchEnd = useCallback(
    (event) => {
      const start = touchStartRef.current
      const touch = event.changedTouches[0]
      touchStartRef.current = null

      if (!start || !touch) return

      const distanceY = start.y - touch.clientY
      const distanceX = start.x - touch.clientX

      if (Math.abs(distanceY) < 65) return
      if (Math.abs(distanceY) < Math.abs(distanceX) * 1.5) return

      if (distanceY > 0) goNext()
      else goPrevious()
    },
    [goNext, goPrevious],
  )

  /* -------------------------------- render ------------------------------- */

  const emptyError = shorts.length === 0 ? loadError || error : ''
  const showSkeleton = !initialDone
  const showError = initialDone && shorts.length === 0 && Boolean(emptyError)
  const showEmpty = initialDone && shorts.length === 0 && !emptyError

  return (
    <main
      className={`shorts-page ${showChips ? 'has-chips' : ''}`}
      aria-label="Anime Shorts"
    >
      <div className="shorts-sky" aria-hidden="true">
        <div className="shorts-sky-glow" />
        {stars.map((star) => (
          <span
            key={star.id}
            className={`shorts-star ${
              star.size === 3
                ? 'shorts-star-large'
                : star.size === 2
                  ? 'shorts-star-medium'
                  : ''
            }`}
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              '--star-duration': `${star.duration}s`,
              '--star-delay': `${star.delay}s`,
            }}
          />
        ))}
      </div>

      <div className="shorts-topbar">
        <header className="shorts-header">
          <Link to="/" className="shorts-brand" aria-label="Anime Vault home">
            <span className="shorts-brand-icon">
              <Clapperboard size={20} aria-hidden="true" />
            </span>
            <span className="shorts-brand-text">
              <span className="shorts-brand-eyebrow">Anime Vault</span>
              <h1 className="shorts-brand-title">Shorts</h1>
            </span>
          </Link>

          <Link to="/upload" className="shorts-create-button">
            <Upload size={16} aria-hidden="true" />
            <span>Create</span>
          </Link>
        </header>

        {showChips && (
          <nav className="shorts-chips" aria-label="Filter Shorts by anime">
            <div className="shorts-chips-scroll">
              <button
                type="button"
                className="shorts-chip"
                aria-pressed={!animeFilter}
                onClick={() => setAnimeFilter(null)}
              >
                All
              </button>

              {animeOptions.map((option) => (
                <button
                  key={option.title}
                  type="button"
                  className="shorts-chip"
                  aria-pressed={animeFilter === option.title}
                  onClick={() => selectAnime(option.title)}
                >
                  <span className="shorts-chip-label">{option.title}</span>
                  <span className="shorts-chip-count">{option.count}</span>
                </button>
              ))}
            </div>
          </nav>
        )}
      </div>

      <section className="shorts-feed-section">
        {showSkeleton ? (
          <FeedSkeleton slow={slowLoading} />
        ) : showError ? (
          <StateView
            icon={<Clapperboard size={34} aria-hidden="true" />}
            title="Could not load Shorts"
            message={emptyError}
          >
            <button
              type="button"
              className="shorts-primary-button"
              onClick={() => loadInitial()}
            >
              <RefreshCw size={17} aria-hidden="true" />
              Try again
            </button>
          </StateView>
        ) : showEmpty ? (
          <StateView
            icon={<Clapperboard size={34} aria-hidden="true" />}
            title="No published Shorts yet"
            message="Be the first to share an anime moment with the community."
          >
            <Link to="/upload" className="shorts-primary-button">
              <Upload size={17} aria-hidden="true" />
              Create a Short
            </Link>
            <button
              type="button"
              className="shorts-secondary-button"
              onClick={() => loadInitial()}
            >
              <RefreshCw size={16} aria-hidden="true" />
              Refresh
            </button>
          </StateView>
        ) : (
          <div
            className="shorts-feed"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            {visibleShorts.map((short, index) => {
              const id = String(short.id)

              return (
                <FeedItem
                  key={short.id}
                  short={short}
                  index={index}
                  isActive={index === activeIndex}
                  shouldLoad={
                    index >= activeIndex - 1 && index <= activeIndex + 2
                  }
                  isLiked={likedSet.has(id)}
                  isSaved={savedSet.has(id)}
                  muted={muted}
                  commentsOpen={commentsShortId === short.id}
                  canGoPrevious={index > 0}
                  canGoNext={index < visibleShorts.length - 1 || hasMore}
                  registerRef={registerRef}
                  onLike={handleLike}
                  onUnlike={handleUnlike}
                  onSave={handleSave}
                  onComments={openComments}
                  onNext={goNext}
                  onPrevious={goPrevious}
                  onView={handleView}
                  onToggleMute={toggleMute}
                  onAutoplayBlocked={handleAutoplayBlocked}
                  onCloseComments={closeComments}
                />
              )
            })}

            {loadingMore && (
              <div className="shorts-load-more" role="status">
                <LoaderCircle
                  className="shorts-spinner"
                  size={24}
                  aria-hidden="true"
                />
                <span>Finding more Shorts...</span>
              </div>
            )}

            {loadMoreError && !loadingMore && hasMore && (
              <div className="shorts-load-more">
                <span>Could not load more Shorts.</span>
                <button
                  type="button"
                  className="shorts-secondary-button"
                  onClick={() => {
                    setLoadMoreError(false)
                    loadMoreShorts()
                  }}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Try again
                </button>
              </div>
            )}

            {!hasMore && visibleShorts.length > 0 && (
              <div className="shorts-end-message">
                <Sparkles size={24} aria-hidden="true" />
                <h3>You're all caught up!</h3>
                <p>You've reached the end of the current Shorts feed.</p>
                <button
                  type="button"
                  className="shorts-secondary-button"
                  onClick={shuffleAgain}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Shuffle again
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {toast && (
        <div
          key={toast.id}
          className={`shorts-toast is-${toast.type}`}
          role={toast.type === 'error' ? 'alert' : 'status'}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss message"
          >
            <X size={17} aria-hidden="true" />
          </button>
        </div>
      )}

      <style>{styles}</style>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Styles (driven by the Anime Vault theme variables)                  */
/* ------------------------------------------------------------------ */

const styles = `
.shorts-page {
  --sp-primary: var(--theme-primary, #ff6a00);
  --sp-secondary: var(--theme-secondary, #ff8c42);
  --sp-accent: var(--theme-accent, #ffb36b);
  --sp-bg: var(--theme-background, #09090b);
  --sp-surface: var(--theme-surface, #151515);
  --sp-elevated: var(--theme-surface-elevated, #1d1d1f);
  --sp-text: var(--theme-text, #fff);
  --sp-muted: var(--theme-text-muted, #a1a1aa);
  --sp-border: var(--theme-border, rgba(255,255,255,.1));
  --sp-glow: var(--theme-glow, rgba(255,106,0,.25));
  --sp-on-primary: var(--theme-text-on-primary, #18181b);

  --shorts-header-h: 64px;
  --shorts-chips-h: 0px;
  --shorts-topbar-h: calc(var(--shorts-header-h) + var(--shorts-chips-h));
  /* Set --mobile-nav-height globally if the app has a fixed bottom nav. */
  --shorts-bottom-offset: calc(env(safe-area-inset-bottom, 0px) + var(--mobile-nav-height, 0px));
  --shorts-frame-max: min(880px, max(320px, calc(100vh - var(--shorts-topbar-h) - var(--shorts-bottom-offset) - 40px)));

  position: relative;
  isolation: isolate;
  min-height: 100vh;
  overflow-x: clip;
  background: var(--sp-bg);
  color: var(--sp-text);
  font-family: inherit;
}

.shorts-page.has-chips { --shorts-chips-h: 52px; }

@supports (height: 100dvh) {
  .shorts-page {
    min-height: 100dvh;
    --shorts-frame-max: min(880px, max(320px, calc(100dvh - var(--shorts-topbar-h) - var(--shorts-bottom-offset) - 40px)));
  }
}

.shorts-page,
.shorts-page *,
.shorts-page *::before,
.shorts-page *::after { box-sizing: border-box; }

.shorts-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0,0,0,0);
  white-space: nowrap;
  border: 0;
}

/* Background: one viewport-sized layer that stays put while the feed scrolls */
.shorts-sky {
  position: sticky;
  top: 0;
  z-index: 0;
  height: 100vh;
  margin-bottom: -100vh;
  overflow: hidden;
  contain: layout paint;
  pointer-events: none;
}

@supports (height: 100dvh) {
  .shorts-sky { height: 100dvh; margin-bottom: -100dvh; }
}

.shorts-sky-glow {
  position: absolute;
  inset: -20%;
  background:
    radial-gradient(ellipse at 30% 40%, color-mix(in srgb, var(--sp-primary) 11%, transparent), transparent 42%),
    radial-gradient(ellipse at 75% 65%, color-mix(in srgb, var(--sp-secondary) 8%, transparent), transparent 40%);
  animation: shorts-nebula-drift 40s ease-in-out infinite alternate;
}

.shorts-star {
  position: absolute;
  display: block;
  width: 1px;
  height: 1px;
  border-radius: 50%;
  background: var(--sp-accent);
  opacity: .3;
  box-shadow: 0 0 4px color-mix(in srgb, var(--sp-primary) 70%, transparent);
  animation: shorts-star-twinkle var(--star-duration) ease-in-out var(--star-delay) infinite;
}

.shorts-star-medium { width: 2px; height: 2px; }

.shorts-star-large {
  width: 3px;
  height: 3px;
  box-shadow:
    0 0 6px color-mix(in srgb, var(--sp-accent) 90%, transparent),
    0 0 14px color-mix(in srgb, var(--sp-primary) 55%, transparent);
}

@keyframes shorts-star-twinkle {
  0%, 100% { opacity: .12; }
  50% { opacity: .85; }
}

@keyframes shorts-nebula-drift {
  from { transform: translate3d(-1%, -1%, 0) scale(1); }
  to { transform: translate3d(1%, 1%, 0) scale(1.04); }
}

/* Top bar */
.shorts-topbar {
  position: sticky;
  top: 0;
  z-index: 30;
  background: color-mix(in srgb, var(--sp-bg) 78%, transparent);
  backdrop-filter: blur(14px) saturate(1.2);
  -webkit-backdrop-filter: blur(14px) saturate(1.2);
  border-bottom: 1px solid var(--sp-border);
}

.shorts-header {
  width: min(100% - 32px, 1200px);
  height: var(--shorts-header-h);
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.shorts-brand {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--sp-text);
  text-decoration: none;
  min-width: 0;
}

.shorts-brand-icon {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 13px;
  background: color-mix(in srgb, var(--sp-primary) 16%, var(--sp-surface));
  border: 1px solid color-mix(in srgb, var(--sp-primary) 35%, transparent);
  color: var(--sp-accent);
}

.shorts-brand-text { display: flex; flex-direction: column; line-height: 1.1; min-width: 0; }

.shorts-brand-eyebrow {
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .14em;
  text-transform: uppercase;
  color: var(--theme-text-brand, var(--sp-primary));
}

.shorts-brand-title {
  margin: 2px 0 0;
  font-size: 20px;
  font-weight: 800;
  letter-spacing: -.01em;
}

.shorts-create-button,
.shorts-primary-button,
.shorts-secondary-button {
  min-height: 44px;
  padding: 10px 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 999px;
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease, border-color .18s ease, box-shadow .18s ease;
}

.shorts-create-button,
.shorts-primary-button {
  border: 1px solid transparent;
  background: var(--sp-primary);
  color: var(--sp-on-primary);
}

.shorts-create-button:hover,
.shorts-primary-button:hover {
  background: var(--sp-secondary);
  transform: translateY(-1px);
  box-shadow: 0 8px 24px -8px var(--sp-glow);
}

.shorts-secondary-button {
  border: 1px solid var(--sp-border);
  background: var(--sp-elevated);
  color: var(--sp-text);
}

.shorts-secondary-button:hover {
  border-color: var(--sp-primary);
  transform: translateY(-1px);
}

.shorts-page a:focus-visible,
.shorts-page button:focus-visible {
  outline: 2px solid var(--sp-accent);
  outline-offset: 3px;
}

/* Anime chips */
.shorts-chips { height: var(--shorts-chips-h); }

.shorts-chips-scroll {
  width: min(100% - 32px, 1200px);
  height: 100%;
  margin: 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
  overscroll-behavior-x: contain;
  -webkit-mask-image: linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 24px), transparent 100%);
  mask-image: linear-gradient(to right, transparent 0, #000 12px, #000 calc(100% - 24px), transparent 100%);
  padding-inline: 12px;
}

.shorts-chips-scroll::-webkit-scrollbar { display: none; }

.shorts-chip {
  flex: 0 0 auto;
  min-height: 36px;
  max-width: 240px;
  padding: 0 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--sp-border);
  border-radius: 999px;
  background: var(--sp-surface);
  color: var(--sp-muted);
  font: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  transition: background-color .18s ease, border-color .18s ease, color .18s ease;
}

.shorts-chip:hover { color: var(--sp-text); border-color: color-mix(in srgb, var(--sp-primary) 50%, transparent); }

.shorts-chip[aria-pressed="true"] {
  color: var(--sp-text);
  border-color: var(--sp-primary);
  background: color-mix(in srgb, var(--sp-primary) 22%, var(--sp-surface));
}

.shorts-chip-label { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

.shorts-chip-count {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  opacity: .7;
}

/* Feed */
.shorts-feed-section {
  position: relative;
  z-index: 1;
  width: min(100% - 24px, 1200px);
  margin: 0 auto;
  padding: 24px 0 calc(var(--shorts-bottom-offset) + 48px);
}

.shorts-feed {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 32px;
}

.shorts-feed-item {
  width: 100%;
  max-width: 820px;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 22px;
  scroll-margin-top: calc(var(--shorts-topbar-h) + 16px);
  transition: max-width .35s ease;
}

.shorts-feed-item.has-comments {
  max-width: 1120px;
  grid-template-columns: minmax(0, 1fr) minmax(320px, 390px);
}

.shorts-video-column {
  width: 100%;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Comments */
.shorts-comments-panel {
  width: 100%;
  min-width: 0;
  max-height: var(--shorts-frame-max);
  overflow-y: auto;
  padding: 0 18px 18px;
  border: 1px solid var(--sp-border);
  border-radius: 22px;
  background: color-mix(in srgb, var(--sp-surface) 94%, transparent);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  animation: shorts-slide-in .3s ease;
  scrollbar-width: thin;
  scrollbar-color: var(--sp-primary) transparent;
}

.shorts-comments-header {
  position: sticky;
  top: 0;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 0 12px;
  margin-bottom: 4px;
  background: color-mix(in srgb, var(--sp-surface) 96%, transparent);
}

.shorts-comments-header h3 { margin: 4px 0 0; font-size: 17px; }

.shorts-comments-header button {
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 1px solid var(--sp-border);
  border-radius: 14px;
  background: var(--sp-elevated);
  color: var(--sp-text);
  cursor: pointer;
  transition: border-color .18s ease, color .18s ease;
}

.shorts-comments-header button:hover { border-color: var(--sp-primary); color: var(--sp-accent); }

.shorts-eyebrow {
  color: var(--theme-text-brand, var(--sp-primary));
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .14em;
}

@keyframes shorts-slide-in {
  from { opacity: 0; transform: translateX(16px); }
  to { opacity: 1; transform: translateX(0); }
}

/* Loading skeleton: same geometry as a real card, so nothing shifts */
.shorts-skeleton-row {
  width: 100%;
  max-width: 760px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
}

.shorts-skeleton-frame {
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  width: min(100%, calc(var(--shorts-frame-max) * 0.5625));
  aspect-ratio: 9 / 16;
  max-height: var(--shorts-frame-max);
  border-radius: 24px;
  border: 1px solid var(--sp-border);
  background: var(--sp-surface);
}

.shorts-skeleton-frame::after,
.shorts-skeleton-rail span::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.06) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: shorts-shimmer 1.4s linear infinite;
}

@keyframes shorts-shimmer {
  from { background-position: 120% 0; }
  to { background-position: -120% 0; }
}

.shorts-skeleton-chip {
  position: absolute;
  top: 12px;
  left: 12px;
  width: 96px;
  height: 28px;
  border-radius: 999px;
  background: var(--sp-elevated);
}

.shorts-skeleton-info {
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.shorts-skeleton-creator { display: flex; align-items: center; gap: 10px; }

.shorts-skeleton-avatar {
  width: 36px;
  height: 36px;
  border-radius: 999px;
  background: var(--sp-elevated);
}

.shorts-skeleton-line {
  display: block;
  width: 88%;
  height: 12px;
  border-radius: 999px;
  background: var(--sp-elevated);
}

.shorts-skeleton-line.is-medium { width: 62%; }
.shorts-skeleton-line.is-short { width: 90px; }

.shorts-skeleton-rail { display: flex; flex-direction: column; gap: 18px; }

.shorts-skeleton-rail span {
  position: relative;
  overflow: hidden;
  width: 46px;
  height: 46px;
  border-radius: 999px;
  background: var(--sp-elevated);
}

.shorts-skeleton-hint {
  margin: 14px 0 0;
  min-height: 18px;
  text-align: center;
  font-size: 12px;
  color: var(--sp-muted);
}

@media (max-width: 760px) {
  .shorts-skeleton-rail { display: none; }
}

/* States */
.shorts-state {
  min-height: 52vh;
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  text-align: center;
}

.shorts-state-icon {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  border-radius: 24px;
  border: 1px solid color-mix(in srgb, var(--sp-primary) 35%, transparent);
  background: color-mix(in srgb, var(--sp-primary) 12%, var(--sp-surface));
  color: var(--sp-accent);
  box-shadow: 0 0 48px -12px var(--sp-glow);
  margin-bottom: 6px;
}

.shorts-state h2 { margin: 0; font-size: 22px; letter-spacing: -.01em; }

.shorts-state p {
  max-width: 420px;
  margin: 0 0 8px;
  color: var(--sp-muted);
  font-size: 14px;
  line-height: 1.65;
}

.shorts-state-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.shorts-load-more,
.shorts-end-message {
  width: 100%;
  padding: 24px 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: var(--sp-muted);
  font-size: 13px;
  text-align: center;
}

.shorts-end-message > svg { color: var(--sp-accent); }
.shorts-end-message h3 { margin: 0; color: var(--sp-text); font-size: 18px; }
.shorts-end-message p { margin: 0; }

.shorts-spinner { color: var(--sp-primary); animation: shorts-spin 1s linear infinite; }
@keyframes shorts-spin { to { transform: rotate(360deg); } }

/* Toast */
.shorts-toast {
  position: fixed;
  left: 50%;
  bottom: calc(var(--shorts-bottom-offset) + 20px);
  z-index: 110;
  width: max-content;
  max-width: min(440px, calc(100vw - 32px));
  padding: 12px 8px 12px 16px;
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--sp-border);
  border-left: 3px solid var(--sp-primary);
  border-radius: 14px;
  background: color-mix(in srgb, var(--sp-elevated) 96%, transparent);
  color: var(--sp-text);
  box-shadow: 0 16px 48px rgba(0,0,0,.55);
  font-size: 13px;
  line-height: 1.45;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  animation: shorts-toast-in .25s ease both;
  transform: translateX(-50%);
}

.shorts-toast.is-error { border-left-color: #ff5c5c; }
.shorts-toast.is-success { border-left-color: var(--sp-accent); }

.shorts-toast button {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--sp-muted);
  cursor: pointer;
}

.shorts-toast button:hover { color: var(--sp-text); }

@keyframes shorts-toast-in {
  from { opacity: 0; transform: translate(-50%, 10px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}

/* Tablet / phone */
@media (max-width: 900px) {
  .shorts-feed-item.has-comments {
    max-width: 820px;
    grid-template-columns: minmax(0, 1fr);
  }

  .shorts-comments-panel {
    max-height: 70vh;
    animation: shorts-rise-in .3s ease;
  }
}

@keyframes shorts-rise-in {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: translateY(0); }
}

@media (max-width: 760px) {
  .shorts-page { --shorts-header-h: 56px; }
  .shorts-page.has-chips { --shorts-chips-h: 48px; }

  .shorts-header,
  .shorts-chips-scroll { width: calc(100% - 24px); }

  .shorts-brand-icon { width: 36px; height: 36px; border-radius: 12px; }
  .shorts-brand-title { font-size: 18px; }

  .shorts-feed-section { width: calc(100% - 16px); padding-top: 16px; }
  .shorts-feed { gap: 24px; }
  .shorts-feed-item { gap: 16px; }
}

@media (prefers-reduced-motion: reduce) {
  .shorts-page *,
  .shorts-page *::before,
  .shorts-page *::after {
    scroll-behavior: auto !important;
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`