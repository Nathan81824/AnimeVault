
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Bell,
  Heart,
  MessageCircle,
  UserPlus,
  MessageSquare,
  Users,
  Check,
  CheckCheck,
  Trash2,
  ArrowLeft,
  RefreshCw,
  Inbox,
  ExternalLink,
  Clock,
  AlertCircle,
  X,
} from 'lucide-react'

import { useAuthStore } from '../features/auth/authStore'
import notificationService from '../features/notifications/notificationService'

const notificationIcons = {
  like: Heart,
  comment: MessageCircle,
  reply: MessageSquare,
  subscription: UserPlus,
  message: MessageSquare,
  community: Users,
}

const notificationColors = {
  like: 'text-pink-400 bg-pink-500/10 border-pink-500/20',
  comment: 'text-orange-400 bg-orange-500/10 border-orange-500/20',
  reply: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/20',
  subscription: 'text-purple-400 bg-purple-500/10 border-purple-500/20',
  message: 'text-blue-400 bg-blue-500/10 border-blue-500/20',
  community: 'text-green-400 bg-green-500/10 border-green-500/20',
}

function formatTime(dateString) {
  if (!dateString) return ''

  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const seconds = Math.floor((now - date) / 1000)

  if (seconds < 60) return 'Just now'
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`

  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  })
}

function getActorName(notification) {
  return (
    notification.actor?.display_name ||
    notification.actor?.username ||
    'Someone'
  )
}

function getNotificationIcon(type) {
  return notificationIcons[type] || Bell
}

function getNotificationColor(type) {
  return (
    notificationColors[type] ||
    'text-orange-400 bg-orange-500/10 border-orange-500/20'
  )
}

function NotificationAvatar({ notification }) {
  const actor = notification.actor
  const name = getActorName(notification)
  const avatar = actor?.avatar_url

  return (
    <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-orange-500/20 bg-gradient-to-br from-orange-500/20 to-black text-sm font-black text-orange-300">
      {avatar ? (
        <img
          src={avatar}
          alt={`${name}'s avatar`}
          className="absolute inset-0 h-full w-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
          }}
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </div>
  )
}

function NotificationCard({
  notification,
  onMarkRead,
  onDelete,
  onNavigate,
  busy,
}) {
  const Icon = getNotificationIcon(notification.type)
  const color = getNotificationColor(notification.type)
  const unread = !notification.is_read

  return (
    <article
      className={`group relative flex gap-3 rounded-2xl border p-4 transition sm:gap-4 ${
        unread
          ? 'border-orange-500/20 bg-orange-500/[0.045] hover:border-orange-500/35'
          : 'border-white/[0.07] bg-[#111113] hover:border-white/15'
      }`}
    >
      {unread && (
        <span
          className="absolute left-0 top-5 h-8 w-1 rounded-r-full bg-orange-500"
          aria-label="Unread"
        />
      )}

      <NotificationAvatar notification={notification} />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`flex h-7 w-7 items-center justify-center rounded-lg border ${color}`}
          >
            <Icon size={14} />
          </span>

          {unread && (
            <span className="rounded-full bg-orange-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-orange-400">
              New
            </span>
          )}
        </div>

        <h3 className="mt-2 break-words text-sm font-bold leading-relaxed text-white">
          {notification.title || `${getActorName(notification)} interacted with you`}
        </h3>

        {notification.body && (
          <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-400">
            {notification.body}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <Clock size={13} />
          <span>{formatTime(notification.created_at)}</span>

          {notification.actor?.username && (
            <>
              <span className="text-zinc-700">·</span>
              <span>@{notification.actor.username}</span>
            </>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          {notification.link && (
            <button
              type="button"
              onClick={() => onNavigate(notification)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-orange-500/10 px-3 py-2 text-xs font-bold text-orange-400 transition hover:bg-orange-500/20 disabled:opacity-50"
            >
              View
              <ExternalLink size={13} />
            </button>
          )}

          {unread && (
            <button
              type="button"
              onClick={() => onMarkRead(notification.id)}
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
            >
              <Check size={13} />
              Mark as read
            </button>
          )}

          <button
            type="button"
            onClick={() => onDelete(notification.id)}
            disabled={busy}
            aria-label="Delete notification"
            className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-zinc-500 transition hover:bg-red-500/10 hover:text-red-400 disabled:opacity-50"
          >
            <Trash2 size={13} />
            Delete
          </button>
        </div>
      </div>
    </article>
  )
}

export default function Notifications() {
  const user = useAuthStore((state) => state.user)
  const navigate = useNavigate()

  const [notifications, setNotifications] = useState([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')
  const [busyIds, setBusyIds] = useState([])
  const [markingAll, setMarkingAll] = useState(false)
  const [deletingAll, setDeletingAll] = useState(false)
  const [filter, setFilter] = useState('all')

  const loadNotifications = useCallback(
    async (isRefresh = false) => {
      if (!user?.id) {
        setNotifications([])
        setLoading(false)
        return
      }

      if (isRefresh) setRefreshing(true)
      else setLoading(true)

      setError('')

      try {
        const data = await notificationService.getNotifications(user.id)
        setNotifications(data || [])
      } catch (err) {
        console.error('Failed to load notifications:', err)
        setError(err.message || 'Could not load notifications.')
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [user?.id]
  )

  useEffect(() => {
    loadNotifications()

    if (!user?.id) return

    let active = true

    const channel = notificationService.subscribeToNotifications(
      user.id,
      async (payload) => {
        if (!active) return

        try {
          const data = await notificationService.getNotifications(user.id)
          if (active) setNotifications(data || [])
        } catch (err) {
          console.error('Realtime notification refresh failed:', err)
        }
      }
    )

    return () => {
      active = false
      if (channel) {
        notificationService.unsubscribeFromNotifications(channel)
      }
    }
  }, [user?.id, loadNotifications])

  const unreadCount = notifications.filter(
    (notification) => !notification.is_read
  ).length

  const filteredNotifications =
    filter === 'unread'
      ? notifications.filter((notification) => !notification.is_read)
      : notifications

  const markAsRead = async (notificationId) => {
    if (busyIds.includes(notificationId)) return

    setBusyIds((ids) => [...ids, notificationId])

    try {
      await notificationService.markAsRead(notificationId)

      setNotifications((items) =>
        items.map((item) =>
          item.id === notificationId ? { ...item, is_read: true } : item
        )
      )
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not mark notification as read.')
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== notificationId))
    }
  }

  const markAllAsRead = async () => {
    if (!user?.id || unreadCount === 0 || markingAll) return

    setMarkingAll(true)

    try {
      await notificationService.markAllAsRead(user.id)
      setNotifications((items) =>
        items.map((item) => ({ ...item, is_read: true }))
      )
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not mark all as read.')
    } finally {
      setMarkingAll(false)
    }
  }

  const deleteNotification = async (notificationId) => {
    if (busyIds.includes(notificationId)) return

    setBusyIds((ids) => [...ids, notificationId])

    try {
      await notificationService.deleteNotification(notificationId)
      setNotifications((items) =>
        items.filter((item) => item.id !== notificationId)
      )
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not delete notification.')
    } finally {
      setBusyIds((ids) => ids.filter((id) => id !== notificationId))
    }
  }

  const deleteAllNotifications = async () => {
    if (!user?.id || notifications.length === 0 || deletingAll) return

    const confirmed = window.confirm(
      'Delete all your notifications? This cannot be undone.'
    )

    if (!confirmed) return

    setDeletingAll(true)

    try {
      await notificationService.deleteAllNotifications(user.id)
      setNotifications([])
    } catch (err) {
      console.error(err)
      setError(err.message || 'Could not delete notifications.')
    } finally {
      setDeletingAll(false)
    }
  }

  const handleNotificationNavigation = async (notification) => {
    if (!notification.link) return

    if (!notification.is_read) {
      await markAsRead(notification.id)
    }

    navigate(notification.link)
  }

  if (!user) {
    return (
      <main className="min-h-[70vh] bg-[#09090b] px-4 py-16 text-white">
        <div className="mx-auto max-w-lg rounded-3xl border border-white/10 bg-[#111113] p-8 text-center">
          <Bell className="mx-auto mb-4 text-orange-400" size={42} />
          <h1 className="text-2xl font-black">Your Notifications</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Sign in to see your notifications.
          </p>
          <Link
            to="/login"
            className="mt-6 inline-flex rounded-xl bg-orange-500 px-5 py-3 font-bold text-white transition hover:bg-orange-400"
          >
            Sign In
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#09090b] px-3 py-6 text-white sm:px-6 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <Link
          to="/"
          className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-zinc-500 transition hover:text-orange-400"
        >
          <ArrowLeft size={16} />
          Back to Anime Vault
        </Link>

        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-500/20 bg-orange-500/10 text-orange-400">
              <Bell size={23} />
            </div>

            <div>
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
                Notifications
              </h1>
              <p className="mt-1 text-sm text-zinc-500">
                Stay up to date with your Anime Vault activity.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadNotifications(true)}
            disabled={refreshing}
            className="flex h-10 items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm font-semibold text-zinc-400 transition hover:border-orange-500/30 hover:text-orange-400 disabled:opacity-50"
          >
            <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </header>

        <section className="mb-6 rounded-2xl border border-white/[0.07] bg-[#111113] p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="rounded-xl bg-orange-500/10 px-3 py-2">
                <span className="text-lg font-black text-orange-400">
                  {unreadCount}
                </span>
                <span className="ml-2 text-xs font-semibold text-zinc-500">
                  Unread
                </span>
              </div>

              <div className="rounded-xl bg-white/[0.04] px-3 py-2">
                <span className="text-lg font-black text-white">
                  {notifications.length}
                </span>
                <span className="ml-2 text-xs font-semibold text-zinc-500">
                  Total
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={markAllAsRead}
                disabled={unreadCount === 0 || markingAll}
                className="inline-flex items-center gap-2 rounded-xl border border-orange-500/20 px-3 py-2 text-xs font-bold text-orange-400 transition hover:bg-orange-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <CheckCheck size={15} />
                {markingAll ? 'Marking...' : 'Mark all read'}
              </button>

              <button
                type="button"
                onClick={deleteAllNotifications}
                disabled={notifications.length === 0 || deletingAll}
                className="inline-flex items-center gap-2 rounded-xl border border-red-500/20 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-500/10 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={15} />
                {deletingAll ? 'Deleting...' : 'Clear all'}
              </button>
            </div>
          </div>
        </section>

        <div className="mb-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              filter === 'all'
                ? 'bg-orange-500 text-white'
                : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            All
          </button>

          <button
            type="button"
            onClick={() => setFilter('unread')}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              filter === 'unread'
                ? 'bg-orange-500 text-white'
                : 'border border-white/10 bg-white/[0.03] text-zinc-400 hover:text-white'
            }`}
          >
            Unread
            {unreadCount > 0 && (
              <span className="ml-2 rounded-full bg-black/20 px-2 py-0.5 text-xs">
                {unreadCount}
              </span>
            )}
          </button>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-3 rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-300">
            <AlertCircle size={18} className="mt-0.5 shrink-0" />
            <div className="flex-1 break-words">{error}</div>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss error"
              className="text-red-400 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {loading ? (
          <div className="flex min-h-64 flex-col items-center justify-center text-zinc-500">
            <RefreshCw size={28} className="mb-4 animate-spin text-orange-400" />
            <p className="text-sm font-semibold">Loading notifications...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="flex min-h-72 flex-col items-center justify-center rounded-3xl border border-white/[0.07] bg-[#111113] px-6 text-center">
            <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-500/20 bg-orange-500/10 text-orange-400">
              <Inbox size={30} />
            </div>

            <h2 className="text-lg font-black">
              {filter === 'unread' ? "You're all caught up!" : 'Nothing here yet'}
            </h2>

            <p className="mt-2 max-w-sm text-sm leading-relaxed text-zinc-500">
              {filter === 'unread'
                ? 'You have no unread notifications. Check back when your community gets active.'
                : 'When someone likes, comments, or subscribes to your content, notifications will appear here.'}
            </p>

            {filter === 'unread' && notifications.length > 0 && (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-5 rounded-xl border border-white/10 px-4 py-2 text-sm font-bold text-zinc-300 transition hover:border-orange-500/30 hover:text-orange-400"
              >
                View all notifications
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredNotifications.map((notification) => (
              <NotificationCard
                key={notification.id}
                notification={notification}
                onMarkRead={markAsRead}
                onDelete={deleteNotification}
                onNavigate={handleNotificationNavigation}
                busy={busyIds.includes(notification.id)}
              />
            ))}
          </div>
        )}

        {!loading && notifications.length > 0 && (
          <p className="mt-8 text-center text-xs text-zinc-600">
            Showing up to {notifications.length} notifications.
          </p>
        )}
      </div>
    </main>
  )
}
