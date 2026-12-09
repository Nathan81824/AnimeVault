
import { supabase } from '../../lib/supabase'

const NOTIFICATIONS_TABLE = 'notifications'
const PROFILES_TABLE = 'profiles'

const NOTIFICATION_COLUMNS = `
  id,
  recipient_id,
  actor_id,
  type,
  title,
  body,
  link,
  entity_id,
  is_read,
  created_at
`

const PROFILE_COLUMNS = `
  id,
  username,
  display_name,
  avatar_url
`

function getClient() {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }

  return supabase
}

function requireId(id, label = 'ID') {
  if (!id || (typeof id === 'string' && !id.trim())) {
    throw new Error(`${label} is required.`)
  }

  return id
}

const notificationService = {
  async getNotifications(userId, limit = 50) {
    try {
      if (!userId) return []

      const client = getClient()

      const safeLimit = Math.max(1, Math.min(Number(limit) || 50, 100))

      const { data, error } = await client
        .from(NOTIFICATIONS_TABLE)
        .select(NOTIFICATION_COLUMNS)
        .eq('recipient_id', userId)
        .order('created_at', { ascending: false })
        .limit(safeLimit)

      if (error) throw error

      const notifications = data || []

      const actorIds = [
        ...new Set(
          notifications
            .map((notification) => notification.actor_id)
            .filter(Boolean)
        ),
      ]

      if (!actorIds.length) {
        return notifications.map((notification) => ({
          ...notification,
          actor: null,
        }))
      }

      const { data: profiles, error: profileError } = await client
        .from(PROFILES_TABLE)
        .select(PROFILE_COLUMNS)
        .in('id', actorIds)

      if (profileError) throw profileError

      const profileMap = new Map(
        (profiles || []).map((profile) => [
          profile.id,
          {
            ...profile,
            username: profile.username || '',
            display_name: profile.display_name || '',
            avatar_url: profile.avatar_url || '',
          },
        ])
      )

      return notifications.map((notification) => ({
        ...notification,
        actor: notification.actor_id
          ? profileMap.get(notification.actor_id) || null
          : null,
      }))
    } catch (error) {
      console.error('Get notifications error:', error)
      throw error
    }
  },

  async getUnreadCount(userId) {
    try {
      if (!userId) return 0

      const { count, error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .select('id', { count: 'exact', head: true })
        .eq('recipient_id', userId)
        .eq('is_read', false)

      if (error) throw error

      return count ?? 0
    } catch (error) {
      console.error('Get unread notifications error:', error)
      throw error
    }
  },

  async markAsRead(notificationId) {
    try {
      requireId(notificationId, 'Notification ID')

      const { data, error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .update({ is_read: true })
        .eq('id', notificationId)
        .select(NOTIFICATION_COLUMNS)
        .single()

      if (error) throw error

      return data
    } catch (error) {
      console.error('Mark notification as read error:', error)
      throw error
    }
  },

  async markAllAsRead(userId) {
    try {
      requireId(userId, 'User ID')

      const { data, error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .update({ is_read: true })
        .eq('recipient_id', userId)
        .eq('is_read', false)
        .select('id')

      if (error) throw error

      return data || []
    } catch (error) {
      console.error('Mark all notifications as read error:', error)
      throw error
    }
  },

  async deleteNotification(notificationId) {
    try {
      requireId(notificationId, 'Notification ID')

      const { error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .delete()
        .eq('id', notificationId)

      if (error) throw error

      return true
    } catch (error) {
      console.error('Delete notification error:', error)
      throw error
    }
  },

  async deleteAllNotifications(userId) {
    try {
      requireId(userId, 'User ID')

      const { error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .delete()
        .eq('recipient_id', userId)

      if (error) throw error

      return true
    } catch (error) {
      console.error('Delete all notifications error:', error)
      throw error
    }
  },

  async createNotification({
    recipientId,
    actorId = null,
    type,
    title,
    body = null,
    link = null,
    entityId = null,
  } = {}) {
    try {
      requireId(recipientId, 'Recipient ID')
      requireId(type, 'Notification type')
      requireId(title, 'Notification title')

      if (actorId && recipientId === actorId) {
        return null
      }

      const { data, error } = await getClient()
        .from(NOTIFICATIONS_TABLE)
        .insert({
          recipient_id: recipientId,
          actor_id: actorId,
          type,
          title,
          body,
          link,
          entity_id: entityId,
          is_read: false,
        })
        .select(NOTIFICATION_COLUMNS)
        .single()

      if (error) throw error

      console.log('Notification created:', data)

      return data
    } catch (error) {
      console.error('Create notification error:', error)
      throw error
    }
  },

  subscribeToNotifications(userId, callback) {
    requireId(userId, 'User ID')

    if (typeof callback !== 'function') {
      throw new Error('Notification callback must be a function.')
    }

    const channel = getClient()
      .channel(`notifications:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: NOTIFICATIONS_TABLE,
          filter: `recipient_id=eq.${userId}`,
        },
        (payload) => {
          callback(payload)
        }
      )
      .subscribe((status, error) => {
        if (error) {
          console.error('Notification subscription error:', error)
        }

        if (status === 'SUBSCRIBED') {
          console.log('Notification realtime connected')
        }

        if (status === 'CHANNEL_ERROR') {
          console.error('Notification realtime channel error.')
        }

        if (status === 'TIMED_OUT') {
          console.error('Notification realtime connection timed out.')
        }
      })

    return channel
  },

  async unsubscribeFromNotifications(channel) {
    if (!channel) return

    const result = await getClient().removeChannel(channel)

    if (result === 'error') {
      throw new Error('Could not unsubscribe from notifications.')
    }

    return result
  },
}

export { notificationService }
export default notificationService
