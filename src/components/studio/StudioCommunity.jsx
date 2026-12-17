
import { useMemo, useState } from 'react'
import {
  Search,
  MessageCircle,
  Heart,
  MoreVertical,
  RefreshCw,
  Users,
  MessageSquare,
  Eye,
  Send,
} from 'lucide-react'

export default function StudioCommunity({
  posts = [],
  comments = [],
  loading = false,
  onRefresh,
  onReply,
  onDelete,
}) {
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [menuId, setMenuId] = useState(null)

  const filteredPosts = useMemo(() => {
    return posts.filter((post) => {
      const content = post.content || post.body || post.text || ''
      const matchesSearch = content
        .toLowerCase()
        .includes(search.toLowerCase())

      const status = post.status || 'published'
      const matchesFilter =
        filter === 'all' || status.toLowerCase() === filter

      return matchesSearch && matchesFilter
    })
  }, [posts, search, filter])

  const totalLikes = posts.reduce(
    (sum, post) => sum + Number(post.likes || 0),
    0
  )

  const totalComments =
    comments.length ||
    posts.reduce(
      (sum, post) => sum + Number(post.comment_count || 0),
      0
    )

  return (
    <div className="space-y-8 text-white">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-2 text-orange-400">
            <Users size={20} />
            <span className="text-xs font-bold uppercase tracking-[0.2em]">
              Creator Studio
            </span>
          </div>

          <h1 className="text-3xl font-black sm:text-4xl">
            Community
          </h1>

          <p className="mt-2 text-sm text-white/50">
            Connect with your audience and manage community activity.
          </p>
        </div>

        {onRefresh && (
          <button
            onClick={onRefresh}
            className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold transition hover:bg-white/10"
          >
            <RefreshCw size={17} />
            Refresh
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<MessageSquare size={20} />}
          label="Community Posts"
          value={posts.length}
        />

        <StatCard
          icon={<Heart size={20} />}
          label="Post Likes"
          value={totalLikes.toLocaleString()}
        />

        <StatCard
          icon={<MessageCircle size={20} />}
          label="Comments"
          value={totalComments.toLocaleString()}
        />
      </div>

      <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div className="flex flex-col gap-4 sm:flex-row">
          <div className="relative flex-1">
            <Search
              size={18}
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40"
            />

            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search community posts..."
              className="w-full rounded-xl border border-white/10 bg-black/30 py-3 pl-11 pr-4 text-sm outline-none focus:border-orange-500/60"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {['all', 'published', 'draft'].map((item) => (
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
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-64 items-center justify-center">
          <RefreshCw size={30} className="animate-spin text-orange-400" />
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 text-center">
          <div className="mb-5 rounded-2xl bg-orange-500/10 p-5 text-orange-400">
            <Users size={38} />
          </div>

          <h2 className="text-xl font-bold">
            {search ? 'No matching posts' : 'Your community starts here'}
          </h2>

          <p className="mt-2 max-w-md text-sm text-white/45">
            Community posts and audience discussions will appear here
            when connected to your creator community service.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => {
            const content = post.content || post.body || post.text || ''
            const postComments = comments.filter(
              (comment) => comment.post_id === post.id
            )

            return (
              <article
                key={post.id}
                className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-orange-500/20"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-orange-500/10 text-orange-400">
                      {post.avatar_url ? (
                        <img
                          src={post.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Users size={20} />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate font-bold">
                        {post.username || post.display_name || 'Creator'}
                      </p>
                      <p className="text-xs text-white/40">
                        {post.created_at
                          ? new Date(post.created_at).toLocaleString()
                          : 'Community post'}
                      </p>
                    </div>
                  </div>

                  <div className="relative">
                    <button
                      onClick={() =>
                        setMenuId(menuId === post.id ? null : post.id)
                      }
                      className="rounded-lg p-2 text-white/50 hover:bg-white/10 hover:text-white"
                      aria-label="Post options"
                    >
                      <MoreVertical size={18} />
                    </button>

                    {menuId === post.id && (
                      <div className="absolute right-0 top-full z-20 mt-2 w-40 overflow-hidden rounded-xl border border-white/10 bg-[#171717] shadow-xl">
                        {onReply && (
                          <button
                            onClick={() => {
                              setMenuId(null)
                              onReply(post)
                            }}
                            className="w-full px-4 py-3 text-left text-sm hover:bg-white/5"
                          >
                            Reply
                          </button>
                        )}

                        {onDelete && (
                          <button
                            onClick={() => {
                              setMenuId(null)
                              onDelete(post)
                            }}
                            className="w-full px-4 py-3 text-left text-sm text-red-400 hover:bg-white/5"
                          >
                            Delete post
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <p className="mt-5 whitespace-pre-wrap break-words text-sm leading-7 text-white/80">
                  {content}
                </p>

                {post.image_url && (
                  <img
                    src={post.image_url}
                    alt="Community post"
                    className="mt-4 max-h-96 w-full rounded-xl object-cover"
                  />
                )}

                <div className="mt-5 flex flex-wrap items-center gap-5 border-t border-white/5 pt-4 text-sm text-white/45">
                  <span className="flex items-center gap-2">
                    <Heart size={16} />
                    {Number(post.likes || 0)} likes
                  </span>

                  <span className="flex items-center gap-2">
                    <MessageCircle size={16} />
                    {Number(post.comment_count || postComments.length)} comments
                  </span>

                  {post.views != null && (
                    <span className="flex items-center gap-2">
                      <Eye size={16} />
                      {Number(post.views).toLocaleString()} views
                    </span>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      )}

      <div className="rounded-2xl border border-white/10 bg-gradient-to-r from-orange-500/10 to-transparent p-5">
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-orange-500/10 p-3 text-orange-400">
            <Send size={23} />
          </div>

          <div>
            <h3 className="font-bold">Build your community</h3>
            <p className="mt-1 text-sm leading-relaxed text-white/50">
              Share announcements, ask your audience questions, and
              keep conversations welcoming and respectful.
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
