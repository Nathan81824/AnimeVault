import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
  LayoutDashboard,
  Video,
  Clapperboard,
  BookOpen,
  Music,
  Users,
  ChartNoAxesColumnIncreasing,
  Settings,
  Plus,
  ArrowUpRight,
  Eye,
  Heart,
  MessageCircle,
  Upload,
  ExternalLink,
  ChevronRight,
  Sparkles,
  FolderOpen,
  Menu,
  X,
  RefreshCw,
  AlertCircle,
  Loader2,
} from 'lucide-react'

import useAuthStore from '../features/auth/authStore'
import shortService from '../features/shorts/services/shortsService'
import mangaService from '../features/manga/mangaService'

const sections = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'videos', label: 'Videos', icon: Video },
  { id: 'shorts', label: 'Shorts', icon: Clapperboard },
  { id: 'manga', label: 'Manga', icon: BookOpen },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'community', label: 'Community', icon: Users },
  { id: 'analytics', label: 'Analytics', icon: ChartNoAxesColumnIncreasing },
  { id: 'settings', label: 'Settings', icon: Settings },
]

const sectionDescriptions = {
  overview: 'Your creator dashboard and activity.',
  videos: 'Manage your uploaded videos.',
  shorts: 'Manage your short-form content.',
  manga: 'Create and publish your original manga.',
  music: 'Manage your music and audio releases.',
  community: 'Connect with your audience.',
  analytics: 'Understand how your content performs.',
  settings: 'Manage your creator preferences.',
}

function StatCard({ icon: Icon, label, value, description }) {
  return (
    <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5">
      <div className="flex items-center justify-between">
        <span className="text-sm text-[var(--theme-text-muted)]">{label}</span>
        <Icon size={19} className="text-[var(--theme-text-brand)]" />
      </div>
      <div className="mt-4 text-3xl font-bold text-[var(--theme-text-on-surface)]">
        {value}
      </div>
      <p className="mt-2 text-xs text-[var(--theme-text-muted)]">{description}</p>
    </div>
  )
}

function EmptyState({ icon: Icon, title, description, action, onAction }) {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--theme-border)] bg-[var(--theme-surface)] px-6 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-[var(--theme-primary)]/10">
        <Icon size={28} className="text-[var(--theme-text-brand)]" />
      </div>
      <h3 className="text-lg font-semibold text-[var(--theme-text-on-surface)]">{title}</h3>
      <p className="mt-2 max-w-md text-sm leading-6 text-[var(--theme-text-muted)]">{description}</p>
      {action && (
        <button
          onClick={onAction}
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-5 py-3 text-sm font-semibold text-[var(--theme-text-on-primary)] transition hover:opacity-90"
        >
          <Plus size={17} />
          {action}
        </button>
      )}
    </div>
  )
}

function LoadingState({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[200px] items-center justify-center gap-3 text-[var(--theme-text-muted)]">
      <Loader2 size={20} className="animate-spin text-[var(--theme-text-brand)]" />
      <span className="text-sm">{label}</span>
    </div>
  )
}

export default function Studio() {
  const [activeSection, setActiveSection] = useState('overview')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [myShorts, setMyShorts] = useState([])
  const [shortsLoading, setShortsLoading] = useState(false)
  const [shortsError, setShortsError] = useState('')

  const [mangaLibrary, setMangaLibrary] = useState([])
  const [mangaLoading, setMangaLoading] = useState(false)

  const user = useAuthStore((state) => state.user)
  const profile = useAuthStore((state) => state.profile)

  const username =
    profile?.displayName ||
    profile?.display_name ||
    user?.user_metadata?.display_name ||
    user?.user_metadata?.username ||
    user?.email?.split('@')[0] ||
    'Creator'

  const avatarUrl =
    profile?.avatarUrl ||
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    null

  const loadMyShorts = useCallback(async () => {
    if (!user?.id) return
    setShortsLoading(true)
    setShortsError('')
    try {
      const result = await shortService.getMyShorts()
      if (result?.success) {
        setMyShorts(result.shorts || [])
      } else {
        setShortsError(result?.error || 'Could not load Shorts.')
      }
    } catch (err) {
      setShortsError(err?.message || 'Could not load Shorts.')
    } finally {
      setShortsLoading(false)
    }
  }, [user?.id])

  const loadManga = useCallback(async () => {
    if (!user?.id) return
    setMangaLoading(true)
    try {
      const library = await mangaService.getMangaLibrary().catch(() => [])
      setMangaLibrary(Array.isArray(library) ? library : [])
    } catch {
      setMangaLibrary([])
    } finally {
      setMangaLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    if (activeSection === 'shorts' || activeSection === 'overview') loadMyShorts()
    if (activeSection === 'manga' || activeSection === 'overview') loadManga()
  }, [activeSection, loadMyShorts, loadManga])

  const navigateSection = (section) => {
    setActiveSection(section)
    setSidebarOpen(false)
  }

  const publishedShorts = myShorts.filter((s) => s.status === 'published')
  const draftShorts = myShorts.filter((s) => s.status === 'draft')
  const totalViews = myShorts.reduce((sum, s) => sum + Number(s.viewCount || s.view_count || 0), 0)
  const totalLikes = myShorts.reduce((sum, s) => sum + Number(s.likeCount || s.like_count || 0), 0)

  const renderSection = () => {
    switch (activeSection) {
      case 'videos':
        return (
          <EmptyState
            icon={Video}
            title="Videos coming soon"
            description="Video upload and management will appear here once the video service is fully connected."
            action="Go to Upload"
            onAction={() => { window.location.hash = '#/upload' }}
          />
        )

      case 'shorts':
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[var(--theme-text-on-background)]">Your Shorts</h2>
                <p className="mt-1 text-sm text-[var(--theme-text-muted)]">
                  {publishedShorts.length} published · {draftShorts.length} drafts
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={loadMyShorts}
                  disabled={shortsLoading}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--theme-text-on-surface)] hover:border-[var(--theme-primary)]/40 disabled:opacity-50"
                >
                  <RefreshCw size={16} className={shortsLoading ? 'animate-spin' : ''} />
                  Refresh
                </button>
                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--theme-text-on-primary)] hover:opacity-90"
                >
                  <Plus size={17} />
                  Create Short
                </Link>
              </div>
            </div>

            {shortsError && (
              <div className="flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-200">
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                {shortsError}
              </div>
            )}

            {shortsLoading ? (
              <LoadingState label="Loading your Shorts..." />
            ) : myShorts.length === 0 ? (
              <EmptyState
                icon={Clapperboard}
                title="No Shorts yet"
                description="Create your first Short and it will appear here."
                action="Create a Short"
                onAction={() => { window.location.hash = '#/upload' }}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {myShorts.map((short) => {
                  const thumb = short.thumbnailUrl || short.thumbnail_url
                  const likes = Number(short.likeCount || short.like_count || 0)
                  const views = Number(short.viewCount || short.view_count || 0)

                  return (
                    <div
                      key={short.id}
                      className="group overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] transition hover:border-[var(--theme-primary)]/40"
                    >
                      <div className="relative aspect-video bg-black">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={short.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[var(--theme-text-muted)]">
                            <Clapperboard size={36} />
                          </div>
                        )}
                        <span className="absolute left-3 top-3 rounded-lg bg-black/70 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                          {short.status || 'draft'}
                        </span>
                      </div>
                      <div className="p-4">
                        <h3 className="truncate font-semibold text-[var(--theme-text-on-surface)]">
                          {short.title || 'Untitled Short'}
                        </h3>
                        <div className="mt-3 flex items-center gap-4 text-xs text-[var(--theme-text-muted)]">
                          <span className="inline-flex items-center gap-1.5">
                            <Eye size={13} />
                            {views.toLocaleString()}
                          </span>
                          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--theme-text-brand)]">
                            <Heart size={13} fill="currentColor" />
                            {likes.toLocaleString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        )

      case 'manga':
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-[var(--theme-text-on-background)]">Manga Studio</h2>
                <p className="mt-1 text-sm text-[var(--theme-text-muted)]">
                  {mangaLibrary.length} title{mangaLibrary.length !== 1 ? 's' : ''} in your library
                </p>
              </div>
              <Link
                to="/my-manga"
                className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-3 text-sm font-semibold text-[var(--theme-text-on-primary)] hover:opacity-90"
              >
                <Plus size={17} />
                Create Manga
              </Link>
            </div>

            {mangaLoading ? (
              <LoadingState label="Loading manga library..." />
            ) : mangaLibrary.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No manga yet"
                description="Create original manga, upload covers, and publish chapters for readers."
                action="Open Manga Library"
                onAction={() => { window.location.hash = '#/my-manga' }}
              />
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {mangaLibrary.map((entry) => {
                  const cover = entry.cover_image || entry.coverImage || entry.cover_url || ''
                  return (
                    <Link
                      key={entry.manga_id}
                      to={`/manga/${entry.manga_id}`}
                      className="group overflow-hidden rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] transition hover:-translate-y-0.5 hover:border-[var(--theme-primary)]/40"
                    >
                      <div className="aspect-[3/4] overflow-hidden bg-[var(--theme-surface-elevated)]">
                        {cover ? (
                          <img
                            src={cover}
                            alt={entry.title}
                            className="h-full w-full object-cover transition group-hover:scale-105"
                            onError={(e) => { e.currentTarget.style.display = 'none' }}
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[var(--theme-text-brand)]">
                            <BookOpen size={32} />
                          </div>
                        )}
                      </div>
                      <div className="p-3">
                        <h3 className="line-clamp-2 text-sm font-semibold text-[var(--theme-text-on-surface)]">
                          {entry.title || 'Untitled'}
                        </h3>
                        {entry.current_chapter > 0 && (
                          <p className="mt-1 text-xs text-[var(--theme-text-muted)]">
                            Chapter {entry.current_chapter}
                          </p>
                        )}
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )

      case 'music':
        return (
          <EmptyState
            icon={Music}
            title="Music tools"
            description="Music upload and management will be available once the music service is connected."
            action="Explore Music"
            onAction={() => { window.location.hash = '#/music' }}
          />
        )

      case 'community':
        return (
          <EmptyState
            icon={Users}
            title="Community tools"
            description="Manage posts, comments, and audience interactions here once community features are fully connected."
            action="View Channels"
            onAction={() => { window.location.hash = '#/channels' }}
          />
        )

      case 'analytics':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-[var(--theme-text-on-background)]">Analytics</h2>
              <p className="mt-1 text-sm text-[var(--theme-text-muted)]">
                Metrics based on your Shorts. More data will appear as other content types are tracked.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={Eye} label="Shorts views" value={totalViews.toLocaleString()} description="Total views across your Shorts." />
              <StatCard icon={Heart} label="Shorts likes" value={totalLikes.toLocaleString()} description="Total likes on your Shorts." />
              <StatCard icon={Clapperboard} label="Published Shorts" value={publishedShorts.length} description="Currently live Shorts." />
              <StatCard icon={Users} label="Followers" value="—" description="Subscriber count not yet available." />
            </div>
            <p className="text-xs text-[var(--theme-text-muted)]">
              Detailed growth charts and video analytics require additional tracking tables.
            </p>
          </div>
        )

      case 'settings':
        return (
          <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6">
            <Settings size={25} className="text-[var(--theme-text-brand)]" />
            <h2 className="mt-4 text-xl font-bold text-[var(--theme-text-on-surface)]">Creator settings</h2>
            <p className="mt-2 text-sm text-[var(--theme-text-muted)]">
              Channel name, bio, and publishing preferences are managed in your account settings.
            </p>
            <Link
              to="/settings"
              className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[var(--theme-text-brand)] hover:underline"
            >
              Open account settings
              <ArrowUpRight size={16} />
            </Link>
          </div>
        )

      default:
        return (
          <Overview
            username={username}
            onNavigate={navigateSection}
            publishedShorts={publishedShorts.length}
            totalViews={totalViews}
            totalLikes={totalLikes}
            mangaCount={mangaLibrary.length}
          />
        )
    }
  }

  const currentSection = sections.find((s) => s.id === activeSection) || sections[0]

  return (
    <div className="fixed inset-0 z-[60] flex min-h-screen bg-[var(--theme-background)] text-[var(--theme-text-on-background)]">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <button
          aria-label="Close sidebar"
          className="fixed inset-0 z-[70] bg-black/70 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Studio Sidebar — fully independent */}
      <aside
        className={`fixed inset-y-0 left-0 z-[80] flex w-[280px] flex-col border-r border-[var(--theme-border)] bg-[var(--theme-surface)] transition-transform duration-300 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-[var(--theme-border)] px-6">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--theme-primary)]">
              <Sparkles size={22} className="text-[var(--theme-text-on-primary)]" />
            </div>
            <div>
              <div className="font-bold tracking-tight text-[var(--theme-text-on-surface)]">AnimeVault</div>
              <div className="text-xs text-[var(--theme-text-brand)]">Creator Studio</div>
            </div>
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-2 text-[var(--theme-text-muted)] hover:bg-[var(--theme-hover)] lg:hidden"
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-6">
          <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--theme-text-muted)]">
            Workspace
          </div>
          <nav className="space-y-1">
            {sections.map((section) => {
              const Icon = section.icon
              const selected = activeSection === section.id
              return (
                <button
                  key={section.id}
                  onClick={() => navigateSection(section.id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                    selected
                      ? 'bg-[var(--theme-primary)] text-[var(--theme-text-on-primary)] font-semibold'
                      : 'text-[var(--theme-text-muted)] hover:bg-[var(--theme-hover)] hover:text-[var(--theme-text-on-surface)]'
                  }`}
                >
                  <Icon size={18} />
                  {section.label}
                  {selected && <ChevronRight size={16} className="ml-auto" />}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="border-t border-[var(--theme-border)] p-5">
          <Link
            to="/"
            className="mb-4 flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-[var(--theme-text-muted)] transition hover:bg-[var(--theme-hover)] hover:text-[var(--theme-text-on-surface)]"
          >
            <ExternalLink size={17} />
            Back to AnimeVault
          </Link>

          <div className="rounded-2xl bg-[var(--theme-surface-elevated)] p-4">
            <div className="flex items-center gap-3">
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={username}
                  className="h-10 w-10 rounded-full object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--theme-primary)]/15 text-sm font-bold text-[var(--theme-text-brand)]">
                  {username.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-[var(--theme-text-on-elevated)]">{username}</div>
                <div className="text-xs text-[var(--theme-text-muted)]">Creator account</div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--theme-border)] bg-[var(--theme-background)]/95 px-5 backdrop-blur-xl sm:h-20 sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-[var(--theme-border)] p-2.5 text-[var(--theme-text-muted)] hover:bg-[var(--theme-hover)] lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={20} />
            </button>
            <div>
              <h1 className="text-lg font-bold sm:text-xl text-[var(--theme-text-on-background)]">
                {currentSection.label}
              </h1>
              <p className="hidden text-xs text-[var(--theme-text-muted)] sm:block">
                {sectionDescriptions[activeSection]}
              </p>
            </div>
          </div>
          <Link
            to="/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-4 py-2.5 text-sm font-semibold text-[var(--theme-text-on-primary)] transition hover:opacity-90"
          >
            <Upload size={17} />
            <span className="hidden sm:inline">Create content</span>
            <span className="sm:hidden">Create</span>
          </Link>
        </header>

        <main className="flex-1 overflow-y-auto p-5 sm:p-8">
          {renderSection()}
        </main>
      </div>
    </div>
  )
}

function Overview({ username, onNavigate, publishedShorts, totalViews, totalLikes, mangaCount }) {
  return (
    <div className="mx-auto max-w-[1250px] space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-[var(--theme-primary)]/20 bg-gradient-to-br from-[var(--theme-surface)] to-[var(--theme-background)] p-6 sm:p-9">
        <div className="pointer-events-none absolute -right-12 -top-20 h-64 w-64 rounded-full bg-[var(--theme-primary)]/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--theme-primary)]/20 bg-[var(--theme-primary)]/10 px-3 py-1.5 text-xs font-semibold text-[var(--theme-text-brand)]">
            <Sparkles size={14} />
            Creator workspace
          </div>
          <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl text-[var(--theme-text-on-surface)]">
            Welcome back, {username}.
          </h2>
          <p className="mt-3 max-w-xl text-sm leading-7 text-[var(--theme-text-muted)] sm:text-base">
            Create something amazing. Manage your content, grow your audience, and bring your ideas to AnimeVault.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('shorts')}
              className="inline-flex items-center gap-2 rounded-xl bg-[var(--theme-primary)] px-5 py-3 text-sm font-bold text-[var(--theme-text-on-primary)] transition hover:opacity-90"
            >
              <Plus size={17} />
              Manage Shorts
            </button>
            <button
              onClick={() => onNavigate('analytics')}
              className="inline-flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-surface-elevated)] px-5 py-3 text-sm font-semibold text-[var(--theme-text-on-elevated)] transition hover:border-[var(--theme-primary)]/40"
            >
              View analytics
              <ArrowUpRight size={16} />
            </button>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--theme-text-on-background)]">Quick stats</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard icon={Clapperboard} label="Published Shorts" value={publishedShorts} description="Live short-form content." />
          <StatCard icon={Eye} label="Shorts views" value={totalViews.toLocaleString()} description="Total views on your Shorts." />
          <StatCard icon={Heart} label="Shorts likes" value={totalLikes.toLocaleString()} description="Total likes on your Shorts." />
          <StatCard icon={BookOpen} label="Manga titles" value={mangaCount} description="Titles in your library." />
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[var(--theme-text-on-background)]">Your workspace</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { id: 'shorts', title: 'Shorts', description: 'Create and manage Shorts.', icon: Clapperboard },
            { id: 'manga', title: 'Manga', description: 'Publish original manga.', icon: BookOpen },
            { id: 'videos', title: 'Videos', description: 'Upload full videos.', icon: Video },
            { id: 'music', title: 'Music', description: 'Manage audio releases.', icon: Music },
          ].map((item) => {
            const Icon = item.icon
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="group rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-5 text-left transition hover:border-[var(--theme-primary)]/40 hover:bg-[var(--theme-surface-elevated)]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--theme-primary)]/10 text-[var(--theme-text-brand)] transition group-hover:bg-[var(--theme-primary)] group-hover:text-[var(--theme-text-on-primary)]">
                  <Icon size={23} />
                </div>
                <h3 className="mt-5 font-semibold text-[var(--theme-text-on-surface)]">{item.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[var(--theme-text-muted)]">{item.description}</p>
                <div className="mt-5 flex items-center gap-1 text-xs font-semibold text-[var(--theme-text-brand)]">
                  Open
                  <ChevronRight size={15} />
                </div>
              </button>
            )
          })}
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-surface)] p-6">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--theme-primary)]/10 text-[var(--theme-text-brand)]">
            <FolderOpen size={22} />
          </div>
          <div>
            <h3 className="font-semibold text-[var(--theme-text-on-surface)]">Your content, all in one place</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--theme-text-muted)]">
              Studio is your creator control center. Shorts and manga are connected to real data. Other sections will fill in as their services are linked.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
