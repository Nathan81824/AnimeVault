import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Tv,
  Clapperboard,
  Users,
  UserRound,
  Building2,
  Clock,
  TrendingUp,
  ArrowRight,
  LoaderCircle,
  SearchX,
  X,
} from 'lucide-react'

import SearchStyles from '../components/search/SearchStyles'
import SearchBox from '../components/search/SearchBox'
import {
  AnimeResultCard,
  ShortResultCard,
  CreatorResultCard,
  CharacterResultCard,
  StudioResultCard,
  CardSkeletons,
  InlineError,
} from '../components/search/ResultCards'
import useSearchStore from '../features/search/searchStore'
import useSearchResults, { SECTION_KEYS } from '../features/search/services/useSearchResults'
import {
  ANIME_GENRES,
  SEARCH_TYPES,
  SORT_OPTIONS,
  getPopularPicks,
  getTrendingSearches,
  logSearch,
} from '../features/search/services/searchService'

const GRID_ANIME = 'grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6'

const SECTIONS = {
  anime: {
    title: 'Anime',
    icon: Tv,
    grid: GRID_ANIME,
    aspect: 'aspect-[3/4.2]',
    render: (item) => <AnimeResultCard key={item.id} anime={item} />,
  },
  shorts: {
    title: 'Shorts',
    icon: Clapperboard,
    grid: GRID_ANIME,
    aspect: 'aspect-[9/16]',
    render: (item) => <ShortResultCard key={item.id} short={item} />,
  },
  creators: {
    title: 'Creators',
    icon: Users,
    grid: 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6',
    aspect: 'h-48',
    render: (item) => <CreatorResultCard key={item.id} creator={item} />,
  },
  characters: {
    title: 'Characters',
    icon: UserRound,
    grid: GRID_ANIME,
    aspect: 'aspect-[3/4]',
    render: (item) => <CharacterResultCard key={item.id} character={item} />,
  },
  studios: {
    title: 'Studios',
    icon: Building2,
    grid: 'grid gap-4 sm:grid-cols-2 lg:grid-cols-4',
    aspect: 'h-40',
    render: (item) => <StudioResultCard key={item.id} studio={item} />,
  },
}

function getSortChoices(type, genre) {
  if (type === 'characters' || type === 'studios') return []
  if (type === 'anime' || genre) return SORT_OPTIONS

  return SORT_OPTIONS.filter((option) => option.id !== 'rating')
}

export default function Search() {
  const [params, setParams] = useSearchParams()

  const q = (params.get('q') || '').trim().slice(0, 100)
  const rawType = params.get('type')
  const rawSort = params.get('sort')
  const rawGenre = params.get('genre')

  const type = SEARCH_TYPES.some((item) => item.id === rawType) ? rawType : 'all'
  const sort = SORT_OPTIONS.some((item) => item.id === rawSort) ? rawSort : 'relevance'
  const genre = ANIME_GENRES.includes(rawGenre) ? rawGenre : ''

  const { sections, activeKeys, hasQuery, loadMore, retry } = useSearchResults({
    q,
    type: genre ? 'anime' : type,
    genre,
    sort,
  })

  const recent = useSearchStore((state) => state.recentSearches)
  const addRecent = useSearchStore((state) => state.addRecentSearch)
  const removeRecent = useSearchStore((state) => state.removeRecentSearch)
  const clearRecent = useSearchStore((state) => state.clearRecentSearches)

  const [trending, setTrending] = useState({ status: 'idle', items: [], source: 'searches' })
  const [popular, setPopular] = useState({ status: 'idle', items: [] })

  const updateParams = useCallback(
    (changes, { replace = false } = {}) => {
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous)

          Object.entries(changes).forEach(([key, value]) => {
            if (value) next.set(key, value)
            else next.delete(key)
          })

          if (next.get('type') === 'all') next.delete('type')
          if (next.get('sort') === 'relevance') next.delete('sort')

          return next
        },
        { replace },
      )
    },
    [setParams],
  )

  const handleLiveChange = useCallback(
    (value) => {
      const next = value.trim()

      if (next === q) return

      updateParams({ q: next }, { replace: true })
    },
    [q, updateParams],
  )

  const handleSubmit = useCallback(
    (value) => {
      if (value.trim() !== q) updateParams({ q: value.trim() })
    },
    [q, updateParams],
  )

  const runSearch = (label) => {
    addRecent(label)
    logSearch(label)
    updateParams({ q: label, type: '', genre: '' })
  }

  const changeType = (nextType) => {
    updateParams({ type: nextType, genre: nextType === 'anime' ? genre : '' })
  }

  const changeGenre = (nextGenre) => {
    updateParams({ genre: nextGenre, type: nextGenre ? 'anime' : type })
  }

  // Landing data: trending searches and popular anime (only when nothing is searched).
  useEffect(() => {
    if (hasQuery) return undefined

    const controller = new AbortController()

    setTrending((previous) => ({ ...previous, status: 'loading' }))
    setPopular((previous) => ({ ...previous, status: 'loading' }))

    getTrendingSearches(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setTrending({ status: 'success', ...result })
      })
      .catch(() => {
        if (!controller.signal.aborted) setTrending({ status: 'error', items: [], source: 'searches' })
      })

    getPopularPicks(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setPopular({ status: 'success', items })
      })
      .catch(() => {
        if (!controller.signal.aborted) setPopular({ status: 'error', items: [] })
      })

    return () => controller.abort()
  }, [hasQuery])

  useEffect(() => {
    const previous = document.title
    document.title = q ? `${q} – Search | Anime Vault` : 'Search | Anime Vault'

    return () => {
      document.title = previous
    }
  }, [q])

  const visibleKeys = useMemo(
    () =>
      SECTION_KEYS.filter((key) => {
        if (!activeKeys.includes(key)) return false

        const section = sections[key]

        if (activeKeys.length === 1) return true

        return (
          section.status === 'loading' ||
          section.status === 'error' ||
          section.items.length > 0
        )
      }),
    [activeKeys, sections],
  )

  const allSettled =
    activeKeys.length > 0 &&
    activeKeys.every((key) => ['success', 'error'].includes(sections[key].status))

  const totalItems = activeKeys.reduce((sum, key) => sum + sections[key].items.length, 0)
  const anyError = activeKeys.some((key) => sections[key].status === 'error')
  const noResults = allSettled && totalItems === 0 && !anyError

  const sortChoices = getSortChoices(genre ? 'anime' : type, genre)
  const activeType = genre ? 'anime' : type

  const summary = !hasQuery
    ? ''
    : noResults
      ? `No results for ${q || genre}`
      : allSettled
        ? `${totalItems} results shown${q ? ` for ${q}` : ''}`
        : 'Searching'

  return (
    <main className="sx-scope mx-auto min-h-screen max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <SearchStyles />

      <header className="mb-6">
        <h1 className="sx-text mb-4 text-2xl font-black tracking-tight sm:text-3xl">Search</h1>

        <SearchBox
          variant="page"
          initialValue={q}
          autoFocus={!q}
          onSubmit={handleSubmit}
          onLiveChange={handleLiveChange}
        />
      </header>

      {/* Filters */}
      <section aria-label="Search filters" className="mb-8 space-y-3">
        <div className="sx-scroll-row" role="group" aria-label="Content type">
          {SEARCH_TYPES.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={activeType === item.id}
              onClick={() => changeType(item.id)}
              className={`sx-chip ${activeType === item.id ? 'is-active' : ''}`}
            >
              {item.label}
              {activeType === item.id &&
                item.id !== 'all' &&
                sections[item.id]?.status === 'success' &&
                sections[item.id].total > 0 && (
                  <span aria-hidden="true">· {sections[item.id].total.toLocaleString()}</span>
                )}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="search-genre">Genre</label>
          <select
            id="search-genre"
            value={genre}
            onChange={(event) => changeGenre(event.target.value)}
            className="sx-select"
          >
            <option value="">All genres</option>
            {ANIME_GENRES.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>

          {sortChoices.length > 0 && (
            <>
              <label className="sr-only" htmlFor="search-sort">Sort by</label>
              <select
                id="search-sort"
                value={sortChoices.some((option) => option.id === sort) ? sort : 'relevance'}
                onChange={(event) => updateParams({ sort: event.target.value })}
                className="sx-select"
              >
                {sortChoices.map((option) => (
                  <option key={option.id} value={option.id}>{option.label}</option>
                ))}
              </select>
            </>
          )}

          {(genre || sort !== 'relevance' || type !== 'all') && (
            <button
              type="button"
              onClick={() => updateParams({ genre: '', sort: '', type: '' })}
              className="sx-link-btn inline-flex items-center gap-1 px-2"
            >
              <X size={13} aria-hidden="true" /> Reset filters
            </button>
          )}
        </div>
      </section>

      <p className="sr-only" role="status" aria-live="polite">{summary}</p>

      {/* Landing: nothing searched yet */}
      {!hasQuery && (
        <div className="space-y-10">
          {recent.length > 0 && (
            <section aria-labelledby="recent-heading" className="sx-rise">
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2 id="recent-heading" className="sx-text flex items-center gap-2 text-lg font-black">
                  <Clock size={18} className="sx-accent" aria-hidden="true" /> Recent searches
                </h2>
                <button type="button" onClick={clearRecent} className="sx-link-btn">
                  Clear history
                </button>
              </div>

              <ul className="flex flex-wrap gap-2">
                {recent.map((label) => (
                  <li key={label} className="flex items-center">
                    <button type="button" onClick={() => runSearch(label)} className="sx-chip rounded-r-none">
                      {label}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecent(label)}
                      aria-label={`Remove ${label} from search history`}
                      className="sx-chip rounded-l-none border-l-0 px-2"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {trending.items.length > 0 && (
            <section aria-labelledby="trending-heading" className="sx-rise">
              <h2 id="trending-heading" className="sx-text mb-3 flex items-center gap-2 text-lg font-black">
                <TrendingUp size={18} className="sx-accent" aria-hidden="true" />
                {trending.source === 'anime' ? 'Trending anime' : 'Trending searches'}
              </h2>

              <ul className="flex flex-wrap gap-2">
                {trending.items.map((item) => (
                  <li key={item.label}>
                    {item.href ? (
                      <Link to={item.href} className="sx-chip">{item.label}</Link>
                    ) : (
                      <button type="button" onClick={() => runSearch(item.label)} className="sx-chip">
                        {item.label}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby="popular-heading" className="sx-rise">
            <h2 id="popular-heading" className="sx-text mb-4 text-lg font-black">
              Popular anime right now
            </h2>

            {popular.status === 'error' ? (
              <InlineError message="Popular anime could not be loaded." />
            ) : (
              <div className={GRID_ANIME}>
                {popular.status === 'success' ? (
                  popular.items.map((anime) => <AnimeResultCard key={anime.id} anime={anime} />)
                ) : (
                  <CardSkeletons count={6} />
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Results */}
      {hasQuery && (
        <div className="space-y-12">
          {visibleKeys.map((key) => {
            const meta = SECTIONS[key]
            const section = sections[key]
            const Icon = meta.icon
            const single = activeKeys.length === 1
            const loading = section.status === 'loading'

            return (
              <section key={key} aria-labelledby={`section-${key}`} className="sx-rise">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 id={`section-${key}`} className="sx-text flex items-center gap-2 text-xl font-black">
                    <Icon size={19} className="sx-accent" aria-hidden="true" />
                    {meta.title}
                    {section.status === 'success' && section.total > 0 && (
                      <span className="sx-muted text-sm font-semibold">
                        {section.total.toLocaleString()}
                      </span>
                    )}
                  </h2>

                  {!single && section.status === 'success' && section.hasMore && (
                    <button
                      type="button"
                      onClick={() => changeType(key)}
                      className="sx-btn sx-btn-secondary group rounded-xl px-4 py-2 text-xs font-bold"
                    >
                      See all {meta.title.toLowerCase()}
                      <ArrowRight size={14} className="transition group-hover:translate-x-1" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {section.status === 'error' ? (
                  <InlineError message={section.error} onRetry={() => retry(key)} />
                ) : (
                  <>
                    <div className={meta.grid} aria-busy={loading}>
                      {loading ? (
                        <CardSkeletons count={single ? 12 : 6} aspect={meta.aspect} />
                      ) : (
                        section.items.map(meta.render)
                      )}
                    </div>

                    {single && section.hasMore && (
                      <div className="mt-8 flex justify-center">
                        <button
                          type="button"
                          onClick={() => loadMore(key)}
                          disabled={section.status === 'loadingMore'}
                          className="sx-btn sx-btn-primary rounded-xl px-6 py-3 text-sm font-bold"
                        >
                          {section.status === 'loadingMore' ? (
                            <>
                              <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
                              Loading…
                            </>
                          ) : (
                            'Load more'
                          )}
                        </button>
                      </div>
                    )}

                    {single && section.status === 'success' && section.items.length === 0 && (
                      <p className="sx-muted py-8 text-center text-sm">
                        No {meta.title.toLowerCase()} matched your search.
                      </p>
                    )}
                  </>
                )}
              </section>
            )
          })}

          {noResults && (
            <div className="sx-card sx-rise mx-auto max-w-xl px-6 py-12 text-center">
              <SearchX size={34} className="sx-accent mx-auto mb-4" aria-hidden="true" />
              <h2 className="text-lg font-black">
                No results for “{q || genre}”
              </h2>
              <ul className="sx-muted mx-auto mt-3 max-w-sm space-y-1 text-left text-sm">
                <li>• Check the spelling or try a shorter search.</li>
                <li>• Try the original or English title.</li>
                <li>• Remove filters to widen the results.</li>
              </ul>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {(genre || type !== 'all') && (
                  <button
                    type="button"
                    onClick={() => updateParams({ genre: '', type: '', sort: '' })}
                    className="sx-btn sx-btn-secondary rounded-xl px-5 py-2.5 text-xs font-bold"
                  >
                    Reset filters
                  </button>
                )}

                <Link to="/explore" className="sx-btn sx-btn-primary rounded-xl px-5 py-2.5 text-xs font-bold">
                  Browse Explore
                </Link>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  )
}