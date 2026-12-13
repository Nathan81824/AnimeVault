import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Film,
  LoaderCircle,
  LockKeyhole,
  LogIn,
  Mail,
  Play,
  Sparkles,
  UserPlus,
  UserRound,
  Bookmark,
  Clapperboard,
  AlertCircle,
} from 'lucide-react'

import { useAuthStore } from '../features/auth/authStore'

const INTRO_IMAGE = `${import.meta.env.BASE_URL}intro.png`
const MIN_PASSWORD_LENGTH = 6

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const DUPLICATE_EMAIL_HINTS = [
  'already registered',
  'already exists',
  'already been registered',
  'user already',
  'email address is already',
  'may already be registered',
]

const FEATURES = [
  { icon: Clapperboard, text: 'Discover anime and explore new worlds' },
  { icon: Play, text: 'Watch and share Shorts from creators' },
  { icon: Bookmark, text: 'Build your own personal vault' },
]

const isDuplicateEmail = (message) => {
  const text = String(message || '').toLowerCase()
  return DUPLICATE_EMAIL_HINTS.some((hint) => text.includes(hint))
}

// Client-side hint only; the real rule is MIN_PASSWORD_LENGTH.
const getPasswordStrength = (value) => {
  if (!value) return { score: 0, label: '' }

  let score = 0
  if (value.length >= MIN_PASSWORD_LENGTH) score += 1
  if (value.length >= 10) score += 1
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score += 1
  if (/\d/.test(value) && /[^A-Za-z0-9]/.test(value)) score += 1

  const labels = ['Too short', 'Weak', 'Okay', 'Good', 'Strong']
  return { score, label: value.length < MIN_PASSWORD_LENGTH ? labels[0] : labels[Math.max(score, 1)] }
}

/* ------------------------------------------------------------------ */
/* Password field                                                      */
/* ------------------------------------------------------------------ */

function PasswordField({ id, label, value, onChange, placeholder, autoComplete, describedBy, invalid }) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="au-field">
      <label className="au-label" htmlFor={id}>
        {label}
      </label>

      <div className="au-input-wrap">
        <LockKeyhole size={16} className="au-input-icon" aria-hidden="true" />

        <input
          id={id}
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          aria-invalid={invalid || undefined}
          required
          className="au-input au-input-padded"
        />

        <button
          type="button"
          className="au-eye"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AuthPage() {
  const navigate = useNavigate()
  const uid = useId()

  const signUp = useAuthStore((state) => state.signUp)
  const signIn = useAuthStore((state) => state.signIn)
  const isSubmitting = useAuthStore((state) => state.isSubmitting)
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated)
  const storeError = useAuthStore((state) => state.error)
  const successMessage = useAuthStore((state) => state.successMessage)
  const clearError = useAuthStore((state) => state.clearError)
  const clearMessages = useAuthStore((state) => state.clearMessages)

  const emailRef = useRef(null)
  const nameRef = useRef(null)
  const mountedRef = useRef(true)

  const [mode, setMode] = useState('signup')
  const [profileName, setProfileName] = useState('')
  const [favoriteAnime, setFavoriteAnime] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [feedback, setFeedback] = useState({ type: '', text: '' })
  const [imageFailed, setImageFailed] = useState(false)

  const isSignup = mode === 'signup'
  const ids = {
    name: `${uid}-name`,
    anime: `${uid}-anime`,
    email: `${uid}-email`,
    password: `${uid}-password`,
    confirm: `${uid}-confirm`,
    message: `${uid}-message`,
    strength: `${uid}-strength`,
  }

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    if (isAuthenticated) navigate('/', { replace: true })
  }, [isAuthenticated, navigate])

  const resetFeedback = useCallback(() => {
    setFeedback({ type: '', text: '' })
    clearError?.()
    clearMessages?.()
  }, [clearError, clearMessages])

  const switchMode = (nextMode) => {
    if (nextMode === mode) return

    setMode(nextMode)
    setPassword('')
    setConfirmPassword('')
    resetFeedback()
  }

  const showError = (text) => setFeedback({ type: 'error', text })

  const strength = useMemo(() => getPasswordStrength(password), [password])
  const passwordsMismatch = isSignup && confirmPassword.length > 0 && password !== confirmPassword

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (isSubmitting) return

    resetFeedback()

    const cleanEmail = email.trim().toLowerCase()

    if (!cleanEmail || !password) {
      showError('Please enter your email and password.')
      emailRef.current?.focus()
      return
    }

    if (!EMAIL_PATTERN.test(cleanEmail)) {
      showError('Please enter a valid email address.')
      emailRef.current?.focus()
      return
    }

    if (isSignup) {
      if (!profileName.trim()) {
        showError('Please enter your display name.')
        nameRef.current?.focus()
        return
      }

      if (password.length < MIN_PASSWORD_LENGTH) {
        showError(`Your password must contain at least ${MIN_PASSWORD_LENGTH} characters.`)
        return
      }

      if (password !== confirmPassword) {
        showError('Your passwords do not match.')
        return
      }

      try {
        const result = await signUp({
          username: profileName.trim(),
          email: cleanEmail,
          password,
          favoriteAnime: favoriteAnime.trim(),
        })

        if (!mountedRef.current) return

        if (result?.success) {
          if (result.session) {
            navigate('/', { replace: true })
            return
          }

          // Email confirmation flow: move to login and keep the success message visible.
          setMode('login')
          setPassword('')
          setConfirmPassword('')
          setFeedback({
            type: 'success',
            text:
              result.successMessage ||
              result.message ||
              'Your account has been created. You can now log in.',
          })
          return
        }

        const signupError =
          result?.error || 'We could not create your account. Please try again.'

        showError(
          isDuplicateEmail(signupError)
            ? 'You already have an account with this email. Please log in instead.'
            : signupError,
        )
      } catch (err) {
        if (!mountedRef.current) return

        const message = err?.message || 'Something went wrong.'
        showError(
          isDuplicateEmail(message)
            ? 'You already have an account with this email. Please log in instead.'
            : message,
        )
      }

      return
    }

    try {
      const result = await signIn({ email: cleanEmail, password })

      if (!mountedRef.current) return

      if (result?.success) {
        navigate('/', { replace: true })
        return
      }

      showError(result?.error || 'Login failed. Please check your email and password.')
    } catch (err) {
      if (!mountedRef.current) return
      showError(err?.message || 'Unable to log in. Please try again.')
    }
  }

  const message = feedback.text || storeError || successMessage || ''
  const messageType = feedback.text ? feedback.type : storeError ? 'error' : successMessage ? 'success' : ''
  const isSuccess = messageType === 'success'
  const showLoginHint =
    !isSuccess &&
    isSignup &&
    (isDuplicateEmail(message) || message.toLowerCase().includes('log in instead'))

  return (
    <main className="au-page">
      <div className="au-glow au-glow-a" aria-hidden="true" />
      <div className="au-glow au-glow-b" aria-hidden="true" />

      <button type="button" className="au-skip" onClick={() => navigate('/', { replace: true })}>
        Skip for now
      </button>

      <div className="au-shell">
        <div className="au-card">
          {/* Cinematic panel */}
          <section className="au-hero" aria-label="Anime Vault">
            {!imageFailed && (
              <img
                src={INTRO_IMAGE}
                alt=""
                className="au-hero-img"
                onError={() => setImageFailed(true)}
              />
            )}
            <div className="au-hero-shade" aria-hidden="true" />

            <Link to="/" className="au-logo">
              <span className="au-logo-mark">
                <Film size={22} aria-hidden="true" />
              </span>
              <span className="au-logo-text">
                Anime<span>Vault</span>
              </span>
            </Link>

            <div className="au-hero-copy">
              <p className="au-eyebrow">
                <Sparkles size={14} aria-hidden="true" />
                Your anime universe
              </p>

              <h1>
                Every story has a place.
                <span>Find yours.</span>
              </h1>

              <ul className="au-features">
                {FEATURES.map(({ icon: Icon, text }) => (
                  <li key={text}>
                    <span>
                      <Icon size={16} aria-hidden="true" />
                    </span>
                    {text}
                  </li>
                ))}
              </ul>
            </div>

            <p className="au-hero-foot">Made for anime fans, by anime fans.</p>
          </section>

          {/* Form panel */}
          <section className="au-panel">
            <div className="au-panel-inner">
              <Link to="/" className="au-logo au-logo-mobile">
                <span className="au-logo-mark">
                  <Film size={20} aria-hidden="true" />
                </span>
                <span className="au-logo-text">
                  Anime<span>Vault</span>
                </span>
              </Link>

              <div className="au-tabs" role="tablist" aria-label="Account">
                <button
                  type="button"
                  role="tab"
                  id={`${uid}-tab-signup`}
                  aria-selected={isSignup}
                  aria-controls={`${uid}-form`}
                  className={isSignup ? 'is-active' : ''}
                  onClick={() => switchMode('signup')}
                >
                  <UserPlus size={15} aria-hidden="true" />
                  Sign up
                </button>
                <button
                  type="button"
                  role="tab"
                  id={`${uid}-tab-login`}
                  aria-selected={!isSignup}
                  aria-controls={`${uid}-form`}
                  className={!isSignup ? 'is-active' : ''}
                  onClick={() => switchMode('login')}
                >
                  <LogIn size={15} aria-hidden="true" />
                  Log in
                </button>
              </div>

              <div key={mode} className="au-appear">
                <header className="au-heading">
                  <h2>{isSignup ? 'Create your account' : 'Welcome back'}</h2>
                  <p>
                    {isSignup
                      ? 'Join Anime Vault and start building your collection.'
                      : 'Log in to continue your Anime Vault journey.'}
                  </p>
                </header>

                <form
                  id={`${uid}-form`}
                  role="tabpanel"
                  aria-labelledby={`${uid}-tab-${mode}`}
                  onSubmit={handleSubmit}
                  noValidate
                  className="au-form"
                >
                  {isSignup && (
                    <>
                      <div className="au-field">
                        <label className="au-label" htmlFor={ids.name}>
                          Display name
                        </label>
                        <div className="au-input-wrap">
                          <UserRound size={16} className="au-input-icon" aria-hidden="true" />
                          <input
                            ref={nameRef}
                            id={ids.name}
                            type="text"
                            value={profileName}
                            onChange={(event) => setProfileName(event.target.value)}
                            placeholder="What should we call you?"
                            autoComplete="nickname"
                            maxLength={40}
                            required
                            className="au-input"
                          />
                        </div>
                      </div>

                      <div className="au-field">
                        <label className="au-label" htmlFor={ids.anime}>
                          Favourite anime <span className="au-optional">Optional</span>
                        </label>
                        <div className="au-input-wrap">
                          <Film size={16} className="au-input-icon" aria-hidden="true" />
                          <input
                            id={ids.anime}
                            type="text"
                            value={favoriteAnime}
                            onChange={(event) => setFavoriteAnime(event.target.value)}
                            placeholder="e.g. Naruto"
                            maxLength={80}
                            className="au-input"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  <div className="au-field">
                    <label className="au-label" htmlFor={ids.email}>
                      Email address
                    </label>
                    <div className="au-input-wrap">
                      <Mail size={16} className="au-input-icon" aria-hidden="true" />
                      <input
                        ref={emailRef}
                        id={ids.email}
                        type="email"
                        inputMode="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        autoCapitalize="none"
                        spellCheck={false}
                        required
                        className="au-input"
                      />
                    </div>
                  </div>

                  <PasswordField
                    id={ids.password}
                    label="Password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    describedBy={isSignup ? ids.strength : undefined}
                  />

                  {isSignup && (
                    <div className="au-strength" id={ids.strength} aria-live="polite">
                      <div className="au-strength-bars" data-score={password ? strength.score : 0} aria-hidden="true">
                        <span />
                        <span />
                        <span />
                        <span />
                      </div>
                      <span className="au-strength-label">
                        {password ? strength.label : `At least ${MIN_PASSWORD_LENGTH} characters`}
                      </span>
                    </div>
                  )}

                  {isSignup && (
                    <>
                      <PasswordField
                        id={ids.confirm}
                        label="Confirm password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        placeholder="Enter your password again"
                        autoComplete="new-password"
                        invalid={passwordsMismatch}
                        describedBy={passwordsMismatch ? `${ids.confirm}-hint` : undefined}
                      />
                      {passwordsMismatch && (
                        <p className="au-hint" id={`${ids.confirm}-hint`}>
                          Passwords do not match yet.
                        </p>
                      )}
                    </>
                  )}

                  <div id={ids.message} role={isSuccess ? 'status' : 'alert'} aria-live="polite">
                    {message && (
                      <div className={`au-message ${isSuccess ? 'is-success' : 'is-error'}`}>
                        {isSuccess ? (
                          <CheckCircle2 size={17} aria-hidden="true" />
                        ) : (
                          <AlertCircle size={17} aria-hidden="true" />
                        )}
                        <div>
                          <p>{message}</p>
                          {showLoginHint && (
                            <button type="button" className="au-link" onClick={() => switchMode('login')}>
                              Go to login
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <button type="submit" className="au-submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <LoaderCircle size={18} className="au-spin" aria-hidden="true" />
                        Please wait...
                      </>
                    ) : (
                      <>
                        {isSignup ? 'Create my account' : 'Log in'}
                        <ArrowRight size={17} aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                <p className="au-switch">
                  {isSignup ? 'Already have an account?' : 'New to Anime Vault?'}
                  <button type="button" onClick={() => switchMode(isSignup ? 'login' : 'signup')}>
                    {isSignup ? 'Log in' : 'Create account'}
                  </button>
                </p>
              </div>
            </div>
          </section>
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
.au-page {
  --au-primary: var(--theme-primary, #ff6a00);
  --au-secondary: var(--theme-secondary, #ff8c42);
  --au-accent: var(--theme-accent, #ffb36b);
  --au-bg: var(--theme-background, #09090b);
  --au-surface: var(--theme-surface, #151515);
  --au-elevated: var(--theme-surface-elevated, #1d1d1f);
  --au-text: var(--theme-text, #fff);
  --au-muted: var(--theme-text-muted, #a1a1aa);
  --au-border: var(--theme-border, rgba(255,255,255,.1));
  --au-glow: var(--theme-glow, rgba(255,106,0,.25));
  --au-on-primary: var(--theme-text-on-primary, #18181b);
  --au-brand: var(--theme-text-brand, var(--au-accent));
  --au-danger: #f87171;
  --au-success: #4ade80;

  position: relative;
  min-height: 100vh;
  min-height: 100dvh;
  display: flex;
  overflow-x: clip;
  background: var(--au-bg);
  color: var(--au-text);
}

.au-page,
.au-page *,
.au-page *::before,
.au-page *::after { box-sizing: border-box; }

.au-page h1, .au-page h2, .au-page p, .au-page ul { margin: 0; padding: 0; }
.au-page ul { list-style: none; }

.au-glow { position: absolute; width: 440px; height: 440px; border-radius: 50%; filter: blur(130px); pointer-events: none; }
.au-glow-a { top: -160px; left: -160px; background: color-mix(in srgb, var(--au-primary) 14%, transparent); }
.au-glow-b { bottom: -160px; right: -160px; background: color-mix(in srgb, var(--au-secondary) 10%, transparent); }

.au-skip {
  position: absolute;
  z-index: 30;
  top: max(12px, env(safe-area-inset-top));
  right: 16px;
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--au-border);
  border-radius: 999px;
  background: rgba(0,0,0,.5);
  backdrop-filter: blur(12px);
  color: color-mix(in srgb, var(--au-text) 75%, transparent);
  font: inherit;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color .2s, color .2s;
}
.au-skip:hover { border-color: color-mix(in srgb, var(--au-primary) 50%, transparent); color: var(--au-brand); }

.au-shell {
  position: relative;
  z-index: 1;
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  width: 100%;
  padding: 64px 12px 24px;
}
@media (min-width: 768px) { .au-shell { padding: 32px 24px; } }

.au-card {
  display: grid;
  width: 100%;
  max-width: 1120px;
  overflow: hidden;
  border: 1px solid var(--au-border);
  border-radius: 24px;
  background: color-mix(in srgb, var(--au-surface) 96%, transparent);
  box-shadow: 0 25px 100px rgba(0,0,0,.6), 0 0 0 1px color-mix(in srgb, var(--au-primary) 5%, transparent);
}
@media (min-width: 768px) {
  .au-card { grid-template-columns: 1fr 1fr; min-height: min(720px, calc(100dvh - 64px)); border-radius: 28px; }
}

/* Hero */
.au-hero {
  position: relative;
  display: none;
  flex-direction: column;
  justify-content: space-between;
  gap: 24px;
  padding: 40px;
  overflow: hidden;
  border-right: 1px solid var(--au-border);
  background:
    radial-gradient(ellipse at 20% 0%, color-mix(in srgb, var(--au-primary) 28%, transparent), transparent 60%),
    var(--au-bg);
}
@media (min-width: 768px) { .au-hero { display: flex; } }

.au-hero-img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; object-position: center; }
.au-hero-shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(to top, color-mix(in srgb, var(--au-bg) 96%, transparent), color-mix(in srgb, var(--au-bg) 45%, transparent) 55%, color-mix(in srgb, var(--au-bg) 25%, transparent)),
    linear-gradient(to right, color-mix(in srgb, var(--au-bg) 60%, transparent), transparent);
}
.au-hero > :not(.au-hero-img):not(.au-hero-shade) { position: relative; z-index: 1; }

.au-logo { display: inline-flex; align-items: center; gap: 12px; width: fit-content; color: inherit; text-decoration: none; }
.au-logo-mark {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  border-radius: 12px;
  background: var(--au-primary);
  color: var(--au-on-primary);
  box-shadow: 0 8px 24px var(--au-glow);
}
.au-logo-text { font-size: 20px; font-weight: 900; letter-spacing: -.02em; }
.au-logo-text span { color: var(--au-brand); }
.au-logo-mobile { margin-bottom: 20px; }
@media (min-width: 768px) { .au-logo-mobile { display: none; } }

.au-hero-copy { max-width: 440px; }
.au-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
  color: var(--au-brand);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: .24em;
  text-transform: uppercase;
}
.au-hero h1 { font-size: clamp(34px, 3.6vw, 48px); font-weight: 900; line-height: 1.08; letter-spacing: -.03em; }
.au-hero h1 span { display: block; margin-top: 6px; color: var(--au-brand); }

.au-features { display: flex; flex-direction: column; gap: 12px; margin-top: 28px; }
.au-features li { display: flex; align-items: center; gap: 12px; color: color-mix(in srgb, var(--au-text) 82%, transparent); font-size: 14px; }
.au-features li span {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 1px solid color-mix(in srgb, var(--au-primary) 25%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--au-primary) 12%, rgba(0,0,0,.3));
  color: var(--au-brand);
  backdrop-filter: blur(8px);
}
.au-hero-foot { color: color-mix(in srgb, var(--au-text) 50%, transparent); font-size: 11px; }

/* Panel */
.au-panel { display: flex; min-width: 0; padding: 24px 20px; }
@media (min-width: 640px) { .au-panel { padding: 36px 40px; } }
.au-panel-inner { width: 100%; max-width: 420px; margin: auto; }

.au-tabs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--au-border);
  border-radius: 14px;
  background: color-mix(in srgb, var(--au-text) 3%, transparent);
}
.au-tabs button {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--au-muted);
  font: inherit;
  font-size: 14px;
  font-weight: 700;
  cursor: pointer;
  transition: background .2s, color .2s;
}
.au-tabs button:hover:not(.is-active) { color: var(--au-text); }
.au-tabs button.is-active { background: var(--au-primary); color: var(--au-on-primary); box-shadow: 0 6px 20px var(--au-glow); }

.au-heading { margin: 24px 0 20px; }
.au-heading h2 { font-size: clamp(26px, 4vw, 32px); font-weight: 900; letter-spacing: -.02em; }
.au-heading p { margin-top: 8px; color: var(--au-muted); font-size: 14px; line-height: 1.6; }

.au-form { display: flex; flex-direction: column; gap: 14px; }
.au-field { display: flex; flex-direction: column; gap: 6px; }
.au-label { color: color-mix(in srgb, var(--au-text) 82%, transparent); font-size: 12px; font-weight: 700; }
.au-optional { margin-left: 6px; color: var(--au-muted); font-weight: 500; opacity: .75; }

.au-input-wrap { position: relative; }
.au-input-icon { position: absolute; top: 50%; left: 15px; transform: translateY(-50%); color: var(--au-muted); pointer-events: none; }

.au-input {
  width: 100%;
  min-width: 0;
  min-height: 48px;
  padding: 0 14px 0 44px;
  border: 1px solid var(--au-border);
  border-radius: 12px;
  background: color-mix(in srgb, var(--au-text) 3.5%, transparent);
  color: var(--au-text);
  font: inherit;
  font-size: 16px; /* prevents iOS zoom on focus */
  outline: none;
  transition: border-color .2s, background .2s, box-shadow .2s;
}
.au-input-padded { padding-right: 50px; }
.au-input::placeholder { color: color-mix(in srgb, var(--au-muted) 70%, transparent); }
.au-input:focus {
  border-color: color-mix(in srgb, var(--au-primary) 75%, transparent);
  background: color-mix(in srgb, var(--au-primary) 5%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--au-primary) 14%, transparent);
}
.au-input[aria-invalid='true'] { border-color: color-mix(in srgb, var(--au-danger) 70%, transparent); }

.au-eye {
  position: absolute;
  top: 50%;
  right: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 44px;
  height: 44px;
  transform: translateY(-50%);
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--au-muted);
  cursor: pointer;
}
.au-eye:hover { color: var(--au-brand); }

.au-strength { display: flex; align-items: center; gap: 12px; margin-top: -6px; }
.au-strength-bars { display: grid; flex: 1; grid-template-columns: repeat(4, 1fr); gap: 4px; }
.au-strength-bars span { height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--au-text) 12%, transparent); transition: background .25s; }
.au-strength-bars[data-score='1'] span:nth-child(-n+1) { background: var(--au-danger); }
.au-strength-bars[data-score='2'] span:nth-child(-n+2) { background: #fb923c; }
.au-strength-bars[data-score='3'] span:nth-child(-n+3) { background: #facc15; }
.au-strength-bars[data-score='4'] span { background: var(--au-success); }
.au-strength-label { min-width: 96px; color: var(--au-muted); font-size: 12px; text-align: right; }

.au-hint { margin-top: -6px; color: var(--au-danger); font-size: 12px; }

.au-message {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid;
  border-radius: 12px;
  font-size: 13px;
  line-height: 1.55;
}
.au-message svg { flex: none; margin-top: 2px; }
.au-message.is-error { border-color: color-mix(in srgb, var(--au-danger) 30%, transparent); background: color-mix(in srgb, var(--au-danger) 9%, transparent); color: #fca5a5; }
.au-message.is-success { border-color: color-mix(in srgb, var(--au-success) 30%, transparent); background: color-mix(in srgb, var(--au-success) 9%, transparent); color: #86efac; }

.au-link {
  display: block;
  margin-top: 6px;
  padding: 6px 0;
  border: 0;
  background: transparent;
  color: var(--au-brand);
  font: inherit;
  font-weight: 800;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.au-submit {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  min-height: 50px;
  margin-top: 4px;
  border: 0;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--au-primary), var(--au-secondary));
  color: var(--au-on-primary);
  font: inherit;
  font-size: 15px;
  font-weight: 900;
  cursor: pointer;
  box-shadow: 0 10px 30px var(--au-glow);
  transition: transform .2s, box-shadow .2s, filter .2s;
}
.au-submit:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.06); }
.au-submit:hover:not(:disabled) svg:last-child { transform: translateX(3px); }
.au-submit svg { transition: transform .2s; }
.au-submit:disabled { opacity: .65; cursor: not-allowed; }

.au-switch { margin-top: 20px; color: var(--au-muted); font-size: 14px; text-align: center; }
.au-switch button {
  margin-left: 8px;
  min-height: 44px;
  padding: 0 6px;
  border: 0;
  background: transparent;
  color: var(--au-brand);
  font: inherit;
  font-weight: 800;
  cursor: pointer;
}
.au-switch button:hover { text-decoration: underline; text-underline-offset: 4px; }

.au-page a:focus-visible,
.au-page button:focus-visible { outline: 2px solid var(--au-primary); outline-offset: 2px; }

.au-appear { animation: au-fade .35s ease-out both; }
.au-spin { animation: au-rotate 1s linear infinite; }
@keyframes au-fade { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes au-rotate { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .au-page *, .au-page *::before, .au-page *::after {
    animation-duration: .01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .01ms !important;
  }
}
`