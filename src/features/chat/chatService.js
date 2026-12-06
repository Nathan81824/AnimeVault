
import { supabase } from '../../lib/supabase'

const PROFILE_COLUMNS = `
  id,
  username,
  display_name,
  avatar_url,
  banner_url,
  bio,
  favorite_anime
`

const MESSAGE_COLUMNS = `
  id,
  conversation_id,
  sender_id,
  content,
  created_at
`

const CONVERSATION_COLUMNS = `
  id,
  type,
  created_by,
  created_at
`

const MEMBER_COLUMNS = `
  conversation_id,
  user_id,
  joined_at,
  last_read_at
`

const COMMUNITY_ROOM_COLUMNS = `
  id,
  name,
  description,
  created_by,
  is_public,
  created_at
`

const COMMUNITY_MEMBER_COLUMNS = `
  id,
  room_id,
  user_id,
  role,
  joined_at
`

const COMMUNITY_MESSAGE_COLUMNS = `
  id,
  room_id,
  sender_id,
  content,
  created_at,
  edited_at
`

const getClient = () => {
  if (!supabase) {
    throw new Error(
      'Supabase is not configured. Check your environment variables.'
    )
  }

  return supabase
}

const throwIfError = (error) => {
  if (error) {
    console.error('Chat service error:', error)
    throw error
  }
}

const getAuthenticatedUser = async () => {
  const client = getClient()

  const {
    data: { user },
    error,
  } = await client.auth.getUser()

  throwIfError(error)

  if (!user) {
    throw new Error('You must be signed in to use chat.')
  }

  return user
}

const verifyUser = async (userId) => {
  const user = await getAuthenticatedUser()

  if (userId && user.id !== userId) {
    throw new Error('Your session is invalid. Please sign in again.')
  }

  return user
}

const normalizeProfile = (profile) => {
  if (!profile) return null

  return {
    id: profile.id,
    username: profile.username || '',
    display_name: profile.display_name || '',
    avatar_url: profile.avatar_url || '',
    banner_url: profile.banner_url || '',
    bio: profile.bio || '',
    favorite_anime: profile.favorite_anime || '',
  }
}

const normalizeMessage = (message) => {
  if (!message) return null

  return {
    id: message.id,
    conversation_id: message.conversation_id,
    sender_id: message.sender_id,
    content: message.content,
    created_at: message.created_at,
  }
}

const normalizeCommunityMessage = (message) => {
  if (!message) return null

  return {
    id: message.id,
    room_id: message.room_id,
    sender_id: message.sender_id,
    content: message.content,
    created_at: message.created_at,
    edited_at: message.edited_at || null,
    profile: normalizeProfile(message.profile),
  }
}

const normalizeCommunityRoom = (room) => {
  if (!room) return null

  return {
    ...room,
    name: room.name || '',
    description: room.description || '',
    is_public: room.is_public ?? true,
    is_member: Boolean(room.is_member),
    member_count: room.member_count || 0,
    my_role: room.my_role || null,
  }
}

const normalizeConversation = (conversation) => {
  if (!conversation) return null

  return {
    ...conversation,
    members: conversation.members || [],
    other_user: conversation.other_user || null,
    other_user_id: conversation.other_user_id || null,
    last_message: conversation.last_message || null,
    last_read_at: conversation.last_read_at || null,
  }
}

const getProfileMap = async (userIds = []) => {
  const client = getClient()

  const uniqueIds = [...new Set(userIds.filter(Boolean))]

  if (!uniqueIds.length) return new Map()

  const { data, error } = await client
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .in('id', uniqueIds)

  throwIfError(error)

  return new Map(
    (data || []).map((profile) => [
      profile.id,
      normalizeProfile(profile),
    ])
  )
}

const chatService = {
  // =========================================
  // PRIVATE CHAT
  // =========================================

  async createDirectConversation(targetUserId) {
    const client = getClient()

    if (!targetUserId) {
      throw new Error('A user ID is required.')
    }

    const user = await getAuthenticatedUser()

    if (user.id === targetUserId) {
      throw new Error('You cannot start a conversation with yourself.')
    }

    const { data, error } = await client.rpc(
      'create_direct_conversation',
      {
        target_user_id: targetUserId,
      }
    )

    throwIfError(error)

    if (!data) {
      throw new Error('Could not create the conversation.')
    }

    return data
  },

  async getConversations(userId) {
    const client = getClient()

    if (!userId) {
      throw new Error('A user ID is required.')
    }

    await verifyUser(userId)

    const { data: memberships, error: membershipError } =
      await client
        .from('conversation_members')
        .select(MEMBER_COLUMNS)
        .eq('user_id', userId)

    throwIfError(membershipError)

    if (!memberships?.length) return []

    const conversationIds = [
      ...new Set(memberships.map((item) => item.conversation_id)),
    ]

    const { data: conversations, error: conversationError } =
      await client
        .from('conversations')
        .select(CONVERSATION_COLUMNS)
        .in('id', conversationIds)

    throwIfError(conversationError)

    if (!conversations?.length) return []

    const { data: allMembers, error: membersError } =
      await client
        .from('conversation_members')
        .select(MEMBER_COLUMNS)
        .in('conversation_id', conversationIds)

    throwIfError(membersError)

    const { data: allMessages, error: messagesError } =
      await client
        .from('messages')
        .select(MESSAGE_COLUMNS)
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false })

    throwIfError(messagesError)

    const memberIds = [
      ...new Set((allMembers || []).map((member) => member.user_id)),
    ]

    const profileMap = await getProfileMap(memberIds)

    const membersByConversation = new Map()

    for (const member of allMembers || []) {
      const existing =
        membersByConversation.get(member.conversation_id) || []

      existing.push({
        ...member,
        profile: profileMap.get(member.user_id) || null,
      })

      membersByConversation.set(member.conversation_id, existing)
    }

    const latestMessageByConversation = new Map()

    for (const message of allMessages || []) {
      if (!latestMessageByConversation.has(message.conversation_id)) {
        latestMessageByConversation.set(
          message.conversation_id,
          normalizeMessage(message)
        )
      }
    }

    const result = conversations.map((conversation) => {
      const members =
        membersByConversation.get(conversation.id) || []

      const currentMembership = memberships.find(
        (member) => member.conversation_id === conversation.id
      )

      const otherMember = members.find(
        (member) => member.user_id !== userId
      )

      return normalizeConversation({
        ...conversation,
        members,
        other_user_id: otherMember?.user_id || null,
        other_user: otherMember?.profile || null,
        last_message:
          latestMessageByConversation.get(conversation.id) || null,
        last_read_at: currentMembership?.last_read_at || null,
      })
    })

    return result.sort((a, b) => {
      const dateA = a.last_message?.created_at || a.created_at
      const dateB = b.last_message?.created_at || b.created_at

      return new Date(dateB) - new Date(dateA)
    })
  },

  async searchUsers(searchTerm, currentUserId) {
    const client = getClient()
    const term = searchTerm?.trim()

    if (!term || term.length < 2) return []

    if (!currentUserId) {
      throw new Error('You must be signed in to search users.')
    }

    await verifyUser(currentUserId)

    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .neq('id', currentUserId)
      .or(
        `username.ilike.%${term}%,display_name.ilike.%${term}%`
      )
      .limit(12)

    throwIfError(error)

    return (data || []).map(normalizeProfile)
  },

  async getProfile(userId) {
    const client = getClient()

    if (!userId) return null

    const { data, error } = await client
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()

    throwIfError(error)

    return normalizeProfile(data)
  },

  async getMessages(conversationId) {
    const client = getClient()

    if (!conversationId) {
      throw new Error('A conversation ID is required.')
    }

    const { data, error } = await client
      .from('messages')
      .select(MESSAGE_COLUMNS)
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })

    throwIfError(error)

    return (data || []).map(normalizeMessage)
  },

  async sendMessage({ conversationId, senderId, content }) {
    const client = getClient()
    const cleanContent = content?.trim()

    if (!conversationId) {
      throw new Error('A conversation is required.')
    }

    if (!senderId) {
      throw new Error('You must be signed in to send a message.')
    }

    if (!cleanContent) {
      throw new Error('Message cannot be empty.')
    }

    if (cleanContent.length > 5000) {
      throw new Error('Messages cannot exceed 5000 characters.')
    }

    await verifyUser(senderId)

    const { data, error } = await client
      .from('messages')
      .insert({
        conversation_id: conversationId,
        sender_id: senderId,
        content: cleanContent,
      })
      .select(MESSAGE_COLUMNS)
      .single()

    throwIfError(error)

    return normalizeMessage(data)
  },

  async deleteMessage(messageId) {
    const client = getClient()

    if (!messageId) {
      throw new Error('A message ID is required.')
    }

    const user = await getAuthenticatedUser()

    const { data, error } = await client
      .from('messages')
      .delete()
      .eq('id', messageId)
      .eq('sender_id', user.id)
      .select('id, conversation_id')
      .maybeSingle()

    throwIfError(error)

    if (!data) {
      throw new Error(
        'Message could not be deleted. You can only delete your own messages.'
      )
    }

    return data
  },

  async markConversationAsRead(conversationId, userId) {
    const client = getClient()

    if (!conversationId || !userId) {
      throw new Error('Conversation and user IDs are required.')
    }

    await verifyUser(userId)

    const { data, error } = await client
      .from('conversation_members')
      .update({
        last_read_at: new Date().toISOString(),
      })
      .eq('conversation_id', conversationId)
      .eq('user_id', userId)
      .select(MEMBER_COLUMNS)
      .maybeSingle()

    throwIfError(error)

    return data
  },

  subscribeToMessages(conversationId, callback) {
    const client = getClient()

    if (!conversationId) {
      throw new Error('A conversation ID is required.')
    }

    if (typeof callback !== 'function') {
      throw new Error('A message callback is required.')
    }

    return client
      .channel(`chat-messages-${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          if (!payload?.new) return

          callback({
            eventType: 'INSERT',
            message: normalizeMessage(payload.new),
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'messages',
        },
        (payload) => {
          const deleted = payload?.old

          if (!deleted?.id) return

          if (
            deleted.conversation_id &&
            deleted.conversation_id !== conversationId
          ) {
            return
          }

          callback({
            eventType: 'DELETE',
            message: normalizeMessage(deleted),
          })
        }
      )
      .subscribe((status, error) => {
        if (status === 'SUBSCRIBED') {
          console.log(`Chat realtime connected: ${conversationId}`)
        }

        if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.error('Chat realtime error:', status, error)
        }
      })
  },

  async unsubscribeFromMessages(channel) {
    const client = getClient()

    if (!channel) return

    const { error } = await client.removeChannel(channel)

    if (error) {
      console.error('Could not unsubscribe from chat:', error)
    }
  },

  // =========================================
  // COMMUNITY ROOMS
  // =========================================

  async getCommunityRooms(userId) {
    const client = getClient()

    await verifyUser(userId)

    const { data: rooms, error: roomsError } = await client
      .from('community_rooms')
      .select(COMMUNITY_ROOM_COLUMNS)
      .eq('is_public', true)
      .order('created_at', { ascending: false })

    throwIfError(roomsError)

    if (!rooms?.length) return []

    const roomIds = rooms.map((room) => room.id)

    const { data: memberships, error: membershipError } =
      await client
        .from('community_members')
        .select(COMMUNITY_MEMBER_COLUMNS)
        .in('room_id', roomIds)

    throwIfError(membershipError)

    const membersByRoom = new Map()
    const myMemberships = new Map()

    for (const member of memberships || []) {
      const existing = membersByRoom.get(member.room_id) || []

      existing.push(member)
      membersByRoom.set(member.room_id, existing)

      if (member.user_id === userId) {
        myMemberships.set(member.room_id, member)
      }
    }

    return rooms.map((room) => {
      const roomMembers = membersByRoom.get(room.id) || []
      const myMembership = myMemberships.get(room.id)

      return normalizeCommunityRoom({
        ...room,
        is_member: Boolean(myMembership),
        member_count: roomMembers.length,
        my_role: myMembership?.role || null,
      })
    })
  },

  // =========================================
  // CREATE COMMUNITY ROOM
  // =========================================

  async createCommunityRoom({ name, description = '', userId }) {
    const client = getClient()

    const cleanName = name?.trim()
    const cleanDescription = description?.trim()

    if (!cleanName) {
      throw new Error('A community room name is required.')
    }

    if (cleanName.length > 60) {
      throw new Error('Room names cannot exceed 60 characters.')
    }

    if (cleanDescription.length > 300) {
      throw new Error('Room descriptions cannot exceed 300 characters.')
    }

    const user = await verifyUser(userId)

    const { data, error } = await client
      .from('community_rooms')
      .insert({
        name: cleanName,
        description: cleanDescription,
        created_by: user.id,
        is_public: true,
      })
      .select(COMMUNITY_ROOM_COLUMNS)
      .single()

    throwIfError(error)

    return normalizeCommunityRoom({
      ...data,
      is_member: true,
      member_count: 1,
      my_role: 'owner',
    })
  },

  // =========================================
  // JOIN COMMUNITY ROOM
  // =========================================

  async joinCommunityRoom({ roomId, userId }) {
    const client = getClient()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    const user = await verifyUser(userId)

    const { data: room, error: roomError } = await client
      .from('community_rooms')
      .select('id, is_public')
      .eq('id', roomId)
      .maybeSingle()

    throwIfError(roomError)

    if (!room || !room.is_public) {
      throw new Error('This community room is unavailable.')
    }

    const { data: existing, error: existingError } =
      await client
        .from('community_members')
        .select('id')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .maybeSingle()

    throwIfError(existingError)

    if (existing) return existing

    const { data, error } = await client
      .from('community_members')
      .insert({
        room_id: roomId,
        user_id: user.id,
        role: 'member',
      })
      .select(COMMUNITY_MEMBER_COLUMNS)
      .single()

    throwIfError(error)

    return data
  },

  // =========================================
  // LEAVE COMMUNITY ROOM
  // =========================================

  async leaveCommunityRoom({ roomId, userId }) {
    const client = getClient()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    const user = await verifyUser(userId)

    const { data: membership, error: membershipError } =
      await client
        .from('community_members')
        .select('id, role')
        .eq('room_id', roomId)
        .eq('user_id', user.id)
        .maybeSingle()

    throwIfError(membershipError)

    if (!membership) return true

    if (membership.role === 'owner') {
      throw new Error(
        'The room owner cannot leave. Transfer ownership or delete the room first.'
      )
    }

    const { error } = await client
      .from('community_members')
      .delete()
      .eq('room_id', roomId)
      .eq('user_id', user.id)

    throwIfError(error)

    return true
  },

  // =========================================
  // GET COMMUNITY MEMBERS
  // =========================================

  async getCommunityMembers(roomId) {
    const client = getClient()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    const { data: members, error: membersError } = await client
      .from('community_members')
      .select(COMMUNITY_MEMBER_COLUMNS)
      .eq('room_id', roomId)
      .order('joined_at', { ascending: true })

    throwIfError(membersError)

    if (!members?.length) return []

    const profileMap = await getProfileMap(
      members.map((member) => member.user_id)
    )

    return members.map((member) => ({
      ...member,
      profile: profileMap.get(member.user_id) || null,
    }))
  },

  // =========================================
  // GET COMMUNITY MESSAGES
  // =========================================

  async getCommunityMessages(roomId) {
    const client = getClient()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    const { data: messages, error: messagesError } = await client
      .from('community_messages')
      .select(COMMUNITY_MESSAGE_COLUMNS)
      .eq('room_id', roomId)
      .order('created_at', { ascending: true })
      .limit(200)

    throwIfError(messagesError)

    if (!messages?.length) return []

    const profileMap = await getProfileMap(
      messages.map((message) => message.sender_id)
    )

    return messages.map((message) =>
      normalizeCommunityMessage({
        ...message,
        profile: profileMap.get(message.sender_id) || null,
      })
    )
  },

  // =========================================
  // SEND COMMUNITY MESSAGE
  // =========================================

  async sendCommunityMessage({ roomId, senderId, content }) {
    const client = getClient()
    const cleanContent = content?.trim()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    if (!cleanContent) {
      throw new Error('Message cannot be empty.')
    }

    if (cleanContent.length > 5000) {
      throw new Error('Messages cannot exceed 5000 characters.')
    }

    const user = await verifyUser(senderId)

    const { data, error } = await client
      .from('community_messages')
      .insert({
        room_id: roomId,
        sender_id: user.id,
        content: cleanContent,
      })
      .select(COMMUNITY_MESSAGE_COLUMNS)
      .single()

    throwIfError(error)

    const profile = await this.getProfile(user.id)

    return normalizeCommunityMessage({
      ...data,
      profile,
    })
  },

  // =========================================
  // DELETE OWN COMMUNITY MESSAGE
  // =========================================

  async deleteCommunityMessage(messageId) {
    const client = getClient()

    if (!messageId) {
      throw new Error('A message ID is required.')
    }

    const user = await getAuthenticatedUser()

    const { data, error } = await client
      .from('community_messages')
      .delete()
      .eq('id', messageId)
      .eq('sender_id', user.id)
      .select('id, room_id')
      .maybeSingle()

    throwIfError(error)

    if (!data) {
      throw new Error(
        'Message could not be deleted. You can only delete your own messages.'
      )
    }

    return data
  },

  // =========================================
  // COMMUNITY REALTIME
  // =========================================

  subscribeToCommunityMessages(roomId, callback) {
    const client = getClient()

    if (!roomId) {
      throw new Error('A community room is required.')
    }

    if (typeof callback !== 'function') {
      throw new Error('A community message callback is required.')
    }

    return client
      .channel(`community-messages-${roomId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'community_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          if (!payload?.new) return

          callback({
            eventType: 'INSERT',
            message: normalizeCommunityMessage(payload.new),
          })
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'community_messages',
          filter: `room_id=eq.${roomId}`,
        },
        (payload) => {
          const deleted = payload?.old

          if (!deleted?.id) return

          callback({
            eventType: 'DELETE',
            message: {
              id: deleted.id,
              room_id: deleted.room_id || roomId,
            },
          })
        }
      )
      .subscribe((status, error) => {
        if (status === 'SUBSCRIBED') {
          console.log(
            `Community realtime connected: ${roomId}`
          )
        }

        if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          console.error(
            'Community realtime error:',
            status,
            error
          )
        }
      })
  },

  // =========================================
  // UNSUBSCRIBE COMMUNITY REALTIME
  // =========================================

  async unsubscribeFromCommunityMessages(channel) {
    const client = getClient()

    if (!channel) return

    const { error } = await client.removeChannel(channel)

    if (error) {
      console.error(
        'Could not unsubscribe from community chat:',
        error
      )
    }
  },
}

export default chatService
