
import { memo } from 'react'
import { Check, ChevronDown, BookOpen } from 'lucide-react'

const MANGA_STATUSES = [
  {
    value: 'PLANNING',
    label: 'Plan to Read',
    color: 'text-blue-400',
  },
  {
    value: 'CURRENT',
    label: 'Reading',
    color: 'text-orange-400',
  },
  {
    value: 'COMPLETED',
    label: 'Completed',
    color: 'text-green-400',
  },
  {
    value: 'PAUSED',
    label: 'On Hold',
    color: 'text-yellow-400',
  },
  {
    value: 'DROPPED',
    label: 'Dropped',
    color: 'text-red-400',
  },
]

const MangaStatusSelector = memo(function MangaStatusSelector({
  status = 'PLANNING',
  onChange,
  disabled = false,
  className = '',
}) {
  const selectedStatus =
    MANGA_STATUSES.find((item) => item.value === status) ||
    MANGA_STATUSES[0]

  return (
    <div className={`relative ${className}`}>
      <div className="flex items-center gap-2">
        <BookOpen
          size={16}
          className={selectedStatus.color}
        />

        <select
          value={selectedStatus.value}
          onChange={(event) => onChange?.(event.target.value)}
          disabled={disabled}
          aria-label="Manga reading status"
          className="w-full appearance-none rounded-xl border border-white/10 bg-[#171717] px-3 py-2 pr-9 text-sm font-medium text-white outline-none transition hover:border-orange-500/40 focus:border-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {MANGA_STATUSES.map((item) => (
            <option
              key={item.value}
              value={item.value}
              className="bg-[#171717] text-white"
            >
              {item.label}
            </option>
          ))}
        </select>

        <ChevronDown
          size={16}
          className="pointer-events-none absolute right-3 text-gray-400"
        />
      </div>
    </div>
  )
})

export default MangaStatusSelector

export { MangaStatusSelector, MANGA_STATUSES }
