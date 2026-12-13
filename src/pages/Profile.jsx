import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  UserRound,
  Camera,
  Pencil,
  Check,
  X,
  Globe,
  Heart,
  Bookmark,
  CalendarDays,
  LoaderCircle,
  RefreshCw,
  ExternalLink,
  ArrowLeft,
  ArrowRight,
  Play,
  Compass,
  Sparkles,
  Video,
  Info,
  AtSign,
} from 'lucide-react'

import { supabase } from '../lib/supabase'
import { useAuthStore } from '../features/auth/authStore'
import profileService from '../features/profile/profileService'

const MAX_IMAGE_SIZE = 5 * 1024 * 1024
const BIO_LIMIT = 500

function getErrorMessage(error) {
  if (error?.code === '23505') {
    return 'That username is already taken. Please choose another one.'
  }

  return error?.message || 'Something went wrong. Please try again.'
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

function toWebsiteUrl(value) {
  if (!value) return null

  const trimmed = String(value).trim()
  if (!trimmed) return null

  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
}

function getWebsiteLabel(value) {
  const url = toWebsiteUrl(value)
  if (!url) return ''

  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return value
  }
}

function normalizeLoadedProfile(data = {}) {
  return {
    ...data,
    displayName: data.displayName || data.display_name,
    avatarUrl: data.avatarUrl || data.avatar_url,
    bannerUrl: data.bannerUrl || data.banner_url,
    favoriteAnime: data.favoriteAnime || data.favorite_anime,
    createdAt: data.createdAt || data.created_at,
  }
}

/* ------------------------------------------------------------------ */
/* Pieces                                                              */
/* ------------------------------------------------------------------ */

function ProfileAvatar({
  src,
  name,
  isOwner,
  uploading,
  onUploadClick,
  fileInputRef,
  onFileChange,
}) {
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [src])

  return (
    <div className="pf-avatar-wrap">
      <div className="pf-avatar">
        {src && !failed ? (
          <img
            src={src}
            alt={`${name || 'Profile'} avatar`}
            onError={() => setFailed(true)}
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
            title="Change profile picture"
            aria-label="Change profile picture"
            className="pf-avatar-edit"
          >
            {uploading ? (
              <LoaderCircle size={17} className="pf-spin" aria-hidden="true" />
            ) : (
              <Camera size={17} aria-hidden="true" />
            )}
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="pf-hidden"
            tabIndex={-1}
            aria-hidden="true"
            onChange={onFileChange}
          />
        </>
      )}
    </div>
  )
}

function ProfileStat({ icon: Icon, label, value, muted = false }) {
  return (
    <div className="pf-stat">
      <span className="pf-stat-icon">
        <Icon size={20} aria-hidden="true" />
      </span>
      <div>
        <p className={`pf-stat-value ${muted ? 'is-muted' : ''}`} title={value}>
          {value}
        </p>
        <p className="pf-stat-label">{label}</p>
      </div>
    </div>
  )
}

function ActionCard({ to, href, icon: Icon, title, description }) {
  const content = (
    <>
      <span className="pf-action-icon">
        <Icon size={21} aria-hidden="true" />
      </span>

      <span className="pf-action-text">
        <span className="pf-action-title">{title}</span>
        <span className="pf-action-desc">{description}</span>
      </span>

      {href ? (
        <ExternalLink size={16} className="pf-action-arrow" aria-hidden="true" />
      ) : (
        <ArrowRight size={16} className="pf-action-arrow" aria-hidden="true" />
      )}
    </>
  )

  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="pf-action"
      >
        {content}
      </a>
    )
  }

  return (
    <Link to={to} className="pf-action">
      {content}
    </Link>
  )
}

function Field({ label, htmlFor, hint, children }) {
  return (
    <div className="pf-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
      {hint && <span className="pf-field-hint">{hint}</span>}
    </div>
  )
}

function PageSkeleton() {
  return (
    <main className="pf-page" aria-busy="true">
      <div className="pf-container" role="status" aria-label="Loading profile">
        <div className="pf-hero" aria-hidden="true">
          <div className="pf-banner pf-skel" />
          <div className="pf-hero-body">
            <div className="pf-hero-main">
              <span className="pf-skel pf-skel-avatar" />
              <div className="pf-skel-lines">
                <span className="pf-skel pf-skel-line pf-w-50" />
                <span className="pf-skel pf-skel-line pf-w-30" />
                <span className="pf-skel pf-skel-line pf-w-80" />
              </div>
            </div>
          </div>
        </div>

        <div className="pf-stats" aria-hidden="true">
          {[0, 1, 2, 3].map((item) => (
            <span key={item} className="pf-skel pf-skel-stat" />
          ))}
        </div>

        <span className="pf-sr-only">Loading profile...</span>
      </div>
      <style>{styles}</style>
    </main>
  )
}

function StateScreen({ title, message, children }) {
  return (
    <main className="pf-page">
      <div className="pf-state">
        <span className="pf-state-icon">
          <UserRound size={36} aria-hidden="true" />
        </span>
        <h2>{title}</h2>
        <p>{message}</p>
        <div className="pf-state-actions">{children}</div>
      </div>
      <style>{styles}</style>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function Profile() {
  const { username } = useParams()
  const user = useAuthStore((state) => state.user)

  const userRef = useRef(user)
  userRef.current = user

  const avatarInputRef = useRef(null)
  const bannerInputRef = useRef(null)
  const displayNameInputRef = useRef(null)
  const requestRef = useRef(0)
  const mountedRef = useRef(false)

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [uploadingAvatar, setUploadingAvatar] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [bannerFailed, setBannerFailed] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const [form, setForm] = useState({
    displayName: '',
    username: '',
    bio: '',
    website: '',
    favoriteAnime: '',
  })

  // Only the signed-in owner of this exact profile may edit it.
  const isOwner = Boolean(user?.id) && profile?.id === user.id

  const formFromProfile = (source) => ({
    displayName: source?.displayName || '',
    username: source?.username || '',
    bio: source?.bio || '',
    website: source?.website || '',
    favoriteAnime: source?.favoriteAnime || '',
  })

  const loadProfile = useCallback(async () => {
    const requestId = ++requestRef.current

    setLoading(true)
    setError('')

    try {
      let loadedProfile

      if (username) {
        const { data, error: queryError } = await supabase
          .from('profiles')
          .select('*')
          .ilike('username', username)
          .maybeSingle()

        if (queryError) throw queryError
        if (!data) throw new Error('Profile not found.')

        loadedProfile = normalizeLoadedProfile(data)
      } else {
        const currentUser = userRef.current

        if (!currentUser) throw new Error('Please sign in to view your profile.')

        const result = await profileService.getOrCreateProfile(currentUser)

        if (result?.error) throw result.error

        loadedProfile = normalizeLoadedProfile(result?.data || result)
      }

      if (!mountedRef.current || requestId !== requestRef.current) return

      setProfile(loadedProfile)
      setForm(formFromProfile(loadedProfile))
    } catch (err) {
      if (!mountedRef.current || requestId !== requestRef.current) return

      setError(getErrorMessage(err))
      setProfile(null)
    } finally {
      if (mountedRef.current && requestId === requestRef.current) {
        setLoading(false)
      }
    }
  }, [username, user?.id])

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    setEditing(false)
    setSuccess('')
    loadProfile()
  }, [loadProfile])

  useEffect(() => {
    setBannerFailed(false)
  }, [profile?.bannerUrl])

  useEffect(() => {
    if (!success) return undefined

    const timer = window.setTimeout(() => setSuccess(''), 4500)
    return () => window.clearTimeout(timer)
  }, [success])

  useEffect(() => {
    if (editing) displayNameInputRef.current?.focus()
  }, [editing])

  const handleFormChange = (event) => {
    const { name, value } = event.target

    setForm((current) => ({
      ...current,
      [name]: value,
    }))
  }

  const startEditing = () => {
    setForm(formFromProfile(profile))
    setError('')
    setEditing(true)
  }

  const cancelEditing = () => {
    setForm(formFromProfile(profile))
    setEditing(false)
  }

  const handleSave = async (event) => {
    event.preventDefault()

    if (!user?.id || !profile?.id || !isOwner) return

    const next = {
      displayName: form.displayName.trim(),
      username: form.username.trim().toLowerCase(),
      bio: form.bio.trim(),
      website: form.website.trim(),
      favoriteAnime: form.favoriteAnime.trim(),
    }

    if (!next.username) {
      setError('Username cannot be empty.')
      return
    }

    if (/\s/.test(next.username)) {
      setError('Usernames cannot contain spaces.')
      return
    }

    if (next.website) {
      try {
        new URL(toWebsiteUrl(next.website))
      } catch {
        setError('Please enter a valid website address.')
        return
      }
    }

    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const result = await profileService.updateProfile(user.id, next)

      if (result?.error) throw result.error

      setProfile((current) => ({
        ...current,
        ...(result?.data ? normalizeLoadedProfile(result.data) : {}),
        ...next,
      }))

      setEditing(false)
      setSuccess('Your profile has been updated.')
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      if (mountedRef.current) setSaving(false)
    }
  }

  const uploadProfileImage = async (file, type) => {
    if (!file || !user?.id || !isOwner) return

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file.')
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

      const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg'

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

      if (uploadError) throw uploadError

      const { data: publicUrlData } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath)

      const imageUrl = publicUrlData?.publicUrl

      if (!imageUrl) {
        throw new Error('Could not generate your image URL.')
      }

      const update = isBanner
        ? { bannerUrl: imageUrl }
        : { avatarUrl: imageUrl }

      const result = await profileService.updateProfile(
        authenticatedUser.id,
        update,
      )

      if (result?.error) throw result.error

      setProfile((current) => ({
        ...current,
        ...update,
      }))

      if (isBanner) setBannerFailed(false)

      setSuccess(
        isBanner
          ? 'Your channel banner has been updated.'
          : 'Your profile picture has been updated.',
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

        if (avatarInputRef.current) {
          avatarInputRef.current.value = ''
        }
      }
    }
  }

  const handleAvatarUpload = (event) => {
    uploadProfileImage(event.target.files?.[0], 'avatar')
  }

  const handleBannerUpload = (event) => {
    uploadProfileImage(event.target.files?.[0], 'banner')
  }

  if (loading) {
    return <PageSkeleton />
  }

  if (!profile) {
    const needsSignIn = !username && !user
    const notFound = /not found/i.test(error)

    if (needsSignIn) {
      return (
        <StateScreen
          title="Sign in to view your profile"
          message="Your profile, channel and vault are waiting for you."
        >
          <Link to="/login" className="pf-btn pf-btn-primary">
            Sign in
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </StateScreen>
      )
    }

    return (
      <StateScreen
        title={notFound ? 'Profile not found' : 'Profile unavailable'}
        message={
          notFound
            ? 'This profile may not exist or may no longer be available.'
            : error || 'We could not load this profile.'
        }
      >
        {!notFound && (
          <button
            type="button"
            onClick={loadProfile}
            className="pf-btn pf-btn-primary"
          >
            <RefreshCw size={16} aria-hidden="true" />
            Try again
          </button>
        )}

        <Link to="/explore" className="pf-btn pf-btn-secondary">
          Explore Anime
        </Link>
      </StateScreen>
    )
  }

  const displayName =
    profile.displayName || profile.username || 'Anime Vault User'

  const websiteUrl = toWebsiteUrl(profile.website)
  const memberYear = profile.createdAt
    ? new Date(profile.createdAt).getFullYear()
    : null

  return (
    <main className="pf-page">
      <div className="pf-container">
        {/* Hero */}
        <section className="pf-hero" aria-label={`${displayName} profile`}>
          <div className="pf-banner">
            {profile.bannerUrl && !bannerFailed ? (
              <img
                src={profile.bannerUrl}
                alt={`${displayName} banner`}
                onError={() => setBannerFailed(true)}
              />
            ) : (
              <div className="pf-banner-fallback" aria-hidden="true" />
            )}

            <div className="pf-banner-scrim" aria-hidden="true" />

            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => bannerInputRef.current?.click()}
                  disabled={uploadingBanner}
                  className="pf-banner-edit"
                >
                  {uploadingBanner ? (
                    <LoaderCircle size={15} className="pf-spin" aria-hidden="true" />
                  ) : (
                    <Camera size={15} aria-hidden="true" />
                  )}
                  {uploadingBanner ? 'Uploading...' : 'Change banner'}
                </button>

                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  className="pf-hidden"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={handleBannerUpload}
                />
              </>
            )}

            <span className="pf-banner-pill pf-banner-pill-left">
              <Sparkles size={13} aria-hidden="true" />
              ANIME VAULT
            </span>

            <span className="pf-banner-pill pf-banner-pill-right">
              <Video size={14} aria-hidden="true" />
              Creator Profile
            </span>
          </div>

          <div className="pf-hero-body">
            <div className="pf-hero-main">
              <ProfileAvatar
                src={profile.avatarUrl}
                name={displayName}
                isOwner={isOwner}
                uploading={uploadingAvatar}
                onUploadClick={() => avatarInputRef.current?.click()}
                fileInputRef={avatarInputRef}
                onFileChange={handleAvatarUpload}
              />

              <div className="pf-identity">
                <div className="pf-name-row">
                  <h1>{displayName}</h1>
                  {isOwner && <span className="pf-badge">Your profile</span>}
                </div>

                <p className="pf-handle">@{profile.username || 'user'}</p>

                <p className="pf-bio">
                  {profile.bio || 'Welcome to my Anime Vault profile.'}
                </p>

                <p className="pf-joined">
                  <CalendarDays size={14} aria-hidden="true" />
                  Joined {formatDate(profile.createdAt)}
                </p>
              </div>
            </div>

            <div className="pf-actions">
              {isOwner ? (
                <button
                  type="button"
                  onClick={editing ? cancelEditing : startEditing}
                  aria-expanded={editing}
                  aria-controls="pf-edit-form"
                  className={`pf-btn ${editing ? 'pf-btn-secondary' : 'pf-btn-primary'}`}
                >
                  {editing ? (
                    <X size={16} aria-hidden="true" />
                  ) : (
                    <Pencil size={16} aria-hidden="true" />
                  )}
                  {editing ? 'Cancel editing' : 'Edit profile'}
                </button>
              ) : (
                <Link
                  to={`/channel/${profile.id}`}
                  className="pf-btn pf-btn-primary"
                >
                  <Play size={16} aria-hidden="true" />
                  View channel
                </Link>
              )}
            </div>
          </div>
        </section>

        {error && (
          <div className="pf-message is-error" role="alert">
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
          <div className="pf-message is-success" role="status">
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

        {/* Edit form */}
        {editing && isOwner && (
          <section className="pf-card pf-edit" aria-labelledby="pf-edit-title">
            <div className="pf-card-head">
              <span className="pf-card-icon">
                <Pencil size={20} aria-hidden="true" />
              </span>
              <div>
                <h2 id="pf-edit-title">Edit your profile</h2>
                <p>Update how other Anime Vault members see you.</p>
              </div>
            </div>

            <form
              id="pf-edit-form"
              onSubmit={handleSave}
              onKeyDown={(event) => {
                if (event.key === 'Escape') cancelEditing()
              }}
            >
              <div className="pf-form-grid">
                <Field label="Display name" htmlFor="pf-displayName">
                  <input
                    ref={displayNameInputRef}
                    id="pf-displayName"
                    name="displayName"
                    value={form.displayName}
                    onChange={handleFormChange}
                    maxLength={60}
                    autoComplete="nickname"
                    placeholder="Your display name"
                  />
                </Field>

                <Field label="Username" htmlFor="pf-username">
                  <input
                    id="pf-username"
                    name="username"
                    value={form.username}
                    onChange={handleFormChange}
                    maxLength={30}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="yourusername"
                  />
                </Field>

                <div className="pf-field pf-span-2">
                  <label htmlFor="pf-bio">Bio</label>
                  <textarea
                    id="pf-bio"
                    name="bio"
                    value={form.bio}
                    onChange={handleFormChange}
                    rows={4}
                    maxLength={BIO_LIMIT}
                    placeholder="Tell the Anime Vault community about yourself..."
                  />
                  <span className="pf-counter" aria-live="polite">
                    {form.bio.length}/{BIO_LIMIT}
                  </span>
                </div>

                <Field label="Website" htmlFor="pf-website">
                  <input
                    id="pf-website"
                    name="website"
                    value={form.website}
                    onChange={handleFormChange}
                    maxLength={200}
                    inputMode="url"
                    autoCapitalize="none"
                    placeholder="https://example.com"
                  />
                </Field>

                <Field label="Favorite anime" htmlFor="pf-favoriteAnime">
                  <input
                    id="pf-favoriteAnime"
                    name="favoriteAnime"
                    value={form.favoriteAnime}
                    onChange={handleFormChange}
                    maxLength={100}
                    placeholder="Your favorite anime"
                  />
                </Field>
              </div>

              <div className="pf-form-actions">
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="pf-btn pf-btn-secondary"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="pf-btn pf-btn-primary"
                >
                  {saving ? (
                    <LoaderCircle size={16} className="pf-spin" aria-hidden="true" />
                  ) : (
                    <Check size={16} aria-hidden="true" />
                  )}
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </section>
        )}

        {/* At a glance */}
        <section className="pf-stats" aria-label="Profile details">
          <ProfileStat
            icon={Heart}
            label="Favorite anime"
            value={profile.favoriteAnime || 'Not set'}
            muted={!profile.favoriteAnime}
          />
          <ProfileStat
            icon={Globe}
            label="Website"
            value={getWebsiteLabel(profile.website) || 'Not set'}
            muted={!profile.website}
          />
          <ProfileStat
            icon={AtSign}
            label="Username"
            value={profile.username ? `@${profile.username}` : 'Not set'}
            muted={!profile.username}
          />
          <ProfileStat
            icon={CalendarDays}
            label="Member since"
            value={memberYear ? String(memberYear) : 'Recently'}
          />
        </section>

        {/* Links */}
        <section className="pf-links" aria-labelledby="pf-links-title">
          <div className="pf-section-title">
            <span className="pf-section-bar" aria-hidden="true" />
            <h2 id="pf-links-title">
              {isOwner ? 'Your Anime Space' : `${displayName}'s space`}
            </h2>
          </div>

          <div className="pf-links-grid">
            {isOwner && (
              <>
                <ActionCard
                  to="/my-vault"
                  icon={Bookmark}
                  title="My Vault"
                  description="Explore your saved anime and personal collection."
                />

                <ActionCard
                  to="/explore"
                  icon={Compass}
                  title="Explore Anime"
                  description="Discover new anime to add to your collection."
                />
              </>
            )}

            <ActionCard
              to={profile.id ? `/channel/${profile.id}` : '/channel'}
              icon={Video}
              title={isOwner ? 'Your Channel' : 'Channel'}
              description={
                isOwner
                  ? 'Visit your creator channel and published Shorts.'
                  : 'Watch the Shorts this creator has published.'
              }
            />

            {websiteUrl ? (
              <ActionCard
                href={websiteUrl}
                icon={Globe}
                title="Personal Website"
                description={profile.website}
              />
            ) : (
              isOwner && (
                <ActionCard
                  to="/settings"
                  icon={Globe}
                  title="Add Your Website"
                  description="Add a website to your profile information."
                />
              )
            )}
          </div>
        </section>

        <div className="pf-footer">
          <Link to="/" className="pf-back">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to Anime Vault
          </Link>

          <p>Your world. Your anime. Your Vault.</p>
        </div>
      </div>

      <style>{styles}</style>
    </main>
  )
}

/* ------------------------------------------------------------------ */
/* Styles (Anime Vault theme variables)                                */
/* ------------------------------------------------------------------ */

const styles = `
.pf-page {
  --pf-primary: var(--theme-primary, #ff6a00);
  --pf-secondary: var(--theme-secondary, #ff8c42);
  --pf-accent: var(--theme-accent, #ffb36b);
  --pf-bg: var(--theme-background, #09090b);
  --pf-surface: var(--theme-surface, #151515);
  --pf-elevated: var(--theme-surface-elevated, #1d1d1f);
  --pf-text: var(--theme-text, #fff);
  --pf-muted: var(--theme-text-muted, #a1a1aa);
  --pf-border: var(--theme-border, rgba(255,255,255,.1));
  --pf-glow: var(--theme-glow, rgba(255,106,0,.25));
  --pf-on-primary: var(--theme-text-on-primary, #18181b);

  position: relative;
  min-height: 100vh;
  padding: 20px 16px 80px;
  overflow-x: clip;
  background: var(--pf-bg);
  color: var(--pf-text);
}

.pf-page::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: min(900px, 100%);
  height: 420px;
  transform: translateX(-50%);
  background: radial-gradient(ellipse at 50% 0%, color-mix(in srgb, var(--pf-primary) 15%, transparent), transparent 70%);
  pointer-events: none;
}

.pf-page,
.pf-page *,
.pf-page *::before,
.pf-page *::after { box-sizing: border-box; }

.pf-container { position: relative; width: 100%; max-width: 1280px; margin: 0 auto; }

.pf-hidden { display: none; }

.pf-sr-only {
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

.pf-page a:focus-visible,
.pf-page button:focus-visible,
.pf-page input:focus-visible,
.pf-page textarea:focus-visible {
  outline: 2px solid var(--pf-accent);
  outline-offset: 3px;
}

.pf-spin { animation: pf-spin 1s linear infinite; }
@keyframes pf-spin { to { transform: rotate(360deg); } }

/* Buttons */
.pf-btn {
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

.pf-btn:disabled { cursor: not-allowed; opacity: .6; }

.pf-btn-primary {
  border: 1px solid transparent;
  background: var(--pf-primary);
  color: var(--pf-on-primary);
}

.pf-btn-primary:hover:not(:disabled) {
  background: var(--pf-secondary);
  transform: translateY(-1px);
  box-shadow: 0 10px 28px -10px var(--pf-glow);
}

.pf-btn-secondary {
  border: 1px solid var(--pf-border);
  background: var(--pf-elevated);
  color: var(--pf-text);
}

.pf-btn-secondary:hover:not(:disabled) { border-color: var(--pf-primary); }

/* Hero */
.pf-hero {
  overflow: hidden;
  border: 1px solid var(--pf-border);
  border-radius: 28px;
  background: var(--pf-surface);
  box-shadow: 0 24px 80px -40px rgba(0,0,0,.8);
}

.pf-banner {
  position: relative;
  height: 168px;
  overflow: hidden;
  background: var(--pf-elevated);
}

.pf-banner > img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.pf-banner-fallback {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(circle at 18% 20%, color-mix(in srgb, var(--pf-accent) 38%, transparent), transparent 42%),
    radial-gradient(circle at 85% 90%, color-mix(in srgb, var(--pf-secondary) 32%, transparent), transparent 45%),
    linear-gradient(130deg, color-mix(in srgb, var(--pf-primary) 52%, #000), color-mix(in srgb, var(--pf-primary) 16%, #000));
}

.pf-banner-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(to bottom, rgba(0,0,0,.12), transparent 40%, rgba(0,0,0,.5));
}

.pf-banner-pill {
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

.pf-banner-pill-left { left: 16px; }
.pf-banner-pill-right { right: 16px; display: none; letter-spacing: .02em; font-size: 12px; font-weight: 600; }

.pf-banner-edit {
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
  transition: background-color .18s ease, border-color .18s ease, color .18s ease;
}

.pf-banner-edit:hover:not(:disabled) {
  background: var(--pf-primary);
  border-color: transparent;
  color: var(--pf-on-primary);
}

.pf-banner-edit:disabled { cursor: not-allowed; opacity: .6; }

.pf-hero-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding: 0 20px 24px;
}

.pf-hero-main { display: flex; flex-direction: column; gap: 14px; min-width: 0; }

.pf-avatar-wrap {
  position: relative;
  width: 112px;
  height: 112px;
  flex: 0 0 auto;
  margin-top: -56px;
}

.pf-avatar {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  overflow: hidden;
  border: 5px solid var(--pf-surface);
  border-radius: 999px;
  background: linear-gradient(135deg, var(--pf-secondary), var(--pf-primary));
  color: var(--pf-on-primary);
  font-size: 40px;
  font-weight: 900;
  box-shadow: 0 0 40px -8px var(--pf-glow);
}

.pf-avatar img { width: 100%; height: 100%; object-fit: cover; }

.pf-avatar-edit {
  position: absolute;
  right: -2px;
  bottom: 2px;
  width: 44px;
  height: 44px;
  display: grid;
  place-items: center;
  border: 3px solid var(--pf-surface);
  border-radius: 999px;
  background: var(--pf-primary);
  color: var(--pf-on-primary);
  cursor: pointer;
  transition: transform .18s ease, background-color .18s ease;
}

.pf-avatar-edit:hover:not(:disabled) { transform: scale(1.06); background: var(--pf-secondary); }
.pf-avatar-edit:disabled { opacity: .6; cursor: not-allowed; }

.pf-identity { min-width: 0; }

.pf-name-row { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }

.pf-name-row h1 {
  margin: 0;
  max-width: 100%;
  overflow-wrap: anywhere;
  font-size: clamp(26px, 5vw, 38px);
  line-height: 1.1;
  font-weight: 900;
  letter-spacing: -.02em;
}

.pf-badge {
  padding: 5px 10px;
  border: 1px solid color-mix(in srgb, var(--pf-primary) 40%, transparent);
  border-radius: 999px;
  background: color-mix(in srgb, var(--pf-primary) 14%, transparent);
  color: var(--pf-accent);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: .08em;
  text-transform: uppercase;
}

.pf-handle {
  margin: 6px 0 0;
  font-size: 14px;
  font-weight: 700;
  color: var(--theme-text-brand-muted, var(--pf-secondary));
}

.pf-bio {
  max-width: 640px;
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--pf-muted);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.pf-joined {
  margin: 12px 0 0;
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--pf-muted);
}

.pf-joined svg { color: var(--pf-accent); }

.pf-actions { display: flex; flex-wrap: wrap; gap: 10px; }
.pf-actions .pf-btn { flex: 1 1 auto; }

/* Messages */
.pf-message {
  margin-top: 16px;
  padding: 12px 8px 12px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
  border: 1px solid var(--pf-border);
  border-radius: 14px;
  font-size: 13px;
  line-height: 1.5;
}

.pf-message span { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.pf-message > svg { flex: 0 0 auto; color: var(--pf-accent); }

.pf-message.is-error {
  border-color: color-mix(in srgb, #ff5c5c 35%, transparent);
  background: color-mix(in srgb, #ff5c5c 9%, var(--pf-surface));
}

.pf-message.is-error > svg { color: #ff8585; }

.pf-message.is-success {
  border-color: color-mix(in srgb, var(--pf-primary) 40%, transparent);
  background: color-mix(in srgb, var(--pf-primary) 10%, var(--pf-surface));
}

.pf-message button {
  width: 40px;
  height: 40px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--pf-muted);
  cursor: pointer;
}

.pf-message button:hover { color: var(--pf-text); }

/* Cards + form */
.pf-card {
  margin-top: 24px;
  padding: 22px;
  border: 1px solid var(--pf-border);
  border-radius: 24px;
  background: var(--pf-surface);
}

.pf-card-head { display: flex; align-items: center; gap: 14px; margin-bottom: 22px; }

.pf-card-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--pf-primary) 30%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--pf-primary) 12%, var(--pf-elevated));
  color: var(--pf-accent);
}

.pf-card-head h2 { margin: 0; font-size: 18px; font-weight: 900; }
.pf-card-head p { margin: 4px 0 0; font-size: 12px; color: var(--pf-muted); }

.pf-form-grid { display: grid; gap: 18px; grid-template-columns: minmax(0, 1fr); }

.pf-field { display: flex; flex-direction: column; gap: 8px; min-width: 0; }

.pf-field label {
  font-size: 12px;
  font-weight: 700;
  color: var(--pf-muted);
}

.pf-field input,
.pf-field textarea {
  width: 100%;
  min-height: 48px;
  padding: 12px 16px;
  border: 1px solid var(--pf-border);
  border-radius: 14px;
  background: var(--pf-bg);
  color: var(--pf-text);
  font: inherit;
  font-size: 14px;
  line-height: 1.6;
  transition: border-color .18s ease, box-shadow .18s ease;
}

.pf-field textarea { resize: vertical; min-height: 110px; }

.pf-field input::placeholder,
.pf-field textarea::placeholder { color: var(--pf-muted); opacity: .6; }

.pf-field input:focus,
.pf-field textarea:focus {
  border-color: var(--pf-primary);
  box-shadow: 0 0 0 4px color-mix(in srgb, var(--pf-primary) 14%, transparent);
  outline: none;
}

.pf-counter { align-self: flex-end; font-size: 11px; color: var(--pf-muted); font-variant-numeric: tabular-nums; }

.pf-form-actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 22px;
  padding-top: 20px;
  border-top: 1px solid var(--pf-border);
}

/* Stats */
.pf-stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin-top: 24px;
}

.pf-stat {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 16px;
  border: 1px solid var(--pf-border);
  border-radius: 18px;
  background: var(--pf-surface);
  transition: border-color .2s ease;
}

.pf-stat:hover { border-color: color-mix(in srgb, var(--pf-primary) 45%, transparent); }

.pf-stat > div { min-width: 0; }

.pf-stat-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 14px;
  background: color-mix(in srgb, var(--pf-primary) 13%, var(--pf-elevated));
  color: var(--pf-accent);
}

.pf-stat-value {
  margin: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 16px;
  font-weight: 800;
}

.pf-stat-value.is-muted { color: var(--pf-muted); font-weight: 600; }
.pf-stat-label { margin: 3px 0 0; font-size: 12px; color: var(--pf-muted); font-weight: 600; }

/* Links */
.pf-links { margin-top: 36px; }

.pf-section-title { display: flex; align-items: center; gap: 12px; margin-bottom: 20px; }
.pf-section-bar { width: 4px; height: 28px; border-radius: 999px; background: var(--pf-primary); }
.pf-section-title h2 { margin: 0; font-size: 22px; font-weight: 900; letter-spacing: -.015em; overflow-wrap: anywhere; }

.pf-links-grid { display: grid; gap: 14px; grid-template-columns: minmax(0, 1fr); }

.pf-action {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--pf-border);
  border-radius: 20px;
  background: var(--pf-surface);
  color: var(--pf-text);
  text-decoration: none;
  transition: transform .25s ease, border-color .25s ease, box-shadow .25s ease;
}

.pf-action:hover {
  transform: translateY(-3px);
  border-color: color-mix(in srgb, var(--pf-primary) 55%, transparent);
  box-shadow: 0 20px 48px -26px var(--pf-glow);
}

.pf-action-icon {
  width: 48px;
  height: 48px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border: 1px solid color-mix(in srgb, var(--pf-primary) 25%, transparent);
  border-radius: 14px;
  background: color-mix(in srgb, var(--pf-primary) 12%, var(--pf-elevated));
  color: var(--pf-accent);
}

.pf-action-text { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 4px; }
.pf-action-title { font-size: 15px; font-weight: 800; transition: color .2s ease; }
.pf-action:hover .pf-action-title { color: var(--pf-accent); }

.pf-action-desc {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 12px;
  color: var(--pf-muted);
}

.pf-action-arrow { flex: 0 0 auto; color: var(--pf-muted); transition: transform .2s ease, color .2s ease; }
.pf-action:hover .pf-action-arrow { color: var(--pf-accent); transform: translateX(3px); }

/* Footer */
.pf-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 40px;
  padding-top: 22px;
  border-top: 1px solid var(--pf-border);
}

.pf-back {
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--pf-muted);
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
  transition: color .18s ease;
}

.pf-back:hover { color: var(--pf-accent); }
.pf-footer p { margin: 0; font-size: 12px; color: var(--pf-muted); opacity: .75; }

/* States */
.pf-state {
  position: relative;
  min-height: 70vh;
  padding: 32px 20px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  text-align: center;
}

.pf-state-icon {
  width: 80px;
  height: 80px;
  display: grid;
  place-items: center;
  margin-bottom: 8px;
  border: 1px solid color-mix(in srgb, var(--pf-primary) 35%, transparent);
  border-radius: 26px;
  background: color-mix(in srgb, var(--pf-primary) 12%, var(--pf-surface));
  color: var(--pf-accent);
  box-shadow: 0 0 48px -12px var(--pf-glow);
}

.pf-state h2 { margin: 0; font-size: 24px; font-weight: 900; }
.pf-state p { max-width: 420px; margin: 0 0 12px; font-size: 14px; line-height: 1.7; color: var(--pf-muted); }
.pf-state-actions { display: flex; flex-wrap: wrap; justify-content: center; gap: 10px; }

/* Skeleton */
.pf-skel { position: relative; overflow: hidden; background: var(--pf-elevated); }

.pf-skel::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(110deg, transparent 30%, rgba(255,255,255,.07) 50%, transparent 70%);
  background-size: 220% 100%;
  animation: pf-shimmer 1.4s linear infinite;
}

@keyframes pf-shimmer {
  from { background-position: 120% 0; }
  to { background-position: -120% 0; }
}

.pf-skel-avatar { width: 112px; height: 112px; margin-top: -56px; border-radius: 999px; border: 5px solid var(--pf-surface); }
.pf-skel-lines { display: flex; flex-direction: column; gap: 12px; padding-top: 4px; }
.pf-skel-line { display: block; height: 14px; border-radius: 999px; }
.pf-skel-stat { display: block; height: 76px; border-radius: 18px; }
.pf-banner.pf-skel { border-radius: 0; }

.pf-w-30 { width: 30%; }
.pf-w-50 { width: 50%; }
.pf-w-80 { width: 80%; }

/* Breakpoints */
@media (min-width: 640px) {
  .pf-page { padding: 28px 24px 96px; }
  .pf-banner { height: 240px; }
  .pf-banner-pill-right { display: inline-flex; }
  .pf-banner-pill-left { left: 28px; bottom: 22px; }
  .pf-banner-pill-right { right: 28px; bottom: 22px; }
  .pf-hero-body { padding: 0 32px 30px; }
  .pf-hero-main { flex-direction: row; align-items: flex-end; gap: 22px; }
  .pf-avatar-wrap,
  .pf-skel-avatar { width: 140px; height: 140px; margin-top: -70px; }
  .pf-identity { padding-bottom: 4px; }
  .pf-stats { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px; }
  .pf-actions .pf-btn { flex: 0 0 auto; }
  .pf-form-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .pf-span-2 { grid-column: 1 / -1; }
  .pf-card { padding: 28px; }
  .pf-links-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

@media (min-width: 1024px) {
  .pf-page { padding: 36px 32px 112px; }
  .pf-banner { height: 280px; }
  .pf-hero-body {
    flex-direction: row;
    align-items: flex-end;
    justify-content: space-between;
    padding: 0 40px 34px;
  }
  .pf-actions { flex: 0 0 auto; justify-content: flex-end; }
}

@media (prefers-reduced-motion: reduce) {
  .pf-page *,
  .pf-page *::before,
  .pf-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`