
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Eye,
  EyeOff,
  Film,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Sparkles,
  UserRound,
  CheckCircle2,
  LogIn,
  UserPlus,
} from 'lucide-react'

import { useAuthStore } from '../features/auth/authStore'

const INTRO_IMAGE = `${import.meta.env.BASE_URL}intro.png`

export default function AuthPage() {
  const navigate = useNavigate()

  const {
    signUp,
    signIn,
    isSubmitting,
    isAuthenticated,
    error,
    successMessage,
    clearError,
    clearMessages,
  } = useAuthStore()

  const [mode, setMode] = useState('signup')
  const [profileName, setProfileName] = useState('')
  const [favoriteAnime, setFavoriteAnime] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formMessage, setFormMessage] = useState('')
  const [messageType, setMessageType] = useState('error')

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, navigate])

  useEffect(() => {
    setFormMessage('')
    clearError?.()
    clearMessages?.()
  }, [mode, clearError, clearMessages])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setFormMessage('')
    setMessageType('error')
    clearError?.()
    clearMessages?.()
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setFormMessage('')
    setMessageType('error')
    clearError?.()
    clearMessages?.()

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail || !password) {
      setFormMessage('Please enter your email and password.')
      return
    }

    if (mode === 'signup') {
      if (!profileName.trim()) {
        setFormMessage('Please enter your display name.')
        return
      }

      if (password.length < 6) {
        setFormMessage('Your password must contain at least 6 characters.')
        return
      }

      if (password !== confirmPassword) {
        setFormMessage('Your passwords do not match.')
        return
      }

      try {
        const result = await signUp({
          username: profileName.trim(),
          email: cleanEmail,
          password,
          favoriteAnime: favoriteAnime.trim(),
        })

        if (result?.success) {
          setMessageType('success')
          setFormMessage(
            result.successMessage ||
              result.message ||
              'Your account has been created successfully.'
          )

          if (result.session || isAuthenticated) {
            navigate('/', { replace: true })
          } else {
            setMode('login')
            setPassword('')
            setConfirmPassword('')
          }

          return
        }

        const signupError =
          result?.error ||
          error ||
          'We could not create your account. Please try again.'

        const normalizedError = String(signupError).toLowerCase()

        const duplicateEmail =
          normalizedError.includes('already registered') ||
          normalizedError.includes('already exists') ||
          normalizedError.includes('already been registered') ||
          normalizedError.includes('user already') ||
          normalizedError.includes('email address is already') ||
          normalizedError.includes('may already be registered')

        if (duplicateEmail) {
          setFormMessage(
            'You already have an account with this email. Please log in instead.'
          )
          return
        }

        setFormMessage(signupError)
      } catch (err) {
        const message = err?.message || 'Something went wrong.'
        const normalizedError = message.toLowerCase()

        if (
          normalizedError.includes('already registered') ||
          normalizedError.includes('already exists') ||
          normalizedError.includes('user already')
        ) {
          setFormMessage(
            'You already have an account with this email. Please log in instead.'
          )
        } else {
          setFormMessage(message)
        }
      }

      return
    }

    try {
      const result = await signIn({
        email: cleanEmail,
        password,
      })

      if (result?.success) {
        navigate('/', { replace: true })
        return
      }

      setFormMessage(
        result?.error ||
          error ||
          'Login failed. Please check your email and password.'
      )
    } catch (err) {
      setFormMessage(
        err?.message || 'Unable to log in. Please try again.'
      )
    }
  }

  const displayMessage = formMessage || error || successMessage
  const isSuccess = messageType === 'success' && Boolean(formMessage)

  return (
    <main className="auth-shell relative h-[100dvh] max-h-[100dvh] min-h-0 w-full overflow-hidden bg-[#080604] text-white">
      <style>{`
        .auth-shell {
          --av-orange: #ff6a00;
          --av-orange-light: #ff963d;
        }

        .auth-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(255,106,0,.35) transparent;
        }

        .auth-scroll::-webkit-scrollbar {
          width: 5px;
        }

        .auth-scroll::-webkit-scrollbar-thumb {
          background: rgba(255,106,0,.35);
          border-radius: 20px;
        }

        .auth-input {
          width: 100%;
          min-width: 0;
          border: 1px solid rgba(255,255,255,.09);
          background: rgba(255,255,255,.035);
          border-radius: 12px;
          padding: 13px 44px;
          color: white;
          outline: none;
          font-size: 14px;
          transition: border-color .2s, background .2s, box-shadow .2s;
        }

        .auth-input::placeholder {
          color: #716b65;
        }

        .auth-input:focus {
          border-color: rgba(255,106,0,.75);
          background: rgba(255,106,0,.045);
          box-shadow: 0 0 0 3px rgba(255,106,0,.09);
        }

        .auth-action {
          transition: transform .2s, background .2s, border-color .2s;
        }

        .auth-action:hover:not(:disabled) {
          transform: translateY(-1px);
        }

        @keyframes authFadeIn {
          from {
            opacity: 0;
            transform: translateY(12px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .auth-appear {
          animation: authFadeIn .35s ease-out both;
        }

        @media (max-height: 760px) and (min-width: 768px) {
          .auth-card {
            min-height: 0;
          }

          .auth-form-panel {
            padding-top: 22px;
            padding-bottom: 22px;
          }

          .auth-heading {
            margin-bottom: 18px;
          }

          .auth-heading h2 {
            font-size: 30px;
          }

          .auth-field {
            margin-bottom: 12px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .auth-shell *,
          .auth-shell *::before,
          .auth-shell *::after {
            animation-duration: .01ms !important;
            transition-duration: .01ms !important;
          }
        }
      `}</style>

      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-40 h-[400px] w-[400px] rounded-full bg-orange-500/[0.09] blur-[130px]" />
        <div className="absolute -bottom-40 -right-40 h-[420px] w-[420px] rounded-full bg-orange-600/[0.07] blur-[130px]" />
      </div>

      <button
        type="button"
        onClick={() => navigate('/', { replace: true })}
        className="auth-action absolute right-4 top-4 z-30 rounded-full border border-white/10 bg-black/50 px-4 py-2 text-xs font-semibold text-gray-300 backdrop-blur-xl hover:border-orange-400/50 hover:text-orange-300 sm:right-6 sm:top-5"
      >
        Skip for now
      </button>

      <div className="relative z-10 flex h-full min-h-0 w-full items-center justify-center p-2 sm:p-4">
        <div className="auth-card grid h-full min-h-0 w-full max-w-6xl overflow-hidden rounded-2xl border border-white/[0.08] bg-[#100c09]/95 shadow-[0_25px_100px_rgba(0,0,0,.65)] sm:rounded-[26px] md:grid-cols-2">

          {/* LEFT CINEMATIC IMAGE */}
          <section className="relative hidden min-h-0 flex-col justify-between overflow-hidden border-r border-white/[0.07] bg-[#080604] p-8 md:flex lg:p-11">
            <img
              src={INTRO_IMAGE}
              alt="Anime Vault cinematic artwork"
              className="absolute inset-0 h-full w-full object-cover object-center"
              onError={(event) => {
                event.currentTarget.style.display = 'none'
              }}
            />

            <div className="absolute inset-0 bg-gradient-to-t from-[#080604]/95 via-[#080604]/45 to-[#080604]/25" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#080604]/65 via-transparent to-[#080604]/10" />
            <div className="absolute inset-0 bg-orange-500/[0.06] mix-blend-screen" />

            <div className="pointer-events-none absolute -bottom-24 -left-24 h-80 w-80 rounded-full bg-orange-500/15 blur-[90px]" />

            <Link
              to="/"
              className="relative z-10 flex w-fit items-center gap-3"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-orange-300/20 bg-orange-500 text-black shadow-lg shadow-orange-500/20">
                <Film size={22} />
              </div>

              <span className="text-xl font-black tracking-tight">
                Anime<span className="text-orange-400">Vault</span>
              </span>
            </Link>

            <div className="relative z-10 my-6 max-w-lg">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-orange-400/20 bg-orange-500/10 text-orange-300 backdrop-blur-xl">
                <Sparkles size={28} />
              </div>

              <p className="mb-3 text-[10px] font-bold uppercase tracking-[0.3em] text-orange-400">
                Your anime universe
              </p>

              <h1 className="text-4xl font-black leading-[1.08] tracking-tight lg:text-5xl">
                Every story has a place.
                <span className="mt-2 block text-orange-400">
                  Find yours.
                </span>
              </h1>

              <p className="mt-5 max-w-sm text-sm leading-6 text-gray-300/80">
                Discover anime, explore new worlds, watch Shorts and build
                your own personal anime collection.
              </p>

              <div className="mt-7 flex items-center gap-3">
                <div className="flex -space-x-2">
                  <span className="h-7 w-7 rounded-full border-2 border-[#100c09] bg-orange-300" />
                  <span className="h-7 w-7 rounded-full border-2 border-[#100c09] bg-orange-500" />
                  <span className="h-7 w-7 rounded-full border-2 border-[#100c09] bg-amber-600" />
                </div>

                <span className="text-xs text-gray-300/75">
                  Your next favourite anime awaits.
                </span>
              </div>
            </div>

            <p className="relative z-10 text-[11px] text-white/50">
              Made for anime fans, by anime fans.
            </p>
          </section>

          {/* RIGHT AUTH PANEL */}
          <section className="auth-form-panel auth-scroll flex min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain p-5 sm:p-8 lg:p-10">
            <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
              <div className="mb-5 flex items-center gap-3 md:hidden">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500 text-black">
                  <Film size={20} />
                </div>

                <span className="text-lg font-black">
                  Anime<span className="text-orange-400">Vault</span>
                </span>
              </div>

              <div key={mode} className="auth-appear">
                <div className="auth-heading mb-5">
                  <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-orange-400/20 bg-orange-500/[0.08] px-3 py-1.5 text-[10px] font-bold tracking-wide text-orange-300">
                    {mode === 'signup' ? (
                      <>
                        <UserPlus size={13} />
                        JOIN ANIMEVAULT
                      </>
                    ) : (
                      <>
                        <LogIn size={13} />
                        WELCOME BACK
                      </>
                    )}
                  </div>

                  <h2 className="text-3xl font-black tracking-tight sm:text-4xl">
                    {mode === 'signup' ? 'Create account' : 'Welcome back'}
                  </h2>

                  <p className="mt-2 text-sm leading-5 text-gray-400">
                    {mode === 'signup'
                      ? 'Create your account and enter your anime universe.'
                      : 'Log in to continue your AnimeVault journey.'}
                  </p>
                </div>

                <div className="mb-5 rounded-xl border border-orange-400/15 bg-orange-500/[0.045] p-3.5">
                  <div className="flex gap-3">
                    <Sparkles size={17} className="mt-0.5 shrink-0 text-orange-400" />

                    <div>
                      <p className="text-xs font-bold text-orange-300">
                        {mode === 'signup'
                          ? 'Welcome to your new universe'
                          : 'Your anime universe is waiting'}
                      </p>

                      <p className="mt-1 text-xs leading-5 text-gray-400">
                        {mode === 'signup'
                          ? 'Create your account below to get started.'
                          : 'Enter your account details to continue.'}
                      </p>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === 'signup' && (
                    <>
                      <div className="auth-field">
                        <label className="mb-1.5 block text-xs font-semibold text-gray-300">
                          Display name
                        </label>

                        <div className="relative">
                          <UserRound
                            size={16}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                          />

                          <input
                            type="text"
                            value={profileName}
                            onChange={(e) => setProfileName(e.target.value)}
                            placeholder="What should we call you?"
                            autoComplete="nickname"
                            required
                            className="auth-input"
                          />
                        </div>
                      </div>

                      <div className="auth-field">
                        <label className="mb-1.5 block text-xs font-semibold text-gray-300">
                          Favourite anime
                          <span className="ml-2 font-normal text-gray-600">
                            Optional
                          </span>
                        </label>

                        <div className="relative">
                          <Film
                            size={16}
                            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                          />

                          <input
                            type="text"
                            value={favoriteAnime}
                            onChange={(e) => setFavoriteAnime(e.target.value)}
                            placeholder="e.g. Naruto"
                            className="auth-input"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="auth-field">
                    <label className="mb-1.5 block text-xs font-semibold text-gray-300">
                      Email address
                    </label>

                    <div className="relative">
                      <Mail
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                      />

                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        required
                        className="auth-input"
                      />
                    </div>
                  </div>

                  <div className="auth-field">
                    <label className="mb-1.5 block text-xs font-semibold text-gray-300">
                      Password
                    </label>

                    <div className="relative">
                      <LockKeyhole
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                      />

                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter your password"
                        autoComplete={
                          mode === 'signup'
                            ? 'new-password'
                            : 'current-password'
                        }
                        required
                        className="auth-input"
                      />

                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-orange-400"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? (
                          <EyeOff size={16} />
                        ) : (
                          <Eye size={16} />
                        )}
                      </button>
                    </div>
                  </div>

                  {mode === 'signup' && (
                    <div className="auth-field">
                      <label className="mb-1.5 block text-xs font-semibold text-gray-300">
                        Confirm password
                      </label>

                      <div className="relative">
                        <LockKeyhole
                          size={16}
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                        />

                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Enter your password again"
                          autoComplete="new-password"
                          required
                          className="auth-input"
                        />

                        <button
                          type="button"
                          onClick={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                          className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-orange-400"
                          aria-label={
                            showConfirmPassword
                              ? 'Hide password'
                              : 'Show password'
                          }
                        >
                          {showConfirmPassword ? (
                            <EyeOff size={16} />
                          ) : (
                            <Eye size={16} />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {displayMessage && (
                    <div
                      className={`flex items-start gap-2 rounded-xl border p-3 text-xs leading-5 ${
                        isSuccess
                          ? 'border-green-500/20 bg-green-500/[0.08] text-green-300'
                          : 'border-red-500/20 bg-red-500/[0.08] text-red-300'
                      }`}
                    >
                      {isSuccess && (
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
                      )}

                      <div className="min-w-0 flex-1">
                        {displayMessage}

                        {!isSuccess &&
                          mode === 'signup' &&
                          displayMessage.toLowerCase().includes('already') && (
                            <button
                              type="button"
                              onClick={() => switchMode('login')}
                              className="mt-1 block font-bold text-orange-300 underline underline-offset-4"
                            >
                              Go to login
                            </button>
                          )}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="auth-action group flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-orange-400 py-3.5 text-sm font-black text-black shadow-lg shadow-orange-500/15 hover:from-orange-400 hover:to-amber-300 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isSubmitting ? (
                      <>
                        <LoaderCircle size={18} className="animate-spin" />
                        Please wait...
                      </>
                    ) : (
                      <>
                        {mode === 'signup'
                          ? 'Create my account'
                          : 'Log in'}

                        <ArrowRight
                          size={17}
                          className="transition-transform group-hover:translate-x-1"
                        />
                      </>
                    )}
                  </button>
                </form>

                <div className="mt-5 text-center">
                  <p className="text-xs text-gray-500 sm:text-sm">
                    {mode === 'signup'
                      ? 'Already have an account?'
                      : 'New to AnimeVault?'}

                    <button
                      type="button"
                      onClick={() =>
                        switchMode(mode === 'signup' ? 'login' : 'signup')
                      }
                      className="ml-2 font-bold text-orange-400 hover:text-orange-300"
                    >
                      {mode === 'signup' ? 'Log in' : 'Create account'}
                    </button>
                  </p>
                </div>

                <p className="mt-5 text-center text-[10px] leading-4 text-gray-600">
                  Keep your account details secure and enjoy your anime universe.
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
