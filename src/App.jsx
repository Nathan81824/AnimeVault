
import { useCallback, useEffect, useState } from 'react'
import {
  Routes,
  Route,
  useLocation,
} from 'react-router-dom'
import Lenis from 'lenis'

import 'lenis/dist/lenis.css'

import Intro from './components/Intro'
import VaultAIWidget from './components/anime/VaultAIWidget'
import SeasonalClock from './components/Seasonal/SeasonalClock'

import Navbar from './components/layout/Navbar'
import Sidebar from './components/layout/Sidebar'
import MobileNav from './components/layout/MobileNav'
import Footer from './components/layout/Footer'

import Home from './pages/Home'
import Explore from './pages/Explore'
import Watch from './pages/Watch'
import Shorts from './pages/Shorts'
import Upload from './pages/Upload'
import AnimeDetails from './pages/AnimeDetails'
import Search from './pages/Search'
import MyVault from './pages/MyVault'
import Channels from './pages/Channels'
import Profile from './pages/Profile'
import Channel from './pages/Channel'
import AuthPage from './pages/AuthPage'
import Settings from './pages/Settings'
import NotFound from './pages/NotFound'
import VaultAI from './pages/VaultAI'
import Notifications from './pages/Notifications'

import MangaExplore from './pages/MangaExplore'
import MangaDetails from './pages/MangaDetails'
import MangaRead from './pages/MangaRead'
import MyManga from './pages/MyManga'

import Studio from './pages/Studio'

import { useAuthStore } from './features/auth/authStore'
import seasonalThemeManager from './features/seasonal/services/seasonalThemeManager'

function SmoothScroll() {
  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
      smoothTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1,
      lerp: 0.1,
    })

    let animationFrameId

    function raf(time) {
      lenis.raf(time)
      animationFrameId = requestAnimationFrame(raf)
    }

    animationFrameId = requestAnimationFrame(raf)

    return () => {
      cancelAnimationFrame(animationFrameId)
      lenis.destroy()
    }
  }, [])

  return null
}

function ScrollToTop() {
  const { pathname } = useLocation()

  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant',
    })
  }, [pathname])

  return null
}

function SeasonalThemeInitializer() {
  useEffect(() => {
    let mounted = true
    let intervalId = null
    let updateInProgress = false

    async function initializeSeasonalTheme() {
      try {
        const result = await seasonalThemeManager.initialize()

        if (!mounted) return

        if (result?.success) {
          console.info(
            '[Seasonal Theme] Active:',
            result.theme?.name,
          )
        } else {
          console.warn(
            '[Seasonal Theme] Initialization failed:',
            result?.error,
          )
        }
      } catch (error) {
        if (!mounted) return

        console.error(
          '[Seasonal Theme] Initialization error:',
          error,
        )
      }
    }

    async function updateSeasonalTheme() {
      if (!mounted || updateInProgress) return

      updateInProgress = true

      try {
        const result =
          await seasonalThemeManager.applyAutomaticTheme()

        if (!mounted) return

        if (result?.success) {
          console.info(
            '[Seasonal Theme] Updated:',
            result.theme?.name,
          )
        } else if (result?.error) {
          console.warn(
            '[Seasonal Theme] Update skipped:',
            result.error,
          )
        }
      } catch (error) {
        if (!mounted) return

        console.error(
          '[Seasonal Theme] Automatic update failed:',
          error,
        )
      } finally {
        updateInProgress = false
      }
    }

    initializeSeasonalTheme()

    intervalId = window.setInterval(
      updateSeasonalTheme,
      60 * 60 * 1000,
    )

    return () => {
      mounted = false

      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [])

  return null
}

function LoadingScreen() {
  return (
    <div className="fixed inset-0 z-[9999] flex min-h-screen items-center justify-center bg-[#080808]">
      <div className="flex flex-col items-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-orange-500/30 bg-orange-500/10 text-xl font-black text-orange-400 shadow-[0_0_35px_rgba(249,115,22,0.2)]">
          AV
        </div>

        <div className="mt-6 h-8 w-8 animate-spin rounded-full border-2 border-orange-500/20 border-t-orange-400" />

        <p className="mt-5 text-xs font-bold tracking-[4px] text-orange-300">
          LOADING ANIME VAULT
        </p>
      </div>
    </div>
  )
}

function AppLayout() {
  const location = useLocation()

  const isAuthRoute =
    location.pathname === '/login' ||
    location.pathname === '/signup'

  const isSeasonalClockRoute =
    location.pathname === '/system/seasonal-clock'

  if (isSeasonalClockRoute) {
    return <SeasonalClock />
  }

  if (isAuthRoute) {
    return (
      <div className="relative min-h-screen seasonal-text">
        <div className="relative z-10">
          <AuthPage />
          <VaultAIWidget />
        </div>
      </div>
    )
  }

  return (
    <div className="relative min-h-screen seasonal-text">
      <div className="relative z-10">
        <Navbar />

        <div className="flex">
          <Sidebar />

          <main className="min-h-screen min-w-0 flex-1">
            <Routes>
              <Route path="/" element={<Home />} />

              <Route path="/explore" element={<Explore />} />

              <Route path="/watch/:id" element={<Watch />} />

              <Route path="/shorts" element={<Shorts />} />
              <Route path="/shorts/:shortId" element={<Shorts />} />

              <Route path="/upload" element={<Upload />} />

              <Route path="/anime/:id" element={<AnimeDetails />} />

              <Route path="/search" element={<Search />} />

              <Route path="/my-vault" element={<MyVault />} />

              <Route path="/channels" element={<Channels />} />

              <Route
                path="/channel/:userId"
                element={<Channel />}
              />

              <Route path="/profile" element={<Profile />} />

              <Route
                path="/profile/:userId"
                element={<Profile />}
              />

              <Route
                path="/notifications"
                element={<Notifications />}
              />

              <Route path="/settings" element={<Settings />} />

              <Route path="/vault-ai" element={<VaultAI />} />

              <Route path="/admin" element={<Home />} />

              {/* Creator Studio */}
              <Route path="/studio" element={<Studio />} />

              {/* Manga */}
              <Route path="/manga" element={<MangaExplore />} />

              <Route path="/manga/:id" element={<MangaDetails />} />

              <Route
                path="/manga/:id/read/:chapter"
                element={<MangaRead />}
              />

              <Route path="/my-manga" element={<MyManga />} />

              <Route path="*" element={<NotFound />} />
            </Routes>

            <Footer />
          </main>
        </div>

        <MobileNav />
        <VaultAIWidget />
      </div>
    </div>
  )
}

export default function App() {
  const [introCompleted, setIntroCompleted] = useState(false)

  const initialized = useAuthStore(
    (state) => state.initialized,
  )

  const listenToAuthChanges = useAuthStore(
    (state) => state.listenToAuthChanges,
  )

  const initializeAuth = useAuthStore(
    (state) => state.initializeAuth,
  )

  const location = useLocation()

  const isSeasonalClockRoute =
    location.pathname === '/system/seasonal-clock'

  useEffect(() => {
    listenToAuthChanges()
    initializeAuth()
  }, [listenToAuthChanges, initializeAuth])

  const handleIntroEnter = useCallback(() => {
    setIntroCompleted(true)
  }, [])

  if (!initialized) {
    return <LoadingScreen />
  }

  const shouldShowIntro =
    !introCompleted &&
    !isSeasonalClockRoute

  return (
    <>
      <SeasonalThemeInitializer />
      <SmoothScroll />
      <ScrollToTop />

      <AppLayout />

      {shouldShowIntro && (
        <div className="fixed inset-0 z-[10000]">
          <Intro
            onEnter={handleIntroEnter}
            autoEnter
          />
        </div>
      )}
    </>
  )
}
