
import { useCallback, useEffect, useRef, useState } from 'react'
import { SkipForward, Volume2, VolumeX, Play } from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'

const INTRO_VIDEO = `${import.meta.env.BASE_URL}videos/anime-vault-intro.mp4`

export default function Intro({ onEnter, autoEnter = true }) {
  const videoRef = useRef(null)
  const fadeTimerRef = useRef(null)

  const [muted, setMuted] = useState(false)
  const [videoLoading, setVideoLoading] = useState(true)
  const [videoFailed, setVideoFailed] = useState(false)
  const [videoReady, setVideoReady] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)
  const [exiting, setExiting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [soundBlocked, setSoundBlocked] = useState(false)

  const finishIntro = useCallback(() => {
    if (exiting) return

    setExiting(true)

    if (fadeTimerRef.current) {
      clearTimeout(fadeTimerRef.current)
    }

    fadeTimerRef.current = setTimeout(() => {
      onEnter?.()
    }, 750)
  }, [exiting, onEnter])

  const toggleMute = useCallback(() => {
    const video = videoRef.current
    const nextMuted = !muted

    setMuted(nextMuted)

    if (video) {
      video.muted = nextMuted

      if (!nextMuted) {
        video.play().catch(() => {
          setSoundBlocked(true)
        })
      } else {
        setSoundBlocked(false)
      }
    }
  }, [muted])

  const startVideo = useCallback(async () => {
    const video = videoRef.current

    if (!video) return

    video.muted = muted

    try {
      await video.play()
      setSoundBlocked(false)
      setVideoFailed(false)
    } catch {
      video.muted = true
      setMuted(true)

      try {
        await video.play()
      } catch {
        setIsPlaying(false)
      }

      setSoundBlocked(true)
    }
  }, [muted])

  useEffect(() => {
    if (!autoEnter) return

    const video = videoRef.current
    if (!video) return

    video.muted = muted

    const attemptPlayback = async () => {
      try {
        await video.play()
        setIsPlaying(true)
      } catch {
        setSoundBlocked(true)
        setIsPlaying(false)
      }
    }

    attemptPlayback()

    return () => {
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current)
      }
    }
  }, [autoEnter])

  const handleLoadedData = () => {
    setVideoLoading(false)
    setVideoReady(true)
    setVideoFailed(false)
  }

  const handleTimeUpdate = () => {
    const video = videoRef.current

    if (!video || !video.duration) return

    setProgress((video.currentTime / video.duration) * 100)
  }

  const handleVideoEnded = () => {
    finishIntro()
  }

  const handleVideoError = () => {
    setVideoLoading(false)
    setVideoFailed(true)
  }

  return (
    <AnimatePresence>
      {!exiting && (
        <motion.div
          className="av-intro"
          initial={{ opacity: 1 }}
          animate={{ opacity: exiting ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.75, ease: 'easeInOut' }}
        >
          <style>{`
            .av-intro {
              position: fixed;
              inset: 0;
              z-index: 99999;
              overflow: hidden;
              background: #020611;
              color: #fff;
              font-family: Inter, system-ui, sans-serif;
              isolation: isolate;
            }

            .av-intro-video {
              position: absolute;
              inset: 0;
              width: 100%;
              height: 100%;
              object-fit: cover;
              object-position: center;
              opacity: 0;
              transition: opacity 1.2s ease;
            }

            .av-intro-video.ready {
              opacity: 1;
            }

            .av-intro-overlay {
              position: absolute;
              inset: 0;
              pointer-events: none;
              background:
                linear-gradient(90deg, rgba(2,6,17,.8) 0%, rgba(2,6,17,.25) 48%, rgba(2,6,17,.35) 100%),
                linear-gradient(0deg, rgba(2,6,17,.9) 0%, transparent 35%, rgba(2,6,17,.2) 100%);
            }

            .av-intro-glow {
              position: absolute;
              inset: -20%;
              pointer-events: none;
              background:
                radial-gradient(circle at 20% 50%, rgba(0,153,255,.18), transparent 35%),
                radial-gradient(circle at 80% 30%, rgba(0,225,255,.12), transparent 30%);
              animation: av-glow 7s ease-in-out infinite alternate;
            }

            @keyframes av-glow {
              from { transform: scale(1); opacity: .6; }
              to { transform: scale(1.12); opacity: 1; }
            }

            .av-intro-content {
              position: absolute;
              inset: 0;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: flex-start;
              padding: clamp(24px, 7vw, 100px);
              pointer-events: none;
            }

            .av-intro-content > * {
              pointer-events: auto;
            }

            .av-intro-eyebrow {
              display: flex;
              align-items: center;
              gap: 10px;
              color: #8ceaff;
              font-size: 11px;
              font-weight: 800;
              letter-spacing: .34em;
              text-transform: uppercase;
              margin-bottom: 22px;
            }

            .av-intro-dot {
              width: 7px;
              height: 7px;
              border-radius: 50%;
              background: #00d9ff;
              box-shadow: 0 0 18px #00d9ff;
              animation: av-pulse 1.5s infinite;
            }

            @keyframes av-pulse {
              50% { opacity: .35; }
            }

            .av-intro-title {
              max-width: 850px;
              margin: 0;
              font-size: clamp(48px, 10vw, 118px);
              font-weight: 950;
              line-height: .88;
              letter-spacing: -.075em;
              text-transform: uppercase;
              text-shadow: 0 8px 40px rgba(0,0,0,.55);
            }

            .av-intro-title span {
              display: block;
              color: #69e8ff;
              text-shadow: 0 0 45px rgba(0,194,255,.35);
            }

            .av-intro-subtitle {
              margin-top: 25px;
              color: rgba(232,247,255,.76);
              font-size: clamp(12px, 1.6vw, 16px);
              letter-spacing: .16em;
              text-transform: uppercase;
            }

            .av-intro-controls {
              position: absolute;
              right: clamp(18px, 4vw, 55px);
              bottom: clamp(25px, 5vh, 55px);
              display: flex;
              align-items: center;
              gap: 12px;
              z-index: 5;
            }

            .av-intro-button {
              display: inline-flex;
              align-items: center;
              justify-content: center;
              gap: 10px;
              min-height: 46px;
              padding: 0 19px;
              border: 1px solid rgba(137,224,255,.3);
              border-radius: 999px;
              color: #fff;
              background: rgba(5,18,35,.68);
              backdrop-filter: blur(16px);
              font-size: 12px;
              font-weight: 800;
              letter-spacing: .08em;
              text-transform: uppercase;
              cursor: pointer;
              transition: .25s ease;
            }

            .av-intro-button:hover {
              border-color: #62e6ff;
              background: rgba(0,145,210,.25);
              transform: translateY(-2px);
            }

            .av-intro-button.primary {
              color: #04101a;
              border-color: #7cecff;
              background: #7cecff;
              box-shadow: 0 0 30px rgba(0,200,255,.2);
            }

            .av-intro-button.primary:hover {
              background: #fff;
              border-color: #fff;
            }

            .av-intro-progress {
              position: absolute;
              left: 0;
              right: 0;
              bottom: 0;
              height: 3px;
              background: rgba(255,255,255,.1);
              z-index: 6;
            }

            .av-intro-progress-fill {
              height: 100%;
              width: 0%;
              background: linear-gradient(90deg, #0077ff, #5eeeff);
              box-shadow: 0 0 18px #00bfff;
              transition: width .2s linear;
            }

            .av-intro-loading {
              position: absolute;
              inset: 0;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
              gap: 18px;
              background:
                radial-gradient(ellipse at center, rgba(0,102,180,.28), transparent 60%),
                #020611;
              z-index: -1;
            }

            .av-intro-loading-mark {
              font-size: clamp(40px, 8vw, 90px);
              font-weight: 950;
              letter-spacing: -.08em;
              color: #a2efff;
              text-shadow: 0 0 40px rgba(0,195,255,.5);
            }

            .av-intro-loading-text {
              color: rgba(210,245,255,.65);
              font-size: 10px;
              font-weight: 800;
              letter-spacing: .35em;
              text-transform: uppercase;
            }

            .av-intro-spinner {
              width: 26px;
              height: 26px;
              border: 2px solid rgba(100,220,255,.2);
              border-top-color: #6beaff;
              border-radius: 50%;
              animation: av-spin .8s linear infinite;
            }

            @keyframes av-spin {
              to { transform: rotate(360deg); }
            }

            .av-intro-sound-notice {
              position: absolute;
              left: clamp(18px, 4vw, 55px);
              bottom: clamp(25px, 5vh, 55px);
              max-width: min(390px, 65vw);
              color: rgba(224,245,255,.65);
              font-size: 11px;
              line-height: 1.6;
              z-index: 5;
            }

            @media (max-width: 640px) {
              .av-intro-video {
                object-position: 60% center;
              }

              .av-intro-overlay {
                background:
                  linear-gradient(0deg, rgba(2,6,17,.92) 0%, rgba(2,6,17,.3) 55%, rgba(2,6,17,.4) 100%),
                  linear-gradient(90deg, rgba(2,6,17,.3), transparent);
              }

              .av-intro-content {
                justify-content: flex-end;
                padding: 28px 22px 145px;
              }

              .av-intro-eyebrow {
                font-size: 9px;
                letter-spacing: .22em;
                margin-bottom: 15px;
              }

              .av-intro-title {
                font-size: clamp(45px, 14vw, 76px);
              }

              .av-intro-subtitle {
                max-width: 260px;
                font-size: 10px;
                line-height: 1.7;
                letter-spacing: .1em;
              }

              .av-intro-controls {
                left: 20px;
                right: 20px;
                bottom: 32px;
                justify-content: flex-end;
                gap: 8px;
              }

              .av-intro-button {
                min-height: 43px;
                padding: 0 13px;
                font-size: 10px;
              }

              .av-intro-sound-notice {
                left: 22px;
                right: 22px;
                bottom: 88px;
                max-width: unset;
                font-size: 10px;
              }
            }

            @media (prefers-reduced-motion: reduce) {
              .av-intro-glow,
              .av-intro-dot,
              .av-intro-spinner {
                animation: none;
              }

              .av-intro-video,
              .av-intro-button {
                transition: none;
              }
            }
          `}</style>

          <div className="av-intro-loading">
            <div className="av-intro-loading-mark">AV</div>
            <div className="av-intro-spinner" />
            <div className="av-intro-loading-text">
              Preparing your anime universe
            </div>
          </div>

          <video
            ref={videoRef}
            className={`av-intro-video ${videoReady ? 'ready' : ''}`}
            src={INTRO_VIDEO}
            autoPlay
            playsInline
            preload="auto"
            muted={muted}
            onLoadedData={handleLoadedData}
            onTimeUpdate={handleTimeUpdate}
            onEnded={handleVideoEnded}
            onError={handleVideoError}
          />

          <div className="av-intro-overlay" />
          <div className="av-intro-glow" />

          <motion.div
            className="av-intro-content"
            initial={{ opacity: 0, y: 25 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.3 }}
          >
            <div className="av-intro-eyebrow">
              <span className="av-intro-dot" />
              Your anime universe
            </div>

            <h1 className="av-intro-title">
              Anime
              <span>Vault</span>
            </h1>

            <p className="av-intro-subtitle">
              Enter a world beyond imagination
            </p>
          </motion.div>

          {videoLoading && !videoFailed && (
            <div className="av-intro-sound-notice">
              Loading cinematic intro...
            </div>
          )}

          {videoFailed && (
            <div className="av-intro-sound-notice">
              Intro video couldn't load. You can still enter Anime Vault.
            </div>
          )}

          {soundBlocked && !muted && (
            <div className="av-intro-sound-notice">
              Your browser may require a tap before playing audio.
              Select Play Intro to start with sound.
            </div>
          )}

          <div className="av-intro-controls">
            {soundBlocked && (
              <button
                className="av-intro-button"
                onClick={startVideo}
                type="button"
              >
                <Play size={15} />
                Play Intro
              </button>
            )}

            <button
              className="av-intro-button"
              onClick={toggleMute}
              type="button"
              aria-label={muted ? 'Enable sound' : 'Mute sound'}
            >
              {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
              {muted ? 'Muted' : 'Sound On'}
            </button>

            <button
              className="av-intro-button primary"
              onClick={finishIntro}
              type="button"
            >
              Skip Intro
              <SkipForward size={16} />
            </button>
          </div>

          <div className="av-intro-progress">
            <div
              className="av-intro-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
