
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FiArrowUp,
  FiAlertCircle,
  FiCheck,
  FiCopy,
  FiMessageCircle,
  FiMinus,
  FiPlus,
  FiRefreshCw,
  FiTrash2,
  FiX,
  FiZap,
} from 'react-icons/fi'
import { supabase } from '../../lib/supabase'
import profileService from '../../features/profile/profileService'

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

let idCounter = 0

const makeMessage = (role, content) => ({
  id: `m-${Date.now()}-${idCounter++}`,
  role,
  content,
  time: new Date(),
})

const formatTime = (date) =>
  date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  })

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
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g)

  return parts.map((part, i) => {
    const key = `${keyPrefix}-${i}`

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-white">
          {part.slice(2, -2)}
        </strong>
      )
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-[12px] text-orange-200"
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
  const lines = text.split('\n')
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
        {list.items.map((item, i) => (
          <li key={i} className="pl-1">
            {renderInline(item, `li-${blocks.length}-${i}`)}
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
        <p key={`h-${index}`} className="mt-3 mb-1 font-semibold text-white">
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
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[34%] bg-[#ff6a1f] font-black text-[#1a0b04] ${dims} ${
        pulse ? 'vault-seal' : ''
      }`}
      title={animeImage && !imageFailed ? `Favorite anime: ${animeTitle}` : 'Vault AI'}
      aria-label={animeImage && !imageFailed ? `Favorite anime avatar: ${animeTitle}` : 'Vault AI'}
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
        <span className="relative z-0">V</span>
      )}

      <span className="pointer-events-none absolute inset-[3px] rounded-[32%] border border-white/20" />
    </div>
  )
}

function CopyButton({ text }) {
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1600)
    } catch {
      setCopied(false)
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className="flex items-center gap-1 rounded-md px-1.5 py-1 text-[11px] text-white/70 transition hover:bg-white/[0.07] hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400"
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
      className={`flex h-9 w-9 items-center justify-center rounded-xl text-white/70 transition hover:bg-white/[0.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 disabled:pointer-events-none disabled:opacity-30 ${
        danger ? 'hover:text-red-400' : 'hover:text-white'
      } ${className}`}
    >
      {children}
    </button>
  )
}

function VaultAIWidget() {
  const [open, setOpen] = useState(false)
  const [minimized, setMinimized] = useState(false)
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
          profile?.favoriteAnime ||
            profile?.favorite_anime ||
            metadata.favorite_anime ||
            metadata.favoriteAnime ||
            '',
        ).trim()

        const banner =
          profile?.bannerUrl ||
          profile?.banner_url ||
          null

        if (banner) {
          setBannerImage(banner)
          console.log('[Vault AI] Profile banner loaded.')
        } else {
          console.log('[Vault AI] No profile banner found.')
        }

        if (!favorite) {
          console.log('[Vault AI] No favorite anime saved.')
          return
        }

        console.log('[Vault AI] Favorite anime:', favorite)

        const anime = await fetchFavoriteAnimeCover(favorite)

        if (!active) return

        if (anime?.image) {
          setFavoriteAnimeTitle(anime.title || favorite)
          setFavoriteAnimeImage(anime.image)
          console.log('[Vault AI] Favorite anime avatar loaded.')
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
    if (open && !minimized) {
      messagesEndRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'end',
      })
    }
  }, [messages, loading, error, open, minimized])

  useEffect(() => {
    if (open && !minimized) {
      const id = requestAnimationFrame(() => textareaRef.current?.focus())
      return () => cancelAnimationFrame(id)
    }
  }, [open, minimized])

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
              .map(({ role, content }) => ({ role, content })),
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

    const updated = [
      ...messages,
      makeMessage('user', content),
    ]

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

          .vault-pop { animation: vault-pop .3s cubic-bezier(.2,.8,.2,1) both; }
          .vault-rise { animation: vault-rise .25s ease-out both; }
          .vault-bounce { animation: vault-bounce 1s infinite ease-in-out; }
          .vault-ring { animation: vault-ring 2.8s infinite ease-out; }

          .vault-scroll { scrollbar-width: thin; scrollbar-color: rgba(255,255,255,.3) transparent; }
          .vault-scroll::-webkit-scrollbar { width: 6px; }
          .vault-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.3); border-radius: 99px; }

          .vault-paper {
            background: transparent;
          }

          @media (prefers-reduced-motion: reduce) {
            .vault-pop, .vault-rise, .vault-bounce, .vault-ring { animation: none !important; }
          }
        `}
      </style>

      {open && (
        <section
          role="dialog"
          aria-label="Vault AI chat"
          className={`vault-pop fixed inset-0 z-[9991] flex flex-col overflow-hidden border border-white/[0.09] bg-[#0f0b16] shadow-[0_30px_90px_-10px_rgba(0,0,0,.8)] sm:inset-auto sm:bottom-24 sm:right-5 sm:w-[408px] sm:rounded-[28px] ${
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
                className="h-full w-full object-cover opacity-80"
                onError={() => setBannerImage(null)}
              />
              <div className="absolute inset-0 bg-black/20" />
            </div>
          )}

          <header className="relative z-10 flex shrink-0 items-center gap-3 border-b border-white/[0.12] bg-[#150f1e]/35 px-4 py-3 pt-[max(12px,env(safe-area-inset-top))] backdrop-blur-sm sm:pt-3">
            <Seal
              pulse
              animeImage={favoriteAnimeImage}
              animeTitle={favoriteAnimeTitle}
            />

            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-semibold leading-tight text-white">
                Vault AI
              </h2>

              <p className="flex items-center gap-1.5 text-xs text-white/90">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                {loading ? 'Thinking…' : 'Online, ask about any anime'}
              </p>
            </div>

            <div className="flex items-center">
              <HeaderButton
                label="Clear conversation"
                onClick={clearChat}
                disabled={loading || isEmpty}
                danger
              >
                <FiTrash2 size={16} />
              </HeaderButton>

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
              <div
                className="vault-scroll vault-paper relative z-10 min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-contain px-4 py-5"
                aria-live="polite"
              >
                {isEmpty && (
                  <div className="vault-rise flex min-h-full flex-col justify-center pb-2">
                    <Seal
                      size="lg"
                      animeImage={favoriteAnimeImage}
                      animeTitle={favoriteAnimeTitle}
                    />

                    <h3 className="mt-5 text-[22px] font-semibold leading-tight tracking-tight text-white drop-shadow-lg">
                      What are we watching next?
                    </h3>

                    <p className="mt-2 max-w-[32ch] text-[13.5px] leading-6 text-white drop-shadow-md">
                      {WELCOME}
                    </p>

                    <ul className="mt-6 space-y-2">
                      {suggestions.map((suggestion) => (
                        <li key={suggestion.title}>
                          <button
                            type="button"
                            onClick={() => sendMessage(suggestion.title)}
                            disabled={loading}
                            className="group flex w-full items-center gap-3 rounded-2xl border border-white/25 bg-black/25 px-3.5 py-3 text-left backdrop-blur-[2px] transition hover:border-orange-400/70 hover:bg-black/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-orange-400 active:scale-[.99] disabled:opacity-50"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-black/30 text-orange-400 transition group-hover:bg-orange-500 group-hover:text-[#1a0b04]">
                              <FiZap size={15} />
                            </span>

                            <span className="min-w-0">
                              <span className="block truncate text-[13px] font-medium text-white">
                                {suggestion.title}
                              </span>
                              <span className="block truncate text-[11.5px] text-white/80">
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
                                  ? 'whitespace-pre-wrap rounded-[20px] rounded-br-md bg-[#ff6a1f] font-medium text-[#1a0b04]'
                                  : 'rounded-[20px] rounded-tl-md border border-white/30 bg-black/25 text-white backdrop-blur-xl'
                              }`}
                            >
                              {isUser ? (
                                message.content
                              ) : (
                                <RichText text={message.content} />
                              )}
                            </div>

                            <div className="mt-1 flex items-center gap-1 px-1 text-[11px] text-white drop-shadow-md">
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

                        <div className="flex items-center gap-1.5 rounded-[20px] rounded-tl-md border border-white/30 bg-black/25 px-4 py-3.5 backdrop-blur-xl">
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
                    className="vault-rise mt-5 flex items-start gap-3 rounded-2xl border border-red-400/40 bg-red-950/60 p-3.5 backdrop-blur-sm"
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
                            className="rounded-lg bg-[#ff6a1f] px-3 py-1.5 text-xs font-semibold text-[#1a0b04] transition hover:brightness-110"
                          >
                            Sign in
                          </Link>
                        )}

                        {lastFailed && (
                          <button
                            type="button"
                            onClick={retry}
                            disabled={loading}
                            className="flex items-center gap-1.5 rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/10 disabled:opacity-50"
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
                className="relative z-10 shrink-0 border-t border-white/[0.12] bg-black/45 px-3 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] backdrop-blur-sm"
              >
                <div className="flex items-end gap-2 rounded-[22px] border border-white/20 bg-black/35 py-1.5 pl-4 pr-1.5 transition focus-within:border-orange-400/60 focus-within:bg-black/45">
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
                    className="max-h-32 min-h-[40px] flex-1 resize-none bg-transparent py-2.5 text-[16px] leading-5 text-white outline-none placeholder:text-white/60 disabled:opacity-60 sm:text-[13.5px]"
                  />

                  <button
                    type="submit"
                    disabled={!input.trim() || loading}
                    aria-label="Send message"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#ff6a1f] text-[#1a0b04] transition hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 active:scale-90 disabled:bg-white/20 disabled:text-white/50"
                  >
                    <FiArrowUp size={19} strokeWidth={2.6} />
                  </button>
                </div>

                <p className="mt-2 text-center text-[11px] text-white/80">
                  Vault AI can make mistakes. Double-check anything important.
                </p>
              </form>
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
        className={`fixed bottom-5 right-5 z-[9992] flex h-14 w-14 items-center justify-center rounded-full bg-[#ff6a1f] text-[#1a0b04] shadow-[0_10px_30px_-4px_rgba(255,106,31,.55)] transition duration-300 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-300 active:scale-90 ${
          open ? 'hidden sm:flex' : 'vault-ring'
        }`}
      >
        {open ? <FiX size={24} /> : <FiMessageCircle size={24} />}
      </button>
    </>
  )
}

export default VaultAIWidget
