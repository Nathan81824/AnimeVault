
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCcw,
  RotateCw,
  LoaderCircle,
  AlertCircle,
  ExternalLink,
  Clapperboard,
  Star,
  Calendar,
  Tv,
  ChevronDown,
  Check,
  Bookmark,
} from 'lucide-react'
import { getAnimeDetails } from '../features/anime/animeService'
import useAnimeStore from '../features/anime/animeStore'
import { useAuthStore } from '../features/auth/authStore'

const formatTime = (seconds = 0) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const remaining = safe % 60

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, '0')}:${String(remaining).padStart(2, '0')}`
    : `${minutes}:${String(remaining).padStart(2, '0')}`
}

const getAnimeId = (anime) => anime?.id ?? anime?.mal_id

export default function Watch() {
  const { id } = useParams()
  const playerRef = useRef(null)
  const saveTimerRef = useRef(null)

  const [anime, setAnime] = useState(null)
  const [episode, setEpisode] = useState(1)
  const [duration, setDuration] = useState(0)
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const user = useAuthStore((state) => state.user)

  const watchProgress = useAnimeStore((state) => state.watchProgress)
  const fetchWatchProgress = useAnimeStore((state) => state.fetchWatchProgress)
  const saveWatchProgress = useAnimeStore((state) => state.saveWatchProgress)
  const progressLoaded = useAnimeStore((state) => state.progressLoaded)

  useEffect(() => {
    let active = true

    async function loadAnime() {
      setLoading(true)
      setError('')
      setAnime(null)

      try {
        const result = await getAnimeDetails(id)

        if (!active) return

        if (!result) {
          setError('Anime could not be found.')
          return
        }

        setAnime(result)
      } catch (err) {
        if (active) {
          setError(err?.message || 'Unable to load anime details.')
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadAnime()

    return () => {
      active = false
    }
  }, [id])

  useEffect(() => {
    if (user && !progressLoaded) {
      fetchWatchProgress()
    }
  }, [user, progressLoaded, fetchWatchProgress])

  const animeId = getAnimeId(anime)

  const existingProgress = useMemo(() => {
    if (!animeId || !Array.isArray(watchProgress)) return null

    return watchProgress.find(
      (item) => String(item.anime_id) === String(animeId)
    )
  }, [watchProgress, animeId])

  useEffect(() => {
    if (existingProgress) {
      setEpisode(Number(existingProgress.episode_number) || 1)
      setPosition(Number(existingProgress.position_seconds) || 0)
      setDuration(Number(existingProgress.duration_seconds) || 0)
    }
  }, [existingProgress])

  const totalEpisodes = Math.max(
    1,
    Number(anime?.episodes) || 1
  )

  const trailer = anime?.trailer?.url ||
    (anime?.trailer?.id
      ? `https://www.youtube.com/watch?v=${anime.trailer.id}`
      : null)

  const saveProgress = useCallback(
    async (completed = false) => {
      if (!user || !anime || !animeId) return

      setSaving(true)

      try {
        await saveWatchProgress({
          anime_id: animeId,
          anime_title:
            anime.title?.english ||
            anime.title?.romaji ||
            anime.title ||
            'Unknown Anime',
          anime_image:
            anime.coverImage?.extraLarge ||
            anime.coverImage?.large ||
            anime.image ||
            anime.images?.jpg?.large_image_url ||
            '',
          episode_number: episode,
          position_seconds: position,
          duration_seconds: duration,
          completed,
        })

        setSaved(true)
      } catch (err) {
        console.error('Could not save watch progress:', err)
      } finally {
        setSaving(false)
      }
    },
    [
      user,
      anime,
      animeId,
      episode,
      position,
      duration,
      saveWatchProgress,
    ]
  )

  useEffect(() => {
    if (!user || !anime || !animeId) return

    clearTimeout(saveTimerRef.current)

    saveTimerRef.current = setTimeout(() => {
      saveProgress(false)
    }, 2500)

    return () => clearTimeout(saveTimerRef.current)
  }, [user, anime, animeId, episode, position, duration, saveProgress])

  useEffect(() => {
    return () => {
      clearTimeout(saveTimerRef.current)
    }
  }, [])

  const nextEpisode = () => {
    setEpisode((current) => Math.min(totalEpisodes, current + 1))
    setPosition(0)
    setDuration(0)
    setPlaying(false)
  }

  const previousEpisode = () => {
    setEpisode((current) => Math.max(1, current - 1))
    setPosition(0)
    setDuration(0)
    setPlaying(false)
  }

  const togglePlay = () => {
    setPlaying((current) => !current)
  }

  const toggleFullscreen = async () => {
    const element = playerRef.current

    if (!element) return

    try {
      if (!document.fullscreenElement) {
        await element.requestFullscreen?.()
      } else {
        await document.exitFullscreen?.()
      }
    } catch (err) {
      console.error('Fullscreen unavailable:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <LoaderCircle className="w-10 h-10 animate-spin text-orange-500" />
          <p className="text-zinc-400">Loading anime...</p>
        </div>
      </div>
    )
  }

  if (error || !anime) {
    return (
      <div className="min-h-screen bg-[#080808] text-white flex items-center justify-center px-6">
        <div className="max-w-md text-center">
          <AlertCircle className="w-12 h-12 text-orange-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-3">Anime unavailable</h1>
          <p className="text-zinc-400 mb-6">
            {error || 'We could not find this anime.'}
          </p>
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-semibold text-black hover:bg-orange-400"
          >
            <ArrowLeft size={18} />
            Explore anime
          </Link>
        </div>
      </div>
    )
  }

  const title =
    anime.title?.english ||
    anime.title?.romaji ||
    anime.title ||
    'Unknown Anime'

  const cover =
    anime.coverImage?.extraLarge ||
    anime.coverImage?.large ||
    anime.image ||
    anime.images?.jpg?.large_image_url

  const description = anime.description
    ?.replace(/<br\s*\/?>/gi, ' ')
    ?.replace(/<\/?[^>]+>/g, '')
    ?.trim()

  return (
    <main className="min-h-screen bg-[#080808] text-white">
      <div className="mx-auto max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8">
        <Link
          to={`/anime/${animeId}`}
          className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 transition hover:text-white"
        >
          <ArrowLeft size={18} />
          Back to anime
        </Link>

        <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0">
            <div
              ref={playerRef}
              className="relative aspect-video overflow-hidden rounded-2xl border border-white/10 bg-black"
            >
              {trailer ? (
                <iframe
                  key={`${animeId}-${episode}`}
                  src={`${trailer}${trailer.includes('?') ? '&' : '?'}autoplay=0`}
                  title={`${title} trailer`}
                  className="absolute inset-0 h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <Clapperboard className="mb-4 h-14 w-14 text-orange-500" />
                  <h2 className="text-xl font-bold">Episode player unavailable</h2>
                  <p className="mt-2 max-w-md text-sm text-zinc-400">
                    AnimeVault needs a licensed streaming provider to play
                    full episodes. AniList only supplies anime metadata.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="mb-1 text-xs font-bold uppercase tracking-[0.2em] text-orange-500">
                  Now watching
                </p>
                <h1 className="text-2xl font-black sm:text-3xl">{title}</h1>
                <p className="mt-2 text-sm text-zinc-400">
                  Episode {episode} of {anime.episodes || 'Unknown'}
                </p>
              </div>

              <button
                onClick={() => saveProgress(false)}
                disabled={!user || saving}
                className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-sm font-semibold transition hover:bg-white/10 disabled:opacity-50"
              >
                {saving ? (
                  <LoaderCircle size={17} className="animate-spin" />
                ) : saved ? (
                  <Check size={17} className="text-green-400" />
                ) : (
                  <Bookmark size={17} />
                )}
                {saving ? 'Saving...' : saved ? 'Progress saved' : 'Save progress'}
              </button>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={previousEpisode}
                disabled={episode <= 1}
                className="inline-flex items-center gap-2 rounded-xl bg-white/5 px-4 py-3 text-sm font-semibold hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <RotateCcw size={16} />
                Previous episode
              </button>

              <button
                onClick={nextEpisode}
                disabled={episode >= totalEpisodes}
                className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next episode
                <RotateCw size={16} />
              </button>
            </div>

            {!user && (
              <div className="mt-6 rounded-xl border border-orange-500/20 bg-orange-500/5 p-4 text-sm text-zinc-300">
                Sign in to save your watch progress across devices.
              </div>
            )}

            <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
              <h2 className="mb-3 text-lg font-bold">Synopsis</h2>
              <p className="whitespace-pre-line leading-7 text-zinc-400">
                {description || 'No synopsis is available for this anime.'}
              </p>
            </div>
          </section>

          <aside className="space-y-5">
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
              {cover && (
                <img
                  src={cover}
                  alt={title}
                  className="h-52 w-full object-cover"
                />
              )}

              <div className="p-5">
                <h2 className="text-lg font-bold">{title}</h2>

                <div className="mt-4 space-y-3 text-sm text-zinc-400">
                  <div className="flex items-center gap-3">
                    <Tv size={17} className="text-orange-500" />
                    <span>{anime.format || anime.type || 'Anime'}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Clapperboard size={17} className="text-orange-500" />
                    <span>{anime.episodes || '?'} episodes</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <Calendar size={17} className="text-orange-500" />
                    <span>
                      {anime.seasonYear || anime.year || 'Release year unknown'}
                    </span>
                  </div>

                  {(anime.averageScore || anime.score) && (
                    <div className="flex items-center gap-3">
                      <Star size={17} className="text-orange-500" />
                      <span>
                        {anime.averageScore
                          ? `${anime.averageScore}%`
                          : anime.score}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-bold">Episodes</h2>
                <span className="text-xs text-zinc-500">
                  {totalEpisodes} total
                </span>
              </div>

              <div className="grid max-h-[420px] grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-5 xl:grid-cols-4">
                {Array.from({ length: totalEpisodes }, (_, index) => index + 1).map(
                  (episodeNumber) => (
                    <button
                      key={episodeNumber}
                      onClick={() => {
                        setEpisode(episodeNumber)
                        setPosition(0)
                        setPlaying(false)
                      }}
                      className={`relative rounded-lg px-2 py-3 text-sm font-semibold transition ${
                        episode === episodeNumber
                          ? 'bg-orange-500 text-black'
                          : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                      }`}
                    >
                      {episodeNumber}
                      {episode === episodeNumber && (
                        <Play
                          size={11}
                          className="absolute right-1 top-1"
                          fill="currentColor"
                        />
                      )}
                    </button>
                  )
                )}
              </div>

              <p className="mt-4 text-xs leading-5 text-zinc-500">
                Episode selection tracks your chosen episode. Actual episode
                playback requires a connected licensed streaming source.
              </p>
            </div>

            {trailer && (
              <a
                href={trailer}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold text-zinc-300 transition hover:bg-white/5"
              >
                Watch trailer on provider
                <ExternalLink size={16} />
              </a>
            )}
          </aside>
        </div>
      </div>
    </main>
  )
}
