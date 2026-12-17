
import { memo, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BookOpen,
  Star,
  Heart,
  Bookmark,
  BookmarkCheck,
  Calendar,
  Layers,
  LoaderCircle,
} from 'lucide-react'
import useMangaStore from '../../features/manga/mangaStore'

const getMangaTitle = (manga) => {
  if (typeof manga?.title === 'string') return manga.title

  return (
    manga?.title?.english ||
    manga?.title?.romaji ||
    manga?.title?.native ||
    manga?.title?.userPreferred ||
    'Unknown Manga'
  )
}

const getMangaImage = (manga) => {
  const cover = manga?.coverImage

  return (
    manga?.cover_image ||
    manga?.coverImage?.extraLarge ||
    manga?.coverImage?.large ||
    manga?.coverImage?.medium ||
    (typeof cover === 'string' ? cover : '') ||
    manga?.image ||
    manga?.cover ||
    manga?.thumbnail ||
    ''
  )
}

const getMangaScore = (manga) => {
  if (manga?.averageScore != null) {
    return Number(manga.averageScore) / 10
  }

  if (manga?.meanScore != null) {
    return Number(manga.meanScore) / 10
  }

  if (manga?.score != null) {
    const score = Number(manga.score)
    return score > 10 ? score / 10 : score
  }

  return null
}

const getYear = (manga) =>
  manga?.startDate?.year ||
  manga?.year ||
  manga?.published?.from?.year ||
  null

const MangaCard = memo(function MangaCard({
  manga,
  index = 0,
  showGenres = true,
  showStatus = true,
  showChapters = true,
  compact = false,
  onClick,
  isFavorite = false,
  onToggleFavorite,
  showLibraryButton = true,
}) {
  const [imageLoaded, setImageLoaded] = useState(false)
  const [imageError, setImageError] = useState(false)

  const library = useMangaStore((state) => state.mangaLibrary)
  const addToMangaLibrary = useMangaStore(
    (state) => state.addToMangaLibrary
  )
  const removeFromMangaLibrary = useMangaStore(
    (state) => state.removeFromMangaLibrary
  )
  const actionLoading = useMangaStore(
    (state) => state.loading.action
  )

  if (!manga) return null

  const mangaId = manga.id ?? manga.manga_id
  const title = getMangaTitle(manga)
  const image = getMangaImage(manga)
  const score = getMangaScore(manga)
  const year = getYear(manga)

  const genres = Array.isArray(manga.genres)
    ? manga.genres.slice(0, 2)
    : []

  const libraryEntry = library.find(
    (item) => String(item.manga_id) === String(mangaId)
  )

  const inLibrary = Boolean(libraryEntry)

  const status = manga.status
    ? String(manga.status).replaceAll('_', ' ')
    : ''

  const handleLibraryToggle = async (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (!mangaId || actionLoading) return

    try {
      if (inLibrary) {
        await removeFromMangaLibrary(mangaId)
      } else {
        await addToMangaLibrary({
          manga,
          status: 'PLANNING',
        })
      }
    } catch (error) {
      console.error('Manga library action failed:', error)
    }
  }

  const handleFavorite = (event) => {
    event.preventDefault()
    event.stopPropagation()
    onToggleFavorite?.(manga)
  }

  const handleCardClick = (event) => {
    onClick?.(manga, event)
  }

  return (
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{
        duration: 0.35,
        delay: Math.min(index * 0.035, 0.3),
      }}
      whileHover={{ y: -5 }}
      className="group min-w-0"
    >
      <div className="relative">
        <Link
          to={`/manga/${mangaId}`}
          onClick={handleCardClick}
          aria-label={`View ${title}`}
          className={`relative block overflow-hidden rounded-xl border border-white/[0.07] bg-[#141414] ${
            compact ? 'aspect-[3/4]' : 'aspect-[2/3]'
          }`}
        >
          {!imageLoaded && !imageError && (
            <div className="absolute inset-0 z-0 flex flex-col items-center justify-center gap-3 bg-zinc-900">
              <BookOpen className="h-8 w-8 animate-pulse text-orange-500" />
              <span className="text-xs text-zinc-500">
                Loading cover...
              </span>
            </div>
          )}

          {image && !imageError ? (
            <img
              src={image}
              alt={title}
              loading={index < 6 ? 'eager' : 'lazy'}
              onLoad={() => setImageLoaded(true)}
              onError={() => {
                setImageError(true)
                setImageLoaded(false)
              }}
              className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${
                imageLoaded ? 'opacity-100' : 'opacity-0'
              }`}
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gradient-to-br from-orange-950/60 to-zinc-900 p-4 text-center">
              <BookOpen className="h-10 w-10 text-orange-500" />
              <span className="line-clamp-3 text-sm font-semibold text-zinc-300">
                {title}
              </span>
              <span className="text-xs text-zinc-500">
                Cover unavailable
              </span>
            </div>
          )}

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent opacity-90" />

          {score != null && Number.isFinite(score) && (
            <div className="absolute left-2 top-2 flex items-center gap-1 rounded-md border border-white/10 bg-black/75 px-2 py-1 text-xs font-bold text-white backdrop-blur">
              <Star
                size={12}
                className="fill-orange-400 text-orange-400"
              />
              {score.toFixed(1)}
            </div>
          )}

          {manga.format && (
            <div className="absolute right-2 top-2 rounded-md bg-orange-500 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-black">
              {String(manga.format).replaceAll('_', ' ')}
            </div>
          )}

          <div className="absolute bottom-0 left-0 right-0 p-3">
            <h3 className="line-clamp-2 text-sm font-bold leading-snug text-white sm:text-base">
              {title}
            </h3>

            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-zinc-300">
              {year && (
                <span className="flex items-center gap-1">
                  <Calendar size={11} />
                  {year}
                </span>
              )}

              {showChapters && manga.chapters && (
                <span className="flex items-center gap-1">
                  <Layers size={11} />
                  {manga.chapters} ch
                </span>
              )}
            </div>
          </div>

          <div className="absolute inset-0 flex items-center justify-center bg-black/35 opacity-0 transition group-hover:opacity-100">
            <span className="flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-xs font-bold text-black shadow-xl">
              <BookOpen size={15} />
              View manga
            </span>
          </div>
        </Link>

        {onToggleFavorite && (
          <button
            type="button"
            onClick={handleFavorite}
            title={isFavorite ? 'Remove favorite' : 'Add favorite'}
            aria-label={isFavorite ? 'Remove favorite' : 'Add favorite'}
            className={`absolute right-2 top-12 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-black/75 backdrop-blur transition hover:scale-110 ${
              isFavorite
                ? 'text-red-500'
                : 'text-white hover:text-red-400'
            }`}
          >
            <Heart
              size={16}
              className={isFavorite ? 'fill-current' : ''}
            />
          </button>
        )}

        {showLibraryButton && (
          <button
            type="button"
            onClick={handleLibraryToggle}
            disabled={actionLoading}
            title={inLibrary ? 'Remove from My Manga' : 'Add to My Manga'}
            aria-label={inLibrary ? 'Remove from manga library' : 'Add to manga library'}
            className={`absolute bottom-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur transition hover:scale-110 ${
              inLibrary
                ? 'border-orange-500 bg-orange-500 text-black'
                : 'border-white/15 bg-black/75 text-white hover:border-orange-500 hover:text-orange-400'
            }`}
          >
            {actionLoading ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : inLibrary ? (
              <BookmarkCheck size={16} />
            ) : (
              <Bookmark size={16} />
            )}
          </button>
        )}
      </div>

      {showStatus && status && (
        <div className="mt-2">
          <span className="inline-flex max-w-full rounded-md border border-white/[0.06] bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
            {status}
          </span>
        </div>
      )}

      {showGenres && genres.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {genres.map((genre) => (
            <span
              key={`${mangaId}-${genre}`}
              className="rounded-md bg-orange-500/[0.08] px-2 py-1 text-[10px] font-medium text-orange-300/80"
            >
              {genre}
            </span>
          ))}
        </div>
      )}

      {libraryEntry && (
        <p className="mt-2 text-[11px] font-medium text-orange-400">
          In your library · {libraryEntry.status}
        </p>
      )}
    </motion.article>
  )
})

export default MangaCard
