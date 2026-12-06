
import { create } from 'zustand'
import chatService from './chatService'

const sortMessages = (messages = []) =>
  [...messages].sort(
    (a, b) =>
      new Date(a.created_at || 0).getTime() -
      new Date(b.created_at || 0).getTime()
  )

const mergeMessages = (existing = [], incoming = []) => {
  const map = new Map()

  existing.forEach((message) => {
    if (message?.id) map.set(message.id, message)
  })

  incoming.forEach((message) => {
    if (!message?.id) return

    map.set(message.id, {
      ...map.get(message.id),
      ...message,
    })
  })

  return sortMessages([...map.values()])
}

const sortConversations = (conversations = []) =>
  [...conversations].sort((a, b) => {
    const dateA = new Date(
      a.last_message?.created_at || a.created_at || 0
    ).getTime()

    const dateB = new Date(
      b.last_message?.created_at || b.created_at || 0
    ).getTime()

    return dateB - dateA
  })

const sortRooms = (rooms = []) =>
  [...rooms].sort((a, b) => {
    const dateA = new Date(a.created_at || 0).getTime()
    const dateB = new Date(b.created_at || 0).getTime()

    return dateB - dateA
  })

const getErrorMessage = (error) =>
  error?.message || 'Something went wrong. Please try again.'

const useChatStore = create((set, get) => ({
  // =========================================
  // PRIVATE CHAT STATE
  // =========================================

  conversations: [],
  activeConversation: null,
  messagesByConversation: {},

  loadingConversations: false,
  loadingMessages: false,
  sendingMessage: false,
  deletingMessageId: null,

  realtimeChannel: null,
  realtimeConversationId: null,

  conversationRequestId: 0,
  messageRequestId: 0,
  subscriptionRequestId: 0,

  // =========================================
  // COMMUNITY CHAT STATE
  // =========================================

  communityRooms: [],
  activeCommunityRoom: null,
  communityMessagesByRoom: {},
  communityMembersByRoom: {},

  loadingCommunityRooms: false,
  loadingCommunityMessages: false,
  loadingCommunityMembers: false,

  creatingCommunityRoom: false,
  joiningCommunityRoom: false,
  sendingCommunityMessage: false,
  deletingCommunityMessageId: null,

  communityRealtimeChannel: null,
  communityRealtimeRoomId: null,

  communityRoomsRequestId: 0,
  communityMessagesRequestId: 0,
  communityMembersRequestId: 0,
  communitySubscriptionRequestId: 0,

  error: null,

  // =========================================
  // GENERAL
  // =========================================

  clearError: () => set({ error: null }),

  // =========================================
  // PRIVATE CHAT
  // =========================================

  setActiveConversation: (conversation) => {
    set({
      activeConversation: conversation,
      error: null,
    })
  },

  loadConversations: async (userId) => {
    if (!userId) {
      set({
        conversations: [],
        activeConversation: null,
        loadingConversations: false,
        error: 'You must be signed in to view messages.',
      })

      return []
    }

    const requestId = get().conversationRequestId + 1

    set({
      conversationRequestId: requestId,
      loadingConversations: true,
      error: null,
    })

    try {
      const result = await chatService.getConversations(userId)

      if (get().conversationRequestId !== requestId) {
        return result
      }

      const conversations = sortConversations(result)
      const active = get().activeConversation

      const updatedActive = active
        ? conversations.find((item) => item.id === active.id) || active
        : null

      set({
        conversations,
        activeConversation: updatedActive,
        loadingConversations: false,
      })

      return conversations
    } catch (error) {
      if (get().conversationRequestId === requestId) {
        set({
          loadingConversations: false,
          error: getErrorMessage(error),
        })
      }

      return []
    }
  },

  loadMessages: async (conversationId) => {
    if (!conversationId) return []

    const requestId = get().messageRequestId + 1

    set({
      messageRequestId: requestId,
      loadingMessages: true,
      error: null,
    })

    try {
      const fetched = await chatService.getMessages(conversationId)

      if (get().messageRequestId !== requestId) {
        return fetched
      }

      const current =
        get().messagesByConversation[conversationId] || []

      const merged = mergeMessages(current, fetched)

      set((state) => ({
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: merged,
        },
        loadingMessages: false,
      }))

      return merged
    } catch (error) {
      if (get().messageRequestId === requestId) {
        set({
          loadingMessages: false,
          error: getErrorMessage(error),
        })
      }

      return []
    }
  },

  startConversation: async (targetUserId, currentUserId) => {
    if (!targetUserId || !currentUserId) {
      set({ error: 'Unable to start this conversation.' })
      return null
    }

    if (targetUserId === currentUserId) {
      set({ error: 'You cannot message yourself.' })
      return null
    }

    set({ error: null })

    try {
      const conversationId =
        await chatService.createDirectConversation(targetUserId)

      await get().loadConversations(currentUserId)

      const conversation = get().conversations.find(
        (item) => item.id === conversationId
      )

      if (conversation) {
        set({ activeConversation: conversation })
      }

      return conversationId
    } catch (error) {
      set({ error: getErrorMessage(error) })
      return null
    }
  },

  sendMessage: async ({ conversationId, senderId, content }) => {
    const cleanContent = content?.trim()

    if (!conversationId || !senderId || !cleanContent) {
      set({ error: 'Conversation and message are required.' })
      return null
    }

    if (cleanContent.length > 5000) {
      set({ error: 'Messages cannot exceed 5000 characters.' })
      return null
    }

    if (get().sendingMessage) return null

    set({
      sendingMessage: true,
      error: null,
    })

    try {
      const message = await chatService.sendMessage({
        conversationId,
        senderId,
        content: cleanContent,
      })

      get().receiveMessage(conversationId, message)

      set({ sendingMessage: false })

      return message
    } catch (error) {
      set({
        sendingMessage: false,
        error: getErrorMessage(error),
      })

      return null
    }
  },

  deleteMessage: async ({ messageId, conversationId }) => {
    if (!messageId || !conversationId) {
      set({ error: 'Message and conversation are required.' })
      return false
    }

    if (get().deletingMessageId) return false

    set({
      deletingMessageId: messageId,
      error: null,
    })

    try {
      await chatService.deleteMessage(messageId)

      get().removeMessage(conversationId, messageId)

      set({ deletingMessageId: null })

      return true
    } catch (error) {
      set({
        deletingMessageId: null,
        error: getErrorMessage(error),
      })

      return false
    }
  },

  removeMessage: (conversationId, messageId) => {
    if (!conversationId || !messageId) return

    set((state) => {
      const current =
        state.messagesByConversation[conversationId] || []

      const remaining = current.filter(
        (message) => message.id !== messageId
      )

      const lastMessage = remaining.length
        ? remaining[remaining.length - 1]
        : null

      const conversations = state.conversations.map((conversation) =>
        conversation.id === conversationId
          ? {
              ...conversation,
              last_message: lastMessage,
            }
          : conversation
      )

      const activeConversation =
        state.activeConversation?.id === conversationId
          ? {
              ...state.activeConversation,
              last_message: lastMessage,
            }
          : state.activeConversation

      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: remaining,
        },
        conversations: sortConversations(conversations),
        activeConversation,
      }
    })
  },

  receiveMessage: (conversationId, message) => {
    if (!conversationId || !message?.id) return

    set((state) => {
      const current =
        state.messagesByConversation[conversationId] || []

      const merged = mergeMessages(current, [message])

      const conversations = state.conversations.map((conversation) => {
        if (conversation.id !== conversationId) return conversation

        const previous = conversation.last_message

        const previousTime = new Date(
          previous?.created_at || 0
        ).getTime()

        const incomingTime = new Date(
          message.created_at || 0
        ).getTime()

        return {
          ...conversation,
          last_message:
            incomingTime >= previousTime ? message : previous,
        }
      })

      const activeConversation =
        state.activeConversation?.id === conversationId
          ? {
              ...state.activeConversation,
              last_message: message,
            }
          : state.activeConversation

      return {
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId]: merged,
        },
        conversations: sortConversations(conversations),
        activeConversation,
      }
    })
  },

  subscribeToMessages: async (conversationId) => {
    if (!conversationId) return null

    const state = get()

    if (
      state.realtimeChannel &&
      state.realtimeConversationId === conversationId
    ) {
      return state.realtimeChannel
    }

    const requestId = state.subscriptionRequestId + 1

    set({ subscriptionRequestId: requestId })

    const previousChannel = get().realtimeChannel

    if (previousChannel) {
      set({
        realtimeChannel: null,
        realtimeConversationId: null,
      })

      try {
        await chatService.unsubscribeFromMessages(previousChannel)
      } catch (error) {
        console.warn('[Chat] Previous channel cleanup failed:', error)
      }
    }

    if (get().subscriptionRequestId !== requestId) {
      return null
    }

    try {
      const channel = chatService.subscribeToMessages(
        conversationId,
        (event) => {
          if (!event) return

          if (event.eventType === 'INSERT' && event.message) {
            get().receiveMessage(conversationId, event.message)
            return
          }

          if (event.eventType === 'DELETE' && event.message?.id) {
            get().removeMessage(conversationId, event.message.id)
            return
          }

          if (event.id) {
            get().receiveMessage(conversationId, event)
          }
        }
      )

      if (!channel) {
        throw new Error('Supabase did not create a realtime channel.')
      }

      if (get().subscriptionRequestId !== requestId) {
        await chatService.unsubscribeFromMessages(channel)
        return null
      }

      set({
        realtimeChannel: channel,
        realtimeConversationId: conversationId,
      })

      return channel
    } catch (error) {
      console.error('[Chat] Subscription failed:', error)

      if (get().subscriptionRequestId === requestId) {
        set({
          realtimeChannel: null,
          realtimeConversationId: null,
          error: getErrorMessage(error),
        })
      }

      throw error
    }
  },

  unsubscribeFromMessages: async (expectedConversationId) => {
    const state = get()
    const channel = state.realtimeChannel

    if (!channel) return

    if (
      expectedConversationId &&
      state.realtimeConversationId !== expectedConversationId
    ) {
      return
    }

    set({
      subscriptionRequestId: state.subscriptionRequestId + 1,
      realtimeChannel: null,
      realtimeConversationId: null,
    })

    try {
      await chatService.unsubscribeFromMessages(channel)
    } catch (error) {
      console.error('[Chat] Unsubscribe failed:', error)
    }
  },

  // =========================================
  // COMMUNITY ROOMS
  // =========================================

  setActiveCommunityRoom: (room) => {
    set({
      activeCommunityRoom: room,
      error: null,
    })
  },

  loadCommunityRooms: async (userId) => {
    if (!userId) {
      set({
        communityRooms: [],
        loadingCommunityRooms: false,
        error: 'You must be signed in to view communities.',
      })

      return []
    }

    const requestId = get().communityRoomsRequestId + 1

    set({
      communityRoomsRequestId: requestId,
      loadingCommunityRooms: true,
      error: null,
    })

    try {
      const rooms = await chatService.getCommunityRooms(userId)

      if (get().communityRoomsRequestId !== requestId) {
        return rooms
      }

      const sorted = sortRooms(rooms || [])
      const active = get().activeCommunityRoom

      const updatedActive = active
        ? sorted.find((room) => room.id === active.id) || active
        : null

      set({
        communityRooms: sorted,
        activeCommunityRoom: updatedActive,
        loadingCommunityRooms: false,
      })

      return sorted
    } catch (error) {
      if (get().communityRoomsRequestId === requestId) {
        set({
          loadingCommunityRooms: false,
          error: getErrorMessage(error),
        })
      }

      return []
    }
  },

  // =========================================
  // CREATE COMMUNITY ROOM
  // =========================================

  createCommunityRoom: async ({
    name,
    description = '',
    userId,
  }) => {
    const cleanName = name?.trim()
    const cleanDescription = description?.trim()

    if (!userId || !cleanName) {
      set({ error: 'A room name and signed-in user are required.' })
      return null
    }

    if (cleanName.length > 60) {
      set({ error: 'Room names cannot exceed 60 characters.' })
      return null
    }

    if (cleanDescription.length > 300) {
      set({ error: 'Room descriptions cannot exceed 300 characters.' })
      return null
    }

    if (get().creatingCommunityRoom) return null

    set({
      creatingCommunityRoom: true,
      error: null,
    })

    try {
      const room = await chatService.createCommunityRoom({
        name: cleanName,
        description: cleanDescription,
        userId,
      })

      if (!room?.id) {
        throw new Error('The community room was not created.')
      }

      set((state) => ({
        communityRooms: sortRooms([
          room,
          ...state.communityRooms.filter(
            (item) => item.id !== room.id
          ),
        ]),
        activeCommunityRoom: room,
        creatingCommunityRoom: false,
      }))

      return room
    } catch (error) {
      set({
        creatingCommunityRoom: false,
        error: getErrorMessage(error),
      })

      return null
    }
  },

  // =========================================
  // JOIN COMMUNITY ROOM
  // =========================================

  joinCommunityRoom: async ({ roomId, userId }) => {
    if (!roomId || !userId) {
      set({ error: 'Room and user are required to join.' })
      return false
    }

    if (get().joiningCommunityRoom) return false

    set({
      joiningCommunityRoom: true,
      error: null,
    })

    try {
      await chatService.joinCommunityRoom({
        roomId,
        userId,
      })

      set({ joiningCommunityRoom: false })

      await get().loadCommunityRooms(userId)

      return true
    } catch (error) {
      set({
        joiningCommunityRoom: false,
        error: getErrorMessage(error),
      })

      return false
    }
  },

  // =========================================
  // LEAVE COMMUNITY ROOM
  // =========================================

  leaveCommunityRoom: async ({ roomId, userId }) => {
    if (!roomId || !userId) {
      set({ error: 'Room and user are required.' })
      return false
    }

    set({ error: null })

    try {
      await chatService.leaveCommunityRoom({
        roomId,
        userId,
      })

      if (get().communityRealtimeRoomId === roomId) {
        await get().unsubscribeFromCommunityMessages(roomId)
      }

      set((state) => {
        const rooms = state.communityRooms.filter(
          (room) => room.id !== roomId
        )

        return {
          communityRooms: rooms,
          activeCommunityRoom:
            state.activeCommunityRoom?.id === roomId
              ? null
              : state.activeCommunityRoom,
        }
      })

      return true
    } catch (error) {
      set({ error: getErrorMessage(error) })
      return false
    }
  },

  // =========================================
  // LOAD COMMUNITY MEMBERS
  // =========================================

  loadCommunityMembers: async (roomId) => {
    if (!roomId) return []

    const requestId = get().communityMembersRequestId + 1

    set({
      communityMembersRequestId: requestId,
      loadingCommunityMembers: true,
      error: null,
    })

    try {
      const members = await chatService.getCommunityMembers(roomId)

      if (get().communityMembersRequestId !== requestId) {
        return members
      }

      set((state) => ({
        communityMembersByRoom: {
          ...state.communityMembersByRoom,
          [roomId]: members || [],
        },
        loadingCommunityMembers: false,
      }))

      return members || []
    } catch (error) {
      if (get().communityMembersRequestId === requestId) {
        set({
          loadingCommunityMembers: false,
          error: getErrorMessage(error),
        })
      }

      return []
    }
  },

  // =========================================
  // LOAD COMMUNITY MESSAGES
  // =========================================

  loadCommunityMessages: async (roomId) => {
    if (!roomId) return []

    const requestId = get().communityMessagesRequestId + 1

    set({
      communityMessagesRequestId: requestId,
      loadingCommunityMessages: true,
      error: null,
    })

    try {
      const messages =
        await chatService.getCommunityMessages(roomId)

      if (get().communityMessagesRequestId !== requestId) {
        return messages
      }

      const current =
        get().communityMessagesByRoom[roomId] || []

      const merged = mergeMessages(current, messages || [])

      set((state) => ({
        communityMessagesByRoom: {
          ...state.communityMessagesByRoom,
          [roomId]: merged,
        },
        loadingCommunityMessages: false,
      }))

      return merged
    } catch (error) {
      if (get().communityMessagesRequestId === requestId) {
        set({
          loadingCommunityMessages: false,
          error: getErrorMessage(error),
        })
      }

      return []
    }
  },

  // =========================================
  // SEND COMMUNITY MESSAGE
  // =========================================

  sendCommunityMessage: async ({
    roomId,
    senderId,
    content,
  }) => {
    const cleanContent = content?.trim()

    if (!roomId || !senderId || !cleanContent) {
      set({ error: 'Room and message are required.' })
      return null
    }

    if (cleanContent.length > 5000) {
      set({ error: 'Messages cannot exceed 5000 characters.' })
      return null
    }

    if (get().sendingCommunityMessage) return null

    set({
      sendingCommunityMessage: true,
      error: null,
    })

    try {
      const message = await chatService.sendCommunityMessage({
        roomId,
        senderId,
        content: cleanContent,
      })

      get().receiveCommunityMessage(roomId, message)

      set({ sendingCommunityMessage: false })

      return message
    } catch (error) {
      set({
        sendingCommunityMessage: false,
        error: getErrorMessage(error),
      })

      return null
    }
  },

  // =========================================
  // RECEIVE COMMUNITY MESSAGE
  // =========================================

  receiveCommunityMessage: (roomId, message) => {
    if (!roomId || !message?.id) return

    set((state) => {
      const current =
        state.communityMessagesByRoom[roomId] || []

      const merged = mergeMessages(current, [message])

      return {
        communityMessagesByRoom: {
          ...state.communityMessagesByRoom,
          [roomId]: merged,
        },
      }
    })
  },

  // =========================================
  // DELETE OWN COMMUNITY MESSAGE
  // =========================================

  deleteCommunityMessage: async ({ messageId, roomId }) => {
    if (!messageId || !roomId) {
      set({ error: 'Message and room are required.' })
      return false
    }

    if (get().deletingCommunityMessageId) return false

    set({
      deletingCommunityMessageId: messageId,
      error: null,
    })

    try {
      await chatService.deleteCommunityMessage(messageId)

      get().removeCommunityMessage(roomId, messageId)

      set({ deletingCommunityMessageId: null })

      return true
    } catch (error) {
      set({
        deletingCommunityMessageId: null,
        error: getErrorMessage(error),
      })

      return false
    }
  },

  // =========================================
  // REMOVE COMMUNITY MESSAGE
  // =========================================

  removeCommunityMessage: (roomId, messageId) => {
    if (!roomId || !messageId) return

    set((state) => {
      const current =
        state.communityMessagesByRoom[roomId] || []

      return {
        communityMessagesByRoom: {
          ...state.communityMessagesByRoom,
          [roomId]: current.filter(
            (message) => message.id !== messageId
          ),
        },
      }
    })
  },

  // =========================================
  // COMMUNITY REALTIME
  // =========================================

  subscribeToCommunityMessages: async (roomId) => {
    if (!roomId) return null

    const state = get()

    if (
      state.communityRealtimeChannel &&
      state.communityRealtimeRoomId === roomId
    ) {
      return state.communityRealtimeChannel
    }

    const requestId = state.communitySubscriptionRequestId + 1

    set({
      communitySubscriptionRequestId: requestId,
    })

    const previousChannel = get().communityRealtimeChannel

    if (previousChannel) {
      set({
        communityRealtimeChannel: null,
        communityRealtimeRoomId: null,
      })

      try {
        await chatService.unsubscribeFromCommunityMessages(
          previousChannel
        )
      } catch (error) {
        console.warn(
          '[Community] Previous channel cleanup failed:',
          error
        )
      }
    }

    if (get().communitySubscriptionRequestId !== requestId) {
      return null
    }

    try {
      const channel =
        chatService.subscribeToCommunityMessages(
          roomId,
          (event) => {
            if (!event) return

            if (event.eventType === 'INSERT' && event.message) {
              get().receiveCommunityMessage(
                roomId,
                event.message
              )

              return
            }

            if (
              event.eventType === 'DELETE' &&
              event.message?.id
            ) {
              get().removeCommunityMessage(
                roomId,
                event.message.id
              )

              return
            }

            if (event.id) {
              get().receiveCommunityMessage(roomId, event)
            }
          }
        )

      if (!channel) {
        throw new Error(
          'Supabase did not create the community realtime channel.'
        )
      }

      if (get().communitySubscriptionRequestId !== requestId) {
        await chatService.unsubscribeFromCommunityMessages(channel)
        return null
      }

      set({
        communityRealtimeChannel: channel,
        communityRealtimeRoomId: roomId,
      })

      console.info(
        '[Community] Realtime channel created:',
        roomId
      )

      return channel
    } catch (error) {
      console.error(
        '[Community] Subscription failed:',
        error
      )

      if (get().communitySubscriptionRequestId === requestId) {
        set({
          communityRealtimeChannel: null,
          communityRealtimeRoomId: null,
          error: getErrorMessage(error),
        })
      }

      throw error
    }
  },

  // =========================================
  // UNSUBSCRIBE COMMUNITY REALTIME
  // =========================================

  unsubscribeFromCommunityMessages: async (expectedRoomId) => {
    const state = get()
    const channel = state.communityRealtimeChannel

    if (!channel) return

    if (
      expectedRoomId &&
      state.communityRealtimeRoomId !== expectedRoomId
    ) {
      return
    }

    set({
      communitySubscriptionRequestId:
        state.communitySubscriptionRequestId + 1,
      communityRealtimeChannel: null,
      communityRealtimeRoomId: null,
    })

    try {
      await chatService.unsubscribeFromCommunityMessages(channel)
    } catch (error) {
      console.error(
        '[Community] Unsubscribe failed:',
        error
      )
    }
  },

  // =========================================
  // CLEAR PRIVATE AND COMMUNITY CHAT STATE
  // =========================================

  clearChatState: async () => {
    const state = get()

    const privateChannel = state.realtimeChannel
    const communityChannel = state.communityRealtimeChannel

    set({
      subscriptionRequestId: state.subscriptionRequestId + 1,
      conversationRequestId: state.conversationRequestId + 1,
      messageRequestId: state.messageRequestId + 1,

      communitySubscriptionRequestId:
        state.communitySubscriptionRequestId + 1,

      communityRoomsRequestId:
        state.communityRoomsRequestId + 1,

      communityMessagesRequestId:
        state.communityMessagesRequestId + 1,

      communityMembersRequestId:
        state.communityMembersRequestId + 1,

      realtimeChannel: null,
      realtimeConversationId: null,

      communityRealtimeChannel: null,
      communityRealtimeRoomId: null,
    })

    if (privateChannel) {
      try {
        await chatService.unsubscribeFromMessages(privateChannel)
      } catch (error) {
        console.error('[Chat] Cleanup failed:', error)
      }
    }

    if (communityChannel) {
      try {
        await chatService.unsubscribeFromCommunityMessages(
          communityChannel
        )
      } catch (error) {
        console.error('[Community] Cleanup failed:', error)
      }
    }

    set({
      conversations: [],
      activeConversation: null,
      messagesByConversation: {},

      communityRooms: [],
      activeCommunityRoom: null,
      communityMessagesByRoom: {},
      communityMembersByRoom: {},

      loadingConversations: false,
      loadingMessages: false,
      sendingMessage: false,
      deletingMessageId: null,

      loadingCommunityRooms: false,
      loadingCommunityMessages: false,
      loadingCommunityMembers: false,

      creatingCommunityRoom: false,
      joiningCommunityRoom: false,
      sendingCommunityMessage: false,
      deletingCommunityMessageId: null,

      error: null,
    })
  },
}))

export default useChatStore
