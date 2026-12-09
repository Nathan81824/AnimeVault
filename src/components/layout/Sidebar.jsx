import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import {
  FiHome, FiCompass, FiPlay, FiBookmark, FiUsers, FiUpload, FiSettings,
  FiLogIn, FiLogOut, FiUser, FiZap, FiChevronRight, FiStar, // ← changed
} from 'react-icons/fi'
import { useAuthStore } from '../../features/auth/authStore'

const mainLinks = [
  { label: 'Home', path: '/', icon: FiHome },
  { label: 'Explore', path: '/explore', icon: FiCompass },
  { label: 'Shorts', path: '/shorts', icon: FiPlay },
]

const libraryLinks = [
  { label: 'My Vault', path: '/my-vault', icon: FiBookmark },
  { label: 'Channels', path: '/channels', icon: FiUsers },
]

function getDisplayName(profile, user) {
  return (
    profile?.displayName ||
    profile?.display_name ||
    profile?.username ||
    user?.user_metadata?.display_name ||
    user?.user_metadata?.username ||
    user?.user_metadata?.name ||
    user?.username ||
    user?.name ||
    user?.email?.split('@')[0] ||
    'Your profile'
  )
}

function getAvatarUrl(profile, user) {
  return (
    profile?.avatarUrl ||
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.user_metadata?.picture ||
    user?.avatarUrl ||
    null
  )
}

export default function Sidebar() {
  const [expanded, setExpanded] = useState(false)
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const profile = useAuthStore((state) => state.profile)
  const signOut = useAuthStore((state) => state.signOut)
  const isSubmitting = useAuthStore((state) => state.isSubmitting)

  const displayName = getDisplayName(profile, user)
  const avatarUrl = getAvatarUrl(profile, user)
  const profilePath = user?.id ? `/profile/${user.id}` : '/login'

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const handleSignOut = async () => {
    if (isSubmitting) return
    const result = await signOut()
    if (result !== false) navigate('/login', { replace: true })
  }

  const navClass = ({ isActive }) =>
    [
      'group relative flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition-all duration-200',
      isActive
        ? 'bg-[color-mix(in_srgb,var(--theme-primary)_12%,transparent)] text-[var(--theme-text-brand)]'
        : 'text-[var(--theme-text-muted)] hover:bg-white/[0.06] hover:text-[var(--theme-text)]',
    ].join(' ')

  const renderLinks = (links) =>
    links.map(({ label, path, icon: Icon }) => (
      <NavLink
        key={path}
        to={path}
        end={path === '/'}
        className={navClass}
        title={!expanded ? label : undefined}
        onClick={() => setExpanded(false)}
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-[var(--theme-primary)]" />
            )}
            <Icon
              className={`shrink-0 text-[19px] transition-transform duration-200 ${
                isActive ? 'text-[var(--theme-text-brand)]' : 'group-hover:scale-110'
              }`}
            />
            <span
              className={`whitespace-nowrap transition-all duration-200 ${
                expanded ? 'opacity-100' : 'w-0 overflow-hidden opacity-0'
              }`}
            >
              {label}
            </span>
            {expanded && isActive && (
              <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[var(--theme-primary)]" />
            )}
          </>
        )}
      </NavLink>
    ))

  return (
    <aside
      onMouseEnter={() => setExpanded(true)}
      onMouseLeave={() => setExpanded(false)}
      className={`group/sidebar sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-[var(--theme-border)] bg-[var(--theme-background)]/95 backdrop-blur-2xl transition-[width,box-shadow] duration-300 ease-out lg:flex ${
        expanded ? 'w-64 shadow-[18px_0_55px_rgba(0,0,0,0.35)]' : 'w-[76px]'
      }`}
      aria-label="Sidebar navigation"
    >
      {/* Logo */}
      <div
        className={`flex h-[72px] shrink-0 items-center border-b border-[var(--theme-border)] ${
          expanded ? 'justify-between px-4' : 'justify-center px-2'
        }`}
      >
        <Link
          to="/"
          className="flex min-w-0 items-center gap-3"
          onClick={() => setExpanded(false)}
          aria-label="AnimeVault home"
        >
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--theme-primary)] via-[var(--theme-secondary)] to-[var(--theme-accent)] text-white shadow-lg shadow-[var(--theme-glow)]">
            <FiZap className="text-xl" />
            <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--theme-background)] bg-[var(--theme-accent)]" />
          </div>
          <div
            className={`min-w-0 overflow-hidden transition-all duration-200 ${
              expanded ? 'w-[150px] opacity-100' : 'w-0 opacity-0'
            }`}
          >
            <h2 className="whitespace-nowrap text-lg font-black tracking-tight text-[var(--theme-text)]">
              Anime<span className="text-[var(--theme-text-brand)]">Vault</span>
            </h2>
            <p className="whitespace-nowrap text-[9px] font-bold uppercase tracking-[0.2em] text-[var(--theme-text-muted)]">
              Your anime universe
            </p>
          </div>
        </Link>
        {expanded && (
          <span className="ml-1 rounded-full border border-[color-mix(in_srgb,var(--theme-primary)_20%,transparent)] bg-[color-mix(in_srgb,var(--theme-primary)_10%,transparent)] px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-[var(--theme-text-brand)]">
            Menu
          </span>
        )}
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 theme-scrollbar">
        <section className="mb-7">
          <p className={`mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[var(--theme-text-muted)] transition-opacity ${expanded ? 'opacity-100' : 'opacity-0'}`}>
            Discover
          </p>
          <nav className="space-y-1" aria-label="Main navigation">
            {renderLinks(mainLinks)}
          </nav>
        </section>

        <section className="mb-7">
          <p className={`mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[var(--theme-text-muted)] transition-opacity ${expanded ? 'opacity-100' : 'opacity-0'}`}>
            Your Library
          </p>
          <nav className="space-y-1" aria-label="Your library">
            {renderLinks(libraryLinks)}
          </nav>
        </section>

        <section className="mb-7">
          <p className={`mb-3 px-3 text-[10px] font-extrabold uppercase tracking-[0.2em] text-[var(--theme-text-muted)] transition-opacity ${expanded ? 'opacity-100' : 'opacity-0'}`}>
            Create
          </p>
          <nav className="space-y-1">
            <NavLink to="/upload" className={navClass} title={!expanded ? 'Upload' : undefined} onClick={() => setExpanded(false)}>
              <FiUpload className="shrink-0 text-[19px]" />
              <span className={`whitespace-nowrap transition-all ${expanded ? 'opacity-100' : 'w-0 overflow-hidden opacity-0'}`}>Upload</span>
            </NavLink>
            <NavLink to="/settings" className={navClass} title={!expanded ? 'Settings' : undefined} onClick={() => setExpanded(false)}>
              <FiSettings className="shrink-0 text-[19px]" />
              <span className={`whitespace-nowrap transition-all ${expanded ? 'opacity-100' : 'w-0 overflow-hidden opacity-0'}`}>Settings</span>
            </NavLink>
          </nav>
        </section>

        {expanded && (
          <div className="mt-8 rounded-2xl border border-[color-mix(in_srgb,var(--theme-primary)_15%,transparent)] bg-gradient-to-br from-[color-mix(in_srgb,var(--theme-primary)_12%,transparent)] via-[color-mix(in_srgb,var(--theme-primary)_4%,transparent)] to-transparent p-4">
            <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[color-mix(in_srgb,var(--theme-primary)_15%,transparent)] text-[var(--theme-text-brand)]">
              <FiStar className="text-lg" /> {/* ← fixed */}
            </div>
            <h3 className="text-xs font-extrabold text-[var(--theme-text)]">Your next anime awaits</h3>
            <p className="mt-1 text-[11px] leading-5 text-[var(--theme-text-muted)]">
              Find your next obsession and keep your favorites close.
            </p>
            <Link
              to="/explore"
              onClick={() => setExpanded(false)}
              className="mt-3 inline-flex items-center gap-2 text-[11px] font-bold text-[var(--theme-text-brand)] transition hover:text-[var(--theme-secondary)]"
            >
              Explore now <FiChevronRight />
            </Link>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="shrink-0 border-t border-[var(--theme-border)] p-3">
        {user ? (
          <div className="space-y-2">
            <Link
              to={profilePath}
              title={!expanded ? 'Open your profile' : undefined}
              aria-label="Open your profile"
              onClick={() => setExpanded(false)}
              className={`group flex items-center gap-3 rounded-xl p-2 transition hover:bg-[color-mix(in_srgb,var(--theme-primary)_8%,transparent)] ${expanded ? '' : 'justify-center'}`}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt="Profile"
                  className="h-9 w-9 shrink-0 rounded-full border border-[color-mix(in_srgb,var(--theme-primary)_30%,transparent)] object-cover"
                  onError={(e) => { e.currentTarget.style.display = 'none' }}
                />
              ) : (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[color-mix(in_srgb,var(--theme-primary)_30%,transparent)] bg-[color-mix(in_srgb,var(--theme-primary)_10%,transparent)] text-sm font-black text-[var(--theme-text-brand)]">
                  {displayName.charAt(0).toUpperCase()}
                </div>
              )}
              {expanded && (
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[var(--theme-text)] group-hover:text-[var(--theme-text-brand)]">{displayName}</p>
                  <p className="truncate text-[11px] text-[var(--theme-text-muted)]">Your profile</p>
                </div>
              )}
              {expanded && <FiUser className="shrink-0 text-[var(--theme-text-muted)] group-hover:text-[var(--theme-text-brand)]" />}
            </Link>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSubmitting}
              title={!expanded ? 'Sign out' : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-red-400 transition hover:bg-red-500/10 hover:text-red-300 disabled:opacity-50 ${expanded ? '' : 'justify-center'}`}
            >
              <FiLogOut className="shrink-0 text-[19px]" />
              {expanded && <span>{isSubmitting ? 'Signing out...' : 'Sign out'}</span>}
            </button>
          </div>
        ) : (
          <Link
            to="/login"
            title={!expanded ? 'Sign in' : undefined}
            onClick={() => setExpanded(false)}
            className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold text-[var(--theme-text)] transition hover:bg-[color-mix(in_srgb,var(--theme-primary)_10%,transparent)] hover:text-[var(--theme-text-brand)] ${expanded ? '' : 'justify-center'}`}
          >
            <FiLogIn className="shrink-0 text-[19px]" />
            {expanded && <span>Sign in</span>}
          </Link>
        )}
      </div>
    </aside>
  )
}