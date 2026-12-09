import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Search,
  X,
  Clock,
  TrendingUp,
  Tv,
  Clapperboard,
  Users,
  LoaderCircle,
} from 'lucide-react'

import SearchStyles from './SearchStyles'
import useSearchStore from '../../features/search/searchStore'
import useDebouncedValue from '../../features/search/hooks/useDebouncedValue'
import {
  getSuggestions,
  getTrendingSearches,
  logSearch,
} from '../../features/search/services/searchService'

const KIND_ICONS = {
  anime: Tv,
  short: Clapperboard,
  creator: Users,
}

function Highlight({ text, query }) {
  const needle = query.trim().toLowerCase()
  const index = needle ? text.toLowerCase().indexOf(needle) : -1

  if (index === -1) return text

  return (
    <>
      {text.slice(0, index)}
      <mark className="sx-mark">{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  )
}

function groupLabel(row, trendingSource) {
  if (row.type === 'recent') return 'Recent searches'
  if (row.type === 'trending') {
    return trendingSource === 'anime' ? 'Trending anime' : 'Trending searches'
  }
  if (row.type === 'suggestion') return 'Suggestions'

  return null
}

/**
 * variant="navbar": compact, expands on focus, press "/" anywhere to focus it.
 * variant="page":   large search field for the results page.
 *
 * onSubmit(query)     – called on Enter / selecting a query (default: go to /search?q=)
 * onLiveChange(query) – debounced, for live-updating results while typing
 */
export default function SearchBox({
  variant = 'page',
  initialValue = '',
  autoFocus = false,
  placeholder = 'Search anime, Shorts, creators, characters…',
  onSubmit,
  onLiveChange,
}) {
  const navigate = useNavigate()
  const listboxId = useId()

  const rootRef = useRef(null)
  const inputRef = useRef(null)
  const liveChangeRef = useRef(onLiveChange)
  const firstLiveRun = useRef(true)

  const [value, setValue] = useState(initialValue)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(-1)
  const [suggest, setSuggest] = useState({ status: 'idle', items: [] })
  const [trending, setTrending] = useState({ status: 'idle', items: [], source: 'searches' })

  const recent = useSearchStore((state) => state.recentSearches)
  const addRecent = useSearchStore((state) => state.addRecentSearch)
  const removeRecent = useSearchStore((state) => state.removeRecentSearch)
  const clearRecent = useSearchStore((state) => state.clearRecentSearches)

  const trimmed = value.trim()
  const debouncedSuggest = useDebouncedValue(trimmed, 220)
  const debouncedLive = useDebouncedValue(trimmed, 350)

  useEffect(() => {
    liveChangeRef.current = onLiveChange
  }, [onLiveChange])

  // Keep the field in sync with the URL (back/forward), without eating trailing spaces.
  useEffect(() => {
    setValue((previous) =>
      previous.trim() === initialValue.trim() ? previous : initialValue,
    )
  }, [initialValue])

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])

  // Debounced live results while typing (results page only).
  useEffect(() => {
    if (firstLiveRun.current) {
      firstLiveRun.current = false
      return
    }

    liveChangeRef.current?.(debouncedLive)
  }, [debouncedLive])

  // Autocomplete suggestions; a new keystroke cancels the previous request.
  useEffect(() => {
    if (!open || debouncedSuggest.length < 2) {
      setSuggest({ status: 'idle', items: [] })
      return undefined
    }

    const controller = new AbortController()

    setSuggest((previous) => ({ ...previous, status: 'loading' }))

    getSuggestions(debouncedSuggest, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setSuggest({ status: 'success', items })
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        setSuggest({ status: 'error', items: [] })
      })

    return () => controller.abort()
  }, [debouncedSuggest, open])

  // Trending is loaded lazily, the first time the empty dropdown is opened.
  useEffect(() => {
    if (!open || trimmed || trending.status !== 'idle') return undefined

    const controller = new AbortController()

    setTrending((previous) => ({ ...previous, status: 'loading' }))

    getTrendingSearches(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setTrending({ status: 'success', ...result })
      })
      .catch((error) => {
        if (controller.signal.aborted || error?.name === 'AbortError') return
        setTrending({ status: 'error', items: [], source: 'searches' })
      })

    return () => controller.abort()
  }, [open, trimmed, trending.status])

  // Close on outside click.
  useEffect(() => {
    const handlePointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
        setActiveIndex(-1)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  // "/" focuses the navbar search from anywhere.
  useEffect(() => {
    if (variant !== 'navbar') return undefined

    const handleKey = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return

      const target = event.target
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName))

      if (typing) return

      event.preventDefault()
      inputRef.current?.focus()
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [variant])

  const rows = useMemo(() => {
    const list = []

    if (!trimmed) {
      recent.forEach((label) => list.push({ id: `recent-${label}`, type: 'recent', label }))
      trending.items.forEach((item) =>
        list.push({
          id: `trending-${item.label}`,
          type: 'trending',
          label: item.label,
          href: item.href,
        }),
      )

      return list
    }

    list.push({ id: 'query', type: 'query', label: trimmed })

    const lower = trimmed.toLowerCase()

    recent
      .filter((label) => label.toLowerCase().includes(lower) && label.toLowerCase() !== lower)
      .slice(0, 3)
      .forEach((label) => list.push({ id: `recent-${label}`, type: 'recent', label }))

    suggest.items.forEach((item) =>
      list.push({ id: item.key, type: 'suggestion', ...item }),
    )

    return list
  }, [trimmed, recent, trending.items, suggest.items])

  useEffect(() => {
    setActiveIndex(-1)
  }, [trimmed, suggest.items.length])

  const closeDropdown = () => {
    setOpen(false)
    setActiveIndex(-1)
  }

  const commit = (text = value) => {
    const query = text.trim().replace(/\s+/g, ' ')

    if (!query) return

    setValue(query)
    addRecent(query)
    logSearch(query)
    closeDropdown()
    inputRef.current?.blur()

    if (onSubmit) onSubmit(query)
    else navigate(`/search?q=${encodeURIComponent(query)}`)
  }

  const selectRow = (row) => {
    if (row.href) {
      addRecent(row.label)
      logSearch(row.label)
      closeDropdown()
      inputRef.current?.blur()
      navigate(row.href)
      return
    }

    commit(row.label)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) => (rows.length ? (index + 1) % rows.length : -1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setOpen(true)
      setActiveIndex((index) =>
        rows.length ? (index <= 0 ? rows.length - 1 : index - 1) : -1,
      )
    } else if (event.key === 'Enter') {
      if (open && activeIndex >= 0 && rows[activeIndex]) {
        event.preventDefault()
        selectRow(rows[activeIndex])
      }
      // Otherwise the form's submit handler runs the typed query.
    } else if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        closeDropdown()
      } else {
        inputRef.current?.blur()
      }
    } else if (event.key === 'Tab') {
      closeDropdown()
    }
  }

  const showEmptyHint = !trimmed && rows.length === 0 && trending.status !== 'loading'
  const showDropdown = open && (rows.length > 0 || showEmptyHint || trending.status === 'loading')

  let previousGroup = null

  return (
    <div ref={rootRef} className={`sx-scope sx-box sx-box-${variant}`}>
      <SearchStyles />

      <form
        role="search"
        aria-label="Search Anime Vault"
        onSubmit={(event) => {
          event.preventDefault()
          commit()
        }}
        className="sx-input-wrap"
      >
        <Search size={variant === 'page' ? 20 : 18} aria-hidden="true" className="shrink-0" />

        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={100}
          value={value}
          placeholder={placeholder}
          aria-label="Search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={listboxId}
          aria-activedescendant={
            showDropdown && activeIndex >= 0 ? `${listboxId}-option-${activeIndex}` : undefined
          }
          onChange={(event) => {
            setValue(event.target.value)
            setOpen(true)
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={handleKeyDown}
          className="sx-input"
        />

        {suggest.status === 'loading' && (
          <LoaderCircle size={16} className="shrink-0 animate-spin" aria-hidden="true" />
        )}

        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setValue('')
              setOpen(true)
              inputRef.current?.focus()
            }}
            className="sx-icon-btn"
          >
            <X size={16} />
          </button>
        )}

        {variant === 'navbar' && !value && !open && (
          <span className="sx-kbd" aria-hidden="true">/</span>
        )}
      </form>

      {showDropdown && (
        <div className="sx-dropdown" onMouseDown={(event) => event.preventDefault()}>
          <div id={listboxId} role="listbox" aria-label="Search suggestions">
            {rows.map((row, index) => {
              const label = groupLabel(row, trending.source)
              const showTitle = label && label !== previousGroup

              previousGroup = label || previousGroup

              const Icon =
                row.type === 'recent'
                  ? Clock
                  : row.type === 'trending'
                    ? TrendingUp
                    : row.type === 'query'
                      ? Search
                      : KIND_ICONS[row.kind] || Search

              return (
                <div key={row.id} role="presentation">
                  {showTitle && (
                    <div className="sx-group-title" role="presentation">
                      {label}
                    </div>
                  )}

                  <div className="sx-row-wrap" role="presentation">
                    <div
                      id={`${listboxId}-option-${index}`}
                      role="option"
                      aria-selected={index === activeIndex}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => selectRow(row)}
                      className={`sx-row ${index === activeIndex ? 'is-active' : ''}`}
                    >
                      {row.image ? (
                        <img src={row.image} alt="" loading="lazy" className="sx-thumb" />
                      ) : (
                        <Icon size={17} aria-hidden="true" className="sx-row-icon" />
                      )}

                      <span className="sx-row-label">
                        {row.type === 'query' ? (
                          <>
                            Search for <strong>“{row.label}”</strong>
                          </>
                        ) : (
                          <Highlight text={row.label} query={trimmed} />
                        )}
                      </span>

                      {row.meta && <span className="sx-row-meta">{row.meta}</span>}
                    </div>

                    {row.type === 'recent' && (
                      <button
                        type="button"
                        tabIndex={-1}
                        aria-label={`Remove ${row.label} from search history`}
                        onClick={() => removeRecent(row.label)}
                        className="sx-icon-btn"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {showEmptyHint && (
            <p className="sx-muted px-3 py-6 text-center text-sm">
              Search anime, Shorts, creators, characters and studios.
            </p>
          )}

          {trending.status === 'loading' && !trimmed && rows.length === 0 && (
            <p className="sx-muted px-3 py-6 text-center text-sm">Loading…</p>
          )}

          {suggest.status === 'error' && trimmed.length >= 2 && (
            <p className="sx-muted px-3 py-2 text-xs">
              Suggestions are unavailable right now. Press Enter to search.
            </p>
          )}

          {!trimmed && recent.length > 0 && (
            <div className="sx-dropdown-footer">
              <span className="sx-muted text-xs">Saved on this device</span>
              <button type="button" onClick={clearRecent} className="sx-link-btn">
                Clear search history
              </button>
            </div>
          )}
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {showDropdown && trimmed.length >= 2 && suggest.status === 'success'
          ? `${suggest.items.length} suggestions available`
          : ''}
      </p>
    </div>
  )
}