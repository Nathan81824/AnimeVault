import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAX_RECENT_SEARCHES = 10

function cleanQuery(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .slice(0, 100)
}

// `persist` ships with zustand, so there is no new dependency.
export const useSearchStore = create(
  persist(
    (set) => ({
      recentSearches: [],

      // Not persisted (see partialize below): the text currently being typed on Home.
      liveQuery: '',
      setLiveQuery: (value) => set({ liveQuery: String(value ?? '').slice(0, 100) }),

      addRecentSearch: (query) => {
        const value = cleanQuery(query)

        if (value.length < 2) return

        set((state) => ({
          recentSearches: [
            value,
            ...state.recentSearches.filter(
              (item) => item.toLowerCase() !== value.toLowerCase(),
            ),
          ].slice(0, MAX_RECENT_SEARCHES),
        }))
      },

      removeRecentSearch: (query) =>
        set((state) => ({
          recentSearches: state.recentSearches.filter(
            (item) => item.toLowerCase() !== String(query).toLowerCase(),
          ),
        })),

      clearRecentSearches: () => set({ recentSearches: [] }),
    }),
    {
      name: 'anime-vault-search',
      version: 1,
      partialize: (state) => ({ recentSearches: state.recentSearches }),
    },
  ),
)

export default useSearchStore