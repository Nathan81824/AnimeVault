
import {
  LayoutDashboard,
  Video,
  Clapperboard,
  BookOpen,
  Music,
  Users,
  ChartNoAxesColumnIncreasing,
  Settings,
  Sparkles,
  ExternalLink,
  X,
  ChevronRight,
} from 'lucide-react'
import { Link } from 'react-router-dom'

const sections = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'videos', label: 'Videos', icon: Video },
  { id: 'shorts', label: 'Shorts', icon: Clapperboard },
  { id: 'manga', label: 'Manga', icon: BookOpen },
  { id: 'music', label: 'Music', icon: Music },
  { id: 'community', label: 'Community', icon: Users },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: ChartNoAxesColumnIncreasing,
  },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function StudioSidebar({
  activeSection = 'overview',
  onNavigate,
  username = 'Creator',
  open = true,
  onClose,
}) {
  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/70 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[270px] flex-col border-r border-white/10 bg-[#101010] transition-transform duration-300 lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-20 items-center justify-between border-b border-white/10 px-6">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-500">
              <Sparkles size={22} className="text-black" />
            </div>

            <div>
              <div className="font-bold tracking-tight text-white">
                AnimeVault
              </div>
              <div className="text-xs text-orange-400">
                Creator Studio
              </div>
            </div>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="rounded-lg p-2 text-white/50 hover:bg-white/5 lg:hidden"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-5 py-6">
          <div className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-white/35">
            Workspace
          </div>

          <nav className="space-y-1">
            {sections.map((section) => {
              const Icon = section.icon
              const selected = activeSection === section.id

              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => {
                    onNavigate?.(section.id)
                    onClose?.()
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm transition ${
                    selected
                      ? 'bg-orange-500 font-semibold text-black'
                      : 'text-white/60 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  <Icon size={18} />
                  <span>{section.label}</span>

                  {selected && (
                    <ChevronRight size={16} className="ml-auto" />
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-white/10 p-5">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/50 transition hover:bg-white/5 hover:text-white"
          >
            <ExternalLink size={17} />
            Back to AnimeVault
          </Link>

          <div className="mt-4 rounded-2xl bg-white/[0.03] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-orange-500/15 text-sm font-bold text-orange-400">
                {username?.charAt(0)?.toUpperCase() || 'C'}
              </div>

              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-white">
                  {username}
                </div>
                <div className="text-xs text-white/40">
                  Creator account
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
