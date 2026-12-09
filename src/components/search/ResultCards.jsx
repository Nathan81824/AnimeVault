import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Star,
  Eye,
  Clapperboard,
  Tv,
  UserRound,
  ArrowUpRight,
  Building2,
  AlertCircle,
} from 'lucide-react'

const formatCount = (value) => {
  const count = Number(value ?? 0)

  if (!Number.isFinite(count)) return '0'
  if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`
  if (count >= 1000) return `${(count / 1000).toFixed(1)}K`

  return count.toLocaleString()
}

const formatLabel = (value) =>
  value ? String(value).toLowerCase().replaceAll('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : ''

function SafeImage({ src, alt, className, fallback }) {
  const [failed, setFailed] = useState(false)

  if (!src || failed) return fallback

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  )
}

export function AnimeResultCard({ anime }) {
  const meta = [formatLabel(anime.format), anime.seasonYear].filter(Boolean).join(' · ')

  return (
    <Link to={`/anime/${anime.id}`} className="sx-lift group block min-w-0">
      <div className="sx-media aspect-[3/4.2]">
        <SafeImage
          src={anime.image}
          alt={anime.title}
          className="h-full w-full object-cover"
          fallback={
            <div className="sx-fallback flex h-full items-center justify-center p-4 text-center">
              <Tv size={28} className="sx-accent" aria-hidden="true" />
            </div>
          }
        />

        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent" />

        {anime.score > 0 && (
          <span className="sx-pill-dark absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold">
            <Star size={12} fill="currentColor" style={{ color: 'var(--theme-accent)' }} aria-hidden="true" />
            {(anime.score / 10).toFixed(1)}
          </span>
        )}

        <div className="absolute inset-x-0 bottom-0 p-3.5">
          {anime.genres?.[0] && (
            <span className="sx-badge mb-2 inline-block rounded-md px-2 py-1 text-[9px] font-black uppercase tracking-wider">
              {anime.genres[0]}
            </span>
          )}

          <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white">{anime.title}</h3>

          {(meta || anime.studio) && (
            <p className="mt-1.5 line-clamp-1 text-[11px] text-white/80">
              {meta}
              {meta && anime.studio && anime.studio !== 'Unknown Studio' ? ' · ' : ''}
              {anime.studio && anime.studio !== 'Unknown Studio' ? anime.studio : ''}
            </p>
          )}
        </div>
      </div>
    </Link>
  )
}

export function ShortResultCard({ short }) {
  const { creator } = short
  const channelLink = creator.id ? `/channel/${encodeURIComponent(creator.id)}` : '/channels'

  return (
    <article className="min-w-0">
      <Link
        to={`/shorts/${encodeURIComponent(short.id)}`}
        state={{ shortId: String(short.id) }}
        aria-label={`Watch ${short.title}`}
        className="sx-lift group block"
      >
        <div className="sx-media aspect-[9/16]">
          <SafeImage
            src={short.thumbnail}
            alt={short.title}
            className="absolute inset-0 h-full w-full object-cover"
            fallback={
              <div className="sx-fallback absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                <Clapperboard size={30} className="sx-accent mb-3" aria-hidden="true" />
                <span className="line-clamp-3 text-sm font-bold">{short.title}</span>
              </div>
            }
          />

          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-black/10 to-black/20" />

          <span className="sx-badge absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[9px] font-black uppercase tracking-wider">
            <Clapperboard size={10} aria-hidden="true" /> Short
          </span>

          <div className="absolute inset-x-0 bottom-0 p-3">
            <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white">{short.title}</h3>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-white/85">
              <Eye size={13} style={{ color: 'var(--theme-accent)' }} aria-hidden="true" />
              {formatCount(short.views)} views
            </p>
          </div>
        </div>
      </Link>

      <div className="mt-3 flex min-w-0 items-center gap-2.5 px-1">
        <Link
          to={channelLink}
          aria-label={`Visit ${creator.name}'s channel`}
          className="sx-avatar relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full text-xs font-black"
        >
          <SafeImage
            src={creator.avatarUrl}
            alt=""
            className="absolute inset-0 h-full w-full object-cover"
            fallback={creator.initial}
          />
        </Link>

        <div className="min-w-0 flex-1">
          <Link to={channelLink} className="sx-text block truncate text-xs font-bold hover:underline">
            {creator.name}
          </Link>
          <p className="sx-muted mt-0.5 truncate text-[10px]">
            {short.animeTitle || creator.username || 'Creator'}
          </p>
        </div>
      </div>
    </article>
  )
}

export function CreatorResultCard({ creator }) {
  return (
    <Link
      to={`/channel/${encodeURIComponent(creator.id)}`}
      className="sx-card flex min-w-0 flex-col items-center p-5 text-center"
      style={{ textDecoration: 'none' }}
    >
      <span className="sx-avatar relative mb-4 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full text-2xl font-black">
        <SafeImage
          src={creator.avatarUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          fallback={creator.initial}
        />
      </span>

      <h3 className="w-full truncate text-sm font-bold">{creator.name}</h3>
      <p className="sx-muted mt-1 w-full truncate text-xs">{creator.username || 'AnimeVault creator'}</p>

      {creator.bio && (
        <p className="sx-muted mt-2 line-clamp-2 text-[11px] leading-4">{creator.bio}</p>
      )}

      <span className="sx-accent mt-3 inline-flex items-center gap-1 text-[11px] font-bold">
        {creator.shortCount} {creator.shortCount === 1 ? 'Short' : 'Shorts'}
        <ArrowUpRight size={13} aria-hidden="true" />
      </span>
    </Link>
  )
}

export function CharacterResultCard({ character }) {
  const body = (
    <>
      <div className="sx-media aspect-[3/4]">
        <SafeImage
          src={character.image}
          alt={character.name}
          className="h-full w-full object-cover"
          fallback={
            <div className="sx-fallback flex h-full items-center justify-center">
              <UserRound size={30} className="sx-accent" aria-hidden="true" />
            </div>
          }
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-3">
          <h3 className="line-clamp-2 text-sm font-bold leading-5 text-white">{character.name}</h3>
          {character.animeTitle && (
            <p className="mt-1 line-clamp-1 text-[11px] text-white/80">{character.animeTitle}</p>
          )}
        </div>
      </div>
    </>
  )

  if (!character.animeId) return <div className="min-w-0">{body}</div>

  return (
    <Link
      to={`/anime/${character.animeId}`}
      aria-label={`${character.name}, from ${character.animeTitle}`}
      className="sx-lift block min-w-0"
    >
      {body}
    </Link>
  )
}

export function StudioResultCard({ studio }) {
  return (
    <div className="sx-card min-w-0 p-4">
      <div className="mb-3 flex items-center gap-2">
        <Building2 size={16} className="sx-accent shrink-0" aria-hidden="true" />
        <h3 className="truncate text-sm font-bold">{studio.name}</h3>
      </div>

      <div className="grid grid-cols-4 gap-2">
        {studio.anime.map((anime) => (
          <Link
            key={anime.id}
            to={`/anime/${anime.id}`}
            title={anime.title}
            aria-label={anime.title}
            className="sx-lift block"
          >
            <div className="sx-media aspect-[3/4.2]" style={{ borderRadius: '0.625rem' }}>
              <SafeImage
                src={anime.image}
                alt={anime.title}
                className="h-full w-full object-cover"
                fallback={<div className="sx-fallback h-full w-full" />}
              />
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

export function CardSkeletons({ count = 6, aspect = 'aspect-[3/4.2]' }) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className={`sx-skeleton ${aspect}`} aria-hidden="true" />
      ))}
    </>
  )
}

export function InlineError({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="sx-card flex flex-wrap items-center justify-between gap-3 px-4 py-3"
    >
      <span className="flex items-center gap-2 text-sm">
        <AlertCircle size={17} className="sx-error shrink-0" aria-hidden="true" />
        {message}
      </span>

      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="sx-btn sx-btn-secondary rounded-lg px-3 py-1.5 text-xs font-bold"
        >
          Try again
        </button>
      )}
    </div>
  )
}