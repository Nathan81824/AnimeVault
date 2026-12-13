import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Users,
  Search,
  RefreshCw,
  UserRound,
  Sparkles,
  ArrowRight,
  Clapperboard,
  CircleUserRound,
  Eye,
  ChevronRight,
  X,
} from 'lucide-react'

import channelService from '../features/channel/services/channelService'
import { useAuthStore } from '../features/auth/authStore'

const SKELETON_COUNT = 8

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest channels' },
  { value: 'popular', label: 'Most views' },
  { value: 'subscribers', label: 'Most subscribers' },
]

const formatCount = (value = 0) => {
  const count = Number(value) || 0

  if (count >= 1000000) {
    return `${(count / 1000000).toFixed(1).replace(/\.0$/, '')}M`
  }

  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`
  }

  return count.toLocaleString()
}

const getChannelViews = (channel = {}) => {
  return Number(
    channel.totalViews ??
      channel.total_views ??
      channel.viewCount ??
      channel.view_count ??
      channel.views ??
      channel.viewsCount ??
      channel.views_count ??
      0,
  ) || 0
}

const getSubscribers = (channel = {}) =>
  Number(channel.subscriberCount ?? channel.subscriber_count ?? 0) || 0

const getChannelName = (channel = {}) =>
  channel.displayName ||
  channel.display_name ||
  channel.username ||
  'Anime Vault User'

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function ChannelAvatar({ src, name }) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  return (
    <div className="ch-avatar">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <UserRound size={34} aria-hidden="true" />
      )}
      <span className="ch-avatar-sr">{name}</span>
    </div>
  )
}

function ChannelCard({ channel, own = false }) {
  const name = getChannelName(channel)
  const username = channel.username || 'user'
  const views = getChannelViews(channel)
  const subscribers = getSubscribers(channel)

  return (
    <Link
      to={`/channel/${channel.id}`}
      className="ch-card"
      aria-label={`${own ? 'Open your channel' : 'Visit channel'}: ${name}`}
    >
      {own && <span className="ch-badge">Your channel</span>}

      <div className="ch-card-avatar">
        <ChannelAvatar
          src={channel.avatarUrl || channel.avatar_url}
          name={name}
        />
        <span className="ch-card-mark" aria-hidden="true">
          <Clapperboard size={13} />
        </span>
      </div>

      <div className="ch-card-body">
        <h3 className="ch-card-name">{name}</h3>
        <p className="ch-card-handle">@{username}</p>
        <p className="ch-card-bio">
          {channel.bio || 'Welcome to my Anime Vault channel.'}
        </p>
      </div>

      <dl className="ch-card-stats">
        <div>
          <dt>
            <Eye size={14} aria-hidden="true" />
            <span className="ch-sr-only">Views</span>
          </dt>
          <dd>{formatCount(views)} views</dd>
        </div>
        <div>
          <dt>
            <Users size={14} aria-hidden="true" />
            <span className="ch-sr-only">Subscribers</span>
          </dt>
          <dd>{formatCount(subscribers)} subscribers</dd>
        </div>
      </dl>

      <span className="ch-card-cta">
        {own ? 'Open my channel' : 'Visit channel'}
        <ArrowRight size={16} aria-hidden="true" />
      </span>
    </Link>
  )
}

function ChannelSkeleton() {
  return (
    <div className="ch-card ch-skeleton" aria-hidden="true">
      <span className="ch-skeleton-avatar" />
      <span className="ch-skeleton-line ch-w-60" />
      <span className="ch-skeleton-line ch-w-40" />
      <span className="ch-skeleton-line ch-w-90" />
      <span className="ch-skeleton-line ch-w-75" />
      <span className="ch-skeleton-pill" />
    </div>
  )
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div className="ch-stat">
      <div className="ch-stat-label">
        <Icon size={16} aria-hidden="true" />
        <span>{label}</span>
      </div>
      <p className="ch-stat-value">{value}</p>
    </div>
  )
}

function EmptyState({ search, onClear }) {
  return (
    <div className="ch-state">
      <span className="ch-state-icon">
        <Users size={32} aria-hidden="true" />
      </span>
      <h3>{search ? 'No channels found' : 'The community is waiting'}</h3>
      <p>
        {search
          ? 'Try searching with a different name or username.'
          : 'Channels will appear here when creators join Anime Vault.'}
      </p>
      {search && (
        <button type="button" className="ch-btn-secondary" onClick={onClear}>
          <X size={16} aria-hidden="true" />
          Clear search
        </button>
      )}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Channels() {
  const user = useAuthStore((state) => state.user)
  const profile = useAuthStore((state) => state.profile)

  const [channels, setChannels] = useState([])
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState('newest')
  const [activeTab, setActiveTab] = useState('discover')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const requestRef = useRef(0)
  const mountedRef = useRef(false)

  const loadChannels = useCallback(async () => {
    const requestId = ++requestRef.current

    setLoading(true)
    setError('')

    try {
      const result = await channelService.getChannels()

      if (!mountedRef.current || requestId !== requestRef.current) return

      if (result?.error) throw result.error

      setChannels(Array.isArray(result?.data) ? result.data : [])
    } catch (err) {
      if (!mountedRef.current || requestId !== requestRef.current) return

      setError(err?.message || 'Unable to load channels.')
    } finally {
      if (mountedRef.current && requestId === requestRef.current) {
        setLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    mountedRef.current = true
    loadChannels()

    return () => {
      mountedRef.current = false
    }
  }, [loadChannels])

  const myChannel = useMemo(() => {
    if (!user?.id) return null

    const existingChannel = channels.find(
      (channel) => channel.id === user.id,
    )

    return {
      ...existingChannel,
      id: user.id,
      displayName:
        profile?.displayName ||
        profile?.display_name ||
        profile?.full_name ||
        existingChannel?.displayName ||
        existingChannel?.display_name ||
        user.user_metadata?.displayName ||
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        'Anime Vault User',
      username:
        profile?.username ||
        existingChannel?.username ||
        user.user_metadata?.username ||
        'user',
      avatarUrl:
        profile?.avatarUrl ||
        profile?.avatar_url ||
        profile?.avatar ||
        existingChannel?.avatarUrl ||
        existingChannel?.avatar_url ||
        user.user_metadata?.avatar_url ||
        user.user_metadata?.picture ||
        null,
      bio: profile?.bio || existingChannel?.bio || '',
      totalViews: getChannelViews(existingChannel || {}),
      subscriberCount: getSubscribers(existingChannel || {}),
    }
  }, [user, profile, channels])

  const filteredChannels = useMemo(() => {
    const query = search.trim().toLowerCase()

    const filtered = query
      ? channels.filter((channel) => {
          const name = channel.displayName || channel.display_name || ''
          const username = channel.username || ''
          const bio = channel.bio || ''

          return (
            name.toLowerCase().includes(query) ||
            username.toLowerCase().includes(query) ||
            bio.toLowerCase().includes(query)
          )
        })
      : [...channels]

    if (sort === 'popular') {
      return filtered.sort((a, b) => getChannelViews(b) - getChannelViews(a))
    }

    if (sort === 'subscribers') {
      return filtered.sort((a, b) => getSubscribers(b) - getSubscribers(a))
    }

    return filtered.sort(
      (a, b) =>
        new Date(b.createdAt || b.created_at || 0).getTime() -
        new Date(a.createdAt || a.created_at || 0).getTime(),
    )
  }, [channels, search, sort])

  const totalCommunityViews = useMemo(
    () =>
      channels.reduce(
        (total, channel) => total + getChannelViews(channel),
        0,
      ),
    [channels],
  )

  const hasData = channels.length > 0
  const showSkeleton = loading && !hasData
  const showError = Boolean(error) && !hasData && !loading

  return (
    <main className="ch-page">
      <div className="ch-container">
        {/* Hero */}
        <section className="ch-hero" aria-labelledby="ch-title">
          <div className="ch-hero-copy">
            <div className="ch-eyebrow">
              <Sparkles size={15} aria-hidden="true" />
              Anime Vault Community
            </div>

            <h1 id="ch-title">
              Discover <span>Creators</span>
            </h1>

            <p>
              Explore the creators behind your favorite Shorts. Find new
              channels, discover fresh content, and become part of the
              Anime Vault community.
            </p>
          </div>

          <div className="ch-stats">
            <StatCard
              icon={Users}
              label="Channels"
              value={loading && !hasData ? '–' : formatCount(channels.length)}
            />
            <StatCard
              icon={Eye}
              label="Community views"
              value={
                loading && !hasData ? '–' : formatCount(totalCommunityViews)
              }
            />
          </div>
        </section>

        {/* Tabs */}
        <div className="ch-tabs" role="tablist" aria-label="Channel views">
          <button
            type="button"
            role="tab"
            id="ch-tab-discover"
            aria-selected={activeTab === 'discover'}
            aria-controls="ch-panel-discover"
            onClick={() => setActiveTab('discover')}
          >
            <Users size={17} aria-hidden="true" />
            Discover channels
          </button>

          <button
            type="button"
            role="tab"
            id="ch-tab-mine"
            aria-selected={activeTab === 'mine'}
            aria-controls="ch-panel-mine"
            onClick={() => setActiveTab('mine')}
          >
            <CircleUserRound size={17} aria-hidden="true" />
            My channel
          </button>
        </div>

        {/* Discover */}
        {activeTab === 'discover' && (
          <section
            id="ch-panel-discover"
            role="tabpanel"
            aria-labelledby="ch-tab-discover"
          >
            <div className="ch-toolbar">
              <div className="ch-search">
                <Search size={18} aria-hidden="true" />
                <input
                  type="search"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search creators, usernames, bios..."
                  aria-label="Search channels"
                />
              </div>

              <div className="ch-toolbar-actions">
                <select
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                  aria-label="Sort channels"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  className="ch-btn-secondary"
                  onClick={loadChannels}
                  disabled={loading}
                  aria-label="Refresh channels"
                >
                  <RefreshCw
                    size={16}
                    className={loading ? 'ch-spin' : ''}
                    aria-hidden="true"
                  />
                  <span className="ch-hide-mobile">Refresh</span>
                </button>
              </div>
            </div>

            <div className="ch-section-head">
              <h2>All channels</h2>
              <p aria-live="polite">
                {showSkeleton
                  ? 'Discovering creators...'
                  : `${filteredChannels.length} creator${
                      filteredChannels.length === 1 ? '' : 's'
                    } found`}
              </p>
            </div>

            {showSkeleton ? (
              <div
                className="ch-grid"
                role="status"
                aria-busy="true"
                aria-label="Loading channels"
              >
                {Array.from({ length: SKELETON_COUNT }, (_, index) => (
                  <ChannelSkeleton key={index} />
                ))}
              </div>
            ) : showError ? (
              <div className="ch-state is-error" role="alert">
                <span className="ch-state-icon">
                  <Users size={32} aria-hidden="true" />
                </span>
                <h3>Couldn't load channels</h3>
                <p>{error}</p>
                <button
                  type="button"
                  className="ch-btn-primary"
                  onClick={loadChannels}
                >
                  <RefreshCw size={16} aria-hidden="true" />
                  Try again
                </button>
              </div>
            ) : filteredChannels.length === 0 ? (
              <EmptyState search={search} onClear={() => setSearch('')} />
            ) : (
              <>
                {error && (
                  <p className="ch-inline-error" role="alert">
                    Couldn't refresh channels: {error}
                  </p>
                )}

                <div className="ch-grid">
                  {filteredChannels.map((channel) => (
                    <ChannelCard
                      key={channel.id}
                      channel={channel}
                      own={channel.id === user?.id}
                    />
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* My channel */}
        {activeTab === 'mine' && (
          <section
            id="ch-panel-mine"
            role="tabpanel"
            aria-labelledby="ch-tab-mine"
          >
            <div className="ch-section-head is-stacked">
              <div className="ch-eyebrow">
                <Sparkles size={15} aria-hidden="true" />
                Your creator space
              </div>
              <h2>My channel</h2>
              <p>
                Your personal corner of Anime Vault. View your creator
                profile, Shorts, and channel information.
              </p>
            </div>

            {!user ? (
              <div className="ch-state">
                <span className="ch-state-icon">
                  <UserRound size={34} aria-hidden="true" />
                </span>
                <h3>Your channel awaits</h3>
                <p>
                  Sign in to access your personal channel and creator
                  profile.
                </p>
                <Link to="/login" className="ch-btn-primary">
                  Sign in
                  <ChevronRight size={16} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="ch-grid">
                {myChannel && <ChannelCard channel={myChannel} own />}
              </div>
            )}
          </section>
        )}
      </div>

      <style>{styles}</style>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Styles (Anime Vault theme variables)                                */
/* ------------------------------------------------------------------ */

const styles = `
.ch-page {
  --ch-primary: var(--theme-primary, #ff6a00);
  --ch-secondary: var(--theme-secondary, #ff8c42);
  --ch-accent: var(--theme-accent, #ffb36b);
  --ch-bg: var(--theme-background, #09090b);
  --ch-surface: var(--theme-surface, #151515);
  --ch-elevated: var(--theme-surface-elevated, #1d1d1f);
  --ch-text: var(--theme-text, #fff);
  --ch-muted: var(--theme-text-muted, #a1a1aa);
  --ch-border: var(--theme-border, rgba(255,255,255,.1));
  --ch-glow: var(--theme-glow, rgba(255,106,0,.25));
  --ch-on-primary: var(--theme-text-on-primary, #18181b);

  min-height: 100vh;
  padding: 24px 16px 72px;
  overflow-x: clip;
  background: var(--ch-bg);
  color: var(--ch-text);
}

.ch-page,
.ch-page *,
.ch-page *::before,
.ch-page *::after { box-sizing: border-box; }

.ch-container { width: 100%; max-width: 1280px; margin: 0 auto; }

.ch-sr-only,
.ch-avatar-sr {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: -1px;
  padding: 0;
  overflow: hidden;
  clip: rect(0,0,0,0);
  white-space: nowrap;
  border: 0;
}

.ch-page a:focus-visible,
.ch-page button:focus-visible,
.ch-page input:focus-visible,
.ch-page select:focus-visible {
  outline: 2px solid var(--ch-accent);
  outline-offset: 3px;
}

/* Hero */
.ch-hero {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 28px;
  margin-bottom: 32px;
  padding: 28px 24px;
  overflow: hidden;
  border: 1px solid var(--ch-border);
  border-radius: 28px;
  background:
    radial-gradient(ellipse at 90% -10%, color-mix(in srgb, var(--ch-primary) 20%, transparent), transparent 55%),
    radial-gradient(ellipse at 0% 120%, color-mix(in srgb, var(--ch-secondary) 10%, transparent), transparent 50%),
    var(--ch-surface);
}

.ch-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .18em;
  text-transform: uppercase;
  color: var(--theme-text-brand, var(--ch-primary));
}

.ch-hero h1 {
  margin: 14px 0 0;
  font-size: clamp(32px, 6vw, 56px);
  line-height: 1.04;
  font-weight: 900;
  letter-spacing: -.025em;
}

.ch-hero h1 span { color: var(--theme-text-brand, var(--ch-primary)); }

.ch-hero p {
  max-width: 560px;
  margin: 16px 0 0;
  font-size: 15px;
  line-height: 1.7;
  color: var(--ch-muted);
}

.ch-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  width: 100%;
}

.ch-stat {
  padding: 16px 18px;
  border: 1px solid var(--ch-border);
  border-radius: 18px;
  background: color-mix(in srgb, var(--ch-bg) 55%, transparent);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

.ch-stat-label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ch-muted);
}

.ch-stat-label svg { color: var(--ch-accent); }

.ch-stat-value {
  margin: 8px 0 0;
  font-size: 28px;
  font-weight: 900;
  letter-spacing: -.02em;
  font-variant-numeric: tabular-nums;
}

/* Tabs */
.ch-tabs {
  display: flex;
  gap: 4px;
  margin-bottom: 28px;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--ch-border);
}

.ch-tabs::-webkit-scrollbar { display: none; }

.ch-tabs button {
  flex: 0 0 auto;
  min-height: 48px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0 18px;
  margin-bottom: -1px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--ch-muted);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: color .18s ease, border-color .18s ease;
}

.ch-tabs button:hover { color: var(--ch-text); }

.ch-tabs button[aria-selected="true"] {
  color: var(--ch-accent);
  border-bottom-color: var(--ch-primary);
}

/* Toolbar */
.ch-toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 28px;
}

.ch-search { position: relative; width: 100%; }

.ch-search svg {
  position: absolute;
  left: 16px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--ch-accent);
  opacity: .8;
  pointer-events: none;
}

.ch-search input,
.ch-toolbar select {
  width: 100%;
  min-height: 48px;
  border: 1px solid var(--ch-border);
  border-radius: 16px;
  background: var(--ch-surface);
  color: var(--ch-text);
  font: inherit;
  font-size: 14px;
  transition: border-color .18s ease, box-shadow .18s ease;
}

.ch-search input { padding: 0 16px 0 46px; }
.ch-toolbar select { padding: 0 14px; }

.ch-search input::placeholder { color: var(--ch-muted); opacity: .7; }

.ch-search input:focus,
.ch-toolbar select:focus {
  border-color: var(--ch-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--ch-primary) 14%, transparent);
}

.ch-toolbar-actions { display: flex; gap: 10px; }
.ch-toolbar-actions select { flex: 1 1 auto; min-width: 0; }

/* Buttons */
.ch-btn-primary,
.ch-btn-secondary {
  min-height: 48px;
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 16px;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  text-decoration: none;
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease, border-color .18s ease, box-shadow .18s ease;
}

.ch-btn-primary {
  border: 1px solid transparent;
  background: var(--ch-primary);
  color: var(--ch-on-primary);
}

.ch-btn-primary:hover {
  background: var(--ch-secondary);
  transform: translateY(-1px);
  box-shadow: 0 10px 28px -10px var(--ch-glow);
}

.ch-btn-secondary {
  border: 1px solid var(--ch-border);
  background: var(--ch-elevated);
  color: var(--ch-text);
}

.ch-btn-secondary:hover:not(:disabled) { border-color: var(--ch-primary); }
.ch-btn-secondary:disabled { opacity: .55; cursor: not-allowed; }

.ch-spin { animation: ch-spin 1s linear infinite; }
@keyframes ch-spin { to { transform: rotate(360deg); } }

/* Section header */
.ch-section-head {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 22px;
}

.ch-section-head h2 {
  margin: 0;
  font-size: 24px;
  font-weight: 900;
  letter-spacing: -.015em;
}

.ch-section-head p {
  margin: 0;
  font-size: 13px;
  color: var(--ch-muted);
  line-height: 1.7;
  max-width: 560px;
}

.ch-section-head.is-stacked { gap: 10px; margin-bottom: 26px; }

.ch-inline-error {
  margin: 0 0 16px;
  padding: 12px 16px;
  border: 1px solid color-mix(in srgb, #ff5c5c 35%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, #ff5c5c 8%, transparent);
  color: var(--ch-text);
  font-size: 13px;
}

/* Grid + cards */
.ch-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 18px;
}

.ch-card {
  position: relative;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 26px 20px 20px;
  overflow: hidden;
  border: 1px solid var(--ch-border);
  border-radius: 24px;
  background: var(--ch-surface);
  color: var(--ch-text);
  text-align: center;
  text-decoration: none;
  transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
}

.ch-card::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(ellipse at 50% -10%, color-mix(in srgb, var(--ch-primary) 14%, transparent), transparent 60%);
  opacity: .6;
  transition: opacity .25s ease;
  pointer-events: none;
}

.ch-card > * { position: relative; }

.ch-card:hover {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--ch-primary) 55%, transparent);
  box-shadow: 0 24px 60px -24px var(--ch-glow);
}

.ch-card:hover::before { opacity: 1; }

.ch-badge {
  position: absolute;
  top: 14px;
  right: 14px;
  padding: 5px 10px;
  border: 1px solid color-mix(in srgb, var(--ch-primary) 40%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--ch-primary) 14%, transparent);
  color: var(--ch-accent);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.ch-card-avatar { position: relative; margin-bottom: 16px; }

.ch-avatar {
  position: relative;
  width: 96px;
  height: 96px;
  display: grid;
  place-items: center;
  overflow: hidden;
  border-radius: 999px;
  border: 2px solid color-mix(in srgb, var(--ch-primary) 50%, transparent);
  background: var(--ch-elevated);
  color: var(--ch-accent);
  box-shadow: 0 0 36px -10px var(--ch-glow);
}

.ch-avatar img { width: 100%; height: 100%; object-fit: cover; }

.ch-card-mark {
  position: absolute;
  right: -2px;
  bottom: -2px;
  width: 30px;
  height: 30px;
  display: grid;
  place-items: center;
  border: 3px solid var(--ch-surface);
  border-radius: 999px;
  background: var(--ch-primary);
  color: var(--ch-on-primary);
}

.ch-card-body { width: 100%; min-width: 0; }

.ch-card-name {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 17px;
  font-weight: 800;
  transition: color .2s ease;
}

.ch-card:hover .ch-card-name { color: var(--ch-accent); }

.ch-card-handle {
  margin: 4px 0 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 13px;
  color: var(--theme-text-brand-muted, var(--ch-secondary));
}

.ch-card-bio {
  margin: 14px 0 0;
  min-height: 44px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ch-muted);
}

.ch-card-stats {
  width: 100%;
  margin: 16px 0 0;
  padding: 12px 0;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 8px 16px;
  border-top: 1px solid var(--ch-border);
  border-bottom: 1px solid var(--ch-border);
}

.ch-card-stats > div {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ch-muted);
}

.ch-card-stats dt { display: inline-flex; color: var(--ch-accent); }
.ch-card-stats dd { margin: 0; font-variant-numeric: tabular-nums; }

.ch-card-cta {
  width: 100%;
  margin-top: 16px;
  min-height: 46px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 14px;
  background: var(--ch-primary);
  color: var(--ch-on-primary);
  font-size: 14px;
  font-weight: 800;
  transition: background-color .2s ease;
}

.ch-card-cta svg { transition: transform .2s ease; }
.ch-card:hover .ch-card-cta { background: var(--ch-secondary); }
.ch-card:hover .ch-card-cta svg { transform: translateX(4px); }

/* Skeleton */
.ch-skeleton { gap: 12px; pointer-events: none; }
.ch-skeleton:hover { transform: none; box-shadow: none; border-color: var(--ch-border); }
.ch-skeleton::before { display: none; }

.ch-skeleton-avatar,
.ch-skeleton-line,
.ch-skeleton-pill {
  position: relative;
  display: block;
  overflow: hidden;
  background: var(--ch-elevated);
}

.ch-skeleton-avatar { width: 96px; height: 96px; border-radius: 999px; margin-bottom: 6px; }
.ch-skeleton-line { height: 12px; border-radius: 999px; }
.ch-skeleton-pill { width: 100%; height: 46px; border-radius: 14px; margin-top: 10px; }

.ch-w-40 { width: 40%; }
.ch-w-60 { width: 60%; }
.ch-w-75 { width: 75%; }
.ch-w-90 { width: 90%; }

.ch-skeleton-avatar::after,
.ch-skeleton-line::after,
.ch-skeleton-pill::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.07) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: ch-shimmer 1.4s linear infinite;
}

@keyframes ch-shimmer {
  from { background-position: 120% 0; }
  to { background-position: -120% 0; }
}

/* States */
.ch-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 320px;
  padding: 48px 24px;
  border: 1px solid var(--ch-border);
  border-radius: 24px;
  background: var(--ch-surface);
  text-align: center;
}

.ch-state-icon {
  width: 76px;
  height: 76px;
  display: grid;
  place-items: center;
  margin-bottom: 8px;
  border: 1px solid color-mix(in srgb, var(--ch-primary) 35%, transparent);
  border-radius: 24px;
  background: color-mix(in srgb, var(--ch-primary) 12%, var(--ch-surface));
  color: var(--ch-accent);
  box-shadow: 0 0 48px -12px var(--ch-glow);
}

.ch-state h3 { margin: 0; font-size: 20px; font-weight: 800; }

.ch-state p {
  max-width: 400px;
  margin: 0 0 10px;
  font-size: 14px;
  line-height: 1.7;
  color: var(--ch-muted);
}

.ch-state.is-error { border-color: color-mix(in srgb, #ff5c5c 30%, transparent); }

/* Breakpoints */
@media (min-width: 640px) {
  .ch-page { padding: 40px 24px 80px; }
  .ch-hero { padding: 40px 36px; }
  .ch-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ch-toolbar { flex-direction: row; align-items: center; justify-content: space-between; }
  .ch-search { max-width: 440px; }
  .ch-toolbar-actions select { flex: 0 0 auto; width: auto; min-width: 190px; }
}

@media (min-width: 1024px) {
  .ch-page { padding: 48px 32px 96px; }
  .ch-hero {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    padding: 52px 48px;
  }
  .ch-stats { max-width: 400px; }
  .ch-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (min-width: 1280px) {
  .ch-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
}

@media (max-width: 639px) {
  .ch-hide-mobile { display: none; }
  .ch-toolbar-actions .ch-btn-secondary { padding: 0 16px; }
}

@media (prefers-reduced-motion: reduce) {
  .ch-page *,
  .ch-page *::before,
  .ch-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`