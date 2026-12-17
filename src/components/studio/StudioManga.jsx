
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  BookOpen,
  Plus,
  RefreshCw,
  Search,
  Eye,
  Edit3,
  Layers,
  BookMarked,
  AlertCircle,
} from 'lucide-react'

import creatorMangaService from '../../features/studio/services/creatorMangaService'

export default function StudioManga() {
  const [manga, setManga] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  useEffect(() => {
    loadManga()
  }, [])

  async function loadManga() {
    setLoading(true)
    setError('')

    try {
      const result = await creatorMangaService.listMyManga()
      setManga(Array.isArray(result) ? result : [])
    } catch (err) {
      console.error('Studio manga loading failed:', err)
      setError(err?.message || 'Could not load your manga.')
    } finally {
      setLoading(false)
    }
  }

  const filteredManga = manga.filter((item) => {
    const title = item.title || ''

    const matchesSearch = title
      .toLowerCase()
      .includes(search.toLowerCase())

    const matchesFilter =
      filter === 'all' || item.status === filter

    return matchesSearch && matchesFilter
  })

  const publishedCount = manga.filter(
    (item) => item.status === 'published'
  ).length

  const draftCount = manga.filter(
    (item) => item.status === 'draft'
  ).length

  return (
    <div className="mx-auto max-w-[1250px] space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Manga Studio
          </h2>
          <p className="mt-2 text-sm text-white/45">
            Create, organize and publish your original manga.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadManga}
            disabled={loading}
            className="rounded-xl border border-white/10 p-3 text-white/60 hover:bg-white/5 disabled:opacity-40"
            aria-label="Refresh manga"
          >
            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          <Link
            to="/my-manga"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black hover:bg-orange-400"
          >
            <Plus size={17} />
            Create Manga
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          icon={BookOpen}
          label="Total manga"
          value={manga.length}
        />

        <StatCard
          icon={Eye}
          label="Published"
          value={publishedCount}
        />

        <StatCard
          icon={Edit3}
          label="Drafts"
          value={draftCount}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your manga..."
            className="w-full rounded-xl border border-white/10 bg-[#151515] py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-white/30 focus:border-orange-500/50"
          />
        </div>

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
          className="rounded-xl border border-white/10 bg-[#151515] px-4 py-3 text-sm text-white outline-none"
        >
          <option value="all">All manga</option>
          <option value="published">Published</option>
          <option value="draft">Drafts</option>
          <option value="hiatus">On hiatus</option>
          <option value="completed">Completed</option>
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button
            onClick={loadManga}
            className="ml-auto font-semibold underline"
          >
            Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex min-h-[250px] items-center justify-center text-white/40">
          <RefreshCw size={20} className="mr-3 animate-spin" />
          Loading your manga...
        </div>
      ) : filteredManga.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-[#121212] px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
            <BookMarked size={28} className="text-orange-400" />
          </div>

          <h3 className="mt-5 text-lg font-semibold text-white">
            {search
              ? 'No manga found'
              : 'Your manga library is empty'}
          </h3>

          <p className="mt-2 max-w-md text-sm leading-6 text-white/45">
            {search
              ? 'Try a different search term.'
              : 'Start creating your own manga, upload pages, organize chapters and publish your story.'}
          </p>

          {!search && (
            <Link
              to="/my-manga"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              <Plus size={17} />
              Create your first manga
            </Link>
          )}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredManga.map((item) => (
            <article
              key={item.id}
              className="overflow-hidden rounded-2xl border border-white/10 bg-[#151515] transition hover:border-orange-500/30"
            >
              <div className="relative aspect-[3/4] overflow-hidden bg-black">
                {item.cover_url || item.cover_path ? (
                  <img
                    src={item.cover_url || item.cover_path}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <BookOpen
                      size={42}
                      className="text-white/20"
                    />
                  </div>
                )}

                <div className="absolute left-3 top-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      item.status === 'published'
                        ? 'bg-green-500/15 text-green-400'
                        : item.status === 'completed'
                        ? 'bg-blue-500/15 text-blue-400'
                        : 'bg-yellow-500/15 text-yellow-400'
                    }`}
                  >
                    {item.status || 'Draft'}
                  </span>
                </div>
              </div>

              <div className="p-4">
                <h3 className="truncate font-semibold text-white">
                  {item.title || 'Untitled Manga'}
                </h3>

                <p className="mt-2 line-clamp-2 text-sm leading-5 text-white/45">
                  {item.description || 'No description provided.'}
                </p>

                <div className="mt-4 flex items-center gap-2 text-xs text-white/35">
                  <Layers size={14} />
                  Original manga
                </div>

                <div className="mt-4 flex gap-2">
                  <Link
                    to="/my-manga"
                    className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-xs font-semibold text-white/65 hover:bg-white/5"
                  >
                    <Edit3 size={14} />
                    Manage
                  </Link>

                  <Link
                    to={`/manga/${item.id}`}
                    className="flex items-center justify-center rounded-xl bg-orange-500 px-3 py-2.5 text-black hover:bg-orange-400"
                    aria-label={`View ${item.title}`}
                  >
                    <Eye size={15} />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#151515] p-5">
      <div className="flex items-center justify-between text-sm text-white/45">
        {label}
        <Icon size={18} className="text-orange-400" />
      </div>

      <div className="mt-3 text-2xl font-bold text-white">
        {value}
      </div>
    </div>
  )
}
