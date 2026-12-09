// Scoped to .sx-scope. Every foreground colour is paired with its background through
// the contrast-aware tokens theme.js calculates (--theme-text-on-*), so text stays
// readable on every theme. Colours are set here rather than with Tailwind colour
// utilities because the global button/a resets in index.css are unlayered.
const css = `
.sx-scope {
  --sx-bg: var(--theme-background, #09090b);
  --sx-surface: var(--theme-surface, #151515);
  --sx-elevated: var(--theme-surface-elevated, #1d1d1f);
  --sx-border: var(--theme-border, rgba(255, 255, 255, 0.1));
  --sx-primary: var(--theme-primary, #ff6a00);
  --sx-secondary: var(--theme-secondary, #ff8c42);
  --sx-glow: var(--theme-glow, rgba(255, 106, 0, 0.25));
  --sx-on-bg: var(--theme-text-on-background, #ffffff);
  --sx-on-surface: var(--theme-text-on-surface, #ffffff);
  --sx-on-elevated: var(--theme-text-on-elevated, #ffffff);
  --sx-on-primary: var(--theme-text-on-primary, #18181b);
  --sx-on-secondary: var(--theme-text-on-secondary, #18181b);
  --sx-muted: var(--theme-text-muted, #a1a1aa);
  --sx-brand: var(--theme-text-brand, #ff6a00);
  --sx-danger: #f87171;
  --sx-hover: color-mix(in srgb, var(--sx-on-bg) 8%, transparent);
  --sx-tint: color-mix(in srgb, var(--sx-primary) 14%, transparent);
}

.sx-text { color: var(--sx-on-bg); }
.sx-muted { color: var(--sx-muted); }
.sx-accent { color: var(--sx-brand); }
.sx-error { color: var(--sx-danger); }

/* ---------- Search box ---------- */
.sx-box { position: relative; }

.sx-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.625rem;
  height: 2.75rem;
  padding: 0 0.5rem 0 0.875rem;
  border-radius: 0.875rem;
  background-color: color-mix(in srgb, var(--sx-elevated) 80%, transparent);
  border: 1px solid var(--sx-border);
  color: var(--sx-muted);
  transition: border-color 180ms ease, box-shadow 180ms ease, color 180ms ease;
}

.sx-input-wrap:focus-within {
  border-color: var(--sx-primary);
  box-shadow: 0 0 0 3px var(--sx-tint);
  color: var(--sx-brand);
}

.sx-input {
  flex: 1;
  min-width: 0;
  height: 100%;
  background: transparent;
  border: 0;
  color: var(--sx-on-elevated);
  font-size: 0.9375rem;
}

.sx-input:focus-visible { outline: 0; }
.sx-input::placeholder { color: var(--sx-muted); }

.sx-box-page .sx-input-wrap { height: 3.25rem; border-radius: 1rem; padding-left: 1rem; }
.sx-box-page .sx-input { font-size: 1.0625rem; }

.sx-box-navbar { width: 13rem; transition: width 250ms ease; }
.sx-box-navbar:focus-within { width: 22rem; }
.sx-box-navbar .sx-input-wrap { height: 2.5rem; }

.sx-kbd {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 1.375rem;
  height: 1.375rem;
  padding: 0 0.375rem;
  border-radius: 0.375rem;
  border: 1px solid var(--sx-border);
  color: var(--sx-muted);
  font-size: 0.6875rem;
  font-weight: 700;
}

.sx-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  flex-shrink: 0;
  border-radius: 0.625rem;
  color: var(--sx-muted);
  background: transparent;
  transition: color 160ms ease, background-color 160ms ease;
}

.sx-icon-btn:hover { color: var(--sx-on-elevated); background-color: var(--sx-hover); }

/* ---------- Dropdown ---------- */
.sx-dropdown {
  position: absolute;
  z-index: 160;
  left: 0;
  right: 0;
  top: calc(100% + 0.5rem);
  max-height: min(70vh, 32rem);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 0.375rem;
  border-radius: 1rem;
  background-color: var(--sx-elevated);
  border: 1px solid var(--sx-border);
  color: var(--sx-on-elevated);
  box-shadow: 0 24px 60px -20px rgba(0, 0, 0, 0.75);
  animation: sx-pop 160ms ease-out;
}

.sx-box-navbar .sx-dropdown { left: auto; right: 0; width: min(26rem, 92vw); }

.sx-group-title {
  padding: 0.625rem 0.75rem 0.25rem;
  color: var(--sx-muted);
  font-size: 0.6875rem;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.sx-row-wrap { display: flex; align-items: center; gap: 0.25rem; }

.sx-row {
  display: flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
  border-radius: 0.75rem;
  color: var(--sx-on-elevated);
  cursor: pointer;
  transition: background-color 120ms ease;
}

.sx-row.is-active,
.sx-row:hover { background-color: var(--sx-tint); }

.sx-row-icon { flex-shrink: 0; color: var(--sx-muted); }
.sx-row.is-active .sx-row-icon { color: var(--sx-brand); }

.sx-row-label { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.875rem; }
.sx-row-meta { color: var(--sx-muted); font-size: 0.75rem; white-space: nowrap; }

.sx-mark { background: transparent; color: var(--sx-brand); font-weight: 800; }

.sx-thumb {
  width: 2rem;
  height: 2.75rem;
  flex-shrink: 0;
  object-fit: cover;
  border-radius: 0.375rem;
  background: var(--sx-surface);
}

.sx-dropdown-footer {
  margin-top: 0.25rem;
  padding: 0.5rem 0.75rem;
  border-top: 1px solid var(--sx-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}

.sx-link-btn {
  color: var(--sx-brand);
  font-size: 0.75rem;
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
  background: transparent;
}

/* ---------- Buttons, chips, selects ---------- */
.sx-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 0.5rem;
  border: 1px solid transparent;
  cursor: pointer;
  transition: background-color 180ms ease, border-color 180ms ease, transform 180ms ease, box-shadow 180ms ease;
}

.sx-btn-primary { background-color: var(--sx-primary); border-color: var(--sx-primary); color: var(--sx-on-primary); }
.sx-btn-primary:hover {
  background-color: var(--sx-secondary);
  border-color: var(--sx-secondary);
  color: var(--sx-on-secondary);
  box-shadow: 0 8px 24px -10px var(--sx-glow);
}

.sx-btn-secondary { background-color: var(--sx-elevated); border-color: var(--sx-border); color: var(--sx-on-elevated); }
.sx-btn-secondary:hover { border-color: var(--sx-primary); background-color: color-mix(in srgb, var(--sx-primary) 14%, var(--sx-elevated)); }
.sx-btn:disabled { opacity: 0.55; cursor: not-allowed; }

.sx-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.375rem;
  padding: 0.5rem 0.875rem;
  border-radius: 999px;
  background-color: var(--sx-elevated);
  border: 1px solid var(--sx-border);
  color: var(--sx-on-elevated);
  font-size: 0.8125rem;
  font-weight: 600;
  white-space: nowrap;
  cursor: pointer;
  transition: border-color 160ms ease, background-color 160ms ease;
}

.sx-chip:hover { border-color: var(--sx-primary); }
.sx-chip.is-active { background-color: var(--sx-primary); border-color: var(--sx-primary); color: var(--sx-on-primary); }
.sx-chip svg { color: var(--sx-muted); }
.sx-chip.is-active svg { color: inherit; }

.sx-select {
  height: 2.5rem;
  padding: 0 2rem 0 0.875rem;
  border-radius: 0.75rem;
  background-color: var(--sx-elevated);
  border: 1px solid var(--sx-border);
  color: var(--sx-on-elevated);
  font-size: 0.8125rem;
  font-weight: 600;
}

.sx-select:hover { border-color: var(--sx-primary); }
.sx-select option { background: var(--sx-elevated); color: var(--sx-on-elevated); }

.sx-scroll-row { display: flex; gap: 0.5rem; overflow-x: auto; scrollbar-width: none; padding-bottom: 0.25rem; }
.sx-scroll-row::-webkit-scrollbar { display: none; }

/* ---------- Result cards ---------- */
.sx-card {
  background-color: var(--sx-surface);
  border: 1px solid var(--sx-border);
  color: var(--sx-on-surface);
  border-radius: 1rem;
  transition: border-color 200ms ease, transform 200ms ease;
}

a:hover > .sx-card,
a:focus-visible > .sx-card,
.sx-card:hover { border-color: var(--sx-primary); }

.sx-media {
  position: relative;
  overflow: hidden;
  border-radius: 1rem;
  background-color: #000;
  border: 1px solid var(--sx-border);
  transition: border-color 200ms ease, transform 200ms ease;
}

.sx-lift:hover .sx-media,
.sx-lift:focus-visible .sx-media { border-color: var(--sx-primary); transform: translateY(-3px); }

.sx-media img { transition: transform 500ms ease; }
.sx-lift:hover .sx-media img { transform: scale(1.05); }

.sx-fallback {
  background-color: var(--sx-elevated);
  color: var(--sx-on-elevated);
}

.sx-badge {
  background-color: var(--sx-primary);
  border: 1px solid var(--sx-primary);
  color: var(--sx-on-primary);
}

.sx-pill-dark {
  background-color: rgba(9, 9, 11, 0.8);
  border: 1px solid rgba(255, 255, 255, 0.16);
  color: #ffffff;
}

.sx-avatar {
  background-color: var(--sx-primary);
  color: var(--sx-on-primary);
  border: 1px solid var(--sx-border);
}

/* ---------- Skeleton and motion ---------- */
.sx-skeleton {
  border: 1px solid var(--sx-border);
  border-radius: 1rem;
  background: linear-gradient(90deg, var(--sx-surface), var(--sx-elevated), var(--sx-surface));
  background-size: 200% 100%;
  animation: sx-shimmer 1.4s ease-in-out infinite;
}

.sx-rise { animation: sx-rise 320ms ease-out both; }

@keyframes sx-pop { from { opacity: 0; transform: translateY(-6px) scale(0.98); } to { opacity: 1; transform: none; } }
@keyframes sx-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes sx-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }

.sx-scope a:focus-visible,
.sx-scope button:focus-visible { outline: 2px solid var(--sx-brand); outline-offset: 2px; }
`

export default function SearchStyles() {
  return <style>{css}</style>
}