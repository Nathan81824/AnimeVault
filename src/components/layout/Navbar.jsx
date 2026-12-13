import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import {
  Search,
  Menu,
  X,
  UserRound,
  Library,
  Upload,
  Settings,
  LogOut,
  ChevronDown,
  Compass,
  Home,
  Clapperboard,
  Bell,
  Heart,
  MessageCircle,
  MessageSquare,
  UserPlus,
  Users,
  Check,
  CheckCheck,
  Trash2,
  LoaderCircle,
  Sparkles,
  RefreshCw,
} from 'lucide-react'

import { useAuthStore } from '../../features/auth/authStore'
import notificationService from '../../features/notifications/notificationService'
import SearchBox from '../search/SearchBox'
import useSearchStore from '../../features/search/searchStore'

const navLinks = [
  { name: 'Home', path: '/', icon: Home },
  { name: 'Explore', path: '/explore', icon: Compass },
  { name: 'Shorts', path: '/shorts', icon: Clapperboard },
]

const notificationIcons = {
  like: Heart,
  comment: MessageCircle,
  reply: MessageSquare,
  subscription: UserPlus,
  message: MessageCircle,
  community: Users,
}

function formatNotificationTime(dateString) {
  if (!dateString) return ''

  const date = new Date(dateString)

  if (Number.isNaN(date.getTime())) return ''

  const seconds = Math.floor((Date.now() - date.getTime()) / 1000)

  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`

  return date.toLocaleDateString()
}

function NotificationAvatar({ notification }) {
  const actor = notification.actor

  if (actor?.avatar_url) {
    return (
      <img
        src={actor.avatar_url}
        alt=""
        className="nv-avatar-ring h-10 w-10 shrink-0 rounded-full object-cover"
      />
    )
  }

  const Icon = notificationIcons[notification.type] || Sparkles

  return (
    <span className="nv-notif-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full">
      <Icon size={18} />
    </span>
  )
}

function Avatar({ avatarUrl, displayName, size = 'h-9 w-9' }) {
  const initial = displayName?.charAt(0)?.toUpperCase() || 'A'

  return (
    <span
      className={`nv-avatar relative flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-full font-black`}
    >
      {avatarUrl ? (
        <img
          src={avatarUrl}
          alt={`${displayName}'s profile`}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        initial
      )}
    </span>
  )
}

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const [notifications, setNotifications] = useState([])
  const [notificationsLoading, setNotificationsLoading] = useState(false)
  const [notificationsError, setNotificationsError] = useState('')

  const notificationRef = useRef(null)
  const profileRef = useRef(null)
  const notificationSoundRef = useRef(null)
  const soundUnlockedRef = useRef(false)
  const notificationsOpenRef = useRef(false)
  const loadNotificationsRef = useRef(null)

  const navigate = useNavigate()
  const location = useLocation()

  const liveQuery = useSearchStore((state) => state.liveQuery)
  const setLiveQuery = useSearchStore((state) => state.setLiveQuery)

  // Home shows live results while you type. Leaving Home ends that (and clears the box).
  useEffect(() => {
    if (location.pathname !== '/') setLiveQuery('')
  }, [location.pathname, setLiveQuery])

  const user = useAuthStore((state) => state.user)
  const profile = useAuthStore((state) => state.profile)
  const fetchMyProfile = useAuthStore((state) => state.fetchMyProfile)
  const signOut = useAuthStore((state) => state.signOut)
  const isSubmitting = useAuthStore((state) => state.isSubmitting)

  useEffect(() => {
    notificationsOpenRef.current = notificationsOpen
  }, [notificationsOpen])

  useEffect(() => {
    const audio = new Audio(
      `${import.meta.env.BASE_URL}Sound/notification-sound.mp3`
    )

    audio.preload = 'auto'
    audio.volume = 0.45

    notificationSoundRef.current = audio

    const unlockAudio = async () => {
      if (soundUnlockedRef.current) return

      try {
        audio.muted = true
        audio.currentTime = 0

        await audio.play()

        audio.pause()
        audio.currentTime = 0
        audio.muted = false

        soundUnlockedRef.current = true

        document.removeEventListener('pointerdown', unlockAudio, true)
        document.removeEventListener('keydown', unlockAudio, true)
      } catch (error) {
        audio.muted = false
        console.debug('Waiting for audio permission:', error)
      }
    }

    document.addEventListener('pointerdown', unlockAudio, true)
    document.addEventListener('keydown', unlockAudio, true)

    return () => {
      document.removeEventListener('pointerdown', unlockAudio, true)
      document.removeEventListener('keydown', unlockAudio, true)

      audio.pause()
      audio.removeAttribute('src')
      audio.load()

      notificationSoundRef.current = null
    }
  }, [])

  const playNotificationSound = useCallback(() => {
    const audio = notificationSoundRef.current

    if (!audio || !soundUnlockedRef.current) return

    audio.currentTime = 0

    audio.play().catch((error) => {
      console.error('Could not play notification sound:', error)
    })
  }, [])

  useEffect(() => {
    if (user?.id && !profile) {
      fetchMyProfile()
    }
  }, [user?.id, profile, fetchMyProfile])

  useEffect(() => {
    setMobileOpen(false)
    setProfileOpen(false)
    setNotificationsOpen(false)
  }, [user?.id])

  const loadNotifications = useCallback(async () => {
    if (!user?.id) {
      setNotifications([])
      return
    }

    setNotificationsLoading(true)
    setNotificationsError('')

    try {
      const result = await notificationService.getNotifications(user.id, 15)
      setNotifications(Array.isArray(result) ? result : [])
    } catch (error) {
      console.error('Failed to load notifications:', error)
      setNotificationsError('Could not load notifications.')
    } finally {
      setNotificationsLoading(false)
    }
  }, [user?.id])

  useEffect(() => {
    loadNotificationsRef.current = loadNotifications
  }, [loadNotifications])

  useEffect(() => {
    if (!user?.id) {
      setUnreadCount(0)
      setNotifications([])
      return
    }

    let active = true
    let channel

    const loadInitialCount = async () => {
      try {
        const count = await notificationService.getUnreadCount(user.id)

        if (active) {
          setUnreadCount(count)
        }
      } catch (error) {
        console.error('Failed to load notification count:', error)
      }
    }

    loadInitialCount()

    try {
      channel = notificationService.subscribeToNotifications(
        user.id,
        async (payload) => {
          if (!active) return

          if (payload?.eventType && payload.eventType !== 'INSERT') {
            return
          }

          playNotificationSound()

          try {
            const count = await notificationService.getUnreadCount(user.id)

            if (active) {
              setUnreadCount(count)
            }
          } catch (error) {
            console.error('Failed to refresh unread count:', error)
          }

          if (notificationsOpenRef.current) {
            loadNotificationsRef.current?.()
          }
        }
      )
    } catch (error) {
      console.error('Failed to subscribe to notifications:', error)
    }

    return () => {
      active = false

      if (channel) {
        notificationService.unsubscribeFromNotifications(channel)
      }
    }
  }, [user?.id, playNotificationSound])

  useEffect(() => {
    if (!notificationsOpen) return

    loadNotifications()

    const handleOutsideClick = (event) => {
      if (
        notificationRef.current &&
        !notificationRef.current.contains(event.target)
      ) {
        setNotificationsOpen(false)
      }
    }

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setNotificationsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [notificationsOpen, loadNotifications])

  useEffect(() => {
    if (!mobileOpen) return

    const handleEscape = (event) => {
      if (event.key === 'Escape') {
        setMobileOpen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)

    return () => window.removeEventListener('keydown', handleEscape)
  }, [mobileOpen])

  const displayName =
    profile?.displayName ||
    profile?.username ||
    user?.user_metadata?.display_name ||
    user?.user_metadata?.username ||
    user?.name ||
    user?.username ||
    user?.email?.split('@')[0] ||
    'Anime Fan'

  const avatarUrl =
    profile?.avatarUrl ||
    profile?.avatar_url ||
    user?.user_metadata?.avatar_url ||
    user?.avatarUrl ||
    null

  const profilePath = user?.id
    ? `/profile/${profile?.username || user.id}`
    : '/profile'

  const channelPath = user?.id ? `/channel/${user.id}` : '/channel'

  const closeMenus = () => {
    setMobileOpen(false)
    setProfileOpen(false)
    setNotificationsOpen(false)
  }

  const handleSignOut = async () => {
    closeMenus()

    const result = await signOut()

    if (result !== false) {
      navigate('/login', { replace: true })
    }
  }

  const markNotificationRead = async (notification) => {
    if (notification.is_read) return

    try {
      await notificationService.markAsRead(notification.id)

      setNotifications((current) =>
        current.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item
        )
      )

      setUnreadCount((current) => Math.max(0, current - 1))
    } catch (error) {
      console.error('Failed to mark notification as read:', error)
    }
  }

  const handleNotificationClick = async (notification) => {
    await markNotificationRead(notification)

    setNotificationsOpen(false)
    setMobileOpen(false)

    if (notification.link) {
      navigate(notification.link)
    }
  }

  const handleMarkAllRead = async () => {
    if (!user?.id || unreadCount === 0) return

    try {
      await notificationService.markAllAsRead(user.id)

      setNotifications((current) =>
        current.map((item) => ({ ...item, is_read: true }))
      )

      setUnreadCount(0)
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error)
    }
  }

  const handleDeleteNotification = async (notificationId) => {
    try {
      const notification = notifications.find(
        (item) => item.id === notificationId
      )

      await notificationService.deleteNotification(notificationId)

      setNotifications((current) =>
        current.filter((item) => item.id !== notificationId)
      )

      if (notification && !notification.is_read) {
        setUnreadCount((current) => Math.max(0, current - 1))
      }
    } catch (error) {
      console.error('Failed to delete notification:', error)
    }
  }

  const profileItems = [
    { label: 'My Profile', path: profilePath, icon: UserRound },
    { label: 'My Channel', path: channelPath, icon: Clapperboard },
    { label: 'My Vault', path: '/my-vault', icon: Library },
    { label: 'Upload Video', path: '/upload', icon: Upload },
    { label: 'Settings', path: '/settings', icon: Settings },
  ]

  // Rendered through a plain function call (not <Component />) so React does not
  // remount the whole dropdown, and reset its scroll position, on every state change.
  const renderNotificationDropdown = () => (
    <div
      role="dialog"
      aria-label="Notifications"
      className="nv-notif-panel absolute right-0 top-full z-[150] w-[min(92vw,390px)] pt-2"
    >
      <div className="nv-menu overflow-hidden rounded-2xl">
        <div className="nv-divider-b flex items-center justify-between px-4 py-4">
          <div>
            <h3 className="text-base font-black">Notifications</h3>
            <p className="nv-muted mt-0.5 text-xs">
              {unreadCount > 0
                ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}`
                : 'You are all caught up'}
            </p>
          </div>

          <div className="flex items-center gap-1">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                title="Mark all as read"
                aria-label="Mark all notifications as read"
                className="nv-icon-btn nv-icon-btn-sm"
              >
                <CheckCheck size={18} />
              </button>
            )}

            <button
              type="button"
              onClick={() => setNotificationsOpen(false)}
              aria-label="Close notifications"
              className="nv-icon-btn nv-icon-btn-sm"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="max-h-[430px] overflow-y-auto">
          {notificationsLoading && notifications.length === 0 ? (
            <div className="nv-muted flex items-center justify-center gap-3 px-5 py-12 text-sm">
              <LoaderCircle size={18} className="nv-accent animate-spin" />
              Loading notifications...
            </div>
          ) : notificationsError ? (
            <div className="px-5 py-10 text-center">
              <p className="nv-error text-sm">{notificationsError}</p>
              <button
                type="button"
                onClick={loadNotifications}
                className="nv-link-text mt-3 text-xs font-bold"
              >
                Try again
              </button>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center px-6 py-12 text-center">
              <span className="nv-notif-icon flex h-14 w-14 items-center justify-center rounded-2xl">
                <Bell size={25} />
              </span>

              <p className="mt-4 font-bold">No notifications yet</p>

              <p className="nv-muted mt-1 text-xs">
                Activity from your Anime Vault community will appear here.
              </p>
            </div>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification.id}
                className={`nv-notif group flex gap-3 px-3 py-3 ${
                  !notification.is_read ? 'is-unread' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleNotificationClick(notification)}
                  className="flex min-w-0 flex-1 items-start gap-3 text-left"
                >
                  <NotificationAvatar notification={notification} />

                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <span className="line-clamp-2 text-sm font-semibold leading-5">
                        {notification.title || 'New notification'}
                      </span>

                      {!notification.is_read && (
                        <span
                          className="nv-unread-dot mt-1.5 h-2 w-2 shrink-0 rounded-full"
                          aria-label="Unread"
                        />
                      )}
                    </span>

                    {notification.body && (
                      <span className="nv-muted mt-1 line-clamp-2 block text-xs leading-5">
                        {notification.body}
                      </span>
                    )}

                    <span className="nv-muted mt-1.5 block text-[11px]">
                      {formatNotificationTime(notification.created_at)}
                    </span>
                  </span>
                </button>

                <div className="flex shrink-0 flex-col items-center gap-1">
                  {!notification.is_read && (
                    <button
                      type="button"
                      title="Mark as read"
                      aria-label="Mark notification as read"
                      onClick={() => markNotificationRead(notification)}
                      className="nv-icon-btn nv-icon-btn-sm"
                    >
                      <Check size={15} />
                    </button>
                  )}

                  <button
                    type="button"
                    title="Delete notification"
                    aria-label="Delete notification"
                    onClick={() => handleDeleteNotification(notification.id)}
                    className="nv-icon-btn nv-icon-btn-sm nv-icon-btn-danger"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="nv-divider-t px-4 py-3">
          <button
            type="button"
            onClick={loadNotifications}
            className="nv-btn nv-btn-ghost flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold"
          >
            <RefreshCw size={14} className={notificationsLoading ? 'animate-spin' : ''} />
            Refresh notifications
          </button>
        </div>
      </div>
    </div>
  )

  return (
    <header
      id="site-navbar"
      className="sticky top-0 isolate z-[100] w-full"
    >
      {/* The blur lives on its own layer: backdrop-filter on the header itself would
          trap the mobile overlay (position: fixed) inside the 64px header. */}
      <div className="nv-header-bg absolute inset-0 -z-10" aria-hidden="true" />

      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          onClick={closeMenus}
          className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-2"
          aria-label="Anime Vault home"
        >
          <img
            src={`${import.meta.env.BASE_URL}anime-vault-logo.png`}
            alt="Anime Vault"
            className="h-14 w-14 shrink-0 object-contain sm:h-16 sm:w-16"
          />

          <span className="nv-wordmark whitespace-nowrap text-base font-black tracking-tight sm:text-xl">
            Anime<span className="nv-accent">Vault</span>
          </span>
        </Link>

        <nav
          className="ml-4 hidden items-center gap-1 md:flex"
          aria-label="Main navigation"
        >
          {navLinks.map(({ name, path }) => (
            <NavLink
              key={path}
              to={path}
              end={path === '/'}
              className={({ isActive }) =>
                `nv-link rounded-xl px-3.5 py-2 text-sm font-semibold ${
                  isActive ? 'is-active' : ''
                }`
              }
            >
              {name}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden lg:block">
            <SearchBox
              variant="navbar"
              placeholder="Search Anime Vault"
              initialValue={liveQuery}
              onLiveChange={(query) =>
                setLiveQuery(location.pathname === '/' ? query : '')
              }
              onSubmit={(query) => {
                closeMenus()
                navigate(`/search?q=${encodeURIComponent(query)}`)
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => {
              closeMenus()
              navigate('/search')
            }}
            aria-label="Search"
            className="nv-search"
          >
            <Search size={19} />
          </button>

          {user && (
            <div className="relative" ref={notificationRef}>
              <button
                type="button"
                onClick={() => {
                  setNotificationsOpen((open) => !open)
                  setProfileOpen(false)
                  setMobileOpen(false)
                }}
                aria-label={
                  unreadCount
                    ? `Notifications, ${unreadCount} unread`
                    : 'Notifications'
                }
                aria-expanded={notificationsOpen}
                aria-haspopup="dialog"
                className={`nv-icon-btn relative ${notificationsOpen ? 'is-open' : ''}`}
              >
                <Bell size={20} />

                {unreadCount > 0 && (
                  <span className="nv-count absolute right-0 top-0 flex min-w-[18px] items-center justify-center rounded-full px-1 text-[9px] font-black leading-[14px]">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && renderNotificationDropdown()}
            </div>
          )}

          {!user && (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                to="/login"
                className="nv-btn nv-btn-ghost rounded-xl px-4 py-2 text-sm font-semibold"
              >
                Sign In
              </Link>

              <Link
                to="/signup"
                className="nv-btn nv-btn-primary rounded-xl px-4 py-2 text-sm font-bold"
              >
                Get Started
              </Link>
            </div>
          )}

          {user && (
            <div
              ref={profileRef}
              className="relative hidden sm:block"
              onMouseEnter={() => setProfileOpen(true)}
              onMouseLeave={() => setProfileOpen(false)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setProfileOpen(false)
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((open) => !open)
                  setNotificationsOpen(false)
                }}
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                aria-haspopup="menu"
                className={`nv-profile-btn flex items-center gap-2 rounded-full p-1.5 pr-2 ${
                  profileOpen ? 'is-open' : ''
                }`}
              >
                <Avatar avatarUrl={avatarUrl} displayName={displayName} />

                <ChevronDown
                  size={15}
                  className={`nv-chevron transition-transform ${
                    profileOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {profileOpen && (
                // The outer wrapper has top padding instead of a margin so the pointer
                // never crosses a dead gap, which used to close the menu mid-move.
                <div
                  role="menu"
                  className="absolute right-0 top-full z-[120] w-64 pt-2"
                >
                  <div className="nv-menu overflow-hidden rounded-2xl p-2">
                    <Link
                      to={profilePath}
                      role="menuitem"
                      onClick={closeMenus}
                      className="nv-menu-item flex items-center gap-3 rounded-xl px-3 py-3"
                    >
                      <Avatar
                        avatarUrl={avatarUrl}
                        displayName={displayName}
                        size="h-10 w-10"
                      />

                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">
                          {displayName}
                        </span>

                        <span className="nv-muted block truncate text-xs">
                          View your profile
                        </span>
                      </span>
                    </Link>

                    <div className="nv-divider-t my-2" />

                    {profileItems.map(({ label, path, icon: Icon }) => (
                      <Link
                        key={label}
                        to={path}
                        role="menuitem"
                        onClick={closeMenus}
                        className="nv-menu-item flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm"
                      >
                        <Icon size={17} />
                        {label}
                      </Link>
                    ))}

                    <div className="nv-divider-t my-2" />

                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleSignOut}
                      disabled={isSubmitting}
                      className="nv-menu-item nv-menu-item-danger flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm disabled:opacity-50"
                    >
                      <LogOut size={17} />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {user && (
            <Link
              to={profilePath}
              onClick={closeMenus}
              aria-label="Go to your profile"
              className="flex shrink-0 items-center justify-center rounded-full transition hover:scale-105 sm:hidden"
            >
              <Avatar avatarUrl={avatarUrl} displayName={displayName} />
            </Link>
          )}

          <button
            type="button"
            onClick={() => {
              setMobileOpen((open) => !open)
              setProfileOpen(false)
              setNotificationsOpen(false)
            }}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className={`nv-icon-btn shrink-0 sm:hidden ${mobileOpen ? 'is-open' : ''}`}
          >
            {mobileOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="nv-scrim fixed inset-0 z-[998] sm:hidden"
          />

          <div className="nv-mobile-panel absolute left-0 right-0 top-full z-[999] max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain px-4 py-5 sm:hidden">
            {user && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  setNotificationsOpen(true)
                }}
                className="nv-row mb-3 flex w-full items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold"
              >
                <span className="flex items-center gap-3">
                  <Bell size={18} className="nv-accent" />
                  Notifications
                </span>

                {unreadCount > 0 && (
                  <span className="nv-count rounded-full px-2 py-0.5 text-xs font-black">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </button>
            )}

            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {navLinks.map(({ name, path, icon: Icon }) => (
                <NavLink
                  key={path}
                  to={path}
                  end={path === '/'}
                  onClick={closeMenus}
                  className={({ isActive }) =>
                    `nv-link nv-link-mobile flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold ${
                      isActive ? 'is-active' : ''
                    }`
                  }
                >
                  <Icon size={18} />
                  {name}
                </NavLink>
              ))}
            </nav>

            <div className="nv-divider-t my-4" />

            {user ? (
              <>
                <Link
                  to={profilePath}
                  onClick={closeMenus}
                  className="nv-row flex items-center gap-3 rounded-xl p-3"
                >
                  <Avatar
                    avatarUrl={avatarUrl}
                    displayName={displayName}
                    size="h-11 w-11"
                  />

                  <span className="min-w-0">
                    <span className="block truncate font-bold">
                      {displayName}
                    </span>

                    <span className="nv-accent block text-xs">
                      View your profile
                    </span>
                  </span>
                </Link>

                <div className="mt-3 flex flex-col gap-1">
                  {profileItems.map(({ label, path, icon: Icon }) => (
                    <Link
                      key={label}
                      to={path}
                      onClick={closeMenus}
                      className="nv-menu-item flex items-center gap-3 rounded-xl px-3 py-3 text-sm"
                    >
                      <Icon size={18} />
                      {label}
                    </Link>
                  ))}

                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={isSubmitting}
                    className="nv-menu-item nv-menu-item-danger flex items-center gap-3 rounded-xl px-3 py-3 text-left text-sm disabled:opacity-50"
                  >
                    <LogOut size={18} />
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-2">
                <Link
                  to="/login"
                  onClick={closeMenus}
                  className="nv-btn nv-btn-ghost rounded-xl px-4 py-3 text-center text-sm font-semibold"
                >
                  Sign In
                </Link>

                <Link
                  to="/signup"
                  onClick={closeMenus}
                  className="nv-btn nv-btn-primary rounded-xl px-4 py-3 text-center text-sm font-bold"
                >
                  Create Account
                </Link>
              </div>
            )}
          </div>
        </>
      )}

      <style>{`
        /*
         * Scoped to #site-navbar so no other component is affected.
         * Every foreground colour is paired with its own background through the
         * contrast-aware tokens theme.js calculates (--theme-text-on-*), so text
         * is readable on every theme. Colours are set here, not with Tailwind
         * colour utilities, because the global button/a resets in index.css are
         * unlayered and would otherwise override them.
         */
        #site-navbar {
          --nv-bg: var(--theme-background, #09090b);
          --nv-surface: var(--theme-surface, #151515);
          --nv-elevated: var(--theme-surface-elevated, #1d1d1f);
          --nv-border: var(--theme-border, rgba(255, 255, 255, 0.1));
          --nv-primary: var(--theme-primary, #ff6a00);
          --nv-secondary: var(--theme-secondary, #ff8c42);
          --nv-glow: var(--theme-glow, rgba(255, 106, 0, 0.25));

          --nv-on-bg: var(--theme-text-on-background, #ffffff);
          --nv-on-elevated: var(--theme-text-on-elevated, #ffffff);
          --nv-on-primary: var(--theme-text-on-primary, #18181b);
          --nv-on-secondary: var(--theme-text-on-secondary, #18181b);

          --nv-muted: var(--theme-text-muted, #a1a1aa);
          --nv-brand: var(--theme-text-brand, #ff6a00);
          --nv-danger: #f87171;

          --nv-hover: color-mix(in srgb, var(--nv-on-bg) 8%, transparent);
          --nv-tint: color-mix(in srgb, var(--nv-primary) 14%, transparent);

          color: var(--nv-on-bg);
        }

        #site-navbar .nv-header-bg {
          background-color: color-mix(in srgb, var(--nv-bg) 88%, transparent);
          border-bottom: 1px solid var(--nv-border);
          -webkit-backdrop-filter: blur(18px) saturate(140%);
          backdrop-filter: blur(18px) saturate(140%);
        }

        #site-navbar .nv-wordmark { color: var(--nv-on-bg); }
        #site-navbar .nv-accent { color: var(--nv-brand); }
        #site-navbar .nv-muted { color: var(--nv-muted); }
        #site-navbar .nv-error { color: var(--nv-danger); }

        #site-navbar .nv-link-text {
          color: var(--nv-brand);
          text-decoration: underline;
          text-underline-offset: 3px;
        }

        /* ---- Navigation links ---- */
        #site-navbar .nv-link {
          position: relative;
          color: var(--nv-muted);
          transition: color 180ms ease, background-color 180ms ease;
        }

        #site-navbar .nv-link:hover {
          color: var(--nv-on-bg);
          background-color: var(--nv-hover);
        }

        #site-navbar .nv-link.is-active {
          color: var(--nv-on-bg);
          background-color: var(--nv-hover);
        }

        /* The active page is marked by a bar, not only by colour. */
        #site-navbar .nv-link.is-active::after {
          content: "";
          position: absolute;
          left: 0.875rem;
          right: 0.875rem;
          bottom: 3px;
          height: 2px;
          border-radius: 2px;
          background-color: var(--nv-primary);
        }

        #site-navbar .nv-link-mobile.is-active::after { display: none; }

        #site-navbar .nv-link-mobile.is-active {
          background-color: var(--nv-tint);
          box-shadow: inset 3px 0 0 var(--nv-primary);
        }

        #site-navbar .nv-link-mobile svg { color: var(--nv-brand); }

        /* ---- Icon buttons ---- */
        #site-navbar .nv-icon-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 0.75rem;
          color: var(--nv-muted);
          background-color: transparent;
          transition: color 180ms ease, background-color 180ms ease;
        }

        #site-navbar .nv-icon-btn:hover {
          color: var(--nv-on-bg);
          background-color: var(--nv-hover);
        }

        #site-navbar .nv-icon-btn.is-open {
          color: var(--nv-brand);
          background-color: var(--nv-tint);
        }

        #site-navbar .nv-icon-btn-sm {
          width: 2rem;
          height: 2rem;
          border-radius: 0.5rem;
        }

        /* In menus the icon buttons sit on the elevated surface. */
        #site-navbar .nv-menu .nv-icon-btn { color: var(--nv-muted); }
        #site-navbar .nv-menu .nv-icon-btn:hover { color: var(--nv-brand); }

        #site-navbar .nv-icon-btn-danger:hover {
          color: var(--nv-danger);
          background-color: color-mix(in srgb, var(--nv-danger) 14%, transparent);
        }

        #site-navbar .nv-menu .nv-icon-btn-danger:hover { color: var(--nv-danger); }

        /* ---- Search ---- */
        #site-navbar .nv-search {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          width: 2.5rem;
          height: 2.5rem;
          border-radius: 0.75rem;
          color: var(--nv-muted);
          border: 1px solid transparent;
          transition: color 180ms ease, background-color 180ms ease, border-color 180ms ease;
        }

        #site-navbar .nv-search:hover {
          color: var(--nv-on-bg);
          background-color: var(--nv-hover);
        }

        /* From 1024px the full SearchBox replaces this icon button. */
        @media (min-width: 1024px) {
          #site-navbar .nv-search { display: none; }
        }

        /* ---- Buttons ---- */
        #site-navbar .nv-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 1px solid transparent;
          transition:
            background-color 180ms ease,
            border-color 180ms ease,
            box-shadow 180ms ease,
            transform 180ms ease;
        }

        #site-navbar .nv-btn-primary {
          background-color: var(--nv-primary);
          border-color: var(--nv-primary);
          color: var(--nv-on-primary);
        }

        #site-navbar .nv-btn-primary:hover {
          background-color: var(--nv-secondary);
          border-color: var(--nv-secondary);
          color: var(--nv-on-secondary);
          box-shadow: 0 8px 24px -10px var(--nv-glow);
        }

        #site-navbar .nv-btn-ghost {
          background-color: transparent;
          border-color: var(--nv-border);
          color: var(--nv-on-bg);
        }

        #site-navbar .nv-btn-ghost:hover {
          background-color: var(--nv-tint);
          border-color: var(--nv-primary);
        }

        #site-navbar .nv-menu .nv-btn-ghost { color: var(--nv-on-elevated); }

        /* ---- Avatars ---- */
        #site-navbar .nv-avatar {
          background-color: var(--nv-primary);
          color: var(--nv-on-primary);
          border: 1px solid var(--nv-border);
        }

        #site-navbar .nv-avatar-ring { border: 1px solid var(--nv-border); }

        #site-navbar .nv-profile-btn {
          background-color: color-mix(in srgb, var(--nv-elevated) 70%, transparent);
          border: 1px solid var(--nv-border);
          transition: border-color 180ms ease, background-color 180ms ease;
        }

        #site-navbar .nv-profile-btn:hover,
        #site-navbar .nv-profile-btn.is-open {
          border-color: var(--nv-primary);
          background-color: var(--nv-elevated);
        }

        #site-navbar .nv-chevron { color: var(--nv-muted); }
        #site-navbar .nv-profile-btn.is-open .nv-chevron { color: var(--nv-brand); }

        /* ---- Badges ---- */
        #site-navbar .nv-count {
          background-color: var(--nv-primary);
          color: var(--nv-on-primary);
          border: 2px solid var(--nv-bg);
        }

        #site-navbar .nv-unread-dot { background-color: var(--nv-primary); }

        /* ---- Menus and panels ---- */
        #site-navbar .nv-menu {
          background-color: var(--nv-elevated);
          border: 1px solid var(--nv-border);
          color: var(--nv-on-elevated);
          box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.7);
        }

        #site-navbar .nv-divider-t { border-top: 1px solid var(--nv-border); }
        #site-navbar .nv-divider-b { border-bottom: 1px solid var(--nv-border); }

        #site-navbar .nv-menu-item {
          color: var(--nv-on-elevated);
          transition: color 180ms ease, background-color 180ms ease;
        }

        #site-navbar .nv-menu-item svg { color: var(--nv-muted); transition: color 180ms ease; }

        #site-navbar .nv-menu-item:hover { background-color: var(--nv-tint); }
        #site-navbar .nv-menu-item:hover svg { color: var(--nv-brand); }

        #site-navbar .nv-mobile-panel .nv-menu-item { color: var(--nv-on-bg); }

        #site-navbar .nv-menu-item-danger { color: var(--nv-danger); }
        #site-navbar .nv-menu-item-danger svg,
        #site-navbar .nv-menu-item-danger:hover svg { color: var(--nv-danger); }
        #site-navbar .nv-menu-item-danger:hover {
          background-color: color-mix(in srgb, var(--nv-danger) 14%, transparent);
        }

        #site-navbar .nv-notif {
          border-bottom: 1px solid var(--nv-border);
          transition: background-color 180ms ease;
        }

        #site-navbar .nv-notif:hover { background-color: var(--nv-hover); }
        #site-navbar .nv-notif.is-unread { background-color: var(--nv-tint); }
        #site-navbar .nv-notif.is-unread:hover {
          background-color: color-mix(in srgb, var(--nv-primary) 20%, transparent);
        }

        #site-navbar .nv-notif-icon {
          background-color: var(--nv-tint);
          border: 1px solid var(--nv-border);
          color: var(--nv-brand);
        }

        /* ---- Mobile ---- */
        #site-navbar .nv-scrim {
          background-color: rgba(0, 0, 0, 0.55);
          cursor: default;
        }

        #site-navbar .nv-mobile-panel {
          background-color: var(--nv-bg);
          border-top: 1px solid var(--nv-border);
          color: var(--nv-on-bg);
          box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.7);
        }

        #site-navbar .nv-row {
          background-color: color-mix(in srgb, var(--nv-elevated) 70%, transparent);
          border: 1px solid var(--nv-border);
          color: var(--nv-on-bg);
        }

        #site-navbar .nv-row:hover { border-color: var(--nv-primary); }

        /* On phones the notification panel spans the screen instead of overflowing it. */
        @media (max-width: 639px) {
          #site-navbar .nv-notif-panel {
            position: fixed;
            left: 0.75rem;
            right: 0.75rem;
            top: 4rem;
            width: auto;
          }
        }

        /* ---- Focus ---- */
        #site-navbar a:focus-visible,
        #site-navbar button:focus-visible {
          outline: 2px solid var(--nv-brand);
          outline-offset: 2px;
        }
      `}</style>
    </header>
  )
}