
import { memo } from 'react'
import { motion } from 'framer-motion'
import { BookOpen, RefreshCw, Search } from 'lucide-react'
import MangaCard from './MangaCard'

const SkeletonCard = () => (
  <div className="animate-pulse">
    <div className="aspect-[2/3] overflow-hidden rounded-xl bg-white/[0.05]">
      <div className="h-full w-full bg-gradient-to-br from-white/[0.02] to-white/[0.07]" />
    </div>
    <div className="mt-3 h-4 w-4/5 rounded bg-white/[0.06]" />
    <div className="mt-2 h-3 w-1/2 rounded bg-white/[0.04]" />
  </div>
)

const MangaGrid = memo(function MangaGrid({
  manga = [],
  loading = false,
  error = null,
  skeletonCount = 12,
  emptyTitle = 'No manga found',
  emptyDescription = 'Try searching for another title.',
  onRetry,
  onToggleFavorite,
  favorites = [],
  showGenres = true,
  showStatus = true,
  showChapters = true,
  showLibraryButton = true,
  compact = false,
  columns,
  className = '',
}) {
  const gridColumns =
    columns ||
    'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

  if (loading && manga.length === 0) {
    return (
      <div className={`grid ${gridColumns} gap-x-4 gap-y-7 ${className}`}>
        {Array.from({ length: skeletonCount }, (_, index) => (
          <SkeletonCard key={`manga-skeleton-${index}`} />
        ))}
      </div>
    )
  }

  if (error && manga.length === 0) {
    return (
      <div className="flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-red-500/10 bg-white/[0.02] px-6 text-center">
        <BookOpen className="mb-4 h-12 w-12 text-red-400/70" />

        <h3 className="text-lg font-bold text-white">
          Couldn't load manga
        </h3>

        <p className="mt-2 max-w-md text-sm text-zinc-400">
          {typeof error === 'string'
            ? error
            : error?.message || 'Something went wrong while loading manga.'}
        </p>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-sm font-bold text-black transition hover:bg-orange-400"
          >
            <RefreshCw size={15} />
            Try again
          </button>
        )}
      </div>
    )
  }

  if (!manga.length) {
    return (
      <div className="flex min-h-[300px] flex-col items-center justify-center rounded-2xl border border-white/[0.06] bg-white/[0.02] px-6 text-center">
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-orange-500/10">
          <Search className="h-7 w-7 text-orange-400" />
        </div>

        <h3 className="text-lg font-bold text-white">
          {emptyTitle}
        </h3>

        <p className="mt-2 max-w-sm text-sm leading-6 text-zinc-500">
          {emptyDescription}
        </p>
      </div>
    )
  }

  return (
    <div className="relative">
      <div className={`grid ${gridColumns} gap-x-4 gap-y-7 ${className}`}>
        {manga.map((item, index) => (
          <MangaCard
            key={item.id || item.manga_id || `${item.title}-${index}`}
            manga={item}
            index={index}
            compact={compact}
            showGenres={showGenres}
            showStatus={showStatus}
            showChapters={showChapters}
            showLibraryButton={showLibraryButton}
            isFavorite={favorites.includes(item.id)}
            onToggleFavorite={onToggleFavorite}
          />
        ))}
      </div>

      {loading && manga.length > 0 && (
        <div className="mt-8 flex items-center justify-center gap-3 text-sm text-zinc-400">
          <RefreshCw className="h-4 w-4 animate-spin text-orange-500" />
          Loading more manga...
        </div>
      )}
    </div>
  )
})

export default MangaGrid
