const DAY_MS = 24 * 60 * 60 * 1000

export const WHEN_CHIPS = [
  { value: '', label: 'Any time' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
] as const

export const PRICE_CHIPS = [
  { value: '', label: 'Any price' },
  { value: 'under-500', label: 'Under ₹500' },
  { value: '500-2000', label: '₹500–₹2,000' },
  { value: '2000-plus', label: 'Over ₹2,000' },
] as const

const DAYS_AHEAD: Record<string, number> = { week: 7, month: 30 }

// The API's price bounds are inclusive, so neighbouring bands stop a paisa short of each other.
const PRICE_BOUNDS: Record<string, { min_price?: string; max_price?: string }> = {
  'under-500': { max_price: '499.99' },
  '500-2000': { min_price: '500', max_price: '2000' },
  '2000-plus': { min_price: '2000.01' },
}

/** The API path for the page's URL filters: plain list when unfiltered, search otherwise. */
export function eventsQuery(url: URLSearchParams, now: Date): string {
  const search = new URLSearchParams()
  const name = url.get('q')?.trim()
  const venue = url.get('venue')?.trim()
  const category = url.get('category')
  const days = DAYS_AHEAD[url.get('when') ?? '']
  const price = PRICE_BOUNDS[url.get('price') ?? '']

  if (name) search.set('name', name)
  if (venue) search.set('venue', venue)
  if (category) search.set('category', category)
  if (days) {
    search.set('date_from', now.toISOString())
    search.set('date_to', new Date(now.getTime() + days * DAY_MS).toISOString())
  }
  for (const [key, value] of Object.entries(price ?? {})) search.set(key, value)

  return search.size ? `/api/events/search?${search}` : '/api/events'
}
