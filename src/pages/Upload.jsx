import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Upload as UploadIcon,
  Link2,
  ImagePlus,
  Music2,
  Film,
  X,
  Clock3,
  LoaderCircle,
  AlertCircle,
  CalendarClock,
  Save,
  Send,
  ExternalLink,
  ChevronUp,
  ChevronDown,
  Search,
  Check,
  Sparkles,
  Play,
  Pause,
  Volume2,
  VolumeX,
  ShieldCheck,
  Info,
  Circle,
} from 'lucide-react'

import { useAuthStore } from '../features/auth/authStore'
import shortService from '../features/shorts/services/shortsService'
import { searchAnimeList } from '../features/search/services/searchService'

const MAX_VIDEO_SIZE = 100 * 1024 * 1024
const MAX_IMAGE_SIZE = 15 * 1024 * 1024
const MAX_THUMBNAIL_SIZE = 10 * 1024 * 1024
const MAX_AUDIO_SIZE = 50 * 1024 * 1024
const MAX_IMAGES = 30
const MAX_TITLE = 120
const MAX_CAPTION = 2200

const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime']
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/ogg',
  'audio/mp4',
  'audio/aac',
  'audio/webm',
  'audio/x-wav',
]

/* -------------------------------------------------------------------------- */
/*                                   Helpers                                  */
/* -------------------------------------------------------------------------- */

function parseHttpUrl(value) {
  if (!value?.trim()) return null

  try {
    const url = new URL(
      /^https?:\/\//i.test(value.trim())
        ? value.trim()
        : `https://${value.trim()}`,
    )

    if (!['http:', 'https:'].includes(url.protocol)) return null
    if (!url.hostname.includes('.')) return null
    if (url.username || url.password) return null

    return url
  } catch {
    return null
  }
}

/**
 * kind: 'youtube' | 'tiktok' | 'direct' | 'link'
 * linkOnly: platforms with no player we are allowed to control. The feed shows
 *           a "Watch on ..." card for these instead of playing them.
 */
function getVideoSource(value) {
  const empty = {
    valid: false,
    platform: null,
    kind: null,
    previewUrl: null,
    canonicalUrl: null,
    linkOnly: false,
  }

  const url = parseHttpUrl(value)

  if (!url) return empty

  const host = url.hostname.toLowerCase().replace(/^www\./, '')
  const parts = url.pathname.split('/').filter(Boolean)
  const base = { ...empty, valid: true, canonicalUrl: url.href }

  if (
    host === 'youtu.be' ||
    host.endsWith('youtube.com') ||
    host === 'youtube-nocookie.com'
  ) {
    let id = null

    if (host === 'youtu.be') id = parts[0]
    else if (['shorts', 'embed', 'live'].includes(parts[0])) id = parts[1]
    else if (url.pathname === '/watch') id = url.searchParams.get('v')

    if (id && /^[a-zA-Z0-9_-]{11}$/.test(id)) {
      return {
        ...base,
        platform: 'YouTube',
        kind: 'youtube',
        // Same player settings as the Shorts feed: YouTube's own controls are off.
        previewUrl: `https://www.youtube-nocookie.com/embed/${id}?playsinline=1&controls=0&rel=0&enablejsapi=1&autoplay=1&mute=1&loop=1&playlist=${id}&modestbranding=1&iv_load_policy=3&origin=${encodeURIComponent(window.location.origin)}`,
      }
    }
  }

  if (host === 'tiktok.com' || host.endsWith('.tiktok.com')) {
    const id = url.pathname.match(/\/(?:video|v1|v2)\/(\d{8,25})/)?.[1]

    if (id) {
      return {
        ...base,
        platform: 'TikTok',
        kind: 'tiktok',
        // TikTok's official player with its own buttons switched off.
        previewUrl: `https://www.tiktok.com/player/v1/${id}?${new URLSearchParams({
          autoplay: '1',
          muted: '1',
          loop: '1',
          controls: '0',
          progress_bar: '0',
          play_button: '0',
          volume_control: '0',
          fullscreen_button: '0',
          timestamp: '0',
          closed_caption: '0',
          description: '0',
          music_info: '0',
          rel: '0',
          native_context_menu: '0',
        }).toString()}`,
      }
    }

    return { ...base, platform: 'TikTok', kind: 'link', linkOnly: true }
  }

  if (host === 'instagram.com' || host.endsWith('.instagram.com')) {
    return { ...base, platform: 'Instagram', kind: 'link', linkOnly: true }
  }

  if (
    host === 'facebook.com' ||
    host.endsWith('.facebook.com') ||
    host === 'fb.watch'
  ) {
    return { ...base, platform: 'Facebook', kind: 'link', linkOnly: true }
  }

  if (
    host === 'x.com' ||
    host.endsWith('.x.com') ||
    host === 'twitter.com' ||
    host.endsWith('.twitter.com')
  ) {
    return { ...base, platform: 'X', kind: 'link', linkOnly: true }
  }

  if (/\.(mp4|webm|mov|m4v|ogv)$/i.test(url.pathname)) {
    return { ...base, platform: 'Direct video', kind: 'direct' }
  }

  return { ...base, platform: 'External link', kind: 'link' }
}

function formatDuration(seconds) {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

function formatFileSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function getMediaDuration(file) {
  return new Promise((resolve, reject) => {
    const media = document.createElement(
      file.type.startsWith('audio/') ? 'audio' : 'video',
    )

    const url = URL.createObjectURL(file)

    const cleanup = () => {
      URL.revokeObjectURL(url)
      media.removeAttribute('src')
      media.load()
    }

    media.preload = 'metadata'

    media.onloadedmetadata = () => {
      const duration = media.duration
      cleanup()

      if (!Number.isFinite(duration)) {
        reject(new Error('Unable to read media duration.'))
        return
      }

      resolve(duration)
    }

    media.onerror = () => {
      cleanup()
      reject(new Error('Unable to read this media file.'))
    }

    media.src = url
  })
}

function getMinimumDateTime() {
  const date = new Date(Date.now() + 5 * 60 * 1000)
  const offset = date.getTimezoneOffset() * 60000

  return new Date(date.getTime() - offset).toISOString().slice(0, 16)
}

function focusField(id) {
  window.requestAnimationFrame(() => {
    const element = document.getElementById(id)

    if (element) {
      element.focus({ preventScroll: true })
      element.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
}

/* -------------------------------------------------------------------------- */
/*                                Small pieces                                */
/* -------------------------------------------------------------------------- */

function Section({ step, title, description, children }) {
  return (
    <section className="up-card" aria-labelledby={`up-step-${step}`}>
      <header className="up-card-header">
        <span className="up-step" aria-hidden="true">{step}</span>
        <div>
          <h2 id={`up-step-${step}`} className="up-card-title">{title}</h2>
          {description && <p className="up-card-desc">{description}</p>}
        </div>
      </header>

      {children}
    </section>
  )
}

function FieldError({ id, message }) {
  if (!message) return null

  return (
    <p id={id} className="up-field-error" role="alert">
      <AlertCircle size={14} aria-hidden="true" /> {message}
    </p>
  )
}

/**
 * One preview player for every source, with Anime Vault's own controls.
 * Embedded players (YouTube, TikTok) are driven through their official
 * message interfaces; their own controls are switched off in the URL.
 */
function PreviewPlayer({ kind, src, poster }) {
  const videoRef = useRef(null)
  const iframeRef = useRef(null)

  const [playing, setPlaying] = useState(true)
  const [muted, setMuted] = useState(true)

  const isEmbed = kind === 'youtube' || kind === 'tiktok'

  const sendCommand = (command) => {
    const frame = iframeRef.current?.contentWindow
    if (!frame) return

    if (kind === 'youtube') {
      const names = {
        play: 'playVideo',
        pause: 'pauseVideo',
        mute: 'mute',
        unMute: 'unMute',
      }

      frame.postMessage(
        JSON.stringify({ event: 'command', func: names[command], args: [] }),
        'https://www.youtube-nocookie.com',
      )
    } else {
      frame.postMessage({ type: command, 'x-tiktok-player': true }, '*')
    }
  }

  const togglePlay = () => {
    if (isEmbed) {
      sendCommand(playing ? 'pause' : 'play')
      setPlaying((current) => !current)
      return
    }

    const video = videoRef.current
    if (!video) return

    if (video.paused) video.play().catch(() => {})
    else video.pause()
  }

  const toggleMute = () => {
    const next = !muted

    setMuted(next)

    if (isEmbed) sendCommand(next ? 'mute' : 'unMute')
    else if (videoRef.current) videoRef.current.muted = next
  }

  return (
    <div className="up-player">
      {isEmbed ? (
        <iframe
          ref={iframeRef}
          src={src}
          title="Video preview"
          className="up-player-media up-player-iframe"
          allow="autoplay; encrypted-media; fullscreen"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      ) : (
        <video
          ref={videoRef}
          src={src}
          poster={poster || undefined}
          className="up-player-media"
          autoPlay
          loop
          muted
          playsInline
          controls={false}
          disablePictureInPicture
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onClick={togglePlay}
        />
      )}

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? 'Pause preview' : 'Play preview'}
        className={`up-player-btn up-player-play ${playing ? '' : 'is-visible'}`}
      >
        {playing ? (
          <Pause size={24} fill="currentColor" aria-hidden="true" />
        ) : (
          <Play size={24} fill="currentColor" aria-hidden="true" />
        )}
      </button>

      <button
        type="button"
        onClick={toggleMute}
        aria-label={muted ? 'Unmute preview' : 'Mute preview'}
        aria-pressed={!muted}
        className="up-player-btn up-player-mute"
      >
        {muted ? (
          <VolumeX size={18} aria-hidden="true" />
        ) : (
          <Volume2 size={18} aria-hidden="true" />
        )}
      </button>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*                                    Page                                    */
/* -------------------------------------------------------------------------- */

export default function Upload() {
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)

  const [mode, setMode] = useState('video')
  const [title, setTitle] = useState('')
  const [caption, setCaption] = useState('')

  const [videoFile, setVideoFile] = useState(null)
  const [videoPreview, setVideoPreview] = useState('')
  const [videoDuration, setVideoDuration] = useState(null)
  const [dragActive, setDragActive] = useState(false)

  const [thumbnailFile, setThumbnailFile] = useState(null)
  const [thumbnailPreview, setThumbnailPreview] = useState('')

  const [videoUrl, setVideoUrl] = useState('')

  const [images, setImages] = useState([])
  const [imageDurations, setImageDurations] = useState([])
  const [audioFile, setAudioFile] = useState(null)
  const [audioPreview, setAudioPreview] = useState('')
  const [audioDuration, setAudioDuration] = useState(null)
  const [totalDuration, setTotalDuration] = useState(30)

  const [scheduledAt, setScheduledAt] = useState('')
  const [rightsConfirmed, setRightsConfirmed] = useState(false)

  const [error, setError] = useState(null) // { field, message }
  const [action, setAction] = useState('')

  // Anime recognition
  const [animeQuery, setAnimeQuery] = useState('')
  const [animeMatches, setAnimeMatches] = useState([])
  const [selectedAnime, setSelectedAnime] = useState(null)
  const [animeLoading, setAnimeLoading] = useState(false)
  const [animeMessage, setAnimeMessage] = useState('')

  const videoInputRef = useRef(null)
  const thumbnailInputRef = useRef(null)
  const imageInputRef = useRef(null)
  const audioInputRef = useRef(null)
  const objectUrlsRef = useRef(new Set())

  const busy = Boolean(action)

  const videoSource = useMemo(
    () => (videoUrl.trim() ? getVideoSource(videoUrl) : null),
    [videoUrl],
  )

  const pictureDuration = imageDurations.reduce(
    (total, duration) => total + Number(duration || 0),
    0,
  )

  const clearError = useCallback(() => setError(null), [])

  const createObjectUrl = (file) => {
    const url = URL.createObjectURL(file)
    objectUrlsRef.current.add(url)
    return url
  }

  const releaseObjectUrl = (url) => {
    if (!url || !objectUrlsRef.current.has(url)) return

    URL.revokeObjectURL(url)
    objectUrlsRef.current.delete(url)
  }

  useEffect(() => {
    const urls = objectUrlsRef.current

    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url))
      urls.clear()
    }
  }, [])

  // Warn before leaving while an upload is in progress.
  useEffect(() => {
    if (!busy) return undefined

    const handleBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [busy])

  // Suggest anime from the title (or whatever the creator types in the anime box).
  // The selection is kept while the title changes; matches refresh in the background.
  useEffect(() => {
    const searchText =
      animeQuery.trim() || title.trim() || caption.trim().slice(0, 100)

    setAnimeMatches([])
    setAnimeMessage('')

    if (searchText.length < 3) {
      setAnimeLoading(false)
      return undefined
    }

    const controller = new AbortController()

    const timeout = window.setTimeout(async () => {
      setAnimeLoading(true)

      try {
        const result = await searchAnimeList({
          q: searchText,
          sort: 'relevance',
          page: 1,
          perPage: 8,
          signal: controller.signal,
        })

        if (controller.signal.aborted) return

        setAnimeMatches(result.items)
        setAnimeMessage(
          result.items.length
            ? 'Select the anime featured in your Short.'
            : 'No matching anime found. You can still publish your Short.',
        )
      } catch (searchError) {
        if (searchError?.name !== 'AbortError') {
          setAnimeMessage(
            'Anime search is unavailable right now. You can still continue.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setAnimeLoading(false)
      }
    }, 550)

    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [title, caption, animeQuery])

  /* ------------------------------- Media -------------------------------- */

  const switchMode = (nextMode) => {
    if (busy) return

    setMode(nextMode)
    clearError()
  }

  const handleVideoFile = async (file) => {
    if (!file) return

    if (!VIDEO_TYPES.includes(file.type)) {
      setError({ field: 'up-video', message: 'Choose an MP4, WebM or MOV video.' })
      return
    }

    if (file.size > MAX_VIDEO_SIZE) {
      setError({ field: 'up-video', message: 'Your video must be smaller than 100 MB.' })
      return
    }

    clearError()
    setVideoDuration(null)

    const nextPreview = createObjectUrl(file)
    setVideoFile(file)

    setVideoPreview((previous) => {
      releaseObjectUrl(previous)
      return nextPreview
    })

    try {
      setVideoDuration(await getMediaDuration(file))
    } catch (durationError) {
      setError({ field: 'up-video', message: durationError.message })
    }
  }

  const handleVideoChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    handleVideoFile(file)
  }

  const handleDrop = (event) => {
    event.preventDefault()
    setDragActive(false)

    if (busy) return

    handleVideoFile(event.dataTransfer.files?.[0])
  }

  const removeVideo = () => {
    setVideoFile(null)

    setVideoPreview((previous) => {
      releaseObjectUrl(previous)
      return ''
    })

    setVideoDuration(null)
  }

  const handleThumbnailChange = (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_THUMBNAIL_SIZE) {
      setError({
        field: 'up-thumbnail',
        message: 'Use a JPG, PNG, WebP or GIF thumbnail under 10 MB.',
      })
      return
    }

    clearError()

    const nextPreview = createObjectUrl(file)
    setThumbnailFile(file)

    setThumbnailPreview((previous) => {
      releaseObjectUrl(previous)
      return nextPreview
    })
  }

  const removeThumbnail = () => {
    setThumbnailFile(null)

    setThumbnailPreview((previous) => {
      releaseObjectUrl(previous)
      return ''
    })
  }

  const handleImagesChange = (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ''

    if (!files.length) return

    if (images.length + files.length > MAX_IMAGES) {
      setError({ field: 'up-images', message: `You can only add ${MAX_IMAGES} pictures.` })
      return
    }

    const invalid = files.find(
      (file) => !IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_SIZE,
    )

    if (invalid) {
      setError({
        field: 'up-images',
        message: 'Use JPG, PNG, WebP or GIF pictures under 15 MB each.',
      })
      return
    }

    const additions = files.map((file) => ({
      id: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
      file,
      preview: createObjectUrl(file),
    }))

    setImages((previous) => [...previous, ...additions])
    setImageDurations((previous) => [...previous, ...additions.map(() => 3)])
    clearError()
  }

  const removeImage = (index) => {
    releaseObjectUrl(images[index]?.preview)

    setImages((previous) => previous.filter((_, i) => i !== index))
    setImageDurations((previous) => previous.filter((_, i) => i !== index))
  }

  const moveImage = (index, direction) => {
    const target = index + direction

    if (target < 0 || target >= images.length) return

    const swap = (list) => {
      const updated = [...list]
      ;[updated[index], updated[target]] = [updated[target], updated[index]]
      return updated
    }

    setImages(swap)
    setImageDurations(swap)
  }

  const handleAudioChange = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!AUDIO_TYPES.includes(file.type)) {
      setError({ field: 'up-audio', message: 'Choose a supported MP3, WAV, OGG or AAC audio file.' })
      return
    }

    if (file.size > MAX_AUDIO_SIZE) {
      setError({ field: 'up-audio', message: 'Audio must be smaller than 50 MB.' })
      return
    }

    const nextPreview = createObjectUrl(file)
    setAudioFile(file)

    setAudioPreview((previous) => {
      releaseObjectUrl(previous)
      return nextPreview
    })

    try {
      setAudioDuration(await getMediaDuration(file))
      clearError()
    } catch (durationError) {
      setError({ field: 'up-audio', message: durationError.message })
    }
  }

  const removeAudio = () => {
    setAudioFile(null)

    setAudioPreview((previous) => {
      releaseObjectUrl(previous)
      return ''
    })

    setAudioDuration(null)
  }

  /* ------------------------------ Submitting ----------------------------- */

  const hasMedia =
    mode === 'video'
      ? Boolean(videoFile)
      : mode === 'link'
        ? Boolean(videoSource?.valid)
        : images.length > 0 && Boolean(audioFile)

  const readyToPublish =
    mode !== 'media' && hasMedia && Boolean(title.trim()) && rightsConfirmed

  const validate = (type) => {
    if (mode === 'media') {
      if (images.length === 0) return { field: 'up-images', message: 'Add at least one picture.' }
      if (!audioFile) return { field: 'up-audio', message: 'Choose background music.' }

      if (pictureDuration > totalDuration) {
        return {
          field: 'up-duration',
          message: 'The combined picture durations exceed the total video duration.',
        }
      }

      return {
        field: 'up-images',
        message:
          'Picture and music uploads need a video-rendering feature before they can be published. Your selections are ready, but this feature is not connected yet.',
      }
    }

    if (mode === 'video' && !videoFile) {
      return { field: 'up-video', message: 'Choose a video before continuing.' }
    }

    if (mode === 'link' && !getVideoSource(videoUrl).valid) {
      return { field: 'up-link', message: 'Paste a valid video link.' }
    }

    if (!title.trim()) return { field: 'up-title', message: 'Enter a title for your Short.' }

    if (title.trim().length > MAX_TITLE) {
      return { field: 'up-title', message: `Keep the title under ${MAX_TITLE} characters.` }
    }

    if (caption.trim().length > MAX_CAPTION) {
      return { field: 'up-caption', message: 'Keep the caption under 2,200 characters.' }
    }

    if (type !== 'draft' && !rightsConfirmed) {
      return {
        field: 'up-rights',
        message: 'Confirm that you own this video or have permission to share it.',
      }
    }

    if (type === 'schedule') {
      if (!scheduledAt) {
        return { field: 'up-schedule', message: 'Choose a date and time to schedule your Short.' }
      }

      if (new Date(scheduledAt).getTime() <= Date.now()) {
        return { field: 'up-schedule', message: 'Choose a future date and time.' }
      }
    }

    return null
  }

  const saveShort = async (type) => {
    if (busy) return

    if (!user) {
      navigate('/login', { state: { from: { pathname: '/upload' } } })
      return
    }

    clearError()

    const problem = validate(type)

    if (problem) {
      setError(problem)
      focusField(problem.field)
      return
    }

    setAction(type)

    try {
      let result

      const anime = selectedAnime
        ? {
            id: selectedAnime.id,
            title: selectedAnime.title,
            coverImage: selectedAnime.image || null,
          }
        : null

      const status = type === 'publish' ? 'published' : 'draft'

      if (mode === 'video') {
        result = await shortService.createShort({
          video: videoFile,
          thumbnail: thumbnailFile,
          title: title.trim(),
          caption: caption.trim(),
          status,
          anime,
        })
      } else if (mode === 'link') {
        const source = getVideoSource(videoUrl)

        result = await shortService.createShortFromLink({
          url: source.canonicalUrl,
          title: title.trim(),
          caption: caption.trim(),
          status,
          anime,
        })
      }

      if (!result?.success) {
        throw new Error(result?.error || 'Your Short could not be saved.')
      }

      if (type === 'schedule') {
        const shortId = result?.short?.id

        if (!shortId) {
          throw new Error(
            'The Short was created, but its ID was not returned. Scheduling could not continue.',
          )
        }

        const scheduleResult = await shortService.scheduleShort(
          shortId,
          new Date(scheduledAt).toISOString(),
        )

        if (!scheduleResult?.success) {
          throw new Error(scheduleResult?.error || 'The Short could not be scheduled.')
        }
      }

      const messages = {
        draft: 'Your Short has been saved as a draft.',
        publish: 'Your Short has been published!',
        schedule: 'Your Short has been scheduled!',
      }

      navigate('/my-vault?tab=drafts', {
        replace: true,
        state: { message: messages[type], activeTab: 'drafts' },
      })
    } catch (saveError) {
      setError({
        field: null,
        message: saveError?.message || 'Something went wrong while saving.',
      })
    } finally {
      setAction('')
    }
  }

  /* -------------------------------- Render ------------------------------- */

  const modes = [
    { id: 'video', label: 'Upload video', icon: UploadIcon },
    { id: 'link', label: 'Video link', icon: Link2 },
    { id: 'media', label: 'Pictures + music', icon: ImagePlus, soon: true },
  ]

  const checklist = [
    { label: 'Video added', done: hasMedia && mode !== 'media' },
    { label: 'Title written', done: Boolean(title.trim()) },
    { label: 'Rights confirmed', done: rightsConfirmed },
  ]

  const timeZone =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone
      : ''

  if (!user) {
    return (
      <main className="up-page up-center">
        <style>{styles}</style>

        <section className="up-gate">
          <span className="up-gate-icon"><Film size={30} aria-hidden="true" /></span>
          <p className="up-eyebrow">Anime Vault Creator</p>
          <h1 className="up-gate-title">Sign in to create a Short</h1>
          <p className="up-muted">
            You can explore Anime Vault as a guest, but you need an account to
            upload videos, save drafts and publish Shorts.
          </p>

          <div className="up-gate-actions">
            <Link to="/login" state={{ from: { pathname: '/upload' } }} className="up-btn up-btn-primary">
              Sign in
            </Link>
            <Link to="/signup" state={{ from: { pathname: '/upload' } }} className="up-btn up-btn-secondary">
              Create an account
            </Link>
          </div>

          <Link to="/shorts" className="up-back">
            <ArrowLeft size={16} aria-hidden="true" /> Back to Shorts
          </Link>
        </section>
      </main>
    )
  }

  return (
    <main className="up-page">
      <style>{styles}</style>

      <div className="up-container">
        <Link to="/shorts" className="up-back">
          <ArrowLeft size={16} aria-hidden="true" /> Back to Shorts
        </Link>

        <header className="up-hero">
          <span className="up-hero-icon"><Film size={24} aria-hidden="true" /></span>
          <div>
            <p className="up-eyebrow">Creator studio</p>
            <h1 className="up-title">Create a Short</h1>
            <p className="up-muted">Add your video, tell people about it and publish when you are ready.</p>
          </div>
        </header>

        {error && !error.field && (
          <div className="up-alert" role="alert">
            <AlertCircle size={18} aria-hidden="true" />
            <span>{error.message}</span>
            <button type="button" onClick={clearError} aria-label="Dismiss message" className="up-icon-btn">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="up-grid">
          <form className="up-form" onSubmit={(event) => event.preventDefault()} noValidate>
            {/* 1. Media */}
            <Section step={1} title="Choose your video" description="Upload a file, or share a link to a video you have permission to use.">
              <div className="up-tabs" role="group" aria-label="How do you want to add your video?">
                {modes.map(({ id, label, icon: Icon, soon }) => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy}
                    aria-pressed={mode === id}
                    onClick={() => switchMode(id)}
                    className={`up-tab ${mode === id ? 'is-active' : ''}`}
                  >
                    <Icon size={17} aria-hidden="true" />
                    {label}
                    {soon && <span className="up-soon">Soon</span>}
                  </button>
                ))}
              </div>

              {mode === 'video' && (
                <div className="up-block">
                  <input
                    ref={videoInputRef}
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    onChange={handleVideoChange}
                    className="up-hidden"
                    tabIndex={-1}
                  />

                  {!videoFile ? (
                    <button
                      id="up-video"
                      type="button"
                      disabled={busy}
                      onClick={() => videoInputRef.current?.click()}
                      onDragOver={(event) => {
                        event.preventDefault()
                        setDragActive(true)
                      }}
                      onDragLeave={() => setDragActive(false)}
                      onDrop={handleDrop}
                      aria-describedby={error?.field === 'up-video' ? 'up-video-error' : undefined}
                      className={`up-dropzone ${dragActive ? 'is-drag' : ''}`}
                    >
                      <span className="up-drop-icon"><UploadIcon size={26} aria-hidden="true" /></span>
                      <span className="up-drop-title">Drag a video here, or click to choose</span>
                      <span className="up-muted-sm">MP4, WebM or MOV · Up to 100 MB</span>
                    </button>
                  ) : (
                    <div className="up-file">
                      <span className="up-file-icon"><Film size={20} aria-hidden="true" /></span>
                      <div className="up-file-text">
                        <p className="up-file-name">{videoFile.name}</p>
                        <p className="up-muted-sm">
                          {formatFileSize(videoFile.size)}
                          {videoDuration != null && ` · ${formatDuration(videoDuration)}`}
                        </p>
                      </div>
                      <button type="button" onClick={removeVideo} disabled={busy} aria-label="Remove video" className="up-icon-btn up-danger">
                        <X size={18} aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <FieldError id="up-video-error" message={error?.field === 'up-video' ? error.message : ''} />
                </div>
              )}

              {mode === 'link' && (
                <div className="up-block">
                  <label htmlFor="up-link" className="up-label">Video link</label>

                  <div className="up-input-wrap">
                    <Link2 size={17} aria-hidden="true" />
                    <input
                      id="up-link"
                      type="url"
                      inputMode="url"
                      value={videoUrl}
                      disabled={busy}
                      onChange={(event) => {
                        setVideoUrl(event.target.value)
                        clearError()
                      }}
                      placeholder="Paste a YouTube, TikTok or direct video link"
                      aria-invalid={error?.field === 'up-link'}
                      aria-describedby="up-link-help"
                      className="up-input up-input-icon"
                    />
                  </div>

                  <FieldError id="up-link-error" message={error?.field === 'up-link' ? error.message : ''} />

                  <p id="up-link-help" className="up-muted-sm">
                    Only share videos you own or have permission to share.
                  </p>

                  {videoSource?.valid && (
                    <div className={`up-notice ${videoSource.linkOnly || videoSource.kind === 'link' ? 'is-warn' : 'is-ok'}`}>
                      <Info size={17} aria-hidden="true" />
                      <p>
                        {videoSource.kind === 'youtube' || videoSource.kind === 'tiktok' || videoSource.kind === 'direct' ? (
                          <>
                            <strong>{videoSource.platform}</strong> link detected. It plays in the Shorts feed
                            with Anime Vault controls.
                          </>
                        ) : videoSource.linkOnly ? (
                          <>
                            <strong>{videoSource.platform}</strong> does not allow other sites to control its
                            player, so viewers will see a card that links to the original.
                          </>
                        ) : (
                          <>
                            This link is not from a supported player. Playback depends on the link being a
                            direct video file.
                          </>
                        )}
                      </p>
                    </div>
                  )}

                  <div className="up-tip">
                    <ShieldCheck size={18} aria-hidden="true" />
                    <p>
                      <strong>Own this video?</strong> Download it from your own TikTok, Instagram or YouTube
                      account and use <button type="button" className="up-inline-link" onClick={() => switchMode('video')}>Upload video</button>.
                      Uploaded videos get full Anime Vault controls.
                    </p>
                  </div>
                </div>
              )}

              {mode === 'media' && (
                <div className="up-block up-stack">
                  <div className="up-notice is-warn">
                    <Info size={17} aria-hidden="true" />
                    <p>
                      You can arrange pictures and choose music here. Turning them into a playable video needs a
                      video-rendering feature that is not connected yet, so publishing is disabled for now.
                    </p>
                  </div>

                  <div>
                    <p className="up-label">Pictures</p>

                    <input
                      ref={imageInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      onChange={handleImagesChange}
                      className="up-hidden"
                      tabIndex={-1}
                    />

                    <button
                      id="up-images"
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="up-dropzone up-dropzone-sm"
                    >
                      <ImagePlus size={24} aria-hidden="true" />
                      <span className="up-drop-title">Add pictures</span>
                      <span className="up-muted-sm">JPG, PNG, WebP or GIF · Up to {MAX_IMAGES}</span>
                    </button>

                    <FieldError id="up-images-error" message={error?.field === 'up-images' ? error.message : ''} />

                    {images.length > 0 && (
                      <ul className="up-list">
                        {images.map((image, index) => (
                          <li key={image.id} className="up-list-item">
                            <img src={image.preview} alt={`Picture ${index + 1}`} className="up-thumb" />

                            <div className="up-file-text">
                              <p className="up-file-name">{image.file.name}</p>
                              <label className="up-inline-field">
                                Duration
                                <select
                                  value={imageDurations[index] ?? 3}
                                  onChange={(event) =>
                                    setImageDurations((previous) =>
                                      previous.map((duration, i) =>
                                        i === index ? Number(event.target.value) : duration,
                                      ),
                                    )
                                  }
                                  className="up-select"
                                >
                                  {[1, 2, 3, 4, 5, 6, 8, 10].map((seconds) => (
                                    <option key={seconds} value={seconds}>{seconds}s</option>
                                  ))}
                                </select>
                              </label>
                            </div>

                            <div className="up-reorder">
                              <button type="button" disabled={index === 0} onClick={() => moveImage(index, -1)} aria-label="Move picture earlier" className="up-icon-btn">
                                <ChevronUp size={17} aria-hidden="true" />
                              </button>
                              <button type="button" disabled={index === images.length - 1} onClick={() => moveImage(index, 1)} aria-label="Move picture later" className="up-icon-btn">
                                <ChevronDown size={17} aria-hidden="true" />
                              </button>
                              <button type="button" onClick={() => removeImage(index)} aria-label="Remove picture" className="up-icon-btn up-danger">
                                <X size={16} aria-hidden="true" />
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}

                    <p className="up-muted-sm">Picture durations total {pictureDuration} seconds.</p>
                  </div>

                  <div>
                    <p className="up-label">Background music</p>

                    <input
                      ref={audioInputRef}
                      type="file"
                      accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/webm,audio/x-wav"
                      onChange={handleAudioChange}
                      className="up-hidden"
                      tabIndex={-1}
                    />

                    <div className="up-file">
                      <span className="up-file-icon"><Music2 size={20} aria-hidden="true" /></span>

                      <button id="up-audio" type="button" onClick={() => audioInputRef.current?.click()} className="up-file-pick">
                        <span className="up-file-name">{audioFile?.name || 'Choose an audio file'}</span>
                        <span className="up-muted-sm">
                          {audioFile
                            ? `${formatFileSize(audioFile.size)}${audioDuration != null ? ` · ${formatDuration(audioDuration)}` : ''}`
                            : 'MP3, WAV, OGG or AAC · Up to 50 MB'}
                        </span>
                      </button>

                      {audioFile && (
                        <button type="button" onClick={removeAudio} aria-label="Remove audio" className="up-icon-btn up-danger">
                          <X size={17} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <FieldError id="up-audio-error" message={error?.field === 'up-audio' ? error.message : ''} />

                    {audioPreview && <audio src={audioPreview} controls className="up-audio" />}
                  </div>

                  <div>
                    <label htmlFor="up-duration" className="up-label">Total video duration</label>
                    <select
                      id="up-duration"
                      value={totalDuration}
                      onChange={(event) => setTotalDuration(Number(event.target.value))}
                      className="up-input"
                    >
                      {[15, 30, 45, 60].map((seconds) => (
                        <option key={seconds} value={seconds}>{seconds} seconds</option>
                      ))}
                    </select>
                    <FieldError id="up-duration-error" message={error?.field === 'up-duration' ? error.message : ''} />
                  </div>
                </div>
              )}
            </Section>

            {/* 2. Details */}
            <Section step={2} title="Add details" description="A clear title helps people find your Short.">
              <div className="up-block up-stack">
                <div>
                  <div className="up-label-row">
                    <label htmlFor="up-title" className="up-label">Title</label>
                    <span className="up-count" aria-live="polite">{title.length}/{MAX_TITLE}</span>
                  </div>

                  <input
                    id="up-title"
                    type="text"
                    maxLength={MAX_TITLE}
                    value={title}
                    disabled={busy}
                    onChange={(event) => {
                      setTitle(event.target.value)
                      clearError()
                    }}
                    placeholder="Give your Short a title"
                    aria-invalid={error?.field === 'up-title'}
                    aria-describedby={error?.field === 'up-title' ? 'up-title-error' : undefined}
                    className="up-input"
                  />

                  <FieldError id="up-title-error" message={error?.field === 'up-title' ? error.message : ''} />
                </div>

                <div>
                  <div className="up-label-row">
                    <label htmlFor="up-caption" className="up-label">Caption <span className="up-optional">Optional</span></label>
                    <span className="up-count">{caption.length}/{MAX_CAPTION}</span>
                  </div>

                  <textarea
                    id="up-caption"
                    rows={4}
                    maxLength={MAX_CAPTION}
                    value={caption}
                    disabled={busy}
                    onChange={(event) => {
                      setCaption(event.target.value)
                      clearError()
                    }}
                    placeholder="Tell everyone about your Short…"
                    aria-invalid={error?.field === 'up-caption'}
                    className="up-input up-textarea"
                  />

                  <FieldError id="up-caption-error" message={error?.field === 'up-caption' ? error.message : ''} />
                </div>

                {mode === 'video' && (
                  <div>
                    <p className="up-label">Thumbnail <span className="up-optional">Optional</span></p>

                    <input
                      ref={thumbnailInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={handleThumbnailChange}
                      className="up-hidden"
                      tabIndex={-1}
                    />

                    <div className="up-file">
                      {thumbnailPreview ? (
                        <img src={thumbnailPreview} alt="Thumbnail preview" className="up-thumb" />
                      ) : (
                        <span className="up-file-icon"><ImagePlus size={20} aria-hidden="true" /></span>
                      )}

                      <button id="up-thumbnail" type="button" disabled={busy} onClick={() => thumbnailInputRef.current?.click()} className="up-file-pick">
                        <span className="up-file-name">{thumbnailFile?.name || 'Choose a cover image'}</span>
                        <span className="up-muted-sm">Shown in the feed and search. JPG, PNG, WebP or GIF · Up to 10 MB</span>
                      </button>

                      {thumbnailFile && (
                        <button type="button" onClick={removeThumbnail} disabled={busy} aria-label="Remove thumbnail" className="up-icon-btn up-danger">
                          <X size={17} aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <FieldError id="up-thumbnail-error" message={error?.field === 'up-thumbnail' ? error.message : ''} />
                  </div>
                )}
              </div>
            </Section>

            {/* 3. Anime */}
            <Section step={3} title="Tag the anime" description="Helps your Short show up in anime filters and search.">
              <div className="up-block up-stack">
                <div className="up-input-wrap">
                  {animeLoading ? (
                    <LoaderCircle size={17} className="up-spin" aria-hidden="true" />
                  ) : (
                    <Search size={17} aria-hidden="true" />
                  )}

                  <input
                    type="text"
                    value={animeQuery}
                    onChange={(event) => setAnimeQuery(event.target.value)}
                    placeholder="Search an anime (defaults to your title)"
                    aria-label="Search for the anime in your Short"
                    maxLength={100}
                    className="up-input up-input-icon"
                  />
                </div>

                {selectedAnime && (
                  <div className="up-selected">
                    {selectedAnime.image && (
                      <img src={selectedAnime.image} alt="" className="up-thumb" />
                    )}

                    <div className="up-file-text">
                      <p className="up-selected-label">Selected anime</p>
                      <p className="up-file-name">{selectedAnime.title}</p>
                      {selectedAnime.seasonYear && <p className="up-muted-sm">{selectedAnime.seasonYear}</p>}
                    </div>

                    <button type="button" onClick={() => setSelectedAnime(null)} aria-label="Remove selected anime" className="up-icon-btn">
                      <X size={17} aria-hidden="true" />
                    </button>
                  </div>
                )}

                {animeMatches.length > 0 && !selectedAnime && (
                  <ul className="up-anime-grid">
                    {animeMatches.map((anime) => (
                      <li key={anime.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedAnime(anime)
                            setAnimeMessage('')
                          }}
                          className="up-anime"
                        >
                          <span className="up-anime-cover">
                            {anime.image ? (
                              <img src={anime.image} alt="" loading="lazy" />
                            ) : (
                              <Film size={24} aria-hidden="true" />
                            )}
                          </span>
                          <span className="up-anime-title">{anime.title}</span>
                          <span className="up-muted-sm">
                            {anime.seasonYear || 'Anime'}
                            {anime.format ? ` · ${anime.format.replaceAll('_', ' ')}` : ''}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}

                {animeMessage && <p className="up-muted-sm" aria-live="polite">{animeMessage}</p>}
              </div>
            </Section>

            {/* 4. Publish */}
            <Section step={4} title="Publish" description="Review your rights, then publish now, schedule or save a draft.">
              <div className="up-block up-stack">
                <div>
                  <label className={`up-check ${error?.field === 'up-rights' ? 'has-error' : ''}`}>
                    <input
                      id="up-rights"
                      type="checkbox"
                      checked={rightsConfirmed}
                      disabled={busy}
                      onChange={(event) => {
                        setRightsConfirmed(event.target.checked)
                        clearError()
                      }}
                      aria-describedby="up-rights-help"
                    />
                    <span>
                      <strong>I own this video or have permission to share it.</strong>
                      <span id="up-rights-help" className="up-muted-sm up-block-text">
                        Required to publish or schedule. Content that infringes someone else's rights can be removed.
                      </span>
                    </span>
                  </label>

                  <FieldError id="up-rights-error" message={error?.field === 'up-rights' ? error.message : ''} />
                </div>

                <div className="up-schedule">
                  <div className="up-schedule-head">
                    <CalendarClock size={18} aria-hidden="true" />
                    <label htmlFor="up-schedule" className="up-label up-label-flat">Schedule for later <span className="up-optional">Optional</span></label>
                  </div>

                  <input
                    id="up-schedule"
                    type="datetime-local"
                    min={getMinimumDateTime()}
                    value={scheduledAt}
                    disabled={busy}
                    onChange={(event) => {
                      setScheduledAt(event.target.value)
                      clearError()
                    }}
                    aria-invalid={error?.field === 'up-schedule'}
                    className="up-input"
                  />

                  <p className="up-muted-sm">
                    {timeZone ? `Times use your time zone (${timeZone}). ` : ''}
                    Your Short stays private until it is published.
                  </p>

                  <FieldError id="up-schedule-error" message={error?.field === 'up-schedule' ? error.message : ''} />
                </div>

                <div className="up-actions">
                  <button type="button" disabled={busy || mode === 'media'} onClick={() => saveShort('publish')} className="up-btn up-btn-primary">
                    {action === 'publish' ? <LoaderCircle size={18} className="up-spin" aria-hidden="true" /> : <Send size={18} aria-hidden="true" />}
                    Publish now
                  </button>

                  <button type="button" disabled={busy || mode === 'media'} onClick={() => saveShort('schedule')} className="up-btn up-btn-secondary">
                    {action === 'schedule' ? <LoaderCircle size={18} className="up-spin" aria-hidden="true" /> : <CalendarClock size={18} aria-hidden="true" />}
                    Schedule
                  </button>

                  <button type="button" disabled={busy || mode === 'media'} onClick={() => saveShort('draft')} className="up-btn up-btn-ghost">
                    {action === 'draft' ? <LoaderCircle size={18} className="up-spin" aria-hidden="true" /> : <Save size={18} aria-hidden="true" />}
                    Save draft
                  </button>
                </div>

                {busy && (
                  <p className="up-busy" role="status">
                    <LoaderCircle size={16} className="up-spin" aria-hidden="true" />
                    {action === 'draft' ? 'Saving' : action === 'schedule' ? 'Scheduling' : 'Publishing'} your Short. Please keep this page open.
                  </p>
                )}
              </div>
            </Section>
          </form>

          {/* Preview */}
          <aside className="up-aside" aria-label="Preview and checklist">
            <div className="up-card">
              <div className="up-aside-head">
                <Film size={18} aria-hidden="true" />
                <h2 className="up-card-title">Preview</h2>
              </div>

              <div className="up-phone">
                {mode === 'video' && videoPreview ? (
                  <PreviewPlayer key={videoPreview} kind="file" src={videoPreview} poster={thumbnailPreview} />
                ) : mode === 'link' && videoSource?.valid && (videoSource.kind === 'youtube' || videoSource.kind === 'tiktok') ? (
                  <PreviewPlayer key={videoSource.previewUrl} kind={videoSource.kind} src={videoSource.previewUrl} />
                ) : mode === 'link' && videoSource?.valid && videoSource.kind === 'direct' ? (
                  <PreviewPlayer key={videoSource.canonicalUrl} kind="direct" src={videoSource.canonicalUrl} />
                ) : mode === 'link' && videoSource?.valid ? (
                  <div className="up-phone-empty">
                    <ExternalLink size={30} aria-hidden="true" />
                    <p className="up-phone-title">{videoSource.platform} link</p>
                    <a href={videoSource.canonicalUrl} target="_blank" rel="noreferrer noopener" className="up-btn up-btn-primary up-btn-sm">
                      Open original
                    </a>
                  </div>
                ) : mode === 'media' && images.length > 0 ? (
                  <img src={images[0].preview} alt="First picture in your video" className="up-player-media up-contain" />
                ) : (
                  <div className="up-phone-empty">
                    <Film size={34} aria-hidden="true" />
                    <p className="up-phone-title">Your Short preview</p>
                    <p className="up-muted-sm">Choose a video or paste a link to see it here.</p>
                  </div>
                )}

                {(title || caption) && (
                  <div className="up-phone-caption">
                    <p className="up-phone-name">{title || 'Your Short title'}</p>
                    {caption && <p className="up-phone-text">{caption}</p>}
                  </div>
                )}
              </div>

              <p className="up-duration">
                <Clock3 size={14} aria-hidden="true" />
                {mode === 'video' && videoDuration != null
                  ? `Duration ${formatDuration(videoDuration)}`
                  : mode === 'media'
                    ? `${totalDuration} seconds`
                    : mode === 'link' && videoSource?.valid
                      ? `${videoSource.platform} preview`
                      : 'Waiting for media'}
              </p>

              {selectedAnime && (
                <div className="up-selected up-selected-sm">
                  {selectedAnime.image && <img src={selectedAnime.image} alt="" className="up-thumb up-thumb-sm" />}
                  <div className="up-file-text">
                    <p className="up-selected-label">Anime</p>
                    <p className="up-file-name">{selectedAnime.title}</p>
                  </div>
                </div>
              )}
            </div>

            <div className="up-card">
              <h2 className="up-card-title">Before you publish</h2>

              <ul className="up-checklist">
                {checklist.map((item) => (
                  <li key={item.label} className={item.done ? 'is-done' : ''}>
                    <span className="up-check-dot" aria-hidden="true">
                      {item.done ? <Check size={13} /> : <Circle size={9} />}
                    </span>
                    {item.label}
                    <span className="up-sr">{item.done ? ' (done)' : ' (not done)'}</span>
                  </li>
                ))}
              </ul>

              <p className={`up-ready ${readyToPublish ? 'is-ready' : ''}`}>
                <Sparkles size={15} aria-hidden="true" />
                {readyToPublish ? 'Ready to publish.' : 'Complete the steps above to publish.'}
              </p>

              <Link to="/my-vault" className="up-btn up-btn-secondary up-btn-block">
                Open My Vault
              </Link>
            </div>
          </aside>
        </div>
      </div>
    </main>
  )
}

/* -------------------------------------------------------------------------- */
/*                                   Styles                                   */
/* -------------------------------------------------------------------------- */

// Scoped to .up-page. Each foreground colour is paired with its own background through
// the contrast-aware tokens theme.js calculates (--theme-text-on-*), so text stays
// readable on every theme. Colours are set here rather than with Tailwind colour
// utilities because the global button/a resets in index.css are unlayered.
const styles = `
.up-page {
  --up-bg: var(--theme-background, #09090b);
  --up-surface: var(--theme-surface, #151515);
  --up-elevated: var(--theme-surface-elevated, #1d1d1f);
  --up-border: var(--theme-border, rgba(255, 255, 255, 0.1));
  --up-primary: var(--theme-primary, #ff6a00);
  --up-secondary: var(--theme-secondary, #ff8c42);
  --up-glow: var(--theme-glow, rgba(255, 106, 0, 0.25));
  --up-on-bg: var(--theme-text-on-background, #ffffff);
  --up-on-surface: var(--theme-text-on-surface, #ffffff);
  --up-on-elevated: var(--theme-text-on-elevated, #ffffff);
  --up-on-primary: var(--theme-text-on-primary, #18181b);
  --up-on-secondary: var(--theme-text-on-secondary, #18181b);
  --up-muted: var(--theme-text-muted, #a1a1aa);
  --up-brand: var(--theme-text-brand, #ff6a00);
  --up-danger: #f87171;
  --up-ok: #34d399;
  --up-warn: #fbbf24;
  --up-hover: color-mix(in srgb, var(--up-on-bg) 8%, transparent);
  --up-tint: color-mix(in srgb, var(--up-primary) 14%, transparent);

  min-height: 100vh;
  padding: 1.5rem 1rem 4rem;
  background: var(--up-bg);
  color: var(--up-on-bg);
}

.up-page *, .up-page *::before, .up-page *::after { box-sizing: border-box; }

.up-center { display: flex; align-items: center; justify-content: center; }
.up-container { width: 100%; max-width: 72rem; margin: 0 auto; }
.up-hidden { position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none; }
.up-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; }

.up-muted { color: var(--up-muted); font-size: 0.9375rem; line-height: 1.6; margin: 0; }
.up-muted-sm { color: var(--up-muted); font-size: 0.75rem; line-height: 1.5; margin: 0; }
.up-block-text { display: block; margin-top: 0.25rem; }
.up-eyebrow { margin: 0; color: var(--up-brand); font-size: 0.6875rem; font-weight: 800; letter-spacing: 0.18em; text-transform: uppercase; }

.up-back { display: inline-flex; align-items: center; gap: 0.5rem; margin-bottom: 1.5rem; color: var(--up-muted); font-size: 0.875rem; font-weight: 600; text-decoration: none; transition: color 160ms ease; }
.up-back:hover { color: var(--up-on-bg); }

.up-hero { display: flex; align-items: center; gap: 1rem; margin-bottom: 1.75rem; }
.up-hero-icon, .up-gate-icon { display: grid; place-items: center; width: 3rem; height: 3rem; flex-shrink: 0; border-radius: 1rem; background: var(--up-tint); border: 1px solid color-mix(in srgb, var(--up-primary) 35%, transparent); color: var(--up-brand); }
.up-title { margin: 0.125rem 0 0.25rem; font-size: 1.75rem; font-weight: 900; letter-spacing: -0.02em; line-height: 1.15; }

.up-alert { display: flex; align-items: flex-start; gap: 0.75rem; margin-bottom: 1.25rem; padding: 0.875rem 1rem; border-radius: 0.875rem; border: 1px solid color-mix(in srgb, var(--up-danger) 40%, transparent); background: color-mix(in srgb, var(--up-danger) 12%, var(--up-surface)); color: var(--up-on-surface); font-size: 0.875rem; line-height: 1.5; }
.up-alert svg { color: var(--up-danger); flex-shrink: 0; margin-top: 0.125rem; }
.up-alert span { flex: 1; }

.up-grid { display: grid; gap: 1.5rem; grid-template-columns: minmax(0, 1fr); align-items: start; }
@media (min-width: 1024px) { .up-grid { grid-template-columns: minmax(0, 1fr) 21rem; } .up-aside { position: sticky; top: 5rem; } }

.up-form, .up-aside { display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }

.up-card { padding: 1.25rem; border-radius: 1.25rem; background: var(--up-surface); border: 1px solid var(--up-border); color: var(--up-on-surface); }
@media (min-width: 640px) { .up-card { padding: 1.5rem; } }
.up-card-header { display: flex; gap: 0.875rem; align-items: flex-start; margin-bottom: 1.25rem; }
.up-card-title { margin: 0; font-size: 1.0625rem; font-weight: 800; }
.up-card-desc { margin: 0.25rem 0 0; color: var(--up-muted); font-size: 0.8125rem; line-height: 1.5; }
.up-step { display: grid; place-items: center; width: 1.75rem; height: 1.75rem; flex-shrink: 0; border-radius: 999px; background: var(--up-primary); color: var(--up-on-primary); font-size: 0.8125rem; font-weight: 900; }

.up-block { display: block; }
.up-stack { display: flex; flex-direction: column; gap: 1.25rem; }

.up-tabs { display: grid; gap: 0.5rem; grid-template-columns: minmax(0, 1fr); margin-bottom: 1.25rem; }
@media (min-width: 640px) { .up-tabs { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
.up-tab { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.75rem; border-radius: 0.875rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); font-size: 0.875rem; font-weight: 700; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
.up-tab:hover:not(:disabled) { border-color: var(--up-primary); }
.up-tab.is-active { border-color: var(--up-primary); background: var(--up-tint); }
.up-tab:disabled { opacity: 0.55; cursor: not-allowed; }
.up-soon { padding: 0.125rem 0.4rem; border-radius: 999px; background: var(--up-primary); color: var(--up-on-primary); font-size: 0.625rem; font-weight: 900; text-transform: uppercase; letter-spacing: 0.06em; }

.up-dropzone { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.5rem; width: 100%; min-height: 12rem; padding: 1.5rem; border-radius: 1.125rem; border: 2px dashed color-mix(in srgb, var(--up-primary) 45%, var(--up-border)); background: color-mix(in srgb, var(--up-primary) 5%, var(--up-elevated)); color: var(--up-on-elevated); text-align: center; cursor: pointer; transition: border-color 160ms ease, background-color 160ms ease; }
.up-dropzone:hover:not(:disabled), .up-dropzone.is-drag { border-color: var(--up-primary); background: var(--up-tint); }
.up-dropzone svg { color: var(--up-brand); }
.up-dropzone-sm { min-height: 7rem; margin-top: 0.5rem; }
.up-drop-icon { display: grid; place-items: center; width: 3.25rem; height: 3.25rem; border-radius: 999px; background: var(--up-tint); }
.up-drop-title { font-size: 0.9375rem; font-weight: 800; }

.up-file, .up-selected, .up-list-item { display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; border-radius: 0.875rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); }
.up-file-icon { display: grid; place-items: center; width: 2.5rem; height: 2.5rem; flex-shrink: 0; border-radius: 0.75rem; background: var(--up-tint); color: var(--up-brand); }
.up-file-text { min-width: 0; flex: 1; }
.up-file-name { margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; font-weight: 700; }
.up-file-pick { display: flex; flex-direction: column; min-width: 0; flex: 1; gap: 0.125rem; background: transparent; text-align: left; cursor: pointer; color: inherit; }
.up-file-pick:disabled { cursor: not-allowed; }

.up-selected { border-color: color-mix(in srgb, var(--up-ok) 45%, transparent); background: color-mix(in srgb, var(--up-ok) 10%, var(--up-elevated)); }
.up-selected-sm { margin-top: 1rem; }
.up-selected-label { margin: 0 0 0.125rem; color: var(--up-ok); font-size: 0.625rem; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; }
.up-thumb { width: 2.75rem; height: 3.75rem; flex-shrink: 0; object-fit: cover; border-radius: 0.5rem; background: var(--up-surface); }
.up-thumb-sm { width: 2.25rem; height: 3rem; }

.up-list { display: flex; flex-direction: column; gap: 0.625rem; margin: 1rem 0 0.5rem; padding: 0; list-style: none; }
.up-reorder { display: flex; flex-direction: column; gap: 0.125rem; }
.up-inline-field { display: flex; align-items: center; gap: 0.5rem; margin-top: 0.375rem; color: var(--up-muted); font-size: 0.75rem; }
.up-audio { width: 100%; margin-top: 0.75rem; }

.up-label { display: block; margin: 0 0 0.5rem; font-size: 0.875rem; font-weight: 700; color: var(--up-on-surface); }
.up-label-flat { margin: 0; }
.up-label-row { display: flex; align-items: baseline; justify-content: space-between; gap: 1rem; }
.up-optional { margin-left: 0.375rem; color: var(--up-muted); font-size: 0.6875rem; font-weight: 600; }
.up-count { color: var(--up-muted); font-size: 0.75rem; font-variant-numeric: tabular-nums; }

.up-input, .up-select { width: 100%; padding: 0.75rem 0.875rem; border-radius: 0.75rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); font-size: 0.9375rem; transition: border-color 160ms ease, box-shadow 160ms ease; }
.up-select { width: auto; padding: 0.25rem 0.5rem; font-size: 0.75rem; border-radius: 0.5rem; }
.up-input::placeholder { color: var(--up-muted); }
.up-input:focus-visible, .up-select:focus-visible { outline: 0; border-color: var(--up-primary); box-shadow: 0 0 0 3px var(--up-tint); }
.up-input[aria-invalid="true"] { border-color: var(--up-danger); }
.up-input:disabled { opacity: 0.6; }
.up-textarea { resize: vertical; min-height: 6.5rem; line-height: 1.5; }
.up-input-wrap { position: relative; display: flex; align-items: center; }
.up-input-wrap > svg { position: absolute; left: 0.875rem; color: var(--up-muted); pointer-events: none; }
.up-input-icon { padding-left: 2.5rem; }
.up-select option { background: var(--up-elevated); color: var(--up-on-elevated); }

.up-field-error { display: flex; align-items: center; gap: 0.375rem; margin: 0.5rem 0 0; color: var(--up-danger); font-size: 0.8125rem; line-height: 1.4; }

.up-notice { display: flex; gap: 0.625rem; margin-top: 0.875rem; padding: 0.75rem 0.875rem; border-radius: 0.75rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); font-size: 0.8125rem; line-height: 1.55; }
.up-notice p, .up-tip p { margin: 0; }
.up-notice svg { flex-shrink: 0; margin-top: 0.125rem; }
.up-notice.is-ok { border-color: color-mix(in srgb, var(--up-ok) 40%, transparent); }
.up-notice.is-ok svg { color: var(--up-ok); }
.up-notice.is-warn { border-color: color-mix(in srgb, var(--up-warn) 45%, transparent); }
.up-notice.is-warn svg { color: var(--up-warn); }
.up-tip { display: flex; gap: 0.625rem; margin-top: 0.875rem; padding: 0.75rem 0.875rem; border-radius: 0.75rem; background: var(--up-tint); border: 1px solid color-mix(in srgb, var(--up-primary) 30%, transparent); color: var(--up-on-surface); font-size: 0.8125rem; line-height: 1.55; }
.up-tip svg { flex-shrink: 0; margin-top: 0.125rem; color: var(--up-brand); }
.up-inline-link { padding: 0; background: transparent; color: var(--up-brand); font: inherit; font-weight: 800; text-decoration: underline; text-underline-offset: 3px; cursor: pointer; }

.up-anime-grid { display: grid; gap: 0.625rem; margin: 0; padding: 0; list-style: none; grid-template-columns: repeat(2, minmax(0, 1fr)); }
@media (min-width: 640px) { .up-anime-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.up-anime { display: flex; flex-direction: column; gap: 0.25rem; width: 100%; padding: 0.5rem; border-radius: 0.75rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); text-align: left; cursor: pointer; transition: border-color 160ms ease, transform 160ms ease; }
.up-anime:hover { border-color: var(--up-primary); transform: translateY(-2px); }
.up-anime-cover { display: grid; place-items: center; aspect-ratio: 3 / 4; overflow: hidden; border-radius: 0.5rem; background: var(--up-surface); color: var(--up-muted); }
.up-anime-cover img { width: 100%; height: 100%; object-fit: cover; }
.up-anime-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 0.75rem; font-weight: 700; line-height: 1.35; }

.up-check { display: flex; gap: 0.75rem; align-items: flex-start; padding: 0.875rem; border-radius: 0.875rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); font-size: 0.875rem; line-height: 1.5; cursor: pointer; }
.up-check.has-error { border-color: var(--up-danger); }
.up-check input { width: 1.125rem; height: 1.125rem; margin-top: 0.1875rem; flex-shrink: 0; accent-color: var(--up-primary); cursor: pointer; }

.up-schedule { padding: 1rem; border-radius: 0.875rem; border: 1px solid var(--up-border); background: var(--up-elevated); color: var(--up-on-elevated); }
.up-schedule-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.625rem; }
.up-schedule-head svg { color: var(--up-brand); }
.up-schedule .up-input { margin-bottom: 0.5rem; background: var(--up-surface); }

.up-actions { display: grid; gap: 0.625rem; grid-template-columns: minmax(0, 1fr); }
@media (min-width: 640px) { .up-actions { grid-template-columns: 1.4fr 1fr 1fr; } }

.up-btn { display: inline-flex; align-items: center; justify-content: center; gap: 0.5rem; padding: 0.875rem 1.125rem; border-radius: 0.875rem; border: 1px solid transparent; font-size: 0.875rem; font-weight: 800; text-decoration: none; cursor: pointer; transition: background-color 180ms ease, border-color 180ms ease, box-shadow 180ms ease, transform 180ms ease; }
.up-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.up-btn-sm { padding: 0.5rem 0.875rem; font-size: 0.75rem; }
.up-btn-block { width: 100%; margin-top: 1rem; }
.up-btn-primary { background: var(--up-primary); border-color: var(--up-primary); color: var(--up-on-primary); }
.up-btn-primary:hover:not(:disabled) { background: var(--up-secondary); border-color: var(--up-secondary); color: var(--up-on-secondary); box-shadow: 0 10px 28px -12px var(--up-glow); transform: translateY(-1px); }
.up-btn-secondary { background: var(--up-elevated); border-color: var(--up-border); color: var(--up-on-elevated); }
.up-btn-secondary:hover:not(:disabled) { border-color: var(--up-primary); background: color-mix(in srgb, var(--up-primary) 14%, var(--up-elevated)); }
.up-btn-ghost { background: transparent; border-color: var(--up-border); color: var(--up-on-surface); }
.up-btn-ghost:hover:not(:disabled) { border-color: var(--up-primary); background: var(--up-tint); }

.up-icon-btn { display: inline-flex; align-items: center; justify-content: center; width: 2rem; height: 2rem; flex-shrink: 0; border-radius: 0.5rem; background: transparent; color: var(--up-muted); cursor: pointer; transition: color 160ms ease, background-color 160ms ease; }
.up-icon-btn:hover:not(:disabled) { color: var(--up-on-elevated); background: var(--up-hover); }
.up-icon-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.up-icon-btn.up-danger:hover:not(:disabled) { color: var(--up-danger); background: color-mix(in srgb, var(--up-danger) 14%, transparent); }

.up-busy { display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin: 0; color: var(--up-muted); font-size: 0.8125rem; }
.up-spin { animation: up-spin 0.9s linear infinite; }
@keyframes up-spin { to { transform: rotate(360deg); } }

.up-aside-head { display: flex; align-items: center; gap: 0.5rem; margin-bottom: 1rem; }
.up-aside-head svg { color: var(--up-brand); }

.up-phone { position: relative; width: 100%; max-width: 16.25rem; margin: 0 auto; aspect-ratio: 9 / 16; overflow: hidden; border-radius: 1.25rem; border: 1px solid var(--up-border); background: #000; }
.up-phone-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0.625rem; height: 100%; padding: 1.25rem; text-align: center; background: var(--up-elevated); color: var(--up-on-elevated); }
.up-phone-empty svg { color: var(--up-brand); }
.up-phone-title { margin: 0; font-size: 0.875rem; font-weight: 800; }
.up-phone-caption { position: absolute; inset: auto 0 0 0; padding: 3rem 1rem 1rem; background: linear-gradient(to top, rgba(0,0,0,0.92), transparent); pointer-events: none; }
.up-phone-name { margin: 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: #fff; font-size: 0.875rem; font-weight: 800; }
.up-phone-text { margin: 0.25rem 0 0; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; color: rgba(255,255,255,0.82); font-size: 0.75rem; }
.up-duration { display: flex; align-items: center; justify-content: center; gap: 0.5rem; margin: 1rem 0 0; color: var(--up-muted); font-size: 0.75rem; }

.up-player { position: absolute; inset: 0; }
.up-player-media { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; object-fit: contain; background: #000; }
.up-contain { object-fit: contain; }
.up-player-iframe { pointer-events: none; }
.up-player-btn { position: absolute; z-index: 3; display: grid; place-items: center; border: 1px solid rgba(255,255,255,0.18); background: rgba(0,0,0,0.6); color: #fff; cursor: pointer; backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); transition: background-color 160ms ease, color 160ms ease, opacity 160ms ease; }
.up-player-btn:hover { background: var(--up-primary); border-color: var(--up-primary); color: var(--up-on-primary); }
.up-player-play { top: 50%; left: 50%; width: 3.5rem; height: 3.5rem; margin: -1.75rem 0 0 -1.75rem; border-radius: 999px; opacity: 0; }
.up-player-play.is-visible, .up-player-play:focus-visible, .up-player:hover .up-player-play { opacity: 1; }
.up-player-mute { top: 0.625rem; right: 0.625rem; width: 2.25rem; height: 2.25rem; border-radius: 999px; }

.up-checklist { display: flex; flex-direction: column; gap: 0.625rem; margin: 1rem 0; padding: 0; list-style: none; }
.up-checklist li { display: flex; align-items: center; gap: 0.625rem; color: var(--up-muted); font-size: 0.875rem; }
.up-checklist li.is-done { color: var(--up-on-surface); }
.up-check-dot { display: grid; place-items: center; width: 1.25rem; height: 1.25rem; border-radius: 999px; border: 1px solid var(--up-border); color: var(--up-muted); }
.up-checklist li.is-done .up-check-dot { background: var(--up-primary); border-color: var(--up-primary); color: var(--up-on-primary); }
.up-ready { display: flex; align-items: center; gap: 0.5rem; margin: 0; color: var(--up-muted); font-size: 0.8125rem; font-weight: 700; }
.up-ready.is-ready { color: var(--up-ok); }

.up-gate { width: 100%; max-width: 28rem; padding: 2rem; border-radius: 1.5rem; border: 1px solid var(--up-border); background: var(--up-surface); color: var(--up-on-surface); text-align: center; display: flex; flex-direction: column; align-items: center; gap: 0.75rem; }
.up-gate-title { margin: 0; font-size: 1.5rem; font-weight: 900; }
.up-gate-actions { display: grid; width: 100%; gap: 0.625rem; margin-top: 0.75rem; }
.up-gate .up-back { margin: 0.75rem 0 0; }

.up-page a:focus-visible, .up-page button:focus-visible, .up-page input:focus-visible, .up-page select:focus-visible, .up-page textarea:focus-visible { outline: 2px solid var(--up-brand); outline-offset: 2px; }
.up-input:focus-visible, .up-select:focus-visible { outline: 0; }
.up-check input:focus-visible { outline: 2px solid var(--up-brand); }

@media (prefers-reduced-motion: reduce) {
  .up-page *, .up-page *::before, .up-page *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
`