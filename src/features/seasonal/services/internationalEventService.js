
const INTERNATIONAL_EVENTS = [
  {
    id: 'new-year',
    title: "New Year's Day",
    description: 'Celebrate the beginning of a new year.',
    month: 1,
    day: 1,
    emoji: '🎆',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'valentines-day',
    title: "Valentine's Day",
    description: 'A day associated with love and appreciation.',
    month: 2,
    day: 14,
    emoji: '❤️',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'international-womens-day',
    title: "International Women's Day",
    description: 'A day recognizing the achievements of women.',
    month: 3,
    day: 8,
    emoji: '🌷',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'earth-day',
    title: 'Earth Day',
    description: 'A day focused on protecting the environment.',
    month: 4,
    day: 22,
    emoji: '🌍',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'international-childrens-day',
    title: "International Children's Day",
    description: 'A day celebrating children and their wellbeing.',
    month: 6,
    day: 1,
    emoji: '🎈',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'world-environment-day',
    title: 'World Environment Day',
    description: 'A day encouraging environmental awareness.',
    month: 6,
    day: 5,
    emoji: '🌱',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'international-youth-day',
    title: 'International Youth Day',
    description: 'A day celebrating young people around the world.',
    month: 8,
    day: 12,
    emoji: '✨',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'halloween',
    title: 'Halloween',
    description: 'A celebration associated with costumes and autumn traditions.',
    month: 10,
    day: 31,
    emoji: '🎃',
    type: 'international',
    source: 'Anime Vault International Events',
  },
  {
    id: 'christmas',
    title: 'Christmas Day',
    description: 'A holiday celebrated by Christians and many communities worldwide.',
    month: 12,
    day: 25,
    emoji: '🎄',
    type: 'international',
    source: 'Anime Vault International Events',
  },
]

const internationalEventService = {
  getEvents(year = new Date().getFullYear()) {
    const validYear = Number(year)

    if (!Number.isInteger(validYear) || validYear < 1) {
      return []
    }

    return INTERNATIONAL_EVENTS.map((event) => ({
      ...event,
      date: [
        String(validYear).padStart(4, '0'),
        String(event.month).padStart(2, '0'),
        String(event.day).padStart(2, '0'),
      ].join('-'),
    }))
  },

  getEventsForYear(year = new Date().getFullYear()) {
    return this.getEvents(year)
  },

  getEventById(eventId, year = new Date().getFullYear()) {
    if (!eventId) return null

    const normalizedId = String(eventId)
      .toLowerCase()
      .trim()

    return (
      this.getEvents(year).find(
        (event) => event.id === normalizedId,
      ) || null
    )
  },

  getAvailableEvents() {
    return INTERNATIONAL_EVENTS.map((event) => ({
      ...event,
    }))
  },
}

export default internationalEventService
