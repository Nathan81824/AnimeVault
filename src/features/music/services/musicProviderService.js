
const ITUNES_API = 'https://itunes.apple.com/search'

const DEFAULT_LIMIT = 20

function normalizeTrack(track) {
  return {
    id: String(track.trackId),
    title: track.trackName || 'Unknown Track',
    artist: track.artistName || 'Unknown Artist',
    album: track.collectionName || '',
    artwork: track.artworkUrl100
      ? track.artworkUrl100.replace('100x100', '600x600')
      : null,
    previewUrl: track.previewUrl || null,
    trackUrl: track.trackViewUrl || null,
    duration: track.trackTimeMillis || 0,
    provider: 'itunes',
  }
}

async function searchMusic(query, limit = DEFAULT_LIMIT) {
  if (!query || typeof query !== 'string') {
    return []
  }

  const params = new URLSearchParams({
    term: query.trim(),
    media: 'music',
    entity: 'song',
    limit: String(limit),
  })

  const response = await fetch(`${ITUNES_API}?${params.toString()}`)

  if (!response.ok) {
    throw new Error(`Music search failed: ${response.status}`)
  }

  const data = await response.json()

  return (data.results || [])
    .filter(track => track.previewUrl)
    .map(normalizeTrack)
}

async function getSeasonalMusic(query, limit = DEFAULT_LIMIT) {
  return searchMusic(query, limit)
}

function createAudio() {
  if (typeof Audio === 'undefined') {
    return null
  }

  return new Audio()
}

let audio = null
let currentTrack = null

function getAudio() {
  if (!audio) {
    audio = createAudio()
  }

  return audio
}

async function playTrack(track) {
  if (!track?.previewUrl) {
    throw new Error('This track has no playable preview.')
  }

  const player = getAudio()

  if (!player) {
    throw new Error('Audio playback is unavailable.')
  }

  if (currentTrack?.id !== track.id) {
    player.pause()
    player.src = track.previewUrl
    currentTrack = track
  }

  player.loop = true

  try {
    await player.play()
    return currentTrack
  } catch (error) {
    throw new Error(
      `Unable to play music: ${error.message}`
    )
  }
}

function pauseMusic() {
  if (audio) {
    audio.pause()
  }
}

async function toggleMusic(track) {
  const player = getAudio()

  if (!player) {
    throw new Error('Audio playback is unavailable.')
  }

  if (
    currentTrack?.id === track?.id &&
    !player.paused
  ) {
    pauseMusic()
    return {
      playing: false,
      track: currentTrack,
    }
  }

  await playTrack(track)

  return {
    playing: true,
    track: currentTrack,
  }
}

function stopMusic() {
  if (!audio) return

  audio.pause()
  audio.currentTime = 0
  audio.src = ''

  currentTrack = null
}

function getCurrentTrack() {
  return currentTrack
}

function isPlaying() {
  return Boolean(audio && !audio.paused)
}

const musicProviderService = {
  searchMusic,
  getSeasonalMusic,
  playTrack,
  pauseMusic,
  toggleMusic,
  stopMusic,
  getCurrentTrack,
  isPlaying,
}

export default musicProviderService
