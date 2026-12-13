import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  searchAnimeList,
  searchCharactersList,
  searchCreatorsList,
  searchShortsList,
  searchStudiosList,
} from '../services/searchService'

export const SECTION_KEYS = ['anime', 'shorts', 'creators', 'characters', 'studios']

const FETCHERS = {
  anime: searchAnimeList,
  shorts: searchShortsList,
  creators: searchCreatorsList,
  characters: searchCharactersList,
  studios: searchStudiosList,
}

// "All" shows a preview of each section; a single type shows a full, paged list.
const PAGE_SIZE_ALL = { anime: 12, shorts: 8, creators: 6, characters: 6, studios: 4 }
const PAGE_SIZE_SINGLE = { anime: 24, shorts: 18, creators: 18, characters: 18, studios: 12 }

const emptySection = () => ({
  items: [],
  total: 0,
  hasMore: false,
  page: 0,
  status: 'idle', // idle | loading | loadingMore | success | error
  error: '',
})

const emptySections = () =>
  Object.fromEntries(SECTION_KEYS.map((key) => [key, emptySection()]))

function mergeUnique(previous, next) {
  const seen = new Set(previous.map((item) => String(item.id)))

  return [...previous, ...next.filter((item) => !seen.has(String(item.id)))]
}

// `only` (optional, pass a stable array) limits which sections are fetched in "all" mode.
export default function useSearchResults({ q, type, genre, sort, only }) {
  const [sections, setSections] = useState(emptySections)
  const controllerRef = useRef(null)

  const hasQuery = q.length >= 2 || Boolean(genre)

  const activeKeys = useMemo(() => {
    if (!hasQuery) return []
    if (genre) return ['anime']
    if (type === 'all') {
      if (q.length < 2) return []

      return only ? SECTION_KEYS.filter((key) => only.includes(key)) : SECTION_KEYS
    }

    return q.length >= 2 ? [type] : []
  }, [hasQuery, genre, type, q.length, only])

  const pageSizes = type === 'all' && !genre ? PAGE_SIZE_ALL : PAGE_SIZE_SINGLE

  const run = useCallback(
    async (key, page, signal, append) => {
      setSections((previous) => ({
        ...previous,
        [key]: {
          ...previous[key],
          status: append ? 'loadingMore' : 'loading',
          error: '',
        },
      }))

      try {
        const result = await FETCHERS[key]({
          q,
          genre,
          sort,
          page,
          perPage: pageSizes[key],
          signal,
        })

        if (signal.aborted) return

        setSections((previous) => ({
          ...previous,
          [key]: {
            items: append
              ? mergeUnique(previous[key].items, result.items)
              : result.items,
            total: result.total,
            hasMore: result.hasMore,
            page,
            status: 'success',
            error: '',
          },
        }))
      } catch (error) {
        if (signal.aborted || error?.name === 'AbortError') return

        setSections((previous) => ({
          ...previous,
          [key]: {
            ...previous[key],
            status: 'error',
            error: error?.message || 'Something went wrong.',
          },
        }))
      }
    },
    [q, genre, sort, pageSizes],
  )

  useEffect(() => {
    controllerRef.current?.abort()

    const controller = new AbortController()
    controllerRef.current = controller

    setSections(
      Object.fromEntries(
        SECTION_KEYS.map((key) => [
          key,
          activeKeys.includes(key)
            ? { ...emptySection(), status: 'loading' }
            : emptySection(),
        ]),
      ),
    )

    activeKeys.forEach((key) => run(key, 1, controller.signal, false))

    return () => controller.abort()
  }, [activeKeys, run])

  const loadMore = useCallback(
    (key) => {
      const section = sections[key]

      if (!section || !section.hasMore || section.status === 'loadingMore') return
      if (!controllerRef.current) return

      run(key, section.page + 1, controllerRef.current.signal, true)
    },
    [sections, run],
  )

  const retry = useCallback(
    (key) => {
      if (!controllerRef.current) return

      run(key, 1, controllerRef.current.signal, false)
    },
    [run],
  )

  return { sections, activeKeys, hasQuery, loadMore, retry }
}