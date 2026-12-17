
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Search,
  Bookmark,
  BookMarked,
  CheckCircle2,
  PauseCircle,
  XCircle,
  RefreshCw,
  Trash2,
  AlertCircle,
} from 'lucide-react'

import useMangaStore from '../features/manga/mangaStore'
import MangaStatusSelector from '../components/manga/MangaStatusSelector'

const FILTERS = [
  { value: 'ALL', label: 'All Manga', icon: BookOpen },
  { value: 'PLANNING', label: 'Plan to Read', icon: Bookmark },
  { value: 'CURRENT', label: 'Reading', icon: BookMarked },
  { value: 'COMPLETED', label: 'Completed', icon: CheckCircle2 },
  { value: 'PAUSED', label: 'On Hold', icon: PauseCircle },
  { value: 'DROPPED', label: 'Dropped', icon: XCircle },
]

const normalizeStatus = (status) => {
  const value = String(status || 'PLANNING').toUpperCase()

  if (value === 'READING') return 'CURRENT'
  if (value === 'ON_HOLD') return 'PAUSED'
  if (value === 'PLAN_TO_READ') return 'PLANNING'

  return value
}

const getEntryTitle = (entry) =>
  entry?.manga_title ||
  entry?.title ||
  entry?.manga?.title ||
  'Untitled Manga'

const getEntryImage = (entry) =>
  entry?.manga_image ||
  entry?.cover_image ||
  entry?.coverImage ||
  entry?.manga?.cover_image ||
  entry?.manga?.coverImage ||
  null

const getEntryId = (entry) =>
  entry?.manga_id ||
  entry?.mangaId ||
  entry?.manga?.id

export default function MyManga() {
  const {
    mangaLibrary,
    loading,
    error,
    fetchMangaLibrary,
    updateMangaLibrary,
    removeFromMangaLibrary,
  } = useMangaStore()

  const [activeFilter, setActiveFilter] = useState('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [actionError, setActionError] = useState('')
  const [removingId, setRemovingId] = useState(null)

  const library = Array.isArray(mangaLibrary) ? mangaLibrary : []
  const isLibraryLoading =
    typeof loading === 'boolean' ? loading : Boolean(loading?.library)
  const isActionLoading =
    typeof loading === 'object' && Boolean(loading?.action)

  const refreshLibrary = useCallback(async () => {
    setActionError('')

    try {
      await fetchMangaLibrary()
    } catch (err) {
      setActionError(err?.message || 'Unable to load your manga library.')
    }
  }, [fetchMangaLibrary])

  useEffect(() => {
    refreshLibrary()
  }, [refreshLibrary])

  const counts = useMemo(() => {
    const result = {
      ALL: library.length,
      PLANNING: 0,
      CURRENT: 0,
      COMPLETED: 0,
      PAUSED: 0,
      DROPPED: 0,
    }

    library.forEach((entry) => {
      const status = normalizeStatus(entry.status)

      if (Object.prototype.hasOwnProperty.call(result, status)) {
        result[status] += 1
      }
    })

    return result
  }, [library])

  const filteredManga = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return library.filter((entry) => {
      const status = normalizeStatus(entry.status)
      const title = getEntryTitle(entry).toLowerCase()

      const matchesStatus =
        activeFilter === 'ALL' || status === activeFilter

      const matchesSearch =
        !query || title.includes(query)

      return matchesStatus && matchesSearch
    })
  }, [library, activeFilter, searchQuery])

  const handleStatusChange = async (entry, status) => {
    setActionError('')

    try {
      if (!entry?.id) {
        throw new Error('Library entry ID is missing.')
      }

      await updateMangaLibrary(entry.id, {
        status: normalizeStatus(status),
      })
    } catch (err) {
      setActionError(err?.message || 'Could not update manga status.')
    }
  }

  const handleRemove = async (entry) => {
    const entryId = entry?.id
    const mangaId = getEntryId(entry)
    const title = getEntryTitle(entry)

    if (!entryId && !mangaId) {
      setActionError('Could not identify this manga library entry.')
      return
    }

    const confirmed = window.confirm(
      `Remove "${title}" from your manga library?`
    )

    if (!confirmed) return

    setActionError('')
    setRemovingId(entryId || mangaId)

    try {
      await removeFromMangaLibrary(entryId || mangaId)
    } catch (err) {
      setActionError(err?.message || 'Could not remove manga.')
    } finally {
      setRemovingId(null)
    }
  }

  const displayError =
    actionError ||
    (typeof error === 'string' ? error : error?.message || '')

  return (
    <main className="min-h-screen bg-[#090909] text-white">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <section className="mb-10 rounded-3xl border border-white/10 bg-gradient-to-br from-orange-500/15 via-[#151515] to-black p-6 sm:p-10">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 text-sm font-bold text-orange-400">
                <BookOpen size={17} />
                YOUR COLLECTION
              </div>

              <h1 className="text-3xl font-black sm:text-5xl">
                My Manga
              </h1>

              <p className="mt-3 max-w-xl text-sm text-gray-400">
                Keep track of the manga you're reading and the
                stories you want to explore.
              </p>
            </div>

            <Link
              to="/manga"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black transition hover:bg-orange-400"
            >
              <Search size={18} />
              Discover Manga
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {FILTERS.map((filter) => {
              const Icon = filter.icon

              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setActiveFilter(filter.value)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    activeFilter === filter.value
                      ? 'border-orange-500/40 bg-orange-500/10'
                      : 'border-white/10 bg-black/20 hover:border-white/20'
                  }`}
                >
                  <Icon size={18} className="text-orange-400" />

                  <p className="mt-3 text-2xl font-black">
                    {counts[filter.value] ?? 0}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    {filter.label}
                  </p>
                </button>
              )
            })}
          </div>
        </section>

        <div className="relative mb-6">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
          />

          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search your collection..."
            aria-label="Search your manga collection"
            className="w-full rounded-2xl border border-white/10 bg-[#141414] py-4 pl-12 pr-4 text-sm outline-none transition placeholder:text-gray-500 focus:border-orange-500/50"
          />
        </div>

        <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
          {FILTERS.map((filter) => {
            const Icon = filter.icon
            const active = activeFilter === filter.value

            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => setActiveFilter(filter.value)}
                className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition ${
                  active
                    ? 'border-orange-500 bg-orange-500 text-black'
                    : 'border-white/10 bg-[#141414] text-gray-400 hover:text-white'
                }`}
              >
                <Icon size={16} />
                {filter.label}
                <span className={active ? 'text-black/60' : 'text-gray-600'}>
                  {counts[filter.value] ?? 0}
                </span>
              </button>
            )
          })}
        </div>

        <div className="mb-6 flex items-center justify-between gap-4">
          <h2 className="text-xl font-bold">
            {FILTERS.find((filter) => filter.value === activeFilter)?.label}
          </h2>

          <button
            type="button"
            onClick={refreshLibrary}
            disabled={isLibraryLoading}
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141414] px-4 py-2.5 text-sm text-gray-400 hover:text-white disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={isLibraryLoading ? 'animate-spin' : ''}
            />
            Refresh
          </button>
        </div>

        {displayError && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-400">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <span>{displayError}</span>
          </div>
        )}

        {isLibraryLoading && library.length === 0 ? (
          <div className="flex min-h-60 items-center justify-center">
            <RefreshCw className="animate-spin text-orange-500" size={32} />
          </div>
        ) : filteredManga.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
            {filteredManga.map((entry) => {
              const mangaId = getEntryId(entry)
              const title = getEntryTitle(entry)
              const image = getEntryImage(entry)
              const currentChapter = Number(entry.current_chapter || 0)
              const totalChapters =
                entry.total_chapters || entry.chapters || null
              const busy =
                isActionLoading ||
                removingId === entry.id ||
                removingId === mangaId

              return (
                <article
                  key={entry.id || mangaId}
                  className="group overflow-hidden rounded-2xl border border-white/10 bg-[#141414] transition hover:border-orange-500/30"
                >
                  <Link to={`/manga/${mangaId}`}>
                    <div className="relative aspect-[3/4] overflow-hidden bg-[#202020]">
                      {image ? (
                        <img
                          src={image}
                          alt={title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-gray-600">
                          <BookOpen size={42} />
                        </div>
                      )}

                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3">
                        <p className="line-clamp-2 text-sm font-bold">
                          {title}
                        </p>
                      </div>
                    </div>
                  </Link>

                  <div className="space-y-3 p-3">
                    <MangaStatusSelector
                      status={normalizeStatus(entry.status)}
                      onChange={(status) =>
                        handleStatusChange(entry, status)
                      }
                      disabled={busy}
                    />

                    <div className="text-xs text-gray-500">
                      Chapter {currentChapter}
                      {totalChapters ? ` / ${totalChapters}` : ''}
                    </div>

                    <Link
                      to={`/manga/${mangaId}/read/${Math.max(
                        1,
                        currentChapter || 1
                      )}`}
                      className="block rounded-lg bg-orange-500/10 px-3 py-2 text-center text-xs font-bold text-orange-400 transition hover:bg-orange-500/20"
                    >
                      Continue Reading
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleRemove(entry)}
                      disabled={busy}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs text-gray-500 transition hover:border-red-500/30 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {removingId === (entry.id || mangaId) ? (
                        <RefreshCw size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                      Remove from Library
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        ) : (
          <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-white/10 bg-[#121212] px-6 text-center">
            <BookOpen size={48} className="mb-5 text-gray-600" />

            <h3 className="text-xl font-bold">
              {searchQuery
                ? 'No matching manga'
                : activeFilter === 'ALL'
                  ? 'Your collection is empty'
                  : 'Nothing in this category yet'}
            </h3>

            <p className="mt-2 max-w-md text-sm text-gray-500">
              {searchQuery
                ? 'Try another title or clear your search.'
                : 'Add manga from Explore to start building your personal reading collection.'}
            </p>

            <Link
              to="/manga"
              className="mt-6 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black hover:bg-orange-400"
            >
              Explore Manga
            </Link>
          </div>
        )}
      </div>
    </main>
  )
}
