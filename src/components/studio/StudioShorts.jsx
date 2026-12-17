
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Clapperboard,
  Search,
  Upload,
  Eye,
  Heart,
  RefreshCw,
  Filter,
  Play,
  Film,
  ExternalLink,
} from 'lucide-react'

export default function StudioShorts({
  shorts = [],
  loading = false,
  onRefresh,
  onEdit,
  onDelete,
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const filteredShorts = useMemo(() => {
    return shorts.filter((short) => {
      const title = short.title || ''
      const status = short.status || 'published'

      const matchesSearch = title
        .toLowerCase()
        .includes(search.toLowerCase())

      const matchesFilter =
        filter === 'all' || status === filter

      return matchesSearch && matchesFilter
    })
  }, [shorts, search, filter])

  const totalViews = shorts.reduce(
    (total, short) => total + Number(short.views || 0),
    0
  )

  const totalLikes = shorts.reduce(
    (total, short) => total + Number(short.likes || 0),
    0
  )

  const publishedCount = shorts.filter(
    (short) => short.status === 'published'
  ).length

  return (
    <div className="mx-auto max-w-[1250px] space-y-7">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Your Shorts
          </h2>
          <p className="mt-2 text-sm text-white/45">
            Manage your vertical videos and track their performance.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Refresh Shorts"
            className="rounded-xl border border-white/10 p-3 text-white/60 transition hover:bg-white/5 disabled:opacity-40"
          >
            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
          >
            <Upload size={17} />
            Create Short
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={Clapperboard}
          label="Total Shorts"
          value={shorts.length}
        />

        <StatCard
          icon={Play}
          label="Published"
          value={publishedCount}
        />

        <StatCard
          icon={Eye}
          label="Total views"
          value={totalViews.toLocaleString()}
        />

        <StatCard
          icon={Heart}
          label="Total likes"
          value={totalLikes.toLocaleString()}
        />
      </div>

      {/* Search and filter */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-4 top-1/2 -translate-y-1/2 text-white/35"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search your Shorts..."
            className="w-full rounded-xl border border-white/10 bg-[#151515] py-3 pl-11 pr-4 text-sm text-white outline-none placeholder:text-white/30 focus:border-orange-500/50"
          />
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-[#151515] px-3">
          <Filter size={16} className="text-white/40" />

          <select
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            className="bg-transparent py-3 text-sm text-white outline-none"
          >
            <option value="all">All Shorts</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="private">Private</option>
          </select>
        </div>
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex min-h-[220px] items-center justify-center text-white/40">
          <RefreshCw size={20} className="mr-3 animate-spin" />
          Loading your Shorts...
        </div>
      )}

      {/* Empty state */}
      {!loading && filteredShorts.length === 0 && (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-[#121212] px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
            <Film size={28} className="text-orange-400" />
          </div>

          <h3 className="mt-5 text-lg font-semibold text-white">
            {search
              ? 'No matching Shorts'
              : 'Your Shorts library is empty'}
          </h3>

          <p className="mt-2 max-w-md text-sm leading-6 text-white/45">
            {search
              ? 'Try searching with a different title.'
              : 'Create your first Short and share your creativity with the AnimeVault community.'}
          </p>

          {!search && (
            <Link
              to="/upload"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              <Upload size={17} />
              Create your first Short
            </Link>
          )}
        </div>
      )}

      {/* Shorts grid */}
      {!loading && filteredShorts.length > 0 && (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredShorts.map((short) => (
            <article
              key={short.id}
              className="group overflow-hidden rounded-2xl border border-white/10 bg-[#151515] transition hover:border-orange-500/30"
            >
              <div className="relative aspect-[9/14] overflow-hidden bg-black">
                {short.thumbnail_url || short.thumbnail ? (
                  <img
                    src={short.thumbnail_url || short.thumbnail}
                    alt={short.title || 'Short thumbnail'}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <Clapperboard
                      size={40}
                      className="text-white/20"
                    />
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20" />

                <div className="absolute left-3 top-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      short.status === 'published'
                        ? 'bg-green-500/15 text-green-400'
                        : short.status === 'private'
                        ? 'bg-blue-500/15 text-blue-400'
                        : 'bg-yellow-500/15 text-yellow-400'
                    }`}
                  >
                    {short.status || 'Draft'}
                  </span>
                </div>

                <div className="absolute bottom-3 left-3 right-3">
                  <h3 className="line-clamp-2 text-sm font-bold text-white">
                    {short.title || 'Untitled Short'}
                  </h3>

                  <div className="mt-3 flex items-center gap-4 text-xs text-white/65">
                    <span className="flex items-center gap-1">
                      <Eye size={14} />
                      {Number(short.views || 0).toLocaleString()}
                    </span>

                    <span className="flex items-center gap-1">
                      <Heart size={14} />
                      {Number(short.likes || 0).toLocaleString()}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 p-3">
                <Link
                  to={`/shorts/${short.id}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/65 transition hover:bg-white/5 hover:text-white"
                >
                  View Short
                  <ExternalLink size={14} />
                </Link>

                <div className="flex gap-2">
                  {onEdit && (
                    <button
                      type="button"
                      onClick={() => onEdit(short)}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60 hover:bg-white/5"
                    >
                      Edit
                    </button>
                  )}

                  {onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(short)}
                      className="rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  )}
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
