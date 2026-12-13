import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  UserRound,
  Play,
  Users,
  Bell,
  BellRing,
  Pencil,
  Plus,
  Globe,
  CalendarDays,
  LoaderCircle,
  RefreshCw,
  Clapperboard,
  Video,
  ExternalLink,
  Info,
  Sparkles,
  ArrowRight,
  Eye,
  Camera,
  Heart,
  MessageCircle,
  X,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { useAuthStore } from '../features/auth/authStore'
import channelService from '../features/channel/services/channelService'
import profileService from '../features/profile/profileService'

const HOME_SHORTS_COUNT = 5
const MAX_IMAGE_SIZE = 5 * 1024 * 1024

function getErrorMessage(error) {
  return error?.message || 'Something went wrong. Please try again.'
}

function formatCount(value = 0) {
  const number = Number(value) || 0

  if (number >= 1000000) {
    return `${(number / 1000000).toFixed(1).replace(/\.0$/, '')}M`
  }

  if (number >= 1000) {
    return `${(number / 1000).toFixed(1).replace(/\.0$/, '')}K`
  }

  return number.toLocaleString()
}

function formatDate(value) {
  if (!value) return 'Recently joined'

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) return 'Recently joined'

  return date.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  })
}

function formatDuration(value) {
  if (typeof value === 'string' && value.trim()) return value

  const seconds = Math.round(Number(value) || 0)

  if (seconds <= 0) return ''

  const minutes = Math.floor(seconds / 60)
  const rest = String(seconds % 60).padStart(2, '0')

  return `${minutes}:${rest}`
}

function getProfileImage(profile, type = 'avatar') {
  if (!profile) return ''

  if (type === 'banner') {
    return profile.bannerUrl || profile.banner_url || ''
  }

  return (
    profile.avatarUrl ||
    profile.avatar_url ||
    profile.profilePicture ||
    profile.profile_picture ||
    ''
  )
}

function getYouTubeVideoId(url) {
  if (!url) return null

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      return parsed.pathname.split('/').filter(Boolean)[0] || null
    }

    if (
      ['youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)
    ) {
      if (parsed.pathname === '/watch') {
        return parsed.searchParams.get('v')
      }

      const parts = parsed.pathname.split('/').filter(Boolean)

      if (['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
        return parts[1] || null
      }
    }

    return null
  } catch {
    return null
  }
}

function getEmbedUrl(url) {
  if (!url) return null

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')
    const youtubeId = getYouTubeVideoId(url)

    if (youtubeId) {
      return `https://www.youtube.com/embed/${youtubeId}`
    }

    if (host === 'vimeo.com') {
      const videoId = parsed.pathname.split('/').filter(Boolean).pop()
      return videoId ? `https://player.vimeo.com/video/${videoId}` : null
    }

    if (host === 'tiktok.com' || host === 'instagram.com') {
      return url
    }

    return null
  } catch {
    return null
  }
}

async function getShortStatistics(shortId, short) {
  const [viewsResult, likesResult, commentsResult] = await Promise.all([
    supabase
      .from('short_views')
      .select('short_id', { count: 'exact', head: true })
      .eq('short_id', shortId),

    supabase
      .from('short_likes')
      .select('short_id', { count: 'exact', head: true })
      .eq('short_id', shortId),

    supabase
      .from('short_comments')
      .select('short_id', { count: 'exact', head: true })
      .eq('short_id', shortId),
  ])

  return {
    ...short,
    viewCount: viewsResult.error
      ? Number(short.viewCount || 0)
      : Number(viewsResult.count ?? 0),
    likeCount: likesResult.error
      ? Number(short.likeCount || 0)
      : Number(likesResult.count ?? 0),
    commentsCount: commentsResult.error
      ? Number(short.commentsCount || 0)
      : Number(commentsResult.count ?? 0),
  }
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function ChannelAvatar({
  src,
  name,
  isOwner,
  uploading,
  onUploadClick,
  fileInputRef,
  onFileChange,
}) {
  const [imageFailed, setImageFailed] = useState(false)

  useEffect(() => {
    setImageFailed(false)
  }, [src])

  return (
    <div className="cn-avatar-wrap">
      <div className="cn-avatar">
        {src && !imageFailed ? (
          <img
            src={src}
            alt={`${name || 'Channel'} profile picture`}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span aria-hidden="true">
            {name?.charAt(0)?.toUpperCase() || 'A'}
          </span>
        )}
      </div>

      {isOwner && (
        <>
          <button
            type="button"
            onClick={onUploadClick}
            disabled={uploading}
            title="Change channel picture"
            aria-label="Change channel picture"
            className="cn-avatar-edit"
          >
            {uploading ? (
              <LoaderCircle size={17} className="cn-spin" aria-hidden="true" />
            ) : (
              <Camera size={17} aria-hidden="true" />
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="cn-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFileChange}
          />
        </>
      )}
    </div>
  )
}

function ChannelStat({ icon: Icon, label, value }) {
  return (
    <div className="cn-stat">
      <span className="cn-stat-icon">
        <Icon size={20} aria-hidden="true" />
      </span>
      <div>
        <p className="cn-stat-value">{formatCount(value)}</p>
        <p className="cn-stat-label">{label}</p>
      </div>
    </div>
  )
}

function ChannelShortCard({ short }) {
  const [thumbnailFailed, setThumbnailFailed] = useState(false)

  const videoUrl =
    short.videoUrl ||
    short.youtubeUrl ||
    short.video_url ||
    short.youtube_url ||
    short.video ||
    short.url

  const youtubeId = getYouTubeVideoId(videoUrl)

  const uploadedThumbnail =
    short.thumbnailUrl ||
    short.thumbnail_url ||
    short.thumbnail ||
    short.coverUrl ||
    short.cover_url

  const thumbnail =
    uploadedThumbnail ||
    (youtubeId
      ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`
      : null)

  const embedUrl = getEmbedUrl(videoUrl)

  const isExternalSocial =
    videoUrl?.includes('tiktok.com') ||
    videoUrl?.includes('instagram.com')

  const isDirectVideo =
    videoUrl && /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(videoUrl)

  const showThumbnail = thumbnail && !thumbnailFailed
  const duration = formatDuration(short.duration)
  const title = short.title || 'Untitled Short'

  return (
    <article className="cn-short">
      <Link
        to={`/shorts?id=${short.id}`}
        className="cn-short-media"
        aria-label={`Watch ${title}`}
      >
        {showThumbnail ? (
          <img
            src={thumbnail}
            alt=""
            loading="lazy"
            decoding="async"
            onError={() => setThumbnailFailed(true)}
          />
        ) : isDirectVideo ? (
          <video src={videoUrl} muted playsInline preload="metadata" />
        ) : (
          <div className="cn-short-fallback">
            <Clapperboard size={40} aria-hidden="true" />
            <span>Preview unavailable</span>
          </div>
        )}

        <span className="cn-short-scrim" aria-hidden="true" />

        <span className="cn-short-play" aria-hidden="true">
          <Play size={22} fill="currentColor" />
        </span>

        <span className="cn-short-tag">
          <Play size={10} fill="currentColor" aria-hidden="true" />
          Short
        </span>

        {duration && <span className="cn-short-duration">{duration}</span>}
      </Link>

      <div className="cn-short-body">
        <h3>{title}</h3>

        {short.caption && <p className="cn-short-caption">{short.caption}</p>}

        <div className="cn-short-stats">
          <span>
            <Eye size={13} aria-hidden="true" />
            {formatCount(short.viewCount)}
            <span className="cn-sr-only"> views</span>
          </span>
          <span>
            <Heart size={13} aria-hidden="true" />
            {formatCount(short.likeCount)}
            <span className="cn-sr-only"> likes</span>
          </span>
          <span>
            <MessageCircle size={13} aria-hidden="true" />
            {formatCount(short.commentsCount)}
            <span className="cn-sr-only"> comments</span>
          </span>
        </div>

        <p className="cn-short-date">
          {formatDate(short.publishedAt || short.createdAt)}
        </p>

        {isExternalSocial && (
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cn-short-link"
          >
            Open original video
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}

        {embedUrl && !isExternalSocial && (
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="cn-short-link"
          >
            Watch original
            <ExternalLink size={12} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  )
}

function EmptyState({ isOwner, title, description }) {
  return (
    <div className="cn-empty">
      <span className="cn-empty-icon">
        <Clapperboard size={28} aria-hidden="true" />
      </span>

      <h3>{title}</h3>
      <p>{description}</p>

      {isOwner && (
        <Link to="/upload" className="cn-btn cn-btn-primary">
          <Plus size={17} aria-hidden="true" />
          Create your first Short
        </Link>
      )}
    </div>
  )
}

function SectionHeading({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="cn-section-head">
      <div className="cn-section-title">
        {Icon ? (
          <span className="cn-section-icon">
            <Icon size={20} aria-hidden="true" />
          </span>
        ) : (
          <span className="cn-section-bar" aria-hidden="true" />
        )}
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  )
}

function PageSkeleton() {
  return (
    <main className="cn-page" aria-busy="true">
      <div className="cn-container" role="status" aria-label="Loading channel">
        <div className="cn-hero" aria-hidden="true">
          <div className="cn-banner cn-skel" />
          <div className="cn-hero-body">
            <div className="cn-hero-main">
              <span className="cn-skel cn-skel-avatar" />
              <div className="cn-skel-lines">
                <span className="cn-skel cn-skel-line cn-w-50" />
                <span className="cn-skel cn-skel-line cn-w-30" />
                <span className="cn-skel cn-skel-line cn-w-80" />
              </div>
            </div>
          </div>
        </div>

        <div className="cn-stats" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <span key={item} className="cn-skel cn-skel-stat" />
          ))}
        </div>

        <div className="cn-grid" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((item) => (
            <span key={item} className="cn-skel cn-skel-card" />
          ))}
        </div>

        <span className="cn-sr-only">Loading channel...</span>
      </div>
      <style>{styles}</style>
    </main>
  )
}

function StateScreen({ icon: Icon, title, message, children }) {
  return (
    <main className="cn-page">
      <div className="cn-state">
        <span className="cn-state-icon">
          <Icon size={36} aria-hidden="true" />
        </span>
        <h2>{title}</h2>
        <p>{message}</p>
        {children}
      </div>
      <style>{styles}</style>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Channel() {
  const { userId } = useParams()
  const user = useAuthStore((state) => state.user)

  const fileInputRef = useRef(null)
  const bannerInputRef = useRef(null)
  const requestRef = useRef(0)
  const mountedRef = useRef(false)

  const [channel, setChannel] = useState(null)
  const [activeTab, setActiveTab] = useState('home')
  const [loading, setLoading] = useState(true)
  const [subscriptionLoading, setSubscriptionLoading] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [bannerFailed, setBannerFailed] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const loadChannel = useCallback(
    async ({ silent = false } = {}) => {
      const requestId = ++requestRef.current

      if (!userId) {
        setError('Channel could not be found.')
        setLoading(false)
        return
      }

      if (!silent) setLoading(true)
      setError('')

      try {
        const result = await channelService.getChannel(userId, user?.id)

        if (result?.error) throw result.error

        const loadedChannel = result?.data || result

        if (!mountedRef.current || requestId !== requestRef.current) return

        if (!loadedChannel?.profile) {
          setChannel(null)
          return
        }

        const channelShorts = loadedChannel.shorts || []

        const shortsWithStatistics = await Promise.all(
          channelShorts.map((short) => getShortStatistics(short.id, short)),
        )

        if (!mountedRef.current || requestId !== requestRef.current) return

        const totalViews = shortsWithStatistics.reduce(
          (total, short) => total + Number(short.viewCount || 0),
          0,
        )

        const totalLikes = shortsWithStatistics.reduce(
          (total, short) => total + Number(short.likeCount || 0),
          0,
        )

        const totalComments = shortsWithStatistics.reduce(
          (total, short) => total + Number(short.commentsCount || 0),
          0,
        )

        setChannel({
          ...loadedChannel,
          profile: {
            ...loadedChannel.profile,
            avatarUrl: getProfileImage(loadedChannel.profile, 'avatar'),
            bannerUrl: getProfileImage(loadedChannel.profile, 'banner'),
          },
          shorts: shortsWithStatistics,
          totalViews,
          totalLikes,
          totalComments,
        })
      } catch (err) {
        if (!mountedRef.current || requestId !== requestRef.current) return

        setError(getErrorMessage(err))
        setChannel(null)
      } finally {
        if (mountedRef.current && requestId === requestRef.current) {
          setLoading(false)
        }
      }
    },
    [userId, user?.id],
  )

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  // A different channel starts from the Home tab with clean messages.
  useEffect(() => {
    setActiveTab('home')
    setSuccess('')
  }, [userId])

  useEffect(() => {
    loadChannel()
  }, [loadChannel])

  useEffect(() => {
    setBannerFailed(false)
  }, [channel?.profile?.bannerUrl])

  useEffect(() => {
    if (!success) return undefined

    const timer = window.setTimeout(() => setSuccess(''), 4500)
    return () => window.clearTimeout(timer)
  }, [success])

  const uploadChannelImage = async (file, type) => {
    if (!file || !user?.id || user.id !== channel?.profile?.id) {
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Please select a valid image file.')
      return
    }

    if (file.size > MAX_IMAGE_SIZE) {
      setError('Your image must be smaller than 5MB.')
      return
    }

    const isBanner = type === 'banner'

    if (isBanner) {
      setUploadingBanner(true)
    } else {
      setUploadingAvatar(true)
    }

    setError('')
    setSuccess('')

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser()

      if (authError) throw authError

      const authenticatedUser = authData?.user

      if (!authenticatedUser?.id || authenticatedUser.id !== user.id) {
        throw new Error('Your session is invalid. Please sign in again.')
      }

      const extension =
        file.name.split('.').pop()?.toLowerCase() || 'jpg'

      const safeExtension = /^[a-z0-9]+$/.test(extension)
        ? extension
        : 'jpg'

      const filePath = `${authenticatedUser.id}/${isBanner ? 'banner' : 'channel'}-${Date.now()}.${safeExtension}`

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type,
        })

      if (uploadError) {
        throw new Error(uploadError.message)
      }

      const { data: publicUrlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)

      const imageUrl = publicUrlData?.publicUrl

      if (!imageUrl) {
        throw new Error('Could not generate your image URL.')
      }

      const updatePayload = isBanner
        ? { bannerUrl: imageUrl }
        : { avatarUrl: imageUrl }

      const profileResult = await profileService.updateProfile(
        authenticatedUser.id,
        updatePayload,
      )

      if (profileResult?.error) {
        throw profileResult.error
      }

      setChannel((current) => {
        if (!current) return current

        return {
          ...current,
          profile: {
            ...current.profile,
            ...(isBanner
              ? { bannerUrl: imageUrl, banner_url: imageUrl }
              : { avatarUrl: imageUrl, avatar_url: imageUrl }),
          },
        }
      })

      if (isBanner) {
        setBannerFailed(false)
      }

      setSuccess(
        isBanner
          ? 'Your channel banner has been updated.'
          : 'Your channel profile picture has been updated.',
      )
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      if (isBanner) {
        setUploadingBanner(false)
        if (bannerInputRef.current) {
          bannerInputRef.current.value = ''
        }
      } else {
        setUploadingAvatar(false)
        if (fileInputRef.current) {
          fileInputRef.current.value = ''
        }
      }
    }
  }

  const handleAvatarUpload = (event) => {
    uploadChannelImage(event.target.files?.[0], 'avatar')
  }

  const handleBannerUpload = (event) => {
    uploadChannelImage(event.target.files?.[0], 'banner')
  }

  const handleSubscription = async () => {
    if (!user?.id) {
      setError('Please sign in to subscribe to this channel.')
      return
    }

    if (!channel?.profile?.id || subscriptionLoading) return

    if (user.id === channel.profile.id) {
      setError('You cannot subscribe to your own channel.')
      return
    }

    setSubscriptionLoading(true)
    setError('')
    setSuccess('')

    try {
      if (channel.isSubscribed) {
        const result = await channelService.unsubscribe(
          channel.profile.id,
          user.id,
        )

        if (result?.error) throw result.error
        if (result?.success === false) {
          throw new Error('Unable to unsubscribe.')
        }

        setChannel((current) => ({
          ...current,
          isSubscribed: false,
          subscriberCount: Math.max(
            0,
            Number(current.subscriberCount || 0) - 1,
          ),
        }))
      } else {
        const result = await channelService.subscribe(
          channel.profile.id,
          user.id,
        )

        if (result?.error) throw result.error
        if (result?.success === false) {
          throw new Error('Unable to subscribe.')
        }

        if (!result?.alreadySubscribed) {
          setChannel((current) => ({
            ...current,
            isSubscribed: true,
            subscriberCount: Number(current.subscriberCount || 0) + 1,
          }))
        } else {
          await loadChannel({ silent: true })
        }
      }
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      if (mountedRef.current) setSubscriptionLoading(false)
    }
  }

  if (loading) {
    return <PageSkeleton />
  }

  if (error && !channel) {
    const notFound = /could not be found/i.test(error)

    if (notFound) {
      return (
        <StateScreen
          icon={UserRound}
          title="Channel not found"
          message="This channel may not exist or may no longer be available."
        >
          <Link to="/explore" className="cn-btn cn-btn-primary">
            Explore Anime
          </Link>
        </StateScreen>
      )
    }

    return (
      <StateScreen
        icon={UserRound}
        title="Unable to load channel"
        message={error}
      >
        <button
          type="button"
          onClick={() => loadChannel()}
          className="cn-btn cn-btn-primary"
        >
          <RefreshCw size={16} aria-hidden="true" />
          Try again
        </button>
      </StateScreen>
    )
  }

  if (!channel?.profile) {
    return (
      <StateScreen
        icon={UserRound}
        title="Channel not found"
        message="This channel may not exist or may no longer be available."
      >
        <Link to="/explore" className="cn-btn cn-btn-primary">
          Explore Anime
        </Link>
      </StateScreen>
    )
  }

  const profile = channel.profile
  const shorts = channel.shorts || []
  const isOwner = channel.isOwner || user?.id === profile.id

  const displayName =
    profile.displayName ||
    profile.display_name ||
    profile.username ||
    'Anime Vault User'

  const avatarUrl = getProfileImage(profile, 'avatar')
  const bannerUrl = getProfileImage(profile, 'banner')

  const totalViews = Number(channel.totalViews || 0)
  const totalLikes = Number(channel.totalLikes || 0)
  const totalComments = Number(channel.totalComments || 0)
  const totalSubscribers = Number(channel.subscriberCount || 0)

  const tabs = [
    { id: 'home', label: 'Home', icon: Clapperboard },
    { id: 'shorts', label: 'Shorts', icon: Play },
    { id: 'about', label: 'About', icon: Info },
  ]

  const aboutRows = [
    [CalendarDays, 'Joined Anime Vault', formatDate(profile.createdAt || profile.created_at)],
    [Users, 'Subscribers', formatCount(totalSubscribers)],
    [Video, 'Published Shorts', formatCount(channel.shortsCount ?? shorts.length)],
    [Eye, 'Total Views', formatCount(totalViews)],
    [Heart, 'Total Likes', formatCount(totalLikes)],
    [MessageCircle, 'Total Comments', formatCount(totalComments)],
  ]

  return (
    <main className="cn-page">
      <div className="cn-container">
        {/* Hero */}
        <section className="cn-hero" aria-label={`${displayName} channel`}>
          <div className="cn-banner">
            {bannerUrl && !bannerFailed ? (
              <img
                src={bannerUrl}
                alt={`${displayName} channel banner`}
                onError={() => setBannerFailed(true)}
              />
            ) : (
              <div className="cn-banner-fallback" aria-hidden="true" />
            )}

            <div className="cn-banner-scrim" aria-hidden="true" />

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={uploadingBanner}
                  className="cn-banner-edit"
                >
                  {uploadingBanner ? (
                    <LoaderCircle size={15} className="cn-spin" aria-hidden="true" />
                  ) : (
                    <Camera size={15} aria-hidden="true" />
                  )}
                  {uploadingBanner ? 'Uploading...' : 'Change banner'}
                </button>

                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="cn-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={handleBannerUpload}
                />
              </>
            )}

            <span className="cn-banner-pill cn-banner-pill-left">
              <Sparkles size={13} aria-hidden="true" />
              ANIME VAULT
            </span>

            <span className="cn-banner-pill cn-banner-pill-right">
              <Video size={14} aria-hidden="true" />
              Creator Channel
            </span>
          </div>

          <div className="cn-hero-body">
            <div className="cn-hero-main">
              <ChannelAvatar
                src={avatarUrl}
                name={displayName}
                isOwner={isOwner}
                uploading={uploadingAvatar}
                onUploadClick={() => fileInputRef.current?.click()}
                fileInputRef={fileInputRef}
                onFileChange={handleAvatarUpload}
              />

              <div className="cn-identity">
                <div className="cn-name-row">
                  <h1>{displayName}</h1>
                  {isOwner && <span className="cn-badge">Your channel</span>}
                </div>

                <p className="cn-handle">@{profile.username || 'user'}</p>

                <p className="cn-bio">
                  {profile.bio || 'Welcome to my Anime Vault channel.'}
                </p>
              </div>
            </div>

            <div className="cn-actions">
              {isOwner ? (
                <>
                  <Link to="/profile" className="cn-btn cn-btn-secondary">
                    <Pencil size={16} aria-hidden="true" />
                    Edit profile
                  </Link>

                  <Link to="/upload" className="cn-btn cn-btn-primary">
                    <Plus size={17} aria-hidden="true" />
                    Create Short
                  </Link>
                </>
              ) : (
                <button
                  type="button"
                  onClick={handleSubscription}
                  disabled={subscriptionLoading}
                  aria-pressed={Boolean(channel.isSubscribed)}
                  className={`cn-btn ${
                    channel.isSubscribed ? 'cn-btn-secondary' : 'cn-btn-primary'
                  }`}
                >
                  {subscriptionLoading ? (
                    <LoaderCircle size={17} className="cn-spin" aria-hidden="true" />
                  ) : channel.isSubscribed ? (
                    <BellRing size={17} aria-hidden="true" />
                  ) : (
                    <Bell size={17} aria-hidden="true" />
                  )}
                  {channel.isSubscribed ? 'Subscribed' : 'Subscribe'}
                </button>
              )}
            </div>
          </div>
        </section>

        {error && (
          <div className="cn-message is-error" role="alert">
            <Info size={17} aria-hidden="true" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError('')}
              aria-label="Dismiss message"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {success && (
          <div className="cn-message is-success" role="status">
            <Sparkles size={17} aria-hidden="true" />
            <span>{success}</span>
            <button
              type="button"
              onClick={() => setSuccess('')}
              aria-label="Dismiss message"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Stats */}
        <section className="cn-stats" aria-label="Channel statistics">
          <ChannelStat icon={Users} label="Subscribers" value={totalSubscribers} />
          <ChannelStat icon={Eye} label="Total views" value={totalViews} />
          <ChannelStat icon={Heart} label="Total likes" value={totalLikes} />
          <ChannelStat icon={MessageCircle} label="Total comments" value={totalComments} />
        </section>

        {/* Tabs */}
        <div className="cn-tabs" role="tablist" aria-label="Channel sections">
          {tabs.map((tab) => {
            const Icon = tab.icon

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                id={`cn-tab-${tab.id}`}
                aria-selected={activeTab === tab.id}
                aria-controls={`cn-panel-${tab.id}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <Icon size={17} aria-hidden="true" />
                {tab.label}
              </button>
            )
          })}
        </div>

        {activeTab === 'home' && (
          <section
            id="cn-panel-home"
            role="tabpanel"
            aria-labelledby="cn-tab-home"
            className="cn-panel"
          >
            <SectionHeading
              title="Channel Shorts"
              subtitle="Discover the latest Shorts from this creator"
              action={
                shorts.length > 0 && (
                  <button
                    type="button"
                    className="cn-link-button"
                    onClick={() => setActiveTab('shorts')}
                  >
                    View all
                    <ArrowRight size={14} aria-hidden="true" />
                  </button>
                )
              }
            />

            {shorts.length > 0 ? (
              <div className="cn-grid">
                {shorts.slice(0, HOME_SHORTS_COUNT).map((short) => (
                  <ChannelShortCard key={short.id} short={short} />
                ))}
              </div>
            ) : (
              <EmptyState
                isOwner={isOwner}
                title="No published Shorts yet"
                description={
                  isOwner
                    ? 'Your published Shorts will appear here when you share them with the Anime Vault community.'
                    : 'This creator has not published any Shorts yet. Check back later for new videos.'
                }
              />
            )}
          </section>
        )}

        {activeTab === 'shorts' && (
          <section
            id="cn-panel-shorts"
            role="tabpanel"
            aria-labelledby="cn-tab-shorts"
            className="cn-panel"
          >
            <SectionHeading
              icon={Play}
              title="Published Shorts"
              subtitle="All public Shorts from this channel"
            />

            {shorts.length > 0 ? (
              <div className="cn-grid">
                {shorts.map((short) => (
                  <ChannelShortCard key={short.id} short={short} />
                ))}
              </div>
            ) : (
              <EmptyState
                isOwner={isOwner}
                title="No Shorts available"
                description="Published Shorts will appear here when this channel shares videos."
              />
            )}
          </section>
        )}

        {activeTab === 'about' && (
          <section
            id="cn-panel-about"
            role="tabpanel"
            aria-labelledby="cn-tab-about"
            className="cn-panel cn-about"
          >
            <div className="cn-card">
              <SectionHeading
                icon={Info}
                title="About this channel"
                subtitle="Get to know this creator"
              />

              <p className="cn-about-text">
                {profile.bio || 'This channel has not added a description yet.'}
              </p>

              {profile.website && (
                <a
                  href={
                    /^https?:\/\//i.test(profile.website)
                      ? profile.website
                      : `https://${profile.website}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="cn-btn cn-btn-secondary cn-website"
                >
                  <Globe size={16} aria-hidden="true" />
                  Visit website
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="cn-card">
              <SectionHeading
                icon={Sparkles}
                title="Channel information"
                subtitle="Creator details"
              />

              <dl className="cn-info">
                {aboutRows.map(([Icon, label, value]) => (
                  <div key={label} className="cn-info-row">
                    <span className="cn-info-icon">
                      <Icon size={18} aria-hidden="true" />
                    </span>
                    <div>
                      <dt>{label}</dt>
                      <dd>{value}</dd>
                    </div>
                  </div>
                ))}
              </dl>
            </div>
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
.cn-page {
  --cn-primary: var(--theme-primary, #ff6a00);
  --cn-secondary: var(--theme-secondary, #ff8c42);
  --cn-accent: var(--theme-accent, #ffb36b);
  --cn-bg: var(--theme-background, #09090b);
  --cn-surface: var(--theme-surface, #151515);
  --cn-elevated: var(--theme-surface-elevated, #1d1d1f);
  --cn-text: var(--theme-text, #fff);
  --cn-muted: var(--theme-text-muted, #a1a1aa);
  --cn-border: var(--theme-border, rgba(255,255,255,.1));
  --cn-glow: var(--theme-glow, rgba(255,106,0,.25));
  --cn-on-primary: var(--theme-text-on-primary, #18181b);

  position: relative;
  min-height: 100vh;
  padding: 20px 16px 80px;
  overflow-x: clip;
  background: var(--cn-bg);
  color: var(--cn-text);
}

.cn-page::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: min(900px, 100%);
  height: 420px;
  transform: translateX(-50%);
  background: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--cn-primary) 16%, transparent), transparent 70%);
  pointer-events: none;
}

.cn-page,
.cn-page *,
.cn-page *::before,
.cn-page *::after { box-sizing: border-box; }

.cn-container { position: relative; width: 100%; max-width: 1280px; margin: 0 auto; }

.cn-hidden { display: none; }

.cn-sr-only {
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

.cn-page a:focus-visible,
.cn-page button:focus-visible {
  outline: 2px solid var(--cn-accent);
  outline-offset: 3px;
}

.cn-spin { animation: cn-spin 1s linear infinite; }
@keyframes cn-spin { to { transform: rotate(360deg); } }

/* Buttons */
.cn-btn {
  min-height: 46px;
  padding: 0 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: 14px;
  font: inherit;
  font-size: 14px;
  font-weight: 800;
  text-decoration: none;
  white-space: nowrap;
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease, border-color .18s ease, box-shadow .18s ease;
}

.cn-btn:disabled { cursor: not-allowed; opacity: .6; }

.cn-btn-primary {
  border: 1px solid transparent;
  background: var(--cn-primary);
  color: var(--cn-on-primary);
}

.cn-btn-primary:hover:not(:disabled) {
  background: var(--cn-secondary);
  transform: translateY(-1px);
  box-shadow: 0 10px 28px -10px var(--cn-glow);
}

.cn-btn-secondary {
  border: 1px solid var(--cn-border);
  background: var(--cn-elevated);
  color: var(--cn-text);
}

.cn-btn-secondary:hover:not(:disabled) { border-color: var(--cn-primary); }

/* Hero */
.cn-hero {
  overflow: hidden;
  border: 1px solid var(--cn-border);
  border-radius: 28px;
  background: var(--cn-surface);
  box-shadow: 0 24px 80px -40px rgba(0,0,0,.8);
}

.cn-banner {
  position: relative;
  height: 168px;
  overflow: hidden;
  background: var(--cn-elevated);
}

.cn-banner > img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cn-banner-fallback {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 20%, color-mix(in srgb, var(--cn-accent) 40%, transparent), transparent 42%),
    radial-gradient(circle at 85% 90%, color-mix(in srgb, var(--cn-secondary) 35%, transparent), transparent 45%),
    linear-gradient(130deg, color-mix(in srgb, var(--cn-primary) 55%, #000), color-mix(in srgb, var(--cn-primary) 18%, #000));
}

.cn-banner-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(0,0,0,.12), transparent 40%, rgba(0,0,0,.5));
}

.cn-banner-pill {
  position: absolute;
  bottom: 14px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  border: 1px solid rgba(255,255,255,.16);
  border-radius: 999px;
  background: rgba(0,0,0,.42);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: rgba(255,255,255,.9);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .18em;
}

.cn-banner-pill-left { left: 16px; }
.cn-banner-pill-right { right: 16px; display: none; letter-spacing: .02em; font-size: 12px; font-weight: 600; }

.cn-banner-edit {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 2;
  min-height: 44px;
  padding: 0 16px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 1px solid rgba(255,255,255,.2);
  border-radius: 14px;
  background: rgba(0,0,0,.5);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: #fff;
  font: inherit;
  font-size: 12px;
  font-weight: 800;
  cursor: pointer;
  transition: background-color .18s ease, border-color .18s ease;
}

.cn-banner-edit:hover:not(:disabled) {
  background: var(--cn-primary);
  border-color: transparent;
  color: var(--cn-on-primary);
}

.cn-banner-edit:disabled { cursor: not-allowed; opacity: .6; }

.cn-hero-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0 20px 24px;
}

.cn-hero-main {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.cn-avatar-wrap {
  position: relative;
  width: 112px;
  height: 112px;
  flex: 0 0 auto;
  margin-top: -56px;
}

.cn-avatar {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 5px solid var(--cn-surface);
  border-radius: 999px;
  background: linear-gradient(135deg, var(--cn-secondary), var(--cn-primary));
  color: var(--cn-on-primary);
  font-size: 40px;
  font-weight: 900;
  box-shadow: 0 0 40px -8px var(--cn-glow);
}

.cn-avatar img { width: 100%; height: 100%; object-fit: cover; }

.cn-avatar-edit {
  position: absolute;
  right: -2px;
  bottom: 2px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 3px solid var(--cn-surface);
  border-radius: 999px;
  background: var(--cn-primary);
  color: var(--cn-on-primary);
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease;
}

.cn-avatar-edit:hover:not(:disabled) { transform: scale(1.06); background: var(--cn-secondary); }
.cn-avatar-edit:disabled { opacity: .6; cursor: not-allowed; }

.cn-identity { min-width: 0; }

.cn-name-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }

.cn-name-row h1 {
  margin: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  font-size: clamp(26px, 5vw, 38px);
  line-height: 1.1;
  font-weight: 900;
  letter-spacing: -.02em;
}

.cn-badge {
  padding: 5px 10px;
  border: 1px solid color-mix(in srgb, var(--cn-primary) 40%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--cn-primary) 14%, transparent);
  color: var(--cn-accent);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.cn-handle {
  margin: 6px 0 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--theme-text-brand-muted, var(--cn-secondary));
}

.cn-bio {
  max-width: 640px;
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--cn-muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.cn-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.cn-actions .cn-btn { flex: 1 1 auto; }

/* Messages */
.cn-message {
  margin-top: 16px;
  padding: 12px 8px 12px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--cn-border);
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.5;
}

.cn-message span { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }

.cn-message.is-error {
  border-color: color-mix(in srgb, #ff5c5c 35%, transparent);
  background: color-mix(in srgb, #ff5c5c 9%, var(--cn-surface));
}

.cn-message.is-success {
  border-color: color-mix(in srgb, var(--cn-primary) 40%, transparent);
  background: color-mix(in srgb, var(--cn-primary) 10%, var(--cn-surface));
}

.cn-message > svg { flex: 0 0 auto; color: var(--cn-accent); }
.cn-message.is-error > svg { color: #ff8585; }

.cn-message button {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--cn-muted);
  cursor: pointer;
}

.cn-message button:hover { color: var(--cn-text); }

/* Stats */
.cn-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 20px;
}

.cn-stat {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border: 1px solid var(--cn-border);
  border-radius: 18px;
  background: var(--cn-surface);
  transition: border-color .2s ease;
}

.cn-stat:hover { border-color: color-mix(in srgb, var(--cn-primary) 45%, transparent); }

.cn-stat-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: color-mix(in srgb, var(--cn-primary) 13%, var(--cn-elevated));
  color: var(--cn-accent);
}

.cn-stat-value {
  margin: 0;
  font-size: 20px;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.cn-stat-label { margin: 2px 0 0; font-size: 12px; color: var(--cn-muted); font-weight: 600; }

/* Tabs */
.cn-tabs {
  display: flex;
  gap: 4px;
  margin-top: 32px;
  overflow-x: auto;
  scrollbar-width: none;
  border-bottom: 1px solid var(--cn-border);
}

.cn-tabs::-webkit-scrollbar { display: none; }

.cn-tabs button {
  flex: 0 0 auto;
  min-height: 48px;
  padding: 0 18px;
  margin-bottom: -1px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  border: 0;
  border-bottom: 2px solid transparent;
  background: transparent;
  color: var(--cn-muted);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: color .18s ease, border-color .18s ease;
}

.cn-tabs button:hover { color: var(--cn-text); }

.cn-tabs button[aria-selected="true"] {
  color: var(--cn-accent);
  border-bottom-color: var(--cn-primary);
}

/* Sections */
.cn-panel { margin-top: 28px; }

.cn-section-head {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 22px;
}

.cn-section-title { display: flex; align-items: center; gap: 12px; min-width: 0; }

.cn-section-bar {
  width: 4px;
  height: 36px;
  flex: 0 0 auto;
  border-radius: 999px;
  background: var(--cn-primary);
}

.cn-section-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--cn-primary) 30%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--cn-primary) 12%, var(--cn-elevated));
  color: var(--cn-accent);
}

.cn-section-title h2 { margin: 0; font-size: 22px; font-weight: 900; letter-spacing: -.015em; }
.cn-section-title p { margin: 4px 0 0; font-size: 13px; color: var(--cn-muted); }

.cn-link-button {
  min-height: 44px;
  padding: 0 4px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex: 0 0 auto;
  border: 0;
  background: transparent;
  color: var(--cn-accent);
  font: inherit;
  font-size: 13px;
  font-weight: 800;
  cursor: pointer;
}

.cn-link-button:hover { color: var(--cn-text); }

/* Shorts grid */
.cn-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.cn-short {
  min-width: 0;
  overflow: hidden;
  border: 1px solid var(--cn-border);
  border-radius: 20px;
  background: var(--cn-surface);
  transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
}

.cn-short:hover,
.cn-short:focus-within {
  transform: translateY(-4px);
  border-color: color-mix(in srgb, var(--cn-primary) 55%, transparent);
  box-shadow: 0 22px 50px -24px var(--cn-glow);
}

.cn-short-media {
  position: relative;
  display: block;
  aspect-ratio: 9 / 16;
  max-height: 400px;
  width: 100%;
  overflow: hidden;
  background: var(--cn-elevated);
}

.cn-short-media img,
.cn-short-media video {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform .6s ease;
}

.cn-short:hover .cn-short-media img,
.cn-short:hover .cn-short-media video { transform: scale(1.05); }

.cn-short-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  background: radial-gradient(ellipse at 50% 30%, color-mix(in srgb, var(--cn-primary) 20%, transparent), transparent 65%), var(--cn-elevated);
  color: var(--cn-accent);
  font-size: 12px;
  font-weight: 700;
}

.cn-short-fallback span { color: var(--cn-muted); }

.cn-short-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to top, rgba(0,0,0,.78), transparent 55%, rgba(0,0,0,.25));
  pointer-events: none;
}

.cn-short-play {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 56px;
  height: 56px;
  margin: -28px 0 0 -28px;
  display: grid;
  place-items: center;
  border-radius: 999px;
  background: var(--cn-primary);
  color: var(--cn-on-primary);
  opacity: 0;
  transform: scale(.85);
  transition: opacity .2s ease, transform .2s ease;
  pointer-events: none;
}

.cn-short:hover .cn-short-play,
.cn-short-media:focus-visible .cn-short-play { opacity: 1; transform: scale(1); }

.cn-short-tag,
.cn-short-duration {
  position: absolute;
  padding: 5px 9px;
  border: 1px solid rgba(255,255,255,.14);
  background: rgba(0,0,0,.55);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #fff;
  font-size: 10px;
  font-weight: 800;
}

.cn-short-tag {
  top: 10px;
  left: 10px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: 8px;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.cn-short-duration {
  right: 10px;
  bottom: 10px;
  border-radius: 6px;
  font-variant-numeric: tabular-nums;
}

.cn-short-body { padding: 14px; }

.cn-short-body h3 {
  margin: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 14px;
  line-height: 1.4;
  font-weight: 800;
}

.cn-short-caption {
  margin: 8px 0 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  font-size: 12px;
  line-height: 1.55;
  color: var(--cn-muted);
}

.cn-short-stats {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--cn-border);
  font-size: 11px;
  font-weight: 600;
  color: var(--cn-muted);
}

.cn-short-stats > span { display: inline-flex; align-items: center; gap: 5px; font-variant-numeric: tabular-nums; }
.cn-short-stats svg { color: var(--cn-accent); }

.cn-short-date { margin: 10px 0 0; font-size: 11px; color: var(--cn-muted); opacity: .75; }

.cn-short-link {
  margin-top: 10px;
  min-height: 32px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--cn-accent);
  font-size: 12px;
  font-weight: 700;
  text-decoration: none;
}

.cn-short-link:hover { color: var(--cn-text); }

/* Empty + states */
.cn-empty,
.cn-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
}

.cn-empty {
  min-height: 300px;
  padding: 40px 20px;
  border: 1px dashed color-mix(in srgb, var(--cn-primary) 35%, transparent);
  border-radius: 24px;
  background: linear-gradient(to bottom, color-mix(in srgb, var(--cn-primary) 7%, transparent), transparent);
}

.cn-empty h3 { margin: 0; font-size: 18px; font-weight: 900; }
.cn-empty p { max-width: 380px; margin: 0 0 12px; font-size: 14px; line-height: 1.7; color: var(--cn-muted); }

.cn-empty-icon,
.cn-state-icon {
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--cn-primary) 35%, transparent);
  background: color-mix(in srgb, var(--cn-primary) 12%, var(--cn-surface));
  color: var(--cn-accent);
  box-shadow: 0 0 48px -12px var(--cn-glow);
}

.cn-empty-icon { width: 64px; height: 64px; border-radius: 20px; margin-bottom: 6px; }
.cn-state-icon { width: 80px; height: 80px; border-radius: 26px; margin-bottom: 8px; }

.cn-state {
  position: relative;
  min-height: 70vh;
  padding: 32px 20px;
}

.cn-state h2 { margin: 0; font-size: 24px; font-weight: 900; }
.cn-state p { max-width: 420px; margin: 0 0 14px; font-size: 14px; line-height: 1.7; color: var(--cn-muted); }

/* About */
.cn-about { display: grid; gap: 18px; }

.cn-card {
  padding: 22px;
  border: 1px solid var(--cn-border);
  border-radius: 24px;
  background: var(--cn-surface);
}

.cn-about-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.8;
  color: var(--cn-muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.cn-website { margin-top: 22px; width: fit-content; max-width: 100%; }

.cn-info { margin: 0; display: grid; gap: 18px; }
.cn-info-row { display: flex; align-items: center; gap: 14px; }

.cn-info-icon {
  width: 42px;
  height: 42px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: color-mix(in srgb, var(--cn-primary) 12%, var(--cn-elevated));
  color: var(--cn-accent);
}

.cn-info dt { font-size: 12px; color: var(--cn-muted); }
.cn-info dd { margin: 3px 0 0; font-size: 14px; font-weight: 700; font-variant-numeric: tabular-nums; }

/* Skeleton */
.cn-skel { position: relative; overflow: hidden; background: var(--cn-elevated); }

.cn-skel::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.07) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: cn-shimmer 1.4s linear infinite;
}

@keyframes cn-shimmer {
  from { background-position: 120% 0; }
  to { background-position: -120% 0; }
}

.cn-skel-avatar { width: 112px; height: 112px; margin-top: -56px; border-radius: 999px; border: 5px solid var(--cn-surface); }
.cn-skel-lines { display: flex; flex-direction: column; gap: 12px; }
.cn-skel-line { display: block; height: 14px; border-radius: 999px; }
.cn-skel-stat { display: block; height: 76px; border-radius: 18px; }
.cn-skel-card { display: block; aspect-ratio: 9 / 14; border-radius: 20px; }

.cn-w-30 { width: 30%; }
.cn-w-50 { width: 50%; }
.cn-w-80 { width: 80%; }

.cn-hero .cn-banner.cn-skel { border-radius: 0; }
.cn-skel-lines { padding-top: 4px; }
.cn-page .cn-grid { margin-top: 28px; }

/* Breakpoints */
@media (min-width: 640px) {
  .cn-page { padding: 28px 24px 96px; }
  .cn-banner { height: 240px; }
  .cn-banner-pill-right { display: inline-flex; }
  .cn-banner-pill-left { left: 28px; bottom: 22px; }
  .cn-banner-pill-right { right: 28px; bottom: 22px; }
  .cn-hero-body { padding: 0 32px 30px; }
  .cn-hero-main { flex-direction: row; align-items: flex-end; gap: 22px; }
  .cn-avatar-wrap { width: 140px; height: 140px; margin-top: -70px; }
  .cn-skel-avatar { width: 140px; height: 140px; margin-top: -70px; }
  .cn-identity { padding-bottom: 4px; }
  .cn-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .cn-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
  .cn-actions .cn-btn { flex: 0 0 auto; }
}

@media (min-width: 1024px) {
  .cn-page { padding: 36px 32px 112px; }
  .cn-banner { height: 280px; }
  .cn-hero-body {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    padding: 0 40px 34px;
  }
  .cn-actions { flex: 0 0 auto; justify-content: flex-end; }
  .cn-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .cn-about { grid-template-columns: 1.5fr 1fr; }
  .cn-card { padding: 28px; }
}

@media (min-width: 1280px) {
  .cn-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}

@media (prefers-reduced-motion: reduce) {
  .cn-page *,
  .cn-page *::before,
  .cn-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`