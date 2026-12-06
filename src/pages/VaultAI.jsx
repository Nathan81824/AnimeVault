
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FiSend,
  FiStar,
  FiAlertCircle,
  FiTrash2,
  FiArrowLeft,
  FiZap,
  FiCopy,
  FiRefreshCw,
} from 'react-icons/fi'

import { supabase } from '../lib/supabase'
import profileService from '../features/profile/profileService'

const ANILIST_QUERY = `
  query ($search: String) {
    Media(search: $search, type: ANIME) {
      title {
        english
        romaji
      }
      coverImage {
        extraLarge
        large
        medium
      }
    }
  }
`

const suggestions = [
  'Recommend an anime for me',
  'Anime similar to Classroom of the Elite',
  'Who is the strongest anime character?',
  'Recommend anime with an intelligent main character',
  'Explain the ending of Attack on Titan',
  'Give me 10 underrated anime to watch',
]

const createMessage = (role, content) => ({
  id: `${Date.now()}-${Math.random()}`,
  role,
  content,
  time: new Date(),
})

async function fetchFavoriteAnimeCover(favorite) {
  if (!favorite) return null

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
    throw new Error('Could not retrieve the favorite anime image.')
  }

  const result = await response.json()
  const anime = result?.data?.Media

  if (!anime) return null

  return {
    image:
      anime.coverImage?.extraLarge ||
      anime.coverImage?.large ||
      anime.coverImage?.medium ||
      null,
    title:
      anime.title?.english ||
      anime.title?.romaji ||
      favorite,
  }
}

function formatTime(date) {
  return new Date(date).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function MessageContent({ content }) {
  const lines = String(content || '').split('\n')

  return (
    <div className="space-y-2 break-words text-sm leading-7">
      {lines.map((line, index) => {
        const trimmed = line.trim()

        if (!trimmed) {
          return <div key={index} className="h-1" />
        }

        const heading = trimmed.match(/^#{1,4}\s+(.*)/)
        const bullet = trimmed.match(/^[-*•]\s+(.*)/)
        const numbered = trimmed.match(/^\d+[.)]\s+(.*)/)

        if (heading) {
          return (
            <h3 key={index} className="pt-2 font-bold text-white">
              {heading[1]}
            </h3>
          )
        }

        if (bullet || numbered) {
          return (
            <div key={index} className="flex gap-2 pl-1">
              <span className="text-orange-400">•</span>
              <span>{(bullet || numbered)[1]}</span>
            </div>
          )
        }

        return <p key={index}>{trimmed}</p>
      })}
    </div>
  )
}

function Avatar({ image, title, size = 'large' }) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [image])

  const dimensions =
    size === 'large'
      ? 'h-16 w-16 text-2xl'
      : 'h-10 w-10 text-base'

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-orange-400/30 bg-gradient-to-br from-orange-400 to-orange-700 font-black text-[#190b04] shadow-lg ${dimensions}`}
      title={title || 'Vault AI'}
    >
      {image && !failed ? (
        <img
          src={image}
          alt={title || 'Favorite anime'}
          className="absolute inset-0 h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span>V</span>
      )}
    </div>
  )
}

function CopyButton({ content }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch (error) {
      console.error('Copy failed:', error)
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-gray-300 transition hover:bg-white/10 hover:text-white"
    >
      <FiCopy size={12} />
      {copied ? 'Copied' : 'Copy'}
    </button>
  )
}

export default function VaultAI() {
  const [session, setSession] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [lastFailed, setLastFailed] = useState(null)

  const [favoriteAnimeImage, setFavoriteAnimeImage] = useState(null)
  const [favoriteAnimeTitle, setFavoriteAnimeTitle] = useState('')
  const [bannerImage, setBannerImage] = useState(null)

  const messagesEndRef = useRef(null)
  const inputRef = useRef(null)

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      const { data, error: sessionError } =
        await supabase.auth.getSession()

      if (sessionError) {
        console.error('Session error:', sessionError)
        return
      }

      if (active) setSession(data.session)
    }

    loadSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadAppearance = async () => {
      setBannerImage(null)
      setFavoriteAnimeImage(null)
      setFavoriteAnimeTitle('')

      const user = session?.user

      if (!user?.id) return

      try {
        const result = await profileService.getProfile(user.id)

        if (result?.error) throw result.error

        if (!active) return

        const profile = result?.data || {}

        const favorite =
          profile.favoriteAnime ||
          profile.favorite_anime ||
          user.user_metadata?.favorite_anime ||
          user.user_metadata?.favoriteAnime ||
          ''

        const banner =
          profile.bannerUrl ||
          profile.banner_url ||
          null

        if (banner) {
          setBannerImage(banner)
        }

        if (favorite) {
          const anime = await fetchFavoriteAnimeCover(favorite)

          if (!active) return

          if (anime?.image) {
            setFavoriteAnimeImage(anime.image)
            setFavoriteAnimeTitle(anime.title)
          }
        }
      } catch (err) {
        console.error('[Vault AI] Profile appearance error:', err)
      }
    }

    loadAppearance()

    return () => {
      active = false
    }
  }, [session?.user?.id])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'end',
    })
  }, [messages, loading])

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
        createMessage('assistant', data.answer),
      ])
    } catch (err) {
      console.error('[Vault AI] Error:', err)

      setError(
        'Vault AI could not respond. Please check your connection and try again.',
      )

      setLastFailed(history)
    } finally {
      setLoading(false)
      inputRef.current?.focus()
    }
  }, [])

  const sendMessage = async (text = input) => {
    const content = text.trim()

    if (!content || loading) return

    if (!session?.user) {
      setError('Please sign in to use Vault AI.')
      return
    }

    const updatedMessages = [
      ...messages,
      createMessage('user', content),
    ]

    setMessages(updatedMessages)
    setInput('')
    setError('')

    await requestReply(updatedMessages)
  }

  const retryMessage = () => {
    if (lastFailed && !loading) {
      requestReply(lastFailed)
    }
  }

  const clearChat = () => {
    setMessages([])
    setInput('')
    setError('')
    setLastFailed(null)
  }

  const chatBackground = bannerImage
    ? `linear-gradient(rgba(9, 6, 14, 0.12), rgba(9, 6, 14, 0.25)), url("${bannerImage}")`
    : 'linear-gradient(135deg, #211329, #09060e)'

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#09060e] px-4 pb-10 pt-6 text-white sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute left-1/2 top-0 h-[450px] w-[850px] -translate-x-1/2 rounded-full bg-orange-600/[0.07] blur-[130px]" />

      <div className="relative mx-auto max-w-6xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold text-gray-400 transition hover:text-orange-400"
          >
            <FiArrowLeft size={17} />
            Back to Anime Vault
          </Link>

          <button
            type="button"
            onClick={clearChat}
            disabled={messages.length === 0 || loading}
            className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-gray-300 transition hover:border-red-400/30 hover:text-red-400 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <FiTrash2 size={14} />
            Clear conversation
          </button>
        </div>

        <section className="overflow-hidden rounded-[28px] border border-white/[0.09] bg-[#110c1b]/90 shadow-2xl shadow-black/30">
          <div className="relative overflow-hidden border-b border-white/[0.08] bg-[#160f20] p-5 sm:p-7">
            <div className="absolute -right-16 -top-24 h-64 w-64 rounded-full bg-orange-500/10 blur-[90px]" />

            <div className="relative flex items-center gap-4">
              <Avatar
                image={favoriteAnimeImage}
                title={favoriteAnimeTitle}
              />

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                    Vault AI
                  </h1>

                  <span className="flex items-center gap-1 rounded-full border border-orange-400/20 bg-orange-500/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-orange-300">
                    <FiStar size={11} />
                    Anime Assistant
                  </span>
                </div>

                <p className="mt-1 text-sm text-gray-400">
                  Your personal anime companion.
                </p>

                <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {loading ? 'Thinking...' : 'Ready to chat'}
                </p>
              </div>
            </div>
          </div>

          {/* Chat area: reduced overlay so the profile banner is visible */}
          <div
            className="vault-scroll relative min-h-[420px] max-h-[65vh] space-y-6 overflow-y-auto bg-cover bg-center bg-no-repeat p-4 sm:p-7"
            style={{
              backgroundImage: chatBackground,
              backgroundAttachment: 'local',
            }}
          >
            {messages.length === 0 && (
              <div className="relative mx-auto flex max-w-2xl flex-col items-center py-8 text-center sm:py-12">
                <Avatar
                  image={favoriteAnimeImage}
                  title={favoriteAnimeTitle}
                  size="large"
                />

                <h2 className="mt-5 text-2xl font-black text-white sm:text-3xl">
                  What are we watching next?
                </h2>

                <p className="mt-3 max-w-lg text-sm leading-7 text-white">
                  Ask me anything about anime, discover new shows,
                  compare characters, or get recommendations based
                  on your taste.
                </p>

                {favoriteAnimeTitle && (
                  <p className="mt-3 text-xs font-semibold text-orange-200">
                    Your favorite anime: {favoriteAnimeTitle}
                  </p>
                )}

                <div className="mt-8 grid w-full gap-3 sm:grid-cols-2">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => sendMessage(suggestion)}
                      disabled={loading}
                      className="flex items-center gap-3 rounded-2xl border border-white/25 bg-[#100b18]/40 p-4 text-left text-sm text-white backdrop-blur-sm transition hover:border-orange-400/60 hover:bg-orange-500/20 disabled:opacity-50"
                    >
                      <FiZap
                        size={16}
                        className="shrink-0 text-orange-300"
                      />
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((message) => {
              const isUser = message.role === 'user'

              return (
                <div
                  key={message.id}
                  className={`relative flex gap-3 ${
                    isUser ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {!isUser && (
                    <Avatar
                      image={favoriteAnimeImage}
                      title={favoriteAnimeTitle}
                      size="small"
                    />
                  )}

                  <div
                    className={`flex min-w-0 max-w-[85%] flex-col ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 shadow-lg backdrop-blur-sm sm:px-5 ${
                        isUser
                          ? 'rounded-br-sm bg-orange-500 text-[#190b04]'
                          : 'rounded-tl-sm border border-white/20 bg-[#120d1c]/45 text-white'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap text-sm leading-7">
                          {message.content}
                        </p>
                      ) : (
                        <MessageContent content={message.content} />
                      )}
                    </div>

                    <div className="mt-1 flex items-center gap-2 px-1 text-[11px] text-white">
                      <span>{formatTime(message.time)}</span>

                      {!isUser && (
                        <CopyButton content={message.content} />
                      )}
                    </div>
                  </div>
                </div>
              )
            })}

            {loading && (
              <div className="relative flex items-center gap-3">
                <Avatar
                  image={favoriteAnimeImage}
                  title={favoriteAnimeTitle}
                  size="small"
                />

                <div className="flex items-center gap-1.5 rounded-2xl rounded-tl-sm border border-white/20 bg-[#120d1c]/45 px-5 py-4 backdrop-blur-sm">
                  {[0, 150, 300].map((delay) => (
                    <span
                      key={delay}
                      className="h-2 w-2 animate-bounce rounded-full bg-orange-400"
                      style={{ animationDelay: `${delay}ms` }}
                    />
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="relative flex items-start gap-3 rounded-2xl border border-red-400/40 bg-red-950/50 p-4 backdrop-blur-sm">
                <FiAlertCircle
                  size={18}
                  className="mt-0.5 shrink-0 text-red-400"
                />

                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-6 text-red-100">
                    {error}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {!session && (
                      <Link
                        to="/login"
                        className="rounded-lg bg-orange-500 px-3 py-2 text-xs font-bold text-[#190b04] hover:bg-orange-400"
                      >
                        Sign in
                      </Link>
                    )}

                    {lastFailed && (
                      <button
                        type="button"
                        onClick={retryMessage}
                        disabled={loading}
                        className="flex items-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 disabled:opacity-50"
                      >
                        <FiRefreshCw size={13} />
                        Try again
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="border-t border-white/[0.08] bg-[#0d0914] p-4 sm:p-6">
            <form
              onSubmit={(event) => {
                event.preventDefault()
                sendMessage()
              }}
              className="flex items-end gap-3 rounded-2xl border border-white/10 bg-[#191222] p-2 transition focus-within:border-orange-500/50"
            >
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === 'Enter' &&
                    !event.shiftKey
                  ) {
                    event.preventDefault()
                    sendMessage()
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder="Ask Vault AI anything about anime..."
                disabled={loading}
                className="max-h-32 min-h-[44px] flex-1 resize-y bg-transparent px-3 py-3 text-sm leading-6 text-white outline-none placeholder:text-gray-400 disabled:opacity-50"
              />

              <button
                type="submit"
                disabled={!input.trim() || loading}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-500 text-[#190b04] transition hover:bg-orange-400 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-gray-600"
                aria-label="Send message"
              >
                <FiSend size={18} />
              </button>
            </form>

            <p className="mt-3 text-center text-[11px] text-gray-500">
              Vault AI can make mistakes. Always double-check important information.
            </p>
          </div>
        </section>
      </div>
    </main>
  )
}
