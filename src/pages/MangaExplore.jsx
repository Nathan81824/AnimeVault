
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Search,
  TrendingUp,
  Flame,
  Star,
  BookOpen,
  RefreshCw,
  SlidersHorizontal,
  X,
  ChevronRight,
} from 'lucide-react'

import useMangaStore from '../features/manga/mangaStore'
import MangaGrid from '../components/manga/MangaGrid'

const GENRES = [
  'All',
  'Action',
  'Adventure',
  'Comedy',
  'Drama',
  'Fantasy',
  'Horror',
  'Mystery',
  'Romance',
  'Sci-Fi',
  'Slice of Life',
  'Sports',
  'Supernatural',
  'Thriller',
]

const TABS = [
  { id: 'trending', label: 'Trending', icon: TrendingUp },
  { id: 'popular', label: 'Popular', icon: Flame },
  { id: 'topRated', label: 'Top Rated', icon: Star },
]

export default function MangaExplore() {
  const {
    trendingManga,
    popularManga,
    topRatedManga,
    searchResults,
    loading,
    error,
    fetchTrendingManga,
    fetchPopularManga,
    fetchTopRatedManga,
    searchManga,
    clearSearch,
  } = useMangaStore()

  const [activeTab, setActiveTab] = useState('trending')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeGenre, setActiveGenre] = useState('All')
  const [searchMode, setSearchMode] = useState(false)

  useEffect(() => {
    fetchTrendingManga()
    fetchPopularManga()
    fetchTopRatedManga()
  }, [
    fetchTrendingManga,
    fetchPopularManga,
    fetchTopRatedManga,
  ])

  const currentManga = useMemo(() => {
    if (searchMode) return searchResults || []

    if (activeTab === 'popular') return popularManga || []
    if (activeTab === 'topRated') return topRatedManga || []

    return trendingManga || []
  }, [
    searchMode,
    searchResults,
    activeTab,
    popularManga,
    topRatedManga,
    trendingManga,
  ])

  const filteredManga = useMemo(() => {
    if (activeGenre === 'All') return currentManga

    return currentManga.filter((manga) =>
      manga.genres?.some(
        (genre) =>
          genre.toLowerCase() === activeGenre.toLowerCase()
      )
    )
  }, [currentManga, activeGenre])

  const handleSearch = useCallback(
    async (event) => {
      event.preventDefault()

      const query = searchQuery.trim()

      if (!query) {
        handleClearSearch()
        return
      }

      setSearchMode(true)
      setActiveGenre('All')

      try {
        await searchManga(query)
      } catch {
        // The store already records the error.
      }
    },
    [searchQuery, searchManga]
  )

  const handleClearSearch = useCallback(() => {
    setSearchQuery('')
    setSearchMode(false)
    setActiveGenre('All')
    clearSearch()
  }, [clearSearch])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setSearchMode(false)
    setActiveGenre('All')
    clearSearch()
  }

  const handleRefresh = () => {
    if (activeTab === 'popular') {
      fetchPopularManga()
    } else if (activeTab === 'topRated') {
      fetchTopRatedManga()
    } else {
      fetchTrendingManga()
    }
  }

  const isLoading = searchMode
    ? loading.search
    : activeTab === 'popular'
      ? loading.popular
      : activeTab === 'topRated'
        ? loading.topRated
        : loading.trending

  const currentError = error

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <section className="relative mb-10 overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-orange-500/15 via-[#151515] to-black p-6 sm:p-10">
          <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-orange-500/10 blur-3xl" />

          <div className="relative z-10 max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-orange-500/20 bg-orange-500/10 px-3 py-1.5 text-xs font-semibold text-orange-400">
              <BookOpen size={14} />
              ANIMEVAULT MANGA
            </div>

            <h1 className="text-3xl font-black tracking-tight sm:text-5xl">
              Discover your next
              <span className="block text-orange-500">
                manga obsession.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-6 text-gray-400 sm:text-base">
              Explore trending series, discover hidden gems, and
              build your personal manga collection.
            </p>

            <Link
              to="/my-manga"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              My Manga Library
              <ChevronRight size={17} />
            </Link>
          </div>
        </section>

        {/* Search */}
        <form
          onSubmit={handleSearch}
          className="mb-8 flex gap-3"
        >
          <div className="relative flex-1">
            <Search
              size={19}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
            />

            <input
              value={searchQuery}
              onChange={(event) =>
                setSearchQuery(event.target.value)
              }
              placeholder="Search manga titles..."
              className="w-full rounded-2xl border border-white/10 bg-[#141414] py-4 pl-12 pr-12 text-sm text-white outline-none transition placeholder:text-gray-500 focus:border-orange-500/60"
            />

            {searchQuery && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Clear search"
                className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={!searchQuery.trim() || loading.search}
            className="rounded-2xl bg-orange-500 px-5 font-bold text-black transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Search
          </button>
        </form>

        {/* Tabs */}
        {!searchMode && (
          <div className="mb-8 flex flex-wrap items-center gap-3">
            {TABS.map((tab) => {
              const Icon = tab.icon
              const active = activeTab === tab.id

              return (
                <button
                  key={tab.id}
                  onClick={() => handleTabChange(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                    active
                      ? 'border-orange-500 bg-orange-500 text-black'
                      : 'border-white/10 bg-[#141414] text-gray-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  <Icon size={17} />
                  {tab.label}
                </button>
              )
            })}

            <button
              onClick={handleRefresh}
              disabled={isLoading}
              className="ml-auto inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141414] px-4 py-3 text-sm text-gray-400 transition hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={isLoading ? 'animate-spin' : ''}
              />
              Refresh
            </button>
          </div>
        )}

        {/* Genre filters */}
        <section className="mb-8">
          <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-gray-300">
            <SlidersHorizontal size={16} />
            Filter by genre
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {GENRES.map((genre) => (
              <button
                key={genre}
                onClick={() => setActiveGenre(genre)}
                className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                  activeGenre === genre
                    ? 'border-orange-500 bg-orange-500/15 text-orange-400'
                    : 'border-white/10 bg-[#141414] text-gray-400 hover:text-white'
                }`}
              >
                {genre}
              </button>
            ))}
          </div>
        </section>

        {/* Results heading */}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold sm:text-2xl">
              {searchMode
                ? `Search results`
                : activeTab === 'popular'
                  ? 'Popular Manga'
                  : activeTab === 'topRated'
                    ? 'Top Rated Manga'
                    : 'Trending Manga'}
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              {searchMode
                ? `Results for "${searchQuery}"`
                : 'Find your next favorite series'}
            </p>
          </div>

          {searchMode && (
            <button
              onClick={handleClearSearch}
              className="text-sm font-medium text-orange-400 hover:text-orange-300"
            >
              Back to Explore
            </button>
          )}
        </div>

        {/* Manga results */}
        <MangaGrid
          manga={filteredManga}
          loading={isLoading}
          error={currentError}
          onRetry={handleRefresh}
          emptyTitle={
            searchMode
              ? 'No manga found'
              : 'Nothing to display'
          }
          emptyDescription={
            searchMode
              ? 'Try another title or search term.'
              : 'Try another genre or refresh the collection.'
          }
          showGenres
          showChapters
          showLibraryButton
        />

        {/* Footer info */}
        <div className="mt-12 border-t border-white/10 pt-6 text-center">
          <p className="text-xs leading-5 text-gray-500">
            Manga information and cover artwork provided by AniList.
            AnimeVault does not host manga chapters.
          </p>
        </div>
      </div>
    </main>
  )
}
