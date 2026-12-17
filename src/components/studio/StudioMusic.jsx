
import { useMemo, useState } from 'react'
import {
  Music2,
  Search,
  Plus,
  Play,
  Eye,
  Heart,
  MoreVertical,
  RefreshCw,
  Disc3,
  Clock3,
  Upload,
  AudioLines,
} from 'lucide-react'
import { Link } from 'react-router-dom'

export default function StudioMusic({
  tracks = [],
  loading = false,
  onRefresh,
  onEdit,
  onDelete,
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [menuId, setMenuId] = useState(null)

  const filteredTracks = useMemo(() => {
    return tracks.filter((track) => {
      const title = track.title || track.name || ''
      const artist = track.artist || track.artist_name || ''

      const matchesSearch =
        title.toLowerCase().includes(search.toLowerCase()) ||
        artist.toLowerCase().includes(search.toLowerCase())

      const status = track.status || (track.is_published ? 'published' : 'draft')

      const matchesFilter =
        filter === 'all' ||
        status.toLowerCase() === filter

      return matchesSearch && matchesFilter
    })
  }, [tracks, search, filter])

  const totalViews = tracks.reduce(
    (sum, track) => sum + Number(track.views || 0),
    0
  )

  const totalLikes = tracks.reduce(
    (sum, track) => sum + Number(track.likes || 0),
    0
  )

  const publishedCount = tracks.filter(
    (track) =>
      (track.status || (track.is_published ? 'published' : 'draft')) ===
      'published'
  ).length

  return (
    <div className="space-y-8 text-white">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-orange-400">
            <Music2 size={20} />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">
              Creator Studio
            </span>
          </div>

          <h1 className="text-3xl font-black sm:text-4xl">
            Music Studio
          </h1>

          <p className="mt-2 text-sm text-white/50">
            Manage your music, releases, and creator audio.
          </p>
        </div>

        <Link
          to="/upload"
          className="flex items-center justify-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black transition hover:bg-orange-400"
        >
          <Plus size={18} />
          Upload Music
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Disc3 size={20} />}
          label="Total Tracks"
          value={tracks.length}
        />

        <StatCard
          icon={<Eye size={20} />}
          label="Total Plays"
          value={totalViews.toLocaleString()}
        />

        <StatCard
          icon={<Heart size={20} />}
          label="Total Likes"
          value={totalLikes.toLocaleString()}
        />
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tracks or artists..."
              className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-orange-500/60"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {['all', 'published', 'draft', 'private'].map((item) => (
              <button
                key={item}
                onClick={() => setFilter(item)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
                  filter === item
                    ? 'bg-orange-500 text-black'
                    : 'bg-white/5 text-white/60 hover:bg-white/10'
                }`}
              >
                {item}
              </button>
            ))}

            {onRefresh && (
              <button
                onClick={onRefresh}
                className="rounded-lg bg-white/5 p-3 text-white/60 transition hover:bg-white/10 hover:text-white"
                title="Refresh tracks"
              >
                <RefreshCw size={17} />
              </button>
            )}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <RefreshCw className="animate-spin text-orange-400" size={30} />
        </div>
      ) : filteredTracks.length === 0 ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
          <div className="mb-5 rounded-2xl bg-orange-500/10 p-5 text-orange-400">
            <AudioLines size={38} />
          </div>

          <h2 className="text-xl font-bold">
            {search || filter !== 'all'
              ? 'No matching tracks'
              : 'Your music collection starts here'}
          </h2>

          <p className="mt-2 max-w-md text-sm text-white/45">
            Upload music to manage your releases, track performance,
            and organize your creator audio.
          </p>

          <Link
            to="/upload"
            className="mt-6 flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 font-bold text-black transition hover:bg-orange-400"
          >
            <Upload size={18} />
            Upload your first track
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTracks.map((track) => {
            const status =
              track.status ||
              (track.is_published ? 'published' : 'draft')

            return (
              <div
                key={track.id}
                className="group flex flex-col gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-orange-500/30 sm:flex-row sm:items-center"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-orange-500/20 to-purple-500/20">
                  {track.cover_url || track.cover_image ? (
                    <img
                      src={track.cover_url || track.cover_image}
                      alt={track.title || 'Track cover'}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-orange-400">
                      <Music2 size={30} />
                    </div>
                  )}

                  <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                    <Play size={23} fill="currentColor" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-bold">
                    {track.title || track.name || 'Untitled Track'}
                  </h3>

                  <p className="mt-1 truncate text-sm text-white/45">
                    {track.artist || track.artist_name || 'Unknown Artist'}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-white/40">
                    <span className="flex items-center gap-1">
                      <Eye size={13} />
                      {Number(track.views || 0).toLocaleString()}
                    </span>

                    <span className="flex items-center gap-1">
                      <Heart size={13} />
                      {Number(track.likes || 0).toLocaleString()}
                    </span>

                    {track.duration && (
                      <span className="flex items-center gap-1">
                        <Clock3 size={13} />
                        {track.duration}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:justify-end">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${
                      status === 'published'
                        ? 'bg-green-500/10 text-green-400'
                        : status === 'private'
                          ? 'bg-purple-500/10 text-purple-400'
                          : 'bg-yellow-500/10 text-yellow-400'
                    }`}
                  >
                    {status}
                  </span>

                  <div className="relative">
                    <button
                      onClick={() =>
                        setMenuId(menuId === track.id ? null : track.id)
                      }
                      className="rounded-lg p-2 text-white/50 transition hover:bg-white/10 hover:text-white"
                      aria-label="Track options"
                    >
                      <MoreVertical size={19} />
                    </button>

                    {menuId === track.id && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-40 overflow-hidden rounded-xl border border-white/10 bg-[#171717] shadow-xl">
                        {onEdit && (
                          <button
                            onClick={() => {
                              setMenuId(null)
                              onEdit(track)
                            }}
                            className="w-full px-4 py-3 text-left text-sm hover:bg-white/5"
                          >
                            Edit track
                          </button>
                        )}

                        {onDelete && (
                          <button
                            onClick={() => {
                              setMenuId(null)
                              onDelete(track)
                            }}
                            className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-white/5"
                          >
                            Delete track
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-orange-500/10 to-transparent p-5">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
            <AudioLines size={24} />
          </div>

          <div>
            <h3 className="font-bold">Your music, your universe</h3>
            <p className="mt-1 text-sm leading-relaxed text-white/50">
              Publish original music, anime-inspired tracks, soundtracks,
              and creator audio. Make sure you have permission to upload
              and distribute music you didn't create.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="mb-4 flex items-center justify-between">
        <span className="text-sm text-white/45">{label}</span>
        <span className="text-orange-400">{icon}</span>
      </div>

      <p className="text-3xl font-black">{value}</p>
    </div>
  )
}
