
import {
  Video,
  Clapperboard,
  BookOpen,
  Music,
  Users,
  Eye,
  Heart,
  Sparkles,
  ChevronRight,
  ArrowUpRight,
  ChartNoAxesColumnIncreasing,
} from 'lucide-react'

const creatorTools = [
  {
    id: 'videos',
    title: 'Videos',
    description: 'Upload and manage your creator videos.',
    icon: Video,
  },
  {
    id: 'shorts',
    title: 'Shorts',
    description: 'Create and organize short-form content.',
    icon: Clapperboard,
  },
  {
    id: 'manga',
    title: 'Manga',
    description: 'Create original manga and publish chapters.',
    icon: BookOpen,
  },
  {
    id: 'music',
    title: 'Music',
    description: 'Manage your original music and audio.',
    icon: Music,
  },
]

function StatCard({ icon: Icon, title, value, description }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-[#151515] p-5 transition hover:border-white/15">
      <div className="flex items-center justify-between">
        <span className="text-sm text-white/50">{title}</span>
        <Icon size={19} className="text-orange-400" />
      </div>

      <div className="mt-4 text-3xl font-bold text-white">
        {value}
      </div>

      <p className="mt-2 text-xs text-white/40">
        {description}
      </p>
    </div>
  )
}

export default function StudioOverview({
  username = 'Creator',
  onNavigate,
  stats,
}) {
  const creatorStats = {
    views: stats?.views ?? '—',
    likes: stats?.likes ?? '—',
    followers: stats?.followers ?? '—',
  }

  return (
    <div className="mx-auto max-w-[1250px] space-y-8">
      {/* Welcome */}
      <section className="relative overflow-hidden rounded-3xl border border-orange-500/20 bg-gradient-to-br from-[#261508] via-[#17100b] to-[#111111] p-6 sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-orange-500/10 blur-3xl" />

        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-orange-400/20 bg-orange-400/10 px-3 py-1.5 text-xs font-semibold text-orange-300">
            <Sparkles size={14} />
            Creator workspace
          </div>

          <h2 className="mt-5 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Welcome back, {username}.
          </h2>

          <p className="mt-3 max-w-xl text-sm leading-7 text-white/55 sm:text-base">
            Create something amazing. Manage your content, grow your
            audience and bring your anime-inspired ideas to AnimeVault.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate?.('videos')}
              className="inline-flex items-center gap-2 rounded-xl bg-orange-500 px-5 py-3 text-sm font-bold text-black transition hover:bg-orange-400"
            >
              Start creating
              <ArrowUpRight size={16} />
            </button>

            <button
              onClick={() => onNavigate?.('analytics')}
              className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/[0.08]"
            >
              View analytics
              <ChartNoAxesColumnIncreasing size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Creator tools */}
      <section>
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-white">
              Your workspace
            </h2>
            <p className="mt-1 text-sm text-white/40">
              Choose what you want to create or manage.
            </p>
          </div>

          <span className="hidden text-xs text-white/35 sm:block">
            Creator tools
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {creatorTools.map((tool) => {
            const Icon = tool.icon

            return (
              <button
                key={tool.id}
                onClick={() => onNavigate?.(tool.id)}
                className="group rounded-2xl border border-white/10 bg-[#151515] p-5 text-left transition hover:border-orange-500/40 hover:bg-[#1b1b1b]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400 transition group-hover:bg-orange-500 group-hover:text-black">
                  <Icon size={23} />
                </div>

                <h3 className="mt-5 font-semibold text-white">
                  {tool.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-white/45">
                  {tool.description}
                </p>

                <div className="mt-5 flex items-center gap-1 text-xs font-semibold text-orange-400">
                  Open workspace
                  <ChevronRight size={15} />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Analytics summary */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">
            Creator activity
          </h2>
          <p className="mt-1 text-sm text-white/40">
            A snapshot of your audience and content performance.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <StatCard
            icon={Eye}
            title="Total views"
            value={creatorStats.views}
            description="Views across your content."
          />

          <StatCard
            icon={Heart}
            title="Total likes"
            value={creatorStats.likes}
            description="Likes received on your creations."
          />

          <StatCard
            icon={Users}
            title="Followers"
            value={creatorStats.followers}
            description="People following your creator profile."
          />
        </div>
      </section>

      {/* Getting started */}
      <section className="rounded-2xl border border-white/10 bg-[#151515] p-6 sm:p-7">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500/10 text-orange-400">
            <Sparkles size={22} />
          </div>

          <div>
            <h3 className="font-semibold text-white">
              Make something worth watching
            </h3>

            <p className="mt-2 text-sm leading-6 text-white/45">
              AnimeVault Studio brings your creative tools together.
              Start with videos, Shorts, manga or music, then track
              your growth as your audience discovers your work.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
