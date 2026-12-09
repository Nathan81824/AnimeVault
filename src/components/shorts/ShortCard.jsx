import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Play,
  Pause,
  Eye,
  Heart,
  UserRound,
  MessageCircle,
  LoaderCircle,
  Bookmark,
  BookmarkCheck,
  Volume2,
  VolumeX,
  ChevronUp,
  ChevronDown,
} from 'lucide-react'

const VIEW_THRESHOLD = 3000
const CAPTION_COLLAPSE_LENGTH = 90

function getYouTubeVideoId(value) {
  if (!value) return null

  try {
    const url = new URL(value)
    const host = url.hostname.toLowerCase().replace(/^www\./, '')
    const parts = url.pathname.split('/').filter(Boolean)

    if (host === 'youtu.be') return parts[0] || null

    if (
      ['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)
    ) {
      if (parts[0] === 'watch') return url.searchParams.get('v')
      if (['shorts', 'embed', 'live'].includes(parts[0])) {
        return parts[1] || null
      }
    }
  } catch {
    return null
  }

  return null
}

function formatCount(value) {
  const count = Number(value) || 0

  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1).replace(/\.0$/, '')}M`
  }

  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`
  }

  return String(count)
}

function sendYouTubeCommand(iframe, command, args = []) {
  if (!iframe?.contentWindow) return

  iframe.contentWindow.postMessage(
    JSON.stringify({
      event: 'command',
      func: command,
      args,
    }),
    'https://www.youtube-nocookie.com',
  )
}

function getProfile(item) {
  const possibleProfile =
    item.creatorProfile ||
    item.profiles ||
    item.profile ||
    item.creator?.profiles ||
    item.creator ||
    {}

  return Array.isArray(possibleProfile)
    ? possibleProfile[0] || {}
    : possibleProfile
}

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* Injected once (not once per card) and driven by the theme variables */
/* ------------------------------------------------------------------ */

const STYLE_ID = 'anime-vault-short-card-styles'

const cardStyles = `
.sc-root {
  position: relative;
  width: 100%;
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 20px;
  color: var(--theme-text, #fff);
}

.sc-root *,
.sc-root *::before,
.sc-root *::after { box-sizing: border-box; }

.sc-frame {
  --sc-ratio: 0.5625;
  position: relative;
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  isolation: isolate;
  border-radius: 24px;
  background: #000;
  width: min(100%, calc(var(--shorts-frame-max, 78vh) * var(--sc-ratio)));
  aspect-ratio: var(--sc-ratio);
  min-height: min(300px, 55vh);
  max-height: var(--shorts-frame-max, 78vh);
  border: 1px solid var(--theme-border, rgba(255,255,255,.1));
  box-shadow: 0 24px 60px -28px rgba(0,0,0,.85);
  transition: border-color .35s ease, box-shadow .35s ease;
  -webkit-tap-highlight-color: transparent;
}

.sc-root.is-active .sc-frame {
  border-color: color-mix(in srgb, var(--theme-primary, #ff6a00) 45%, transparent);
  box-shadow:
    0 30px 80px -30px rgba(0,0,0,.9),
    0 0 56px -14px var(--theme-glow, rgba(255,106,0,.25));
}

.sc-poster,
.sc-video,
.sc-iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}

.sc-poster { object-fit: cover; z-index: 1; filter: saturate(1.05); }
.sc-video { z-index: 2; object-fit: contain; background: transparent; cursor: pointer; }
.sc-iframe { z-index: 2; pointer-events: none; background: #000; }

.sc-placeholder {
  position: absolute;
  inset: 0;
  z-index: 1;
  background:
    radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--theme-primary, #ff6a00) 16%, transparent), transparent 62%),
    var(--theme-surface, #151515);
}

.sc-shimmer {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  background: linear-gradient(
    110deg,
    transparent 30%,
    rgba(255,255,255,.07) 50%,
    transparent 70%
  );
  background-size: 220% 100%;
  animation: sc-shimmer 1.4s linear infinite;
}

@keyframes sc-shimmer {
  from { background-position: 120% 0; }
  to { background-position: -120% 0; }
}

.sc-buffering {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 5;
  width: 44px;
  height: 44px;
  margin: -22px 0 0 -22px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: rgba(0,0,0,.55);
  color: var(--theme-accent, #ffb36b);
  pointer-events: none;
}

.sc-spin { animation: sc-spin .9s linear infinite; }
@keyframes sc-spin { to { transform: rotate(360deg); } }

.sc-scrim-top,
.sc-scrim-bottom {
  position: absolute;
  left: 0;
  right: 0;
  z-index: 5;
  pointer-events: none;
}

.sc-scrim-top {
  top: 0;
  height: 96px;
  background: linear-gradient(to bottom, rgba(0,0,0,.55), transparent);
}

.sc-info {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 6;
  padding: 90px 16px 18px;
  background: linear-gradient(to top, rgba(0,0,0,.92) 0%, rgba(0,0,0,.62) 48%, transparent 100%);
  pointer-events: none;
}

.sc-frame--compact .sc-info { padding-right: 78px; }

.sc-info > * { pointer-events: auto; }

.sc-creator {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
  margin-bottom: 10px;
}

.sc-creator-names { min-width: 0; }

.sc-display-name {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
}

.sc-handle {
  margin: 1px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--theme-accent, #ffb36b);
}

.sc-title {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 15px;
  line-height: 1.35;
  font-weight: 700;
  color: #fff;
  text-shadow: 0 1px 8px rgba(0,0,0,.5);
}

.sc-caption {
  margin: 6px 0 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 1.5;
  color: rgba(255,255,255,.84);
}

.sc-caption.is-expanded {
  display: block;
  max-height: 32vh;
  overflow-y: auto;
}

.sc-more {
  margin: 4px 0 0;
  padding: 4px 0;
  border: 0;
  background: transparent;
  color: var(--theme-accent, #ffb36b);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.sc-message {
  margin: 8px 0 0;
  font-size: 11px;
  font-weight: 600;
  color: var(--theme-accent, #ffb36b);
}

.sc-avatar {
  width: 36px;
  height: 36px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 999px;
  border: 1.5px solid color-mix(in srgb, var(--theme-primary, #ff6a00) 60%, transparent);
  background: var(--theme-surface-elevated, #1d1d1f);
  color: var(--theme-accent, #ffb36b);
}

.sc-avatar img { width: 100%; height: 100%; object-fit: cover; }

.sc-avatar-link { border-radius: 999px; display: inline-flex; flex: 0 0 auto; }

.sc-chip {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 7;
  max-width: calc(100% - 78px);
  padding: 7px 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,.14);
  background: rgba(0,0,0,.5);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: .01em;
  pointer-events: none;
}

.sc-icon-btn {
  display: grid;
  place-items: center;
  border: 1px solid rgba(255,255,255,.14);
  color: #fff;
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease, border-color .18s ease, color .18s ease, opacity .18s ease;
}

.sc-icon-btn:hover:not(:disabled) { border-color: var(--theme-primary, #ff6a00); }
.sc-icon-btn:active:not(:disabled) { transform: scale(.94); }
.sc-icon-btn:disabled { cursor: not-allowed; opacity: .35; }

.sc-mute {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 8;
  width: 44px;
  height: 44px;
  border-radius: 999px;
  background: rgba(0,0,0,.5);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.sc-play {
  position: absolute;
  top: 50%;
  left: 50%;
  z-index: 7;
  width: 68px;
  height: 68px;
  margin: -34px 0 0 -34px;
  border-radius: 999px;
  background: rgba(0,0,0,.55);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  opacity: 0;
  transform: scale(.88);
  pointer-events: none;
}

.sc-play.is-visible {
  opacity: 1;
  transform: scale(1);
  pointer-events: auto;
}

.sc-play:focus-visible { opacity: 1; transform: scale(1); }

.sc-play:hover:not(:disabled) {
  background: var(--theme-primary, #ff6a00);
  color: var(--theme-text-on-primary, #18181b);
}

.sc-progress {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 9;
  height: 3px;
  background: rgba(255,255,255,.14);
  pointer-events: none;
}

.sc-progress-bar {
  width: 100%;
  height: 100%;
  background: var(--theme-primary, #ff6a00);
  transform: scaleX(0);
  transform-origin: left center;
  transition: transform .25s linear;
}

.sc-error {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 20px;
  text-align: center;
  color: var(--theme-text, #fff);
}

.sc-error svg { color: var(--theme-accent, #ffb36b); }
.sc-error p { margin: 0; font-size: 14px; color: var(--theme-text-muted, #a1a1aa); }

.sc-error a {
  padding: 9px 16px;
  border-radius: 999px;
  background: var(--theme-primary, #ff6a00);
  color: var(--theme-text-on-primary, #18181b);
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.sc-heart {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: grid;
  place-items: center;
  pointer-events: none;
  color: #ff5c8a;
  filter: drop-shadow(0 8px 24px rgba(0,0,0,.5));
}

.sc-heart svg { animation: sc-heart-pop .65s ease-out both; }

@keyframes sc-heart-pop {
  0% { opacity: 0; transform: scale(.4); }
  30% { opacity: 1; transform: scale(1.15); }
  100% { opacity: 0; transform: scale(1.4); }
}

/* Action rails */
.sc-rail {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.sc-rail-name {
  max-width: 76px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 10px;
  font-weight: 700;
  color: var(--theme-accent, #ffb36b);
}

.sc-action {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--theme-text, #fff);
  font: inherit;
  cursor: pointer;
}

.sc-action:disabled { cursor: default; }

.sc-action--static { cursor: default; }

.sc-action-icon {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  border: 1px solid var(--theme-border, rgba(255,255,255,.1));
  background: var(--theme-surface-elevated, #1d1d1f);
  transition: transform .18s ease, border-color .18s ease, background-color .18s ease, color .18s ease;
}

.sc-action:hover:not(:disabled) .sc-action-icon {
  transform: translateY(-2px);
  border-color: var(--theme-primary, #ff6a00);
}

.sc-action:active:not(:disabled) .sc-action-icon { transform: scale(.94); }

.sc-action-label {
  font-size: 11px;
  font-weight: 700;
  line-height: 1;
  font-variant-numeric: tabular-nums;
}

.sc-action.is-liked { color: #ff5c8a; }
.sc-action.is-liked .sc-action-icon {
  border-color: rgba(255,92,138,.55);
  background: rgba(255,92,138,.14);
}

.sc-action.is-on { color: var(--theme-accent, #ffb36b); }
.sc-action.is-on .sc-action-icon {
  border-color: color-mix(in srgb, var(--theme-primary, #ff6a00) 60%, transparent);
  background: color-mix(in srgb, var(--theme-primary, #ff6a00) 16%, var(--theme-surface-elevated, #1d1d1f));
}

.sc-nav-btn {
  width: 46px;
  height: 46px;
  border-radius: 999px;
  background: var(--theme-surface-elevated, #1d1d1f);
  border-color: var(--theme-border, rgba(255,255,255,.1));
}

.sc-nav-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--theme-primary, #ff6a00) 20%, var(--theme-surface-elevated, #1d1d1f));
}

/* Compact mode: rails sit on top of the video */
.sc-inside {
  position: absolute;
  right: 10px;
  bottom: 18px;
  z-index: 8;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.sc-inside .sc-rail { gap: 12px; }

.sc-inside .sc-action { color: #fff; text-shadow: 0 1px 6px rgba(0,0,0,.6); }
.sc-inside .sc-action.is-liked { color: #ff7ea3; }
.sc-inside .sc-action.is-on { color: var(--theme-accent, #ffb36b); }

.sc-inside .sc-action-icon,
.sc-inside .sc-nav-btn {
  border-color: rgba(255,255,255,.16);
  background: rgba(0,0,0,.5);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.sc-inside .sc-rail--nav { flex-direction: column; gap: 10px; }

/* Focus */
.sc-root a:focus-visible,
.sc-root button:focus-visible {
  outline: 2px solid var(--theme-accent, #ffb36b);
  outline-offset: 3px;
}

@media (max-width: 760px) {
  .sc-rail--nav { display: none; }
  .sc-root { gap: 12px; }
  .sc-frame { border-radius: 20px; }
}

@media (prefers-reduced-motion: reduce) {
  .sc-shimmer, .sc-spin, .sc-heart svg { animation: none !important; }
  .sc-progress-bar { transition: none; }
}
`

function ensureCardStyles() {
  if (typeof document === 'undefined') return

  let element = document.getElementById(STYLE_ID)

  if (!element) {
    element = document.createElement('style')
    element.id = STYLE_ID
    document.head.appendChild(element)
  }

  if (element.textContent !== cardStyles) {
    element.textContent = cardStyles
  }
}

ensureCardStyles()

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

function ShortCard({
  short,
  video,
  className = '',
  isActive = false,
  shouldLoad = true,
  isLiked = false,
  isSaved = false,
  onLike,
  onUnlike,
  onSave,
  onToggleMute,
  onComments,
  onNext,
  onPrevious,
  onView,
  onAutoplayBlocked,
  commentsOpen = false,
  muted = true,
  canGoPrevious = true,
  canGoNext = true,
  showInlineMessages = true,
}) {
  const item = short || video || {}
  const profile = getProfile(item)

  const rootRef = useRef(null)
  const videoRef = useRef(null)
  const iframeRef = useRef(null)
  const progressRef = useRef(null)

  const viewRecordedRef = useRef(false)
  const watchedMsRef = useRef(0)
  const watchStartedAtRef = useRef(null)
  const watchTimerRef = useRef(null)

  const heartTimerRef = useRef(null)
  const playButtonTimerRef = useRef(null)
  const messageTimerRef = useRef(null)
  const manualPauseRef = useRef(false)

  const [aspectRatio, setAspectRatio] = useState(9 / 16)
  const [playing, setPlaying] = useState(false)
  const [buffering, setBuffering] = useState(false)
  const [mediaReady, setMediaReady] = useState(false)
  const [videoError, setVideoError] = useState(false)
  const [compactActions, setCompactActions] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [captionExpanded, setCaptionExpanded] = useState(false)

  const [localLiked, setLocalLiked] = useState(isLiked)
  const [localSaved, setLocalSaved] = useState(isSaved)

  const [localLikes, setLocalLikes] = useState(
    Number(item.like_count ?? item.likeCount ?? item.likes ?? 0),
  )

  const [localViews, setLocalViews] = useState(
    Number(item.view_count ?? item.viewCount ?? item.views ?? 0),
  )

  const [showHeart, setShowHeart] = useState(false)
  const [likeBusy, setLikeBusy] = useState(false)
  const [saveBusy, setSaveBusy] = useState(false)
  const [actionMessage, setActionMessage] = useState('')
  const [showPlayButton, setShowPlayButton] = useState(true)

  const videoUrl =
    item.video_url ||
    item.videoUrl ||
    item.video ||
    item.url ||
    ''

  const title = item.title || item.name || 'Untitled Short'
  const shortId = item.id || item.short_id
  const caption = typeof item.caption === 'string' ? item.caption : ''
  const animeTitle = (item.animeTitle || item.anime_title || '').trim()

  const creatorId =
    item.user_id ||
    item.userId ||
    profile.id ||
    item.creator?.id ||
    item.user?.id ||
    null

  const username =
    profile.username ||
    item.username ||
    item.user?.user_metadata?.username ||
    ''

  const displayName =
    profile.display_name ||
    profile.displayName ||
    item.display_name ||
    item.displayName ||
    item.user?.user_metadata?.display_name ||
    item.user?.user_metadata?.full_name ||
    username ||
    'Anime fan'

  const creatorLabel = username ? `@${username}` : displayName

  const avatar =
    profile.avatar_url ||
    profile.avatarUrl ||
    item.avatar_url ||
    item.avatarUrl ||
    item.user?.user_metadata?.avatar_url ||
    ''

  const channelLink = creatorId ? `/channel/${creatorId}` : null

  const youtubeId = getYouTubeVideoId(videoUrl)
  const isYouTube = Boolean(youtubeId)

  const thumbnail =
    item.thumbnail_url ||
    item.thumbnailUrl ||
    item.thumbnail ||
    item.coverUrl ||
    (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : '')

  // YouTube players are only mounted for the active Short. This avoids
  // running several iframes at once and means the URL never has to change
  // (which would reload the player) when the active state flips.
  const mountYouTube = isYouTube && shouldLoad && isActive

  const youtubeEmbedUrl = isYouTube
    ? `https://www.youtube-nocookie.com/embed/${youtubeId}?playsinline=1&controls=0&rel=0&enablejsapi=1&autoplay=1&loop=1&playlist=${youtubeId}&origin=${encodeURIComponent(window.location.origin)}&modestbranding=1&iv_load_policy=3`
    : ''

  const stopWatchTimer = useCallback(() => {
    if (watchTimerRef.current) {
      window.clearTimeout(watchTimerRef.current)
      watchTimerRef.current = null
    }

    if (watchStartedAtRef.current !== null) {
      watchedMsRef.current += Date.now() - watchStartedAtRef.current
      watchStartedAtRef.current = null
    }
  }, [])

  const recordQualifiedView = useCallback(async () => {
    if (
      viewRecordedRef.current ||
      !shortId ||
      !isActive ||
      !onView
    ) {
      return
    }

    viewRecordedRef.current = true

    try {
      const result = await onView(shortId)

      if (result?.success === false) {
        throw new Error(result.error || 'Could not record this view.')
      }

      // The page may already have counted this view; don't count it twice.
      if (!result?.alreadyRecorded) {
        setLocalViews((count) => count + 1)
      }
    } catch (error) {
      viewRecordedRef.current = false
      console.error('Could not record Short view:', error)
    }
  }, [shortId, isActive, onView])

  const startWatchTimer = useCallback(() => {
    if (
      !isActive ||
      viewRecordedRef.current ||
      watchStartedAtRef.current !== null
    ) {
      return
    }

    const remaining = Math.max(
      0,
      VIEW_THRESHOLD - watchedMsRef.current,
    )

    watchStartedAtRef.current = Date.now()

    watchTimerRef.current = window.setTimeout(() => {
      stopWatchTimer()
      recordQualifiedView()
    }, remaining)
  }, [isActive, recordQualifiedView, stopWatchTimer])

  const resetWatchSession = useCallback(() => {
    stopWatchTimer()
    watchedMsRef.current = 0
    viewRecordedRef.current = false
  }, [stopWatchTimer])

  const revealPlayButton = useCallback(() => {
    setShowPlayButton(true)

    if (playButtonTimerRef.current) {
      window.clearTimeout(playButtonTimerRef.current)
      playButtonTimerRef.current = null
    }

    if (playing) {
      playButtonTimerRef.current = window.setTimeout(() => {
        setShowPlayButton(false)
        playButtonTimerRef.current = null
      }, 900)
    }
  }, [playing])

  const flashMessage = useCallback((message) => {
    setActionMessage(message)

    if (messageTimerRef.current) {
      window.clearTimeout(messageTimerRef.current)
      messageTimerRef.current = null
    }

    if (message) {
      messageTimerRef.current = window.setTimeout(() => {
        setActionMessage('')
        messageTimerRef.current = null
      }, 3500)
    }
  }, [])

  // Starts native playback. If the browser blocks audible autoplay we fall
  // back to muted playback (when the page can reflect that in its state).
  const startNativePlayback = useCallback(
    async (element) => {
      try {
        await element.play()
      } catch (error) {
        if (error?.name === 'AbortError') return

        if (
          error?.name === 'NotAllowedError' &&
          !element.muted &&
          onAutoplayBlocked
        ) {
          try {
            element.muted = true
            await element.play()
            onAutoplayBlocked()
            return
          } catch (retryError) {
            if (retryError?.name === 'AbortError') return
          }
        }

        setPlaying(false)
        stopWatchTimer()
        console.info('Autoplay was blocked by the browser.')
      }
    },
    [onAutoplayBlocked, stopWatchTimer],
  )

  useEffect(() => {
    setLocalLiked(isLiked)
  }, [isLiked, shortId])

  useEffect(() => {
    setLocalSaved(isSaved)
  }, [isSaved, shortId])

  useEffect(() => {
    setAvatarFailed(false)
  }, [avatar])

  useEffect(() => {
    setLocalLikes(
      Number(item.like_count ?? item.likeCount ?? item.likes ?? 0),
    )

    setLocalViews(
      Number(item.view_count ?? item.viewCount ?? item.views ?? 0),
    )
  }, [
    shortId,
    item.like_count,
    item.likeCount,
    item.likes,
    item.view_count,
    item.viewCount,
    item.views,
  ])

  useEffect(() => {
    const element = rootRef.current
    if (!element) return

    const updateLayout = () => {
      setCompactActions(element.getBoundingClientRect().width < 600)
    }

    updateLayout()

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(updateLayout)
      observer.observe(element)
      return () => observer.disconnect()
    }

    window.addEventListener('resize', updateLayout)
    return () => window.removeEventListener('resize', updateLayout)
  }, [])

  useEffect(() => {
    setAspectRatio(9 / 16)
    setVideoError(false)
    setPlaying(false)
    setBuffering(false)
    setMediaReady(false)
    setShowHeart(false)
    setShowPlayButton(true)
    setCaptionExpanded(false)
    manualPauseRef.current = false

    if (progressRef.current) {
      progressRef.current.style.transform = 'scaleX(0)'
    }

    resetWatchSession()

    return () => stopWatchTimer()
  }, [videoUrl, shortId, resetWatchSession, stopWatchTimer])

  useEffect(() => {
    if (!isActive) {
      manualPauseRef.current = false
      resetWatchSession()
      setPlaying(false)
      setBuffering(false)
      setShowPlayButton(true)
      setCaptionExpanded(false)
    }
  }, [isActive, resetWatchSession])

  useEffect(() => {
    return () => {
      stopWatchTimer()

      if (heartTimerRef.current) window.clearTimeout(heartTimerRef.current)
      if (playButtonTimerRef.current) {
        window.clearTimeout(playButtonTimerRef.current)
      }
      if (messageTimerRef.current) window.clearTimeout(messageTimerRef.current)
    }
  }, [stopWatchTimer])

  useEffect(() => {
    if (!playing || !isActive) {
      setShowPlayButton(true)

      if (playButtonTimerRef.current) {
        window.clearTimeout(playButtonTimerRef.current)
        playButtonTimerRef.current = null
      }

      return
    }

    setShowPlayButton(false)

    return () => {
      if (playButtonTimerRef.current) {
        window.clearTimeout(playButtonTimerRef.current)
        playButtonTimerRef.current = null
      }
    }
  }, [playing, isActive])

  useEffect(() => {
    if (!isYouTube) return undefined

    const handleMessage = (event) => {
      const iframe = iframeRef.current

      if (!iframe || event.source !== iframe.contentWindow) return

      if (
        event.origin !== 'https://www.youtube-nocookie.com' &&
        event.origin !== 'https://www.youtube.com'
      ) {
        return
      }

      let payload

      try {
        payload =
          typeof event.data === 'string'
            ? JSON.parse(event.data)
            : event.data
      } catch {
        return
      }

      let state

      if (payload?.event === 'onStateChange') {
        state = payload.info
      } else if (
        payload?.event === 'infoDelivery' &&
        payload?.info &&
        Object.prototype.hasOwnProperty.call(
          payload.info,
          'playerState',
        )
      ) {
        state = payload.info.playerState
      }

      if (typeof state !== 'number') return

      if (state === 1) {
        if (isActive && !manualPauseRef.current) {
          setPlaying(true)
          setBuffering(false)
          setMediaReady(true)
          startWatchTimer()
        }
      } else if (state === 2 || state === 0 || state === -1) {
        setPlaying(false)
        stopWatchTimer()
      } else if (state === 3) {
        stopWatchTimer()
      }
    }

    window.addEventListener('message', handleMessage)
    return () => window.removeEventListener('message', handleMessage)
  }, [isYouTube, isActive, startWatchTimer, stopWatchTimer])

  // Playback activation is separate from mute changes.
  // Changing muted will never call play() or reload the player.
  useEffect(() => {
    const element = videoRef.current

    if (element) {
      if (!isActive) {
        element.pause()
      } else if (
        videoUrl &&
        !isYouTube &&
        !videoError &&
        !manualPauseRef.current &&
        element.paused
      ) {
        startNativePlayback(element)
      }
    }

    if (isYouTube && iframeRef.current) {
      if (!isActive) {
        sendYouTubeCommand(iframeRef.current, 'pauseVideo')
      } else if (!manualPauseRef.current) {
        sendYouTubeCommand(iframeRef.current, 'playVideo')
      }
    }
  }, [
    isActive,
    shouldLoad,
    videoUrl,
    isYouTube,
    videoError,
    startNativePlayback,
  ])

  // Native video mute changes do not restart playback.
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted
    }

    if (isYouTube && iframeRef.current) {
      sendYouTubeCommand(
        iframeRef.current,
        muted ? 'mute' : 'unMute',
      )
    }
  }, [muted, isYouTube, shouldLoad])

  const handleMetadata = (event) => {
    const element = event.currentTarget

    if (element.videoWidth > 0 && element.videoHeight > 0) {
      setAspectRatio(element.videoWidth / element.videoHeight)
    }
  }

  const handleTogglePlayback = () => {
    if (!isActive) return

    if (isYouTube) {
      if (playing) {
        manualPauseRef.current = true
        setPlaying(false)
        setShowPlayButton(true)
        stopWatchTimer()
        sendYouTubeCommand(iframeRef.current, 'pauseVideo')
      } else {
        manualPauseRef.current = false
        sendYouTubeCommand(iframeRef.current, 'playVideo')
      }

      return
    }

    const element = videoRef.current
    if (!element) return

    if (element.paused) {
      manualPauseRef.current = false

      element.play().catch((error) => {
        console.error('Could not play video:', error)
      })
    } else {
      manualPauseRef.current = true
      element.pause()
    }
  }

  const handleFrameClick = (event) => {
    if (event.target.closest('button, a')) return
    handleTogglePlayback()
  }

  const handleLike = async () => {
    if (!shortId || likeBusy) return

    const wasLiked = localLiked
    const nextLiked = !wasLiked

    setLikeBusy(true)
    setLocalLiked(nextLiked)
    setLocalLikes((count) => Math.max(0, count + (nextLiked ? 1 : -1)))

    try {
      const callback = nextLiked ? onLike : onUnlike

      if (!callback) {
        throw new Error('Like feature is not connected yet.')
      }

      const result = await callback(shortId)

      if (result?.success === false) {
        throw new Error(result.error || 'Could not update like.')
      }
    } catch (error) {
      setLocalLiked(wasLiked)
      setLocalLikes((count) =>
        Math.max(0, count + (wasLiked ? 1 : -1)),
      )

      flashMessage(error.message || 'Could not update like.')
      console.error('Could not update Short like:', error)
    } finally {
      setLikeBusy(false)
    }
  }

  const handleDoubleClick = (event) => {
    if (event.target.closest('button, a')) return
    if (likeBusy) return

    setShowHeart(true)

    if (!localLiked) handleLike()

    if (heartTimerRef.current) {
      window.clearTimeout(heartTimerRef.current)
    }

    heartTimerRef.current = window.setTimeout(() => {
      setShowHeart(false)
    }, 650)
  }

  const handleSave = async () => {
    if (!shortId || saveBusy || localSaved) return

    if (!onSave) {
      flashMessage('Save feature is not connected yet.')
      return
    }

    setSaveBusy(true)
    setActionMessage('')

    try {
      const result = await onSave(shortId)

      if (result?.success === false) {
        throw new Error(result.error || 'Could not save this Short.')
      }

      setLocalSaved(true)
      flashMessage('Saved to My Vault!')
    } catch (error) {
      flashMessage(error.message || 'Could not save this Short.')
      console.error('Could not save Short:', error)
    } finally {
      setSaveBusy(false)
    }
  }

  const handleVideoError = () => {
    setVideoError(true)
    setPlaying(false)
    setBuffering(false)
    setShowPlayButton(true)
    stopWatchTimer()
  }

  const handleVideoPlaying = () => {
    if (!isActive) {
      videoRef.current?.pause()
      return
    }

    setPlaying(true)
    setBuffering(false)
    setMediaReady(true)
    startWatchTimer()
  }

  const handleVideoWaiting = () => {
    setPlaying(false)
    if (isActive) setBuffering(true)
    stopWatchTimer()
  }

  const handleVideoPause = () => {
    setPlaying(false)
    setShowPlayButton(true)
    stopWatchTimer()
  }

  const handleVideoCanPlay = () => {
    setBuffering(false)
    setMediaReady(true)
  }

  const handleTimeUpdate = (event) => {
    const element = event.currentTarget

    if (progressRef.current && element.duration > 0) {
      progressRef.current.style.transform =
        `scaleX(${Math.min(1, element.currentTime / element.duration)})`
    }
  }

  const handleVideoEnded = () => {
    const element = videoRef.current

    if (!element || !isActive || manualPauseRef.current) return

    element.currentTime = 0
    element.play().catch((error) => {
      setPlaying(false)

      if (error?.name !== 'AbortError') {
        console.info('Could not restart the Short automatically.')
      }
    })
  }

  /* Render helpers (plain functions, not components, so React never
     remounts them between renders). */

  const renderAvatar = () => (
    <span className="sc-avatar">
      {avatar && !avatarFailed ? (
        <img
          src={avatar}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setAvatarFailed(true)}
        />
      ) : (
        <UserRound size={18} aria-hidden="true" />
      )}
    </span>
  )

  const renderCreatorLink = (children, label) => {
    if (!channelLink) return <span>{children}</span>

    return (
      <Link to={channelLink} aria-label={label} className="sc-avatar-link">
        {children}
      </Link>
    )
  }

  const renderSocialActions = (inside) => (
    <div className="sc-rail">
      {!inside && (
        <>
          {renderCreatorLink(
            renderAvatar(),
            `View ${displayName}'s channel`,
          )}
          <span className="sc-rail-name">{creatorLabel}</span>
        </>
      )}

      <button
        type="button"
        onClick={handleLike}
        disabled={likeBusy}
        aria-label={localLiked ? 'Unlike Short' : 'Like Short'}
        aria-pressed={localLiked}
        className={`sc-action ${localLiked ? 'is-liked' : ''}`}
      >
        <span className="sc-action-icon">
          {likeBusy ? (
            <LoaderCircle size={21} className="sc-spin" aria-hidden="true" />
          ) : (
            <Heart
              size={22}
              fill={localLiked ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
          )}
        </span>
        <span className="sc-action-label">{formatCount(localLikes)}</span>
      </button>

      <button
        type="button"
        onClick={() => onComments?.(shortId)}
        aria-label={commentsOpen ? 'Close comments' : 'Open comments'}
        aria-expanded={commentsOpen}
        className={`sc-action ${commentsOpen ? 'is-on' : ''}`}
      >
        <span className="sc-action-icon">
          <MessageCircle size={22} aria-hidden="true" />
        </span>
        <span className="sc-action-label">
          {formatCount(item.comment_count ?? item.commentCount ?? 0)}
        </span>
      </button>

      <button
        type="button"
        onClick={handleSave}
        disabled={saveBusy || localSaved}
        aria-label={localSaved ? 'Saved to My Vault' : 'Save to My Vault'}
        aria-pressed={localSaved}
        className={`sc-action ${localSaved ? 'is-on' : ''}`}
      >
        <span className="sc-action-icon">
          {saveBusy ? (
            <LoaderCircle size={21} className="sc-spin" aria-hidden="true" />
          ) : localSaved ? (
            <BookmarkCheck size={22} aria-hidden="true" />
          ) : (
            <Bookmark size={22} aria-hidden="true" />
          )}
        </span>
        <span className="sc-action-label">
          {saveBusy ? 'Saving' : localSaved ? 'Saved' : 'Save'}
        </span>
      </button>

      <div
        className="sc-action sc-action--static"
        role="img"
        aria-label={`${localViews} views`}
      >
        <span className="sc-action-icon">
          <Eye size={21} aria-hidden="true" />
        </span>
        <span className="sc-action-label">{formatCount(localViews)}</span>
      </div>
    </div>
  )

  const renderNavActions = () => (
    <div className="sc-rail sc-rail--nav">
      <button
        type="button"
        onClick={onPrevious}
        disabled={!canGoPrevious}
        aria-label="Previous Short"
        title="Previous Short"
        className="sc-icon-btn sc-nav-btn"
      >
        <ChevronUp size={22} aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onNext}
        disabled={!canGoNext}
        aria-label="Next Short"
        title="Next Short"
        className="sc-icon-btn sc-nav-btn"
      >
        <ChevronDown size={22} aria-hidden="true" />
      </button>
    </div>
  )

  const safeRatio =
    Number.isFinite(aspectRatio) && aspectRatio > 0
      ? Math.min(Math.max(aspectRatio, 0.45), 2.2)
      : 9 / 16

  const showVideoElement =
    !isYouTube && shouldLoad && Boolean(videoUrl) && !videoError

  const showPoster = Boolean(thumbnail) && !(playing && isActive)

  return (
    <article
      ref={rootRef}
      id={`short-${shortId}`}
      data-short-id={shortId}
      aria-label={title}
      className={`sc-root ${isActive ? 'is-active' : ''} ${className}`}
    >
      <div
        onClick={handleFrameClick}
        onDoubleClick={handleDoubleClick}
        onMouseMove={revealPlayButton}
        onTouchStart={revealPlayButton}
        className={`sc-frame ${compactActions ? 'sc-frame--compact' : ''}`}
        style={{ '--sc-ratio': safeRatio }}
      >
        {showPoster ? (
          <img
            className="sc-poster"
            src={thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
          />
        ) : (
          !thumbnail && <div className="sc-placeholder" aria-hidden="true" />
        )}

        {showVideoElement && (
          <video
            ref={videoRef}
            src={videoUrl}
            poster={thumbnail || undefined}
            preload={isActive ? 'auto' : 'metadata'}
            playsInline
            loop
            muted={muted}
            controls={false}
            disablePictureInPicture
            controlsList="nodownload noplaybackrate noremoteplayback"
            onLoadedMetadata={handleMetadata}
            onCanPlay={handleVideoCanPlay}
            onPlaying={handleVideoPlaying}
            onWaiting={handleVideoWaiting}
            onStalled={handleVideoWaiting}
            onPause={handleVideoPause}
            onEnded={handleVideoEnded}
            onTimeUpdate={handleTimeUpdate}
            onError={handleVideoError}
            aria-label={title}
            className="sc-video"
          />
        )}

        {mountYouTube && (
          <iframe
            ref={iframeRef}
            src={youtubeEmbedUrl}
            title={title}
            className="sc-iframe"
            allow="autoplay; encrypted-media; fullscreen"
            allowFullScreen
            onLoad={() => {
              sendYouTubeCommand(
                iframeRef.current,
                'addEventListener',
                ['onStateChange'],
              )

              sendYouTubeCommand(
                iframeRef.current,
                muted ? 'mute' : 'unMute',
              )

              if (isActive && !manualPauseRef.current) {
                sendYouTubeCommand(iframeRef.current, 'playVideo')
              }
            }}
          />
        )}

        {isActive && !mediaReady && !videoError && videoUrl && (
          <div className="sc-shimmer" aria-hidden="true" />
        )}

        {isActive && buffering && !videoError && (
          <div className="sc-buffering" role="status" aria-label="Buffering">
            <LoaderCircle size={24} className="sc-spin" aria-hidden="true" />
          </div>
        )}

        {(!videoUrl || videoError) && (
          <div className="sc-error">
            <Play size={38} aria-hidden="true" />
            <p>
              {videoError
                ? 'This video could not be played.'
                : 'No video available.'}
            </p>

            {videoUrl && (
              <a
                href={videoUrl}
                target="_blank"
                rel="noreferrer"
                onClick={(event) => event.stopPropagation()}
              >
                Open video
              </a>
            )}
          </div>
        )}

        <div className="sc-scrim-top" aria-hidden="true" />

        {animeTitle && <div className="sc-chip">{animeTitle}</div>}

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onToggleMute?.()
          }}
          aria-label={muted ? 'Unmute video' : 'Mute video'}
          aria-pressed={!muted}
          className="sc-icon-btn sc-mute"
        >
          {muted ? (
            <VolumeX size={20} aria-hidden="true" />
          ) : (
            <Volume2 size={20} aria-hidden="true" />
          )}
        </button>

        {videoUrl && !videoError && (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation()
              handleTogglePlayback()
            }}
            aria-label={playing ? 'Pause video' : 'Play video'}
            aria-pressed={playing}
            className={`sc-icon-btn sc-play ${
              showPlayButton && !buffering ? 'is-visible' : ''
            }`}
          >
            {playing ? (
              <Pause size={28} fill="currentColor" aria-hidden="true" />
            ) : (
              <Play
                size={28}
                fill="currentColor"
                style={{ marginLeft: 3 }}
                aria-hidden="true"
              />
            )}
          </button>
        )}

        {compactActions && (
          <div
            className="sc-inside"
            onClick={(event) => event.stopPropagation()}
            onDoubleClick={(event) => event.stopPropagation()}
          >
            {renderSocialActions(true)}
            {renderNavActions()}
          </div>
        )}

        <div
          className="sc-info"
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => event.stopPropagation()}
        >
          <div className="sc-creator">
            {renderCreatorLink(
              renderAvatar(),
              `View ${displayName}'s channel`,
            )}

            <div className="sc-creator-names">
              <p className="sc-display-name">{displayName}</p>
              <p className="sc-handle">{creatorLabel}</p>
            </div>
          </div>

          <h3 className="sc-title">{title}</h3>

          {caption && (
            <>
              <p
                className={`sc-caption ${captionExpanded ? 'is-expanded' : ''}`}
              >
                {caption}
              </p>

              {caption.length > CAPTION_COLLAPSE_LENGTH && (
                <button
                  type="button"
                  className="sc-more"
                  aria-expanded={captionExpanded}
                  onClick={() => setCaptionExpanded((open) => !open)}
                >
                  {captionExpanded ? 'Show less' : 'Show more'}
                </button>
              )}
            </>
          )}

          {showInlineMessages && actionMessage && (
            <p className="sc-message" role="status">
              {actionMessage}
            </p>
          )}
        </div>

        {!isYouTube && (
          <div className="sc-progress" aria-hidden="true">
            <div ref={progressRef} className="sc-progress-bar" />
          </div>
        )}

        {showHeart && (
          <div className="sc-heart" aria-hidden="true">
            <Heart size={88} fill="currentColor" />
          </div>
        )}
      </div>

      {!compactActions && (
        <>
          {renderSocialActions(false)}
          {renderNavActions()}
        </>
      )}
    </article>
  )
}

export default memo(ShortCard)