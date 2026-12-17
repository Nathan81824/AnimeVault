
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Video,
  Search,
  Upload,
  Play,
  Eye,
  MoreVertical,
  Filter,
  RefreshCw,
  Film,
} from 'lucide-react'

export default function StudioVideos({
  videos = [],
  loading = false,
  onRefresh,
  onEdit,
  onDelete,
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')

  const filteredVideos = useMemo(() => {
    return videos.filter((video) => {
      const title = video.title || ''
      const status = video.status || 'published'

      const matchesSearch = title
        .toLowerCase()
        .includes(search.toLowerCase())

      const matchesFilter =
        filter === 'all' || status === filter

      return matchesSearch && matchesFilter
    })
  }, [videos, search, filter])

  return (
    <div className="mx-auto max-w-[1250px] space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">
            Your Videos
          </h2>
          <p className="mt-2 text-sm text-white/45">
            Manage, organize and update your uploaded videos.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="rounded-xl border border-white/10 p-3 text-white/60 hover:bg-white/5 disabled:opacity-40"
            title="Refresh videos"
          >
            <RefreshCw
              size={18}
              className={loading ? 'animate-spin' : ''}
            />
          </button>

          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-sm font-bold text-black hover:bg-orange-400"
          >
            <Upload size={17} />
            Upload video
          </Link>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat
          label="Total videos"
          value={videos.length}
          icon={Video}
        />
        <Stat
          label="Published"
          value={videos.filter((v) => v.status === 'published').length}
          icon={Play}
        />
        <Stat
          label="Total views"
          value={videos.reduce(
            (total, video) => total + Number(video.views || 0),
            0
          ).toLocaleString()}
          icon={Eye}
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
            placeholder="Search your videos..."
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
            <option value="all">All videos</option>
            <option value="published">Published</option>
            <option value="draft">Drafts</option>
            <option value="private">Private</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[250px] items-center justify-center text-white/40">
          <RefreshCw className="mr-3 animate-spin" size={20} />
          Loading videos...
        </div>
      ) : filteredVideos.length === 0 ? (
        <div className="flex min-h-[320px] flex-col items-center justify-center rounded-3xl border border-dashed border-white/10 bg-[#121212] px-6 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10">
            <Film size={28} className="text-orange-400" />
          </div>

          <h3 className="mt-5 text-lg font-semibold text-white">
            {search
              ? 'No matching videos'
              : 'Your video library is empty'}
          </h3>

          <p className="mt-2 max-w-md text-sm leading-6 text-white/45">
            {search
              ? 'Try another search term.'
              : 'Upload your first video to start building your creator library.'}
          </p>

          {!search && (
            <Link
              to="/upload"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black hover:bg-orange-400"
            >
              <Upload size={17} />
              Upload your first video
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#151515]">
          <div className="hidden grid-cols-[minmax(0,2fr)_120px_100px_100px] gap-4 border-b border-white/10 px-5 py-4 text-xs font-semibold uppercase tracking-wider text-white/35 md:grid">
            <span>Video</span>
            <span>Status</span>
            <span>Views</span>
            <span>Actions</span>
          </div>

          <div className="divide-y divide-white/5">
            {filteredVideos.map((video) => (
              <div
                key={video.id}
                className="grid gap-4 px-5 py-5 md:grid-cols-[minmax(0,2fr)_120px_100px_100px] md:items-center"
              >
                <div className="flex min-w-0 gap-4">
                  <div className="flex h-20 w-32 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-black">
                    {video.thumbnail_url ? (
                      <img
                        src={video.thumbnail_url}
                        alt={video.title || 'Video thumbnail'}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Video size={24} className="text-white/25" />
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-white">
                      {video.title || 'Untitled video'}
                    </h3>

                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/40">
                      {video.description || 'No description added.'}
                    </p>

                    <p className="mt-2 text-xs text-white/30">
                      {video.created_at
                        ? new Date(video.created_at).toLocaleDateString()
                        : 'Date unavailable'}
                    </p>
                  </div>
                </div>

                <div>
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                      video.status === 'published'
                        ? 'bg-green-500/10 text-green-400'
                        : video.status === 'private'
                        ? 'bg-blue-500/10 text-blue-400'
                        : 'bg-yellow-500/10 text-yellow-400'
                    }`}
                  >
                    {video.status || 'Draft'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm text-white/55">
                  <Eye size={16} />
                  {Number(video.views || 0).toLocaleString()}
                </div>

                <div className="flex items-center gap-2">
                  {onEdit && (
                    <button
                      onClick={() => onEdit(video)}
                      className="rounded-lg border border-white/10 px-3 py-2 text-xs text-white/60 hover:bg-white/5"
                    >
                      Edit
                    </button>
                  )}

                  {onDelete && (
                    <button
                      onClick={() => onDelete(video)}
                      className="rounded-lg border border-red-500/20 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, icon: Icon }) {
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
