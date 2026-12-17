
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  BookmarkCheck,
  CalendarDays,
  Heart,
  LoaderCircle,
  Star,
  Users,
  AlertCircle,
  RefreshCw,
} from 'lucide-react'

import useMangaStore from '../features/manga/mangaStore'

export default function MangaDetails() {
  const { id } = useParams()

  const manga = useMangaStore((state) => state.currentManga)
  const loading = useMangaStore((state) => state.loading)
  const error = useMangaStore((state) => state.error)

  const fetchMangaDetails = useMangaStore(
    (state) => state.fetchMangaDetails,
  )

  const mangaLibrary = useMangaStore(
    (state) => state.mangaLibrary,
  )

  const addToMangaLibrary = useMangaStore(
    (state) => state.addToMangaLibrary,
  )

  const removeFromMangaLibrary = useMangaStore(
    (state) => state.removeFromMangaLibrary,
  )

  const [libraryLoading, setLibraryLoading] = useState(false)
  const [libraryError, setLibraryError] = useState('')

  useEffect(() => {
    if (id) {
      fetchMangaDetails(id)
    }
  }, [id, fetchMangaDetails])

  const isInLibrary = mangaLibrary?.some(
    (item) =>
      String(item.manga_id ?? item.mangaId ?? item.id) ===
      String(id),
  )

  const handleLibraryToggle = async () => {
    if (!manga || libraryLoading) return

    setLibraryLoading(true)
    setLibraryError('')

    try {
      if (isInLibrary) {
        await removeFromMangaLibrary(id)
      } else {
        await addToMangaLibrary(manga)
      }
    } catch (err) {
      setLibraryError(
        err?.message || 'Could not update your manga library.',
      )
    } finally {
      setLibraryLoading(false)
    }
  }

  const handleRetry = () => {
    if (id) fetchMangaDetails(id)
  }

  if (loading?.details && !manga) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#080808]">
        <div className="flex flex-col items-center gap-4">
          <LoaderCircle className="h-10 w-10 animate-spin text-orange-500" />
          <p className="text-sm text-zinc-400">
            Loading manga details...
          </p>
        </div>
      </div>
    )
  }

  if (error && !manga) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center bg-[#080808] px-6 text-center">
        <AlertCircle className="mb-4 h-12 w-12 text-red-400" />

        <h2 className="text-xl font-bold text-white">
          Couldn't load manga
        </h2>

        <p className="mt-2 max-w-md text-sm text-zinc-400">
          {typeof error === 'string'
            ? error
            : error?.message || 'Something went wrong.'}
        </p>

        <button
          onClick={handleRetry}
          className="mt-6 flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black transition hover:bg-orange-400"
        >
          <RefreshCw size={18} />
          Try Again
        </button>

        <Link
          to="/manga"
          className="mt-4 text-sm text-zinc-400 hover:text-white"
        >
          Back to Manga
        </Link>
      </div>
    )
  }

  if (!manga) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 bg-[#080808] text-zinc-400">
        <BookOpen className="h-12 w-12 text-zinc-700" />
        <p>Manga not found.</p>
        <Link
          to="/manga"
          className="rounded-xl bg-orange-500 px-5 py-3 font-bold text-black"
        >
          Browse Manga
        </Link>
      </div>
    )
  }

  const title =
    manga.title?.english ||
    manga.title?.romaji ||
    manga.title?.native ||
    (typeof manga.title === 'string' ? manga.title : '') ||
    'Unknown Manga'

  const cover =
    manga.coverImage?.extraLarge ||
    manga.coverImage?.large ||
    manga.coverImage?.medium ||
    manga.cover_image ||
    manga.image ||
    manga.cover ||
    ''

  const banner =
    manga.bannerImage ||
    manga.banner_image ||
    cover

  const description = manga.description
    ? manga.description
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<[^>]*>/g, '')
        .trim()
    : 'No description available.'

  const genres = Array.isArray(manga.genres)
    ? manga.genres
    : []

  const score =
    manga.averageScore ??
    manga.score ??
    manga.rating

  const chapters =
    manga.chapters ??
    manga.chapterCount ??
    null

  const volumes =
    manga.volumes ??
    manga.volumeCount ??
    null

  const status = manga.status
    ? manga.status.replaceAll('_', ' ')
    : 'Unknown'

  const startYear =
    manga.startDate?.year ||
    manga.start_date?.year ||
    manga.year

  return (
    <div className="min-h-screen bg-[#080808] pb-24 text-white">
      <div className="relative">
        <div className="absolute inset-0 h-[420px] overflow-hidden">
          {banner && (
            <img
              src={banner}
              alt=""
              className="h-full w-full object-cover opacity-30 blur-[2px]"
            />
          )}

          <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-[#080808]/80 to-[#080808]" />
        </div>

        <div className="relative mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <Link
            to="/manga"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/40 px-4 py-2 text-sm text-zinc-300 backdrop-blur transition hover:border-orange-500/40 hover:text-white"
          >
            <ArrowLeft size={16} />
            Back to Manga
          </Link>

          <div className="mt-10 grid gap-8 md:grid-cols-[260px_1fr] lg:gap-12">
            <div className="mx-auto w-full max-w-[260px]">
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-2xl shadow-black/50">
                {cover ? (
                  <img
                    src={cover}
                    alt={title}
                    className="aspect-[2/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[2/3] items-center justify-center">
                    <BookOpen className="h-16 w-16 text-zinc-700" />
                  </div>
                )}
              </div>

              <button
                onClick={handleLibraryToggle}
                disabled={libraryLoading}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-orange-500/30 bg-orange-500/10 px-4 py-3 font-semibold text-orange-300 transition hover:bg-orange-500/20 disabled:opacity-50"
              >
                {libraryLoading ? (
                  <LoaderCircle className="h-5 w-5 animate-spin" />
                ) : isInLibrary ? (
                  <BookmarkCheck size={20} />
                ) : (
                  <Bookmark size={20} />
                )}

                {isInLibrary
                  ? 'In Your Library'
                  : 'Add to My Manga'}
              </button>

              {libraryError && (
                <p className="mt-3 text-center text-xs text-red-400">
                  {libraryError}
                </p>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-orange-300">
                  Manga
                </span>

                <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs uppercase tracking-wider text-zinc-300">
                  {status}
                </span>
              </div>

              <h1 className="mt-5 text-3xl font-black leading-tight sm:text-4xl lg:text-5xl">
                {title}
              </h1>

              {manga.title?.native && (
                <p className="mt-2 text-lg text-zinc-500">
                  {manga.title.native}
                </p>
              )}

              <div className="mt-5 flex flex-wrap gap-4 text-sm text-zinc-400">
                {score != null && (
                  <div className="flex items-center gap-2">
                    <Star className="h-4 w-4 fill-orange-400 text-orange-400" />
                    <span className="font-bold text-white">
                      {score}
                    </span>
                    <span>/100</span>
                  </div>
                )}

                {startYear && (
                  <div className="flex items-center gap-2">
                    <CalendarDays size={16} />
                    {startYear}
                  </div>
                )}

                {chapters != null && (
                  <div className="flex items-center gap-2">
                    <BookOpen size={16} />
                    {chapters} Chapters
                  </div>
                )}

                {volumes != null && (
                  <div className="flex items-center gap-2">
                    <Users size={16} />
                    {volumes} Volumes
                  </div>
                )}
              </div>

              {genres.length > 0 && (
                <div className="mt-6 flex flex-wrap gap-2">
                  {genres.map((genre) => (
                    <span
                      key={genre}
                      className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-zinc-300"
                    >
                      {genre}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to={`/manga/${encodeURIComponent(id)}/read/1`}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-7 py-3.5 font-bold text-black shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-orange-400"
                >
                  <BookOpen size={20} />
                  Read Manga
                </Link>

                <button
                  onClick={handleLibraryToggle}
                  disabled={libraryLoading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-6 py-3.5 font-semibold text-white transition hover:bg-white/[0.08] disabled:opacity-50"
                >
                  {isInLibrary ? (
                    <Heart
                      className="fill-pink-500 text-pink-500"
                      size={19}
                    />
                  ) : (
                    <Heart size={19} />
                  )}

                  {isInLibrary ? 'Saved' : 'Save to Library'}
                </button>
              </div>

              {libraryError && (
                <p className="mt-3 text-sm text-red-400">
                  {libraryError}
                </p>
              )}

              <div className="mt-10 max-w-3xl">
                <h2 className="text-xl font-bold">
                  Synopsis
                </h2>

                <p className="mt-4 whitespace-pre-line text-sm leading-7 text-zinc-400 sm:text-base">
                  {description}
                </p>
              </div>

              {manga.staff?.edges?.length > 0 && (
                <div className="mt-8">
                  <h2 className="text-lg font-bold">
                    Staff
                  </h2>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {manga.staff.edges.slice(0, 8).map((edge) => (
                      <span
                        key={edge.node.id}
                        className="rounded-lg bg-white/5 px-3 py-2 text-sm text-zinc-400"
                      >
                        {edge.node.name.full}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
