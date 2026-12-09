
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FiAlertCircle,
  FiArrowLeft,
  FiArrowUp,
  FiCheck,
  FiCopy,
  FiEdit2,
  FiHash,
  FiLogOut,
  FiMessageCircle,
  FiMessageSquare,
  FiMinus,
  FiPlus,
  FiPlusCircle,
  FiRefreshCw,
  FiSearch,
  FiSend,
  FiStar,
  FiTrash2,
  FiUsers,
  FiX,
  FiZap,
} from 'react-icons/fi'

import { supabase } from '../../lib/supabase'
import profileService from '../../features/profile/profileService'
import chatService from '../../features/chat/chatService'
import useChatStore from '../../features/chat/chatStore'

const WELCOME =
  "Hey! I'm Vault AI, your personal anime assistant. Ask me about any show, discover something new, or settle a power-scaling debate."

const suggestions = [
  {
    title: 'Recommend an anime for me',
    hint: 'Tell me what you like and I will match it',
  },
  {
    title: 'Anime like Classroom of the Elite',
    hint: 'Mind games and cold-blooded strategy',
  },
  {
    title: 'Who is the strongest anime character?',
    hint: 'Start the debate',
  },
  {
    title: 'Recommend anime with an intelligent MC',
    hint: 'Schemers, tacticians and geniuses',
  },
]

const ANILIST_QUERY = `
  query ($search: String) {
    Media(search: $search, type: ANIME) {
      title {
        romaji
        english
        native
      }
      coverImage {
        extraLarge
        large
        medium
      }
    }
  }
`

let idCounter = 0

const makeMessage = (role, content) => ({
  id: `m-${Date.now()}-${idCounter++}`,
  role,
  content,
  time: new Date(),
})

const formatTime = (date) =>
  date
    ? new Date(date).toLocaleTimeString([], {
        hour: 'numeric',
        minute: '2-digit',
      })
    : ''

const getProfileName = (profile, fallback = 'Anime Vault user') =>
  profile?.display_name || profile?.username || fallback

const getProfileAvatar = (profile) => profile?.avatar_url || null

// Attach sender profiles to community messages.
// This makes avatars available immediately without requiring a page reload.
async function attachSenderProfiles(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return []
  }

  const senderIds = [
    ...new Set(
      messages
        .map((message) => message.sender_id)
        .filter(Boolean),
    ),
  ]

  if (senderIds.length === 0) return messages

  const { data: profiles, error } = await supabase
    .from('profiles')
    .select('id, username, display_name, avatar_url, banner_url')
    .in('id', senderIds)

  if (error) {
    console.error('[Community] Sender profile lookup failed:', error)
    return messages
  }

  const profileMap = Object.fromEntries(
    (profiles || []).map((profile) => [profile.id, profile]),
  )

  return messages.map((message) => ({
    ...message,
    profile:
      message.profile ||
      message.sender ||
      profileMap[message.sender_id] ||
      null,
  }))
}

async function fetchFavoriteAnimeCover(favorite) {
  const response = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: ANILIST_QUERY,
      variables: { search: favorite },
    }),
  })

  if (!response.ok) {
    throw new Error(`AniList request failed: ${response.status}`)
  }

  const result = await response.json()

  if (result?.errors?.length) {
    throw new Error(result.errors[0].message || 'AniList lookup failed.')
  }

  const anime = result?.data?.Media

  if (!anime) return null

  const image =
    anime.coverImage?.extraLarge ||
    anime.coverImage?.large ||
    anime.coverImage?.medium ||
    null

  if (!image) return null

  return {
    image,
    title:
      anime.title?.english ||
      anime.title?.romaji ||
      anime.title?.native ||
      favorite,
  }
}

function renderInline(text, keyPrefix) {
  const parts = String(text || '').split(
    /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g,
  )

  return parts.map((part, index) => {
    const key = `${keyPrefix}-${index}`

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-orange-200">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded-md bg-black/50 px-1.5 py-0.5 font-mono text-[12px] text-orange-300"
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={key} className="italic text-orange-100">
          {part.slice(1, -1)}
        </em>
      )
    }

    return part
  })
}

function RichText({ text }) {
  const lines = String(text || '').split('\n')
  const blocks = []
  let list = null

  const flushList = () => {
    if (!list) return

    const Tag = list.ordered ? 'ol' : 'ul'

    blocks.push(
      <Tag
        key={`list-${blocks.length}`}
        className={`my-2 space-y-1.5 pl-5 ${
          list.ordered ? 'list-decimal' : 'list-disc'
        } marker:text-orange-400`}
      >
        {list.items.map((item, index) => (
          <li key={index} className="pl-1">
            {renderInline(item, `li-${blocks.length}-${index}`)}
          </li>
        ))}
      </Tag>,
    )

    list = null
  }

  lines.forEach((line, index) => {
    const bullet = line.match(/^\s*[-*•]\s+(.*)/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)/)
    const heading = line.match(/^#{1,4}\s+(.*)/)

    if (bullet || numbered) {
      const ordered = Boolean(numbered)
      const content = (bullet || numbered)[1]

      if (!list || list.ordered !== ordered) {
        flushList()
        list = { ordered, items: [] }
      }

      list.items.push(content)
      return
    }

    flushList()

    if (heading) {
      blocks.push(
        <p key={`h-${index}`} className="mb-1 mt-3 font-semibold text-orange-200">
          {renderInline(heading[1], `h-${index}`)}
        </p>,
      )
    } else if (!line.trim()) {
      blocks.push(<div key={`sp-${index}`} className="h-2" />)
    } else {
      blocks.push(
        <p key={`p-${index}`}>
          {renderInline(line, `p-${index}`)}
        </p>,
      )
    }
  })

  flushList()

  return <div className="space-y-0.5">{blocks}</div>
}

function Seal({
  size = 'md',
  pulse = false,
  animeImage = null,
  animeTitle = '',
}) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [animeImage])

  const dims =
    size === 'lg'
      ? 'h-14 w-14 text-2xl'
      : size === 'sm'
        ? 'h-7 w-7 text-xs'
        : 'h-10 w-10 text-base'

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[34%] border border-orange-300/40 bg-gradient-to-br from-orange-400 to-orange-700 font-black text-black shadow-[0_0_25px_rgba(249,115,22,.25)] ${dims} ${
        pulse ? 'vault-seal' : ''
      }`}
      title={animeImage && !imageFailed ? animeTitle : 'Vault AI'}
    >
      {animeImage && !imageFailed ? (
        <img
          src={animeImage}
          alt={animeTitle || 'Favorite anime'}
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
          onError={() => setImageFailed(true)}
        />
      ) : (
        <span>V</span>
      )}

      <span className="pointer-events-none absolute inset-[3px] rounded-[32%] border border-white/30" />
    </div>
  )
}

function UserAvatar({ profile, size = 'md' }) {
  const [failed, setFailed] = useState(false)

  const avatar = getProfileAvatar(profile)
  const name = getProfileName(profile)

  useEffect(() => {
    setFailed(false)
  }, [profile?.id, avatar])

  const dimensions =
    size === 'lg'
      ? 'h-12 w-12 text-lg'
      : size === 'sm'
        ? 'h-8 w-8 text-xs'
        : 'h-10 w-10 text-sm'

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-orange-400/40 bg-gradient-to-br from-orange-500/25 to-black font-semibold text-orange-300 shadow-[0_0_15px_rgba(249,115,22,.12)] ${dimensions}`}
    >
      {avatar && !failed ? (
        <img
          src={avatar}
          alt={name}
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        name.charAt(0).toUpperCase()
      )}
    </div>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-white/70 transition hover:bg-orange-500/20 hover:text-orange-200"
      aria-label="Copy reply"
    >
      {copied ? <FiCheck size={12} /> : <FiCopy size={12} />}
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

function HeaderButton({
  children,
  label,
  onClick,
  disabled,
  danger,
  className = '',
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      className={`flex h-9 w-9 items-center justify-center rounded-xl text-white/70 transition hover:bg-orange-500/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 disabled:pointer-events-none disabled:opacity-30 ${
        danger ? 'hover:text-red-400' : 'hover:text-orange-200'
      } ${className}`}
    >
      {children}
    </button>
  )
}

/* =========================================================
   PRIVATE MESSAGES
========================================================= */

function MessagesPanel({ session, closeWidget, bannerImage }) {
  const userId = session?.user?.id

  const conversations = useChatStore((state) => state.conversations)
  const activeConversation = useChatStore((state) => state.activeConversation)
  const messagesByConversation = useChatStore(
    (state) => state.messagesByConversation,
  )
  const loadingConversations = useChatStore(
    (state) => state.loadingConversations,
  )
  const loadingMessages = useChatStore((state) => state.loadingMessages)
  const sendingMessage = useChatStore((state) => state.sendingMessage)
  const deletingMessageId = useChatStore(
    (state) => state.deletingMessageId,
  )
  const chatError = useChatStore((state) => state.error)

  const loadConversations = useChatStore((state) => state.loadConversations)
  const loadMessages = useChatStore((state) => state.loadMessages)
  const setActiveConversation = useChatStore(
    (state) => state.setActiveConversation,
  )
  const sendChatMessage = useChatStore((state) => state.sendMessage)
  const deleteChatMessage = useChatStore((state) => state.deleteMessage)
  const subscribeToMessages = useChatStore(
    (state) => state.subscribeToMessages,
  )
  const unsubscribeFromMessages = useChatStore(
    (state) => state.unsubscribeFromMessages,
  )
  const clearError = useChatStore((state) => state.clearError)

  const [messageInput, setMessageInput] = useState('')
  const [search, setSearch] = useState('')
  const [showConversationList, setShowConversationList] = useState(true)
  const [profileCache, setProfileCache] = useState({})
  const [currentProfile, setCurrentProfile] = useState(null)
  const [profileSearchResults, setProfileSearchResults] = useState([])
  const [searchingUsers, setSearchingUsers] = useState(false)
  const [showUserSearch, setShowUserSearch] = useState(false)
  const [localError, setLocalError] = useState('')

  const messagesEndRef = useRef(null)
  const searchRequestRef = useRef(0)

  const activeMessages = activeConversation
    ? messagesByConversation[activeConversation.id] || []
    : []

  useEffect(() => {
    if (userId) loadConversations(userId)
  }, [userId, loadConversations])

  useEffect(() => {
    if (!userId) {
      setCurrentProfile(null)
      return
    }

    let mounted = true

    const loadCurrentProfile = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', userId)
        .maybeSingle()

      if (error) console.error('[Chat] Own profile lookup failed:', error)

      if (mounted && data) setCurrentProfile(data)
    }

    loadCurrentProfile()

    return () => {
      mounted = false
    }
  }, [userId])

  useEffect(() => {
    const conversationId = activeConversation?.id
    if (!conversationId) return

    let cancelled = false

    const prepareConversation = async () => {
      try {
        await subscribeToMessages(conversationId)

        if (cancelled) {
          await unsubscribeFromMessages(conversationId)
          return
        }

        await loadMessages(conversationId)
      } catch (error) {
        console.error('[Chat] Conversation setup failed:', error)
        setLocalError(error?.message || 'Could not load this conversation.')
      }
    }

    prepareConversation()

    return () => {
      cancelled = true
      unsubscribeFromMessages(conversationId)
    }
  }, [
    activeConversation?.id,
    loadMessages,
    subscribeToMessages,
    unsubscribeFromMessages,
  ])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [activeMessages.length, activeConversation?.id])

  useEffect(() => {
    const otherUserId = activeConversation?.other_user_id

    if (!otherUserId || profileCache[otherUserId]) return

    let mounted = true

    const loadProfile = async () => {
      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .eq('id', otherUserId)
        .maybeSingle()

      if (error) {
        console.error('[Chat] Profile lookup failed:', error)
        return
      }

      if (mounted && data) {
        setProfileCache((current) => ({
          ...current,
          [data.id]: data,
        }))
      }
    }

    loadProfile()

    return () => {
      mounted = false
    }
  }, [activeConversation?.other_user_id, profileCache])

  const activeProfile = activeConversation
    ? activeConversation.other_user ||
      profileCache[activeConversation.other_user_id]
    : null

  const filteredConversations = conversations.filter((conversation) => {
    const profile =
      conversation.other_user ||
      profileCache[conversation.other_user_id]

    const name = getProfileName(profile, 'Unknown user').toLowerCase()
    const username = (profile?.username || '').toLowerCase()
    const query = search.toLowerCase()

    return name.includes(query) || username.includes(query)
  })

  const handleSend = async (event) => {
    event.preventDefault()

    const content = messageInput.trim()

    if (!content || !activeConversation || sendingMessage) return

    const result = await sendChatMessage({
      conversationId: activeConversation.id,
      senderId: userId,
      content,
    })

    if (result) setMessageInput('')
  }

  const handleDeleteMessage = async (message) => {
    if (!message?.id || message.sender_id !== userId) return
    if (deletingMessageId) return

    if (
      !window.confirm(
        'Are you sure you want to delete this message? This cannot be undone.',
      )
    ) {
      return
    }

    setLocalError('')
    clearError()

    const success = await deleteChatMessage({
      messageId: message.id,
      conversationId: activeConversation?.id,
    })

    if (!success) {
      setLocalError(
        useChatStore.getState().error || 'Could not delete this message.',
      )
    }
  }

  const handleUserSearch = async (event) => {
    const value = event.target.value

    setSearch(value)
    setShowUserSearch(Boolean(value.trim()))
    setLocalError('')

    const requestId = ++searchRequestRef.current

    if (!value.trim() || value.trim().length < 2) {
      setProfileSearchResults([])
      setSearchingUsers(false)
      return
    }

    setSearchingUsers(true)

    try {
      const term = value.trim().replace(/[,%()]/g, ' ')

      const { data, error } = await supabase
        .from('profiles')
        .select('id, username, display_name, avatar_url')
        .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
        .neq('id', userId)
        .limit(12)

      if (error) throw error

      if (requestId === searchRequestRef.current) {
        setProfileSearchResults(data || [])
      }
    } catch (error) {
      if (requestId === searchRequestRef.current) {
        console.error('[Chat] User search failed:', error)
        setLocalError(error.message || 'Could not search users.')
        setProfileSearchResults([])
      }
    } finally {
      if (requestId === searchRequestRef.current) {
        setSearchingUsers(false)
      }
    }
  }

  const startChat = async (profile) => {
    setLocalError('')
    clearError()

    try {
      const startConversation = useChatStore.getState().startConversation
      const conversationId = await startConversation(profile.id, userId)

      if (!conversationId) {
        setLocalError(
          useChatStore.getState().error ||
            'Could not start this conversation.',
        )
        return
      }

      await loadConversations(userId)

      const conversation = useChatStore
        .getState()
        .conversations.find((item) => item.id === conversationId)

      setProfileCache((current) => ({
        ...current,
        [profile.id]: profile,
      }))

      if (conversation) {
        setActiveConversation({
          ...conversation,
          other_user: profile,
          other_user_id: profile.id,
        })
      }

      setShowUserSearch(false)
      setSearch('')
      setShowConversationList(false)
      setProfileSearchResults([])
    } catch (error) {
      console.error('[Chat] Could not start conversation:', error)
      setLocalError(error.message || 'Could not start this conversation.')
    }
  }

  const openConversation = (conversation) => {
    setActiveConversation(conversation)
    setShowConversationList(false)
    setLocalError('')
    clearError()
  }

  const backToConversations = () => {
    setShowConversationList(true)
    setActiveConversation(null)
    setMessageInput('')
    unsubscribeFromMessages()
  }

  if (!userId) {
    return (
      <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-6 text-center">
        <FiMessageCircle size={42} className="relative mb-4 text-orange-400" />
        <h3 className="relative text-lg font-semibold text-white">
          Sign in to use Messages
        </h3>
        <p className="relative mt-2 text-sm text-white/70">
          Sign in to chat privately with other Anime Vault users.
        </p>
        <Link
          to="/login"
          onClick={closeWidget}
          className="relative mt-5 rounded-xl bg-orange-500 px-5 py-2.5 text-sm font-bold text-black transition hover:bg-orange-400"
        >
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div
      className="relative z-10 flex min-h-0 flex-1 overflow-hidden bg-cover bg-center"
      style={{
        backgroundImage: bannerImage
          ? `linear-gradient(rgba(0,0,0,.66), rgba(0,0,0,.78)), url("${bannerImage}")`
          : 'linear-gradient(135deg, #170900, #090909 55%, #241004)',
      }}
    >
      <div className="vault-stars pointer-events-none absolute inset-0 z-0" />

      <aside
        className={`relative z-10 w-full shrink-0 flex-col border-r border-orange-400/15 bg-black/55 backdrop-blur-md sm:w-[240px] ${
          showConversationList ? 'flex' : 'hidden sm:flex'
        }`}
      >
        <div className="border-b border-orange-400/15 p-3">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <FiMessageCircle className="text-orange-400" />
              Messages
            </h3>

            <button
              type="button"
              onClick={() => {
                setShowUserSearch((value) => !value)
                setSearch('')
                setProfileSearchResults([])
                setLocalError('')
              }}
              className="rounded-lg border border-orange-400/20 bg-orange-500/10 p-2 text-orange-400 transition hover:bg-orange-500/20"
              title="Find people"
            >
              <FiPlus size={17} />
            </button>
          </div>

          <div className="relative">
            <FiSearch
              className="absolute left-3 top-1/2 -translate-y-1/2 text-orange-300/50"
              size={14}
            />
            <input
              value={search}
              onChange={handleUserSearch}
              placeholder="Search people..."
              className="w-full rounded-xl border border-orange-400/15 bg-black/60 py-2 pl-8 pr-3 text-xs text-white outline-none placeholder:text-white/40 focus:border-orange-400/60"
            />
          </div>
        </div>

        {showUserSearch ? (
          <div className="vault-scroll min-h-0 flex-1 overflow-y-auto p-2">
            <p className="px-2 py-2 text-[10px] font-bold uppercase tracking-wider text-orange-300/70">
              Find Anime Vault users
            </p>

            {searchingUsers && (
              <p className="px-2 py-3 text-xs text-white/60">Searching...</p>
            )}

            {!searchingUsers &&
              search.trim().length >= 2 &&
              profileSearchResults.length === 0 && (
                <p className="px-2 py-3 text-xs text-white/60">
                  No users found.
                </p>
              )}

            {profileSearchResults.map((profile) => (
              <button
                type="button"
                key={profile.id}
                onClick={() => startChat(profile)}
                className="flex w-full items-center gap-2 rounded-xl border border-transparent p-2 text-left transition hover:border-orange-400/20 hover:bg-orange-500/10"
              >
                <UserAvatar profile={profile} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-white">
                    {getProfileName(profile)}
                  </span>
                  <span className="block truncate text-[10px] text-white/50">
                    @{profile.username || 'user'}
                  </span>
                </span>
                <FiMessageCircle size={13} className="text-orange-400" />
              </button>
            ))}
          </div>
        ) : (
          <div className="vault-scroll min-h-0 flex-1 overflow-y-auto p-2">
            {loadingConversations && (
              <p className="px-2 py-3 text-xs text-white/60">
                Loading chats...
              </p>
            )}

            {!loadingConversations &&
              filteredConversations.length === 0 && (
                <div className="px-2 py-8 text-center">
                  <FiUsers size={25} className="mx-auto mb-2 text-orange-400/40" />
                  <p className="text-xs text-white/60">No conversations yet.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserSearch(true)
                      setSearch('')
                    }}
                    className="mt-3 text-xs font-bold text-orange-400 hover:text-orange-300"
                  >
                    Find someone
                  </button>
                </div>
              )}

            {filteredConversations.map((conversation) => {
              const profile =
                conversation.other_user ||
                profileCache[conversation.other_user_id]

              const selected = activeConversation?.id === conversation.id

              return (
                <button
                  type="button"
                  key={conversation.id}
                  onClick={() => openConversation(conversation)}
                  className={`mb-1 flex w-full items-center gap-2 rounded-xl border p-2 text-left transition ${
                    selected
                      ? 'border-orange-400/30 bg-orange-500/15'
                      : 'border-transparent hover:bg-orange-500/10'
                  }`}
                >
                  <UserAvatar profile={profile} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-white">
                      {getProfileName(profile, 'Anime Vault user')}
                    </span>
                    <span className="block truncate text-[10px] text-white/55">
                      {conversation.last_message?.content ||
                        'Start a conversation'}
                    </span>
                  </span>
                  <FiStar size={11} className="shrink-0 text-orange-400/70" />
                </button>
              )
            })}
          </div>
        )}
      </aside>

      <section
        className={`relative z-10 min-w-0 flex-1 flex-col bg-black/25 backdrop-blur-[2px] ${
          showConversationList ? 'hidden sm:flex' : 'flex'
        }`}
      >
        {!activeConversation ? (
          <div className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-5 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-400/30 bg-orange-500/10 text-orange-400">
              <FiMessageSquare size={28} />
            </div>
            <h3 className="mt-4 text-base font-bold text-white">
              Your private chats
            </h3>
            <p className="mt-2 max-w-[230px] text-xs leading-5 text-white/70">
              Select a conversation or find another Anime Vault user to start chatting.
            </p>
            <button
              type="button"
              onClick={() => {
                setShowConversationList(true)
                setShowUserSearch(true)
                setSearch('')
              }}
              className="mt-4 rounded-xl bg-orange-500 px-4 py-2 text-xs font-bold text-black transition hover:bg-orange-400"
            >
              Find people
            </button>
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-2 border-b border-orange-400/20 bg-black/45 px-3 py-3 backdrop-blur-md">
              <button
                type="button"
                onClick={backToConversations}
                className="rounded-lg p-2 text-white/70 hover:bg-orange-500/15 hover:text-orange-300 sm:hidden"
                aria-label="Back to conversations"
              >
                <FiArrowLeft size={17} />
              </button>

              <UserAvatar profile={activeProfile} size="sm" />

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-white">
                  {getProfileName(activeProfile)}
                </p>
                <p className="flex items-center gap-1 text-[10px] text-orange-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                  Anime Vault member
                </p>
              </div>

              <FiStar className="text-orange-400" size={15} />
            </header>

            <div className="vault-scroll min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
              {loadingMessages && (
                <p className="py-4 text-center text-xs text-orange-200/70">
                  Loading messages...
                </p>
              )}

              {!loadingMessages && activeMessages.length === 0 && (
                <div className="flex h-full items-center justify-center text-center">
                  <div className="rounded-3xl border border-orange-400/20 bg-black/55 px-6 py-5">
                    <FiStar className="mx-auto mb-3 text-orange-400" size={21} />
                    <p className="text-sm font-bold text-white">
                      A new conversation
                    </p>
                    <p className="mt-2 max-w-[210px] text-xs leading-5 text-white/60">
                      This is the beginning of your conversation. Say hello!
                    </p>
                  </div>
                </div>
              )}

              {activeMessages.map((message) => {
                const mine = message.sender_id === userId
                const avatarProfile = mine ? currentProfile : activeProfile
                const isDeleting = deletingMessageId === message.id

                return (
                  <div
                    key={message.id}
                    className={`vault-rise flex w-full items-end gap-2.5 ${
                      mine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!mine && <UserAvatar profile={avatarProfile} size="sm" />}

                    <div
                      className={`flex max-w-[82%] flex-col ${
                        mine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        className={`relative overflow-hidden rounded-[20px] px-4 py-3 shadow-xl ${
                          mine
                            ? 'rounded-br-[5px] border border-orange-200/50 bg-gradient-to-br from-orange-300 via-orange-500 to-orange-600 text-[#180900]'
                            : 'rounded-bl-[5px] border border-orange-400/25 bg-gradient-to-br from-[#21140c]/95 via-[#100b08]/95 to-black/95 text-white'
                        }`}
                      >
                        <p className="relative whitespace-pre-wrap break-words text-[13px] leading-[1.7]">
                          {message.content}
                        </p>
                      </div>

                      <div className="mt-1.5 flex items-center gap-2 px-1">
                        <span className="text-[10px] text-orange-100/55">
                          {formatTime(message.created_at)}
                        </span>
                      </div>

                      {mine && (
                        <button
                          type="button"
                          onClick={() => handleDeleteMessage(message)}
                          disabled={Boolean(deletingMessageId)}
                          className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-red-400/15 bg-black/35 px-2.5 py-1.5 text-[10px] font-semibold text-red-300/75 hover:text-red-200 disabled:opacity-40"
                        >
                          {isDeleting ? (
                            <FiRefreshCw size={11} className="animate-spin" />
                          ) : (
                            <FiTrash2 size={11} />
                          )}
                          {isDeleting ? 'Deleting...' : 'Delete message'}
                        </button>
                      )}
                    </div>

                    {mine && <UserAvatar profile={avatarProfile} size="sm" />}
                  </div>
                )
              })}

              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSend}
              className="shrink-0 border-t border-orange-400/20 bg-black/75 p-3 backdrop-blur-xl"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-orange-400/25 bg-gradient-to-r from-[#1b1009] to-black p-1.5">
                <textarea
                  rows={1}
                  maxLength={5000}
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      handleSend(event)
                    }
                  }}
                  placeholder="Write your message..."
                  className="max-h-24 min-h-9 flex-1 resize-none bg-transparent px-3 py-2.5 text-xs text-white outline-none placeholder:text-white/40"
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim() || sendingMessage}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 to-orange-600 text-black disabled:opacity-40"
                  aria-label="Send message"
                >
                  <FiSend size={15} />
                </button>
              </div>
              <p className="mt-2 text-center text-[10px] text-white/35">
                <FiStar className="mr-1 inline text-orange-400/60" size={9} />
                Anime Vault private messaging
              </p>
            </form>
          </>
        )}
      </section>

      {(chatError || localError) && (
        <div className="absolute bottom-3 left-3 right-3 z-30 rounded-xl border border-red-400/30 bg-black/95 p-3 text-xs text-red-200 shadow-xl">
          {localError || chatError}
          <button
            type="button"
            onClick={() => {
              setLocalError('')
              clearError()
            }}
            className="ml-2 font-semibold text-orange-300 underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================
   COMMUNITY
========================================================= */

function CommunityPanel({ session }) {
  const userId = session?.user?.id

  const [rooms, setRooms] = useState([])
  const [activeRoom, setActiveRoom] = useState(null)
  const [roomMessages, setRoomMessages] = useState([])
  const [members, setMembers] = useState([])
  const [messageInput, setMessageInput] = useState('')
  const [roomName, setRoomName] = useState('')
  const [roomDescription, setRoomDescription] = useState('')
  const [showCreateRoom, setShowCreateRoom] = useState(false)
  const [showMembers, setShowMembers] = useState(false)
  const [loadingRooms, setLoadingRooms] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [sending, setSending] = useState(false)
  const [creating, setCreating] = useState(false)
  const [joiningRoomId, setJoiningRoomId] = useState(null)
  const [deletingMessageId, setDeletingMessageId] = useState(null)
  const [error, setError] = useState('')

  const messagesEndRef = useRef(null)

  const loadRooms = useCallback(async () => {
    if (!userId) return

    setLoadingRooms(true)
    setError('')

    try {
      const result = await chatService.getCommunityRooms(userId)
      setRooms(Array.isArray(result) ? result : [])
    } catch (err) {
      console.error('[Community] Room loading failed:', err)
      setError(err.message || 'Could not load community rooms.')
    } finally {
      setLoadingRooms(false)
    }
  }, [userId])

  useEffect(() => {
    loadRooms()
  }, [loadRooms])

  const loadRoomMessages = useCallback(async (roomId) => {
    if (!roomId) return

    setLoadingMessages(true)

    try {
      const result = await chatService.getCommunityMessages(roomId)
      const messagesWithProfiles = await attachSenderProfiles(
        Array.isArray(result) ? result : [],
      )

      setRoomMessages(messagesWithProfiles)
    } catch (err) {
      console.error('[Community] Message loading failed:', err)
      setError(err.message || 'Could not load room messages.')
    } finally {
      setLoadingMessages(false)
    }
  }, [])

  const loadRoomMembers = useCallback(async (roomId) => {
    if (!roomId) return

    try {
      const result = await chatService.getCommunityMembers(roomId)
      setMembers(Array.isArray(result) ? result : [])
    } catch (err) {
      console.error('[Community] Member loading failed:', err)
      setError(err.message || 'Could not load room members.')
    }
  }, [])

  useEffect(() => {
    if (!activeRoom?.id) {
      setRoomMessages([])
      setMembers([])
      return
    }

    let cancelled = false
    let channel = null

    const prepareRoom = async () => {
      setError('')

      await loadRoomMessages(activeRoom.id)
      await loadRoomMembers(activeRoom.id)

      if (cancelled) return

      try {
        channel = await chatService.subscribeToCommunityMessages(
          activeRoom.id,
          async (payload) => {
            if (cancelled) return

            const eventType = payload?.eventType || payload?.event
            const incoming = payload?.new || payload?.message || payload
            const deleted = payload?.old || payload

            if (eventType === 'DELETE' && deleted?.id) {
              setRoomMessages((current) =>
                current.filter((item) => item.id !== deleted.id),
              )
              return
            }

            if (
              (eventType === 'INSERT' || incoming?.id) &&
              incoming?.id &&
              incoming?.room_id === activeRoom.id
            ) {
              const [messageWithProfile] = await attachSenderProfiles([
                incoming,
              ])

              if (cancelled) return

              setRoomMessages((current) => {
                const existingIndex = current.findIndex(
                  (item) => item.id === messageWithProfile.id,
                )

                if (existingIndex !== -1) {
                  return current.map((item) =>
                    item.id === messageWithProfile.id
                      ? { ...item, ...messageWithProfile }
                      : item,
                  )
                }

                return [...current, messageWithProfile]
              })
            }
          },
        )
      } catch (err) {
        console.error('[Community] Realtime setup failed:', err)
        setError(err.message || 'Live updates could not be started.')
      }
    }

    prepareRoom()

    return () => {
      cancelled = true

      if (channel) {
        chatService.unsubscribeFromCommunityMessages(channel)
      }
    }
  }, [activeRoom?.id, loadRoomMessages, loadRoomMembers])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [roomMessages.length])

  const createRoom = async (event) => {
    event.preventDefault()

    const name = roomName.trim()
    const description = roomDescription.trim()

    if (!name || creating) return

    setCreating(true)
    setError('')

    try {
      const room = await chatService.createCommunityRoom({
        name,
        description,
        userId,
      })

      await loadRooms()

      setActiveRoom(room)
      setRoomName('')
      setRoomDescription('')
      setShowCreateRoom(false)
    } catch (err) {
      console.error('[Community] Room creation failed:', err)
      setError(err.message || 'Could not create this room.')
    } finally {
      setCreating(false)
    }
  }

  const joinRoom = async (room) => {
    if (joiningRoomId) return

    setJoiningRoomId(room.id)
    setError('')

    try {
      await chatService.joinCommunityRoom({
        roomId: room.id,
        userId,
      })

      await loadRooms()

      setActiveRoom({
        ...room,
        is_member: true,
        my_role: 'member',
      })
    } catch (err) {
      console.error('[Community] Joining room failed:', err)
      setError(err.message || 'Could not join this room.')
    } finally {
      setJoiningRoomId(null)
    }
  }

  const leaveRoom = async () => {
    if (!activeRoom || activeRoom.my_role === 'owner') {
      setError('Room owners cannot leave their own room.')
      return
    }

    if (!window.confirm(`Leave ${activeRoom.name}?`)) return

    try {
      await chatService.leaveCommunityRoom({
        roomId: activeRoom.id,
        userId,
      })

      setActiveRoom(null)
      setRoomMessages([])
      await loadRooms()
    } catch (err) {
      console.error('[Community] Leaving room failed:', err)
      setError(err.message || 'Could not leave this room.')
    }
  }

  const sendMessage = async (event) => {
    event.preventDefault()

    const content = messageInput.trim()

    if (!content || !activeRoom || sending) return

    setSending(true)
    setError('')

    try {
      const message = await chatService.sendCommunityMessage({
        roomId: activeRoom.id,
        senderId: userId,
        content,
      })

      if (message) {
        const [messageWithProfile] = await attachSenderProfiles([message])

        setRoomMessages((current) => {
          const existingIndex = current.findIndex(
            (item) => item.id === messageWithProfile.id,
          )

          if (existingIndex !== -1) {
            return current.map((item) =>
              item.id === messageWithProfile.id
                ? { ...item, ...messageWithProfile }
                : item,
            )
          }

          return [...current, messageWithProfile]
        })
      }

      setMessageInput('')
    } catch (err) {
      console.error('[Community] Sending failed:', err)
      setError(err.message || 'Could not send your message.')
    } finally {
      setSending(false)
    }
  }

  const deleteMessage = async (message) => {
    if (message.sender_id !== userId || deletingMessageId) return

    if (!window.confirm('Delete this community message?')) return

    setDeletingMessageId(message.id)
    setError('')

    try {
      await chatService.deleteCommunityMessage(message.id)

      setRoomMessages((current) =>
        current.filter((item) => item.id !== message.id),
      )
    } catch (err) {
      console.error('[Community] Delete failed:', err)
      setError(err.message || 'Could not delete this message.')
    } finally {
      setDeletingMessageId(null)
    }
  }

  if (!userId) {
    return (
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center p-6 text-center">
        <FiUsers size={38} className="mb-3 text-orange-400" />
        <h3 className="font-bold text-white">Join the community</h3>
        <p className="mt-2 text-xs text-white/60">
          Sign in to join rooms and chat with other Anime Vault members.
        </p>
        <Link
          to="/login"
          className="mt-4 rounded-xl bg-orange-500 px-5 py-2 text-sm font-bold text-black"
        >
          Sign in
        </Link>
      </div>
    )
  }

  return (
    <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden bg-black/60 text-white">
      <aside
        className={`w-full shrink-0 flex-col border-r border-orange-400/15 bg-black/65 sm:w-[235px] ${
          activeRoom ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="flex items-center justify-between border-b border-orange-400/15 p-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <FiUsers className="text-orange-400" />
              Community
            </h3>
            <p className="mt-1 text-[10px] text-white/45">
              Public anime discussions
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowCreateRoom((value) => !value)}
            className="rounded-lg border border-orange-400/20 bg-orange-500/10 p-2 text-orange-400 hover:bg-orange-500/20"
            title="Create a room"
            aria-label="Create a room"
          >
            <FiPlusCircle size={17} />
          </button>
        </div>

        {showCreateRoom && (
          <form onSubmit={createRoom} className="space-y-2 border-b border-orange-400/15 p-3">
            <input
              value={roomName}
              onChange={(event) => setRoomName(event.target.value)}
              placeholder="Room name"
              maxLength={50}
              required
              className="w-full rounded-lg border border-orange-400/20 bg-black px-3 py-2 text-xs outline-none focus:border-orange-400"
            />

            <textarea
              value={roomDescription}
              onChange={(event) => setRoomDescription(event.target.value)}
              placeholder="What is this room about?"
              maxLength={200}
              rows={2}
              className="w-full resize-none rounded-lg border border-orange-400/20 bg-black px-3 py-2 text-xs outline-none focus:border-orange-400"
            />

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={!roomName.trim() || creating}
                className="flex-1 rounded-lg bg-orange-500 py-2 text-xs font-bold text-black disabled:opacity-40"
              >
                {creating ? 'Creating...' : 'Create room'}
              </button>

              <button
                type="button"
                onClick={() => setShowCreateRoom(false)}
                className="rounded-lg border border-white/10 px-3 text-xs text-white/60"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        <div className="vault-scroll min-h-0 flex-1 overflow-y-auto p-2">
          {loadingRooms && (
            <p className="p-3 text-xs text-white/50">Loading rooms...</p>
          )}

          {!loadingRooms && rooms.length === 0 && (
            <div className="p-4 text-center">
              <FiHash className="mx-auto mb-2 text-orange-400/60" size={25} />
              <p className="text-xs text-white/60">No public rooms yet.</p>
              <p className="mt-1 text-[10px] text-white/40">
                Create the first discussion room.
              </p>
            </div>
          )}

          {rooms.map((room) => (
            <button
              type="button"
              key={room.id}
              disabled={joiningRoomId === room.id}
              onClick={() => {
                if (room.is_member) {
                  setActiveRoom(room)
                } else {
                  joinRoom(room)
                }
              }}
              className={`mb-1 flex w-full items-center gap-2 rounded-xl border p-3 text-left transition ${
                activeRoom?.id === room.id
                  ? 'border-orange-400/30 bg-orange-500/15'
                  : 'border-transparent hover:bg-orange-500/10'
              }`}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-orange-400/20 bg-orange-500/10 text-orange-400">
                <FiHash size={17} />
              </div>

              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-bold">
                  {room.name}
                </span>
                <span className="mt-1 block text-[10px] text-white/45">
                  {room.member_count || 0} members
                </span>
              </span>

              {room.is_member ? (
                <FiMessageCircle size={13} className="text-orange-400" />
              ) : (
                <span className="text-[10px] font-bold text-orange-300">
                  {joiningRoomId === room.id ? 'Joining...' : 'Join'}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      <section
        className={`min-w-0 flex-1 flex-col ${
          activeRoom ? 'flex' : 'hidden sm:flex'
        }`}
      >
        {!activeRoom ? (
          <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-400/25 bg-orange-500/10 text-orange-400">
              <FiUsers size={28} />
            </div>
            <h3 className="mt-4 text-base font-bold">Anime community</h3>
            <p className="mt-2 max-w-[230px] text-xs leading-5 text-white/55">
              Choose a room to join the discussion, meet other fans and share your anime opinions.
            </p>
          </div>
        ) : (
          <>
            <header className="flex shrink-0 items-center gap-2 border-b border-orange-400/20 bg-black/60 p-3">
              <button
                type="button"
                onClick={() => setActiveRoom(null)}
                className="rounded-lg p-2 text-white/60 hover:bg-orange-500/10 sm:hidden"
                aria-label="Back to rooms"
              >
                <FiArrowLeft size={17} />
              </button>

              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400">
                <FiHash size={18} />
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-bold">{activeRoom.name}</h3>
                <p className="truncate text-[10px] text-white/45">
                  {activeRoom.description || 'Anime Vault public discussion'}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowMembers((value) => !value)
                  loadRoomMembers(activeRoom.id)
                }}
                className="rounded-lg p-2 text-orange-300 hover:bg-orange-500/10"
                title="View members"
              >
                <FiUsers size={17} />
              </button>

              {activeRoom.my_role !== 'owner' && (
                <button
                  type="button"
                  onClick={leaveRoom}
                  className="rounded-lg p-2 text-white/50 hover:bg-red-500/10 hover:text-red-300"
                  title="Leave room"
                >
                  <FiLogOut size={17} />
                </button>
              )}
            </header>

            {showMembers && (
              <div className="vault-scroll max-h-36 shrink-0 overflow-y-auto border-b border-orange-400/15 bg-black/60 p-3">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                  Room members
                </p>

                {members.length === 0 && (
                  <p className="text-xs text-white/50">No members found.</p>
                )}

                {members.map((member) => (
                  <div
                    key={member.id || member.user_id}
                    className="mb-2 flex items-center gap-2"
                  >
                    <UserAvatar profile={member.profile} size="sm" />
                    <span className="text-xs text-white/80">
                      {getProfileName(member.profile)}
                    </span>
                    {member.role === 'owner' && (
                      <span className="ml-auto text-[9px] font-bold text-orange-300">
                        OWNER
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="vault-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
              {loadingMessages && (
                <p className="py-4 text-center text-xs text-white/50">
                  Loading discussion...
                </p>
              )}

              {!loadingMessages && roomMessages.length === 0 && (
                <div className="flex min-h-full flex-col items-center justify-center text-center">
                  <FiMessageSquare size={30} className="mb-3 text-orange-400/60" />
                  <p className="text-sm font-bold text-white">
                    Start the discussion
                  </p>
                  <p className="mt-2 max-w-[220px] text-xs leading-5 text-white/50">
                    Be the first to share something with this community.
                  </p>
                </div>
              )}

              {roomMessages.map((message) => {
                const mine = message.sender_id === userId
                const profile = message.profile || message.sender || null

                return (
                  <div
                    key={message.id}
                    className={`vault-rise flex items-end gap-2 ${
                      mine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!mine && <UserAvatar profile={profile} size="sm" />}

                    <div
                      className={`flex max-w-[85%] flex-col ${
                        mine ? 'items-end' : 'items-start'
                      }`}
                    >
                      {!mine && (
                        <span className="mb-1 px-1 text-[10px] font-bold text-orange-300">
                          {getProfileName(profile)}
                        </span>
                      )}

                      <div
                        className={`rounded-[18px] px-3.5 py-2.5 shadow-lg ${
                          mine
                            ? 'rounded-br-[5px] border border-orange-200/40 bg-gradient-to-br from-orange-300 to-orange-600 text-black'
                            : 'rounded-bl-[5px] border border-orange-400/20 bg-[#1b120d]/95 text-white'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-[13px] leading-[1.7]">
                          {message.content}
                        </p>
                      </div>

                      <div className="mt-1 flex items-center gap-2 px-1">
                        <span className="text-[10px] text-white/40">
                          {formatTime(message.created_at)}
                        </span>

                        {mine && (
                          <button
                            type="button"
                            onClick={() => deleteMessage(message)}
                            disabled={Boolean(deletingMessageId)}
                            className="text-[10px] text-red-300/70 hover:text-red-200 disabled:opacity-40"
                            title="Delete your message"
                          >
                            {deletingMessageId === message.id
                              ? 'Deleting...'
                              : 'Delete'}
                          </button>
                        )}
                      </div>
                    </div>

                    {mine && <UserAvatar profile={profile} size="sm" />}
                  </div>
                )
              })}

              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={sendMessage}
              className="shrink-0 border-t border-orange-400/20 bg-black/80 p-3"
            >
              <div className="flex items-end gap-2 rounded-2xl border border-orange-400/25 bg-[#160e09] p-1.5">
                <textarea
                  rows={1}
                  maxLength={5000}
                  value={messageInput}
                  onChange={(event) => setMessageInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      sendMessage(event)
                    }
                  }}
                  placeholder={`Message #${activeRoom.name}...`}
                  className="max-h-24 min-h-9 flex-1 resize-none bg-transparent px-3 py-2.5 text-xs text-white outline-none placeholder:text-white/40"
                />

                <button
                  type="submit"
                  disabled={!messageInput.trim() || sending}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-300 to-orange-600 text-black disabled:opacity-40"
                  aria-label="Send community message"
                >
                  {sending ? (
                    <FiRefreshCw size={15} className="animate-spin" />
                  ) : (
                    <FiSend size={15} />
                  )}
                </button>
              </div>

              <p className="mt-2 text-center text-[10px] text-white/35">
                <FiUsers className="mr-1 inline text-orange-400/60" size={10} />
                Community discussion · Everyone in this room can see messages
              </p>
            </form>
          </>
        )}
      </section>

      {error && (
        <div className="absolute bottom-3 left-3 right-3 z-30 rounded-xl border border-red-400/30 bg-black/95 p-3 text-xs text-red-200 shadow-xl">
          {error}
          <button
            type="button"
            onClick={() => setError('')}
            className="ml-2 font-semibold text-orange-300 underline"
          >
            Dismiss
          </button>
        </div>
      )}
    </div>
  )
}

/* =========================================================
   VAULT AI WIDGET
========================================================= */

function VaultAIWidget() {
  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
  const [activeTab, setActiveTab] = useState('ai')
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastFailed, setLastFailed] = useState(null)
  const [session, setSession] = useState(null)

  const [favoriteAnimeImage, setFavoriteAnimeImage] = useState(null)
  const [favoriteAnimeTitle, setFavoriteAnimeTitle] = useState('')
  const [bannerImage, setBannerImage] = useState(null)

  const messagesEndRef = useRef(null)
  const textareaRef = useRef(null)

  const isEmpty = messages.length === 0

  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error('[Vault AI] Session lookup failed:', error)
        return
      }

      if (mounted) setSession(data.session)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadProfileAppearance = async () => {
      setFavoriteAnimeImage(null)
      setFavoriteAnimeTitle('')
      setBannerImage(null)

      const user = session?.user

      if (!user?.id) return

      try {
        let profile = null

        for (let attempt = 0; attempt < 3 && active; attempt++) {
          const result = await profileService.getProfile(user.id)

          if (result?.error) {
            console.error('[Vault AI] Profile lookup failed:', result.error)
          }

          profile = result?.data || null

          if (profile) break

          if (attempt < 2) {
            await new Promise((resolve) => setTimeout(resolve, 500))
          }
        }

        if (!active) return

        const metadata = user.user_metadata || {}

        const favorite = String(
          profile?.favorite_anime ||
            profile?.favoriteAnime ||
            metadata.favorite_anime ||
            metadata.favoriteAnime ||
            '',
        ).trim()

        const banner = profile?.banner_url || profile?.bannerUrl || null

        if (banner) setBannerImage(banner)

        if (!favorite) return

        const anime = await fetchFavoriteAnimeCover(favorite)

        if (!active) return

        if (anime?.image) {
          setFavoriteAnimeTitle(anime.title || favorite)
          setFavoriteAnimeImage(anime.image)
        }
      } catch (err) {
        if (active) {
          console.error('[Vault AI] Profile appearance error:', err)
        }
      }
    }

    loadProfileAppearance()

    return () => {
      active = false
    }
  }, [session?.user?.id])

  useEffect(() => {
    if (open && !minimized && activeTab === 'ai') {
      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      })
    }
  }, [messages, loading, error, open, minimized, activeTab])

  useEffect(() => {
    if (open && !minimized && activeTab === 'ai') {
      const id = requestAnimationFrame(() => textareaRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [open, minimized, activeTab])

  useEffect(() => {
    if (!open) return

    const onKey = (event) => {
      if (event.key === 'Escape') {
        setOpen(false)
        setMinimized(false)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  useEffect(() => {
    if (!open) return

    const isMobile = window.matchMedia('(max-width: 639px)').matches
    if (!isMobile) return

    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.body.style.overflow = previous
    }
  }, [open])

  const resetTextarea = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }

  const requestReply = useCallback(async (history) => {
    setLoading(true)
    setError('')
    setLastFailed(null)

    try {
      const { data, error: functionError } =
        await supabase.functions.invoke('vault-ai', {
          body: {
            messages: history
              .filter((message) =>
                ['user', 'assistant'].includes(message.role),
              )
              .map(({ role, content }) => ({
                role,
                content,
              })),
          },
        })

      if (functionError) throw functionError

      if (!data?.answer) {
        throw new Error('Vault AI returned an empty response.')
      }

      setMessages((current) => [
        ...current,
        makeMessage('assistant', data.answer),
      ])
    } catch (err) {
      console.error('[Vault AI] Request failed:', err)

      setError(
        "Vault AI didn't respond. Check your connection and try again.",
      )

      setLastFailed(history)
    } finally {
      setLoading(false)
      textareaRef.current?.focus()
    }
  }, [])

  const sendMessage = async (text = input) => {
    const content = text.trim()

    if (!content || loading) return

    if (!session) {
      setError('Sign in to chat with Vault AI.')
      return
    }

    const updated = [...messages, makeMessage('user', content)]

    setMessages(updated)
    setInput('')
    resetTextarea()

    await requestReply(updated)
  }

  const retry = () => {
    if (lastFailed && !loading) requestReply(lastFailed)
  }

  const handleSubmit = (event) => {
    event.preventDefault()
    sendMessage()
  }

  const handleTextareaChange = (event) => {
    setInput(event.target.value)
    event.target.style.height = 'auto'
    event.target.style.height = `${Math.min(event.target.scrollHeight, 128)}px`
  }

  const clearChat = () => {
    setMessages([])
    setError('')
    setLastFailed(null)
    setInput('')
    resetTextarea()
  }

  const closeWidget = () => {
    setOpen(false)
    setMinimized(false)
  }

  const needsSignIn = !session && Boolean(error)

  return (
    <>
      <style>
        {`
          @keyframes vault-pop {
            from { opacity: 0; transform: translateY(16px) scale(.97); }
            to { opacity: 1; transform: translateY(0) scale(1); }
          }

          @keyframes vault-rise {
            from { opacity: 0; transform: translateY(8px); }
            to { opacity: 1; transform: translateY(0); }
          }

          @keyframes vault-bounce {
            0%, 70%, 100% { transform: translateY(0); opacity: .4; }
            35% { transform: translateY(-4px); opacity: 1; }
          }

          @keyframes vault-ring {
            0% { box-shadow: 0 0 0 0 rgba(255,106,31,.45); }
            100% { box-shadow: 0 0 0 16px rgba(255,106,31,0); }
          }

          @keyframes vault-twinkle {
            0%, 100% { opacity: .2; }
            50% { opacity: .85; }
          }

          .vault-pop { animation: vault-pop .3s cubic-bezier(.2,.8,.2,1) both; }
          .vault-rise { animation: vault-rise .25s ease-out both; }
          .vault-bounce { animation: vault-bounce 1s infinite ease-in-out; }
          .vault-ring { animation: vault-ring 2.8s infinite ease-out; }

          .vault-scroll {
            scrollbar-width: thin;
            scrollbar-color: rgba(249,115,22,.45) transparent;
          }

          .vault-scroll::-webkit-scrollbar { width: 6px; }
          .vault-scroll::-webkit-scrollbar-thumb {
            background: rgba(249,115,22,.45);
            border-radius: 99px;
          }

          .vault-stars {
            background-image:
              radial-gradient(1px 1px at 10% 20%, rgba(255,255,255,.9) 50%, transparent 100%),
              radial-gradient(1.5px 1.5px at 25% 70%, rgba(255,170,90,.9) 50%, transparent 100%),
              radial-gradient(1px 1px at 45% 35%, rgba(255,255,255,.8) 50%, transparent 100%),
              radial-gradient(1.5px 1.5px at 65% 15%, rgba(255,130,40,.9) 50%, transparent 100%),
              radial-gradient(1px 1px at 80% 55%, rgba(255,255,255,.8) 50%, transparent 100%),
              radial-gradient(1.5px 1.5px at 92% 85%, rgba(255,170,90,.8) 50%, transparent 100%);
            background-size: 230px 230px;
            opacity: .65;
            animation: vault-twinkle 5s ease-in-out infinite;
          }

          @media (prefers-reduced-motion: reduce) {
            .vault-pop, .vault-rise, .vault-bounce, .vault-ring, .vault-stars {
              animation: none !important;
            }
          }
        `}
      </style>

      {open && (
        <section
          role="dialog"
          aria-label="Anime Vault chat"
          className={`vault-pop fixed inset-0 z-[9991] flex flex-col overflow-hidden border border-orange-400/20 bg-[#090909] shadow-[0_30px_90px_-10px_rgba(0,0,0,.9)] sm:inset-auto sm:bottom-24 sm:right-5 sm:w-[min(760px,calc(100vw-40px))] sm:rounded-[28px] ${
            minimized
              ? 'sm:h-[68px]'
              : 'sm:h-[min(660px,calc(100dvh-124px))]'
          }`}
        >
          {bannerImage && (
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
              <img
                src={bannerImage}
                alt=""
                className="h-full w-full object-cover opacity-65"
                onError={() => setBannerImage(null)}
              />
              <div className="absolute inset-0 bg-black/55" />
              <div className="absolute inset-0 bg-gradient-to-b from-black/35 via-black/45 to-black/80" />
            </div>
          )}

          <div className="vault-stars pointer-events-none absolute inset-0 z-0" />

          <header className="relative z-20 flex shrink-0 items-center gap-3 border-b border-orange-400/20 bg-black/70 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-xl sm:pt-3">
            {activeTab === 'ai' ? (
              <Seal
                pulse
                animeImage={favoriteAnimeImage}
                animeTitle={favoriteAnimeTitle}
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[34%] border border-orange-300/30 bg-gradient-to-br from-orange-400 to-orange-700 text-black">
                {activeTab === 'community' ? (
                  <FiUsers size={20} />
                ) : (
                  <FiMessageCircle size={20} />
                )}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-bold leading-tight text-white">
                {activeTab === 'ai'
                  ? 'Vault AI'
                  : activeTab === 'messages'
                    ? 'Anime Vault Messages'
                    : 'Anime Vault Community'}
              </h2>

              <p className="flex items-center gap-1.5 text-xs text-white/60">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400" />
                {activeTab === 'ai'
                  ? loading
                    ? 'Thinking…'
                    : 'Your personal anime assistant'
                  : activeTab === 'messages'
                    ? 'Private conversations'
                    : 'Public anime discussions'}
              </p>
            </div>

            <div className="flex items-center">
              {activeTab === 'ai' && (
                <HeaderButton
                  label="Clear conversation"
                  onClick={clearChat}
                  disabled={loading || isEmpty}
                  danger
                >
                  <FiTrash2 size={16} />
                </HeaderButton>
              )}

              <HeaderButton
                label={minimized ? 'Expand' : 'Minimize'}
                onClick={() => setMinimized((value) => !value)}
                className="hidden sm:flex"
              >
                {minimized ? <FiPlus size={18} /> : <FiMinus size={18} />}
              </HeaderButton>

              <HeaderButton label="Close" onClick={closeWidget}>
                <FiX size={18} />
              </HeaderButton>
            </div>
          </header>

          {!minimized && (
            <>
              <nav className="relative z-20 flex shrink-0 gap-1 border-b border-orange-400/15 bg-black/65 px-2 py-2 backdrop-blur-xl">
                <button
                  type="button"
                  onClick={() => setActiveTab('ai')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition ${
                    activeTab === 'ai'
                      ? 'border border-orange-400/20 bg-orange-500/15 text-orange-300'
                      : 'text-white/55 hover:bg-orange-500/10 hover:text-white'
                  }`}
                >
                  <FiZap size={14} />
                  AI
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('messages')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition ${
                    activeTab === 'messages'
                      ? 'border border-orange-400/20 bg-orange-500/15 text-orange-300'
                      : 'text-white/55 hover:bg-orange-500/10 hover:text-white'
                  }`}
                >
                  <FiMessageCircle size={14} />
                  Messages
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('community')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-bold transition ${
                    activeTab === 'community'
                      ? 'border border-orange-400/20 bg-orange-500/15 text-orange-300'
                      : 'text-white/55 hover:bg-orange-500/10 hover:text-white'
                  }`}
                >
                  <FiUsers size={14} />
                  Community
                </button>
              </nav>

              {activeTab === 'ai' ? (
                <>
                  <div
                    className="vault-scroll relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-5"
                    aria-live="polite"
                  >
                    {isEmpty && (
                      <div className="vault-rise flex min-h-full flex-col justify-center pb-2">
                        <Seal
                          size="lg"
                          animeImage={favoriteAnimeImage}
                          animeTitle={favoriteAnimeTitle}
                        />

                        <div className="mt-5 flex items-center gap-2">
                          <h3 className="text-[22px] font-bold leading-tight tracking-tight text-white">
                            What are we watching next?
                          </h3>
                          <FiStar className="shrink-0 text-orange-400" />
                        </div>

                        <p className="mt-2 max-w-[32ch] text-[13.5px] leading-6 text-white/85">
                          {WELCOME}
                        </p>

                        <ul className="mt-6 space-y-2">
                          {suggestions.map((suggestion) => (
                            <li key={suggestion.title}>
                              <button
                                type="button"
                                onClick={() => sendMessage(suggestion.title)}
                                disabled={loading}
                                className="group flex w-full items-center gap-3 rounded-2xl border border-orange-300/20 bg-black/55 px-3.5 py-3 text-left backdrop-blur-md transition hover:border-orange-400/60 hover:bg-orange-500/10 disabled:opacity-50"
                              >
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-orange-500/15 text-orange-400 group-hover:bg-orange-500 group-hover:text-black">
                                  <FiZap size={15} />
                                </span>

                                <span className="min-w-0">
                                  <span className="block truncate text-[13px] font-semibold text-white">
                                    {suggestion.title}
                                  </span>
                                  <span className="block truncate text-[11.5px] text-white/60">
                                    {suggestion.hint}
                                  </span>
                                </span>
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {!isEmpty && (
                      <div className="space-y-6">
                        {messages.map((message) => {
                          const isUser = message.role === 'user'

                          return (
                            <div
                              key={message.id}
                              className={`vault-rise flex gap-2.5 ${
                                isUser ? 'justify-end' : 'justify-start'
                              }`}
                            >
                              {!isUser && (
                                <Seal
                                  size="sm"
                                  animeImage={favoriteAnimeImage}
                                  animeTitle={favoriteAnimeTitle}
                                />
                              )}

                              <div
                                className={`flex min-w-0 max-w-[86%] flex-col ${
                                  isUser ? 'items-end' : 'items-start'
                                }`}
                              >
                                <div
                                  className={`break-words px-4 py-2.5 text-[13.5px] leading-[1.65] ${
                                    isUser
                                      ? 'whitespace-pre-wrap rounded-[20px] rounded-br-md bg-gradient-to-br from-orange-400 to-orange-600 font-semibold text-black'
                                      : 'rounded-[20px] rounded-tl-md border border-orange-400/25 bg-black/65 text-white backdrop-blur-xl'
                                  }`}
                                >
                                  {isUser ? (
                                    message.content
                                  ) : (
                                    <RichText text={message.content} />
                                  )}
                                </div>

                                <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-white/70">
                                  <span>{formatTime(message.time)}</span>
                                  {!isUser && (
                                    <CopyButton text={message.content} />
                                  )}
                                </div>
                              </div>
                            </div>
                          )
                        })}

                        {loading && (
                          <div className="vault-rise flex items-center gap-2.5">
                            <Seal
                              size="sm"
                              animeImage={favoriteAnimeImage}
                              animeTitle={favoriteAnimeTitle}
                            />
                            <div className="flex items-center gap-1.5 rounded-[20px] rounded-tl-md border border-orange-400/25 bg-black/65 px-4 py-3.5">
                              {[0, 150, 300].map((delay) => (
                                <span
                                  key={delay}
                                  className="vault-bounce h-1.5 w-1.5 rounded-full bg-orange-400"
                                  style={{ animationDelay: `${delay}ms` }}
                                />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {error && (
                      <div
                        role="alert"
                        className="vault-rise mt-5 flex items-start gap-3 rounded-2xl border border-red-400/40 bg-black/85 p-3.5"
                      >
                        <FiAlertCircle
                          className="mt-0.5 shrink-0 text-red-400"
                          size={16}
                        />

                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] leading-5 text-red-100">
                            {error}
                          </p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-2">
                            {needsSignIn && (
                              <Link
                                to="/login"
                                onClick={closeWidget}
                                className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-bold text-black"
                              >
                                Sign in
                              </Link>
                            )}

                            {lastFailed && (
                              <button
                                type="button"
                                onClick={retry}
                                disabled={loading}
                                className="flex items-center gap-1.5 rounded-lg border border-orange-400/30 px-3 py-1.5 text-xs font-semibold text-orange-200 hover:bg-orange-500/10 disabled:opacity-50"
                              >
                                <FiRefreshCw size={12} />
                                Try again
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    <div ref={messagesEndRef} />
                  </div>

                  <form
                    onSubmit={handleSubmit}
                    className="relative z-10 shrink-0 border-t border-orange-400/20 bg-black/75 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-xl"
                  >
                    <div className="flex items-end gap-2 rounded-[22px] border border-orange-400/25 bg-black/65 py-1.5 pl-4 pr-1.5 transition focus-within:border-orange-400/70">
                      <textarea
                        ref={textareaRef}
                        value={input}
                        onChange={handleTextareaChange}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' && !event.shiftKey) {
                            event.preventDefault()
                            handleSubmit(event)
                          }
                        }}
                        rows={1}
                        placeholder="Ask about any anime"
                        disabled={loading}
                        aria-label="Message Vault AI"
                        className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-5 text-white outline-none placeholder:text-white/45 disabled:opacity-60 sm:text-[13.5px]"
                      />

                      <button
                        type="submit"
                        disabled={!input.trim() || loading}
                        aria-label="Send message"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-500 text-black transition hover:bg-orange-400 disabled:bg-white/15 disabled:text-white/40"
                      >
                        <FiArrowUp size={19} strokeWidth={2.6} />
                      </button>
                    </div>

                    <p className="mt-2 text-center text-[11px] text-white/50">
                      Vault AI can make mistakes. Double-check anything important.
                    </p>
                  </form>
                </>
              ) : activeTab === 'messages' ? (
                <MessagesPanel
                  session={session}
                  closeWidget={closeWidget}
                  bannerImage={bannerImage}
                />
              ) : (
                <CommunityPanel session={session} />
              )}
            </>
          )}
        </section>
      )}

      <button
        type="button"
        onClick={() => {
          setOpen((value) => !value)
          setMinimized(false)
        }}
        aria-label={open ? 'Close Vault AI' : 'Open Vault AI'}
        className={`fixed bottom-5 right-5 z-[9992] flex h-14 w-14 items-center justify-center rounded-full border border-orange-300/30 bg-gradient-to-br from-orange-400 to-orange-600 text-black shadow-[0_10px_35px_-4px_rgba(255,106,31,.65)] transition duration-300 hover:scale-105 active:scale-90 ${
          open ? 'hidden sm:flex' : 'vault-ring'
        }`}
      >
        {open ? <FiX size={24} /> : <FiMessageCircle size={24} />}
      </button>
    </>
  )
}

export default VaultAIWidget
