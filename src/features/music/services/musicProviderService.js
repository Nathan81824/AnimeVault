const ITUNES_API = 'https://itunes.apple.com/search'
const DEFAULT_LIMIT = 25
const SEARCH_TIMEOUT_MS = 12000

function normalizeTrack(track) {
  return {
    id: String(track.trackId),
    title: track.trackName || 'Unknown Track',
    artist: track.artistName || 'Unknown Artist',
    album: track.collectionName || '',
    artwork: track.artworkUrl100
      ? track.artworkUrl100.replace(/100x100bb|100x100/g, '600x600')
      : null,
    previewUrl: track.previewUrl || null,
    trackUrl: track.trackViewUrl || null,
    duration: track.trackTimeMillis || 0,
    provider: 'itunes',
  }
}

async function searchMusic(query, limit = DEFAULT_LIMIT) {
  if (!query || typeof query !== 'string') return []

  const params = new URLSearchParams({
    term: query.trim(),
    media: 'music',
    entity: 'song',
    limit: String(Math.max(1, Math.min(50, Number(limit) || DEFAULT_LIMIT))),
  })

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null
  const timeout = controller ? setTimeout(() => controller.abort(), SEARCH_TIMEOUT_MS) : null

  try {
    const response = await fetch(`${ITUNES_API}?${params.toString()}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller?.signal,
    })
    if (!response.ok) throw new Error(`Music search failed: ${response.status}`)

    const data = await response.json()
    const seen = new Set()

    return (Array.isArray(data.results) ? data.results : [])
      .filter(track => track?.previewUrl && track?.trackId && track?.trackName)
      .map(normalizeTrack)
      .filter(track => {
        if (seen.has(track.id)) return false
        seen.add(track.id)
        return true
      })
  } catch (error) {
    if (error?.name === 'AbortError') throw new Error('Music search timed out. Please try again.')
    throw error
  } finally {
    if (timeout) clearTimeout(timeout)
  }
}

async function getSeasonalMusic(query, limit = DEFAULT_LIMIT) {
  return searchMusic(query, limit)
}

function createAudio() {
  if (typeof Audio === 'undefined') return null
  const player = new Audio()
  player.preload = 'auto'
  player.volume = 0.65
  return player
}

let audio = null
let currentTrack = null

function getAudio() {
  if (!audio) audio = createAudio()
  return audio
}

async function playTrack(track) {
  if (!track?.previewUrl) throw new Error('This track has no playable preview.')
  const player = getAudio()
  if (!player) throw new Error('Audio playback is unavailable.')

  if (currentTrack?.id !== track.id || player.src !== track.previewUrl) {
    player.pause()
    player.src = track.previewUrl
    player.load?.()
    currentTrack = track
  }

  player.loop = false
  try {
    await player.play()
    return currentTrack
  } catch (error) {
    throw new Error(`Unable to play music: ${error?.message || 'Playback was blocked.'}`)
  }
}

async function resumeMusic() {
  const player = getAudio()
  if (!player) throw new Error('Audio playback is unavailable.')
  if (!currentTrack || !player.src) throw new Error('There is no paused track to resume.')
  try {
    await player.play()
    return currentTrack
  } catch (error) {
    throw new Error(`Unable to resume music: ${error?.message || 'Playback was blocked.'}`)
  }
}

function pauseMusic() {
  if (audio) audio.pause()
}

async function toggleMusic(track = currentTrack) {
  const player = getAudio()
  if (!player) throw new Error('Audio playback is unavailable.')

  if (currentTrack?.id === track?.id && !player.paused) {
    pauseMusic()
    return { playing: false, track: currentTrack }
  }

  if (currentTrack?.id === track?.id && player.paused) {
    await resumeMusic()
  } else {
    await playTrack(track)
  }
  return { playing: true, track: currentTrack }
}

function stopMusic() {
  if (!audio) return
  audio.pause()
  try { audio.currentTime = 0 } catch {}
  audio.removeAttribute('src')
  audio.load?.()
  currentTrack = null
}

function getCurrentTrack() { return currentTrack }
function isPlaying() { return Boolean(audio && !audio.paused) }

const musicProviderService = {
  searchMusic,
  getSeasonalMusic,
  playTrack,
  pauseMusic,
  resumeMusic,
  toggleMusic,
  stopMusic,
  getCurrentTrack,
  isPlaying,
}

export default musicProviderService
