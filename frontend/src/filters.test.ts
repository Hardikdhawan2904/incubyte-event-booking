import { describe, expect, it } from 'vitest'
import { eventsQuery } from './filters'

const now = new Date('2030-01-01T12:00:00Z')
const query = (url: string) => eventsQuery(new URLSearchParams(url), now)

describe('eventsQuery', () => {
  it('uses the plain upcoming list when nothing is filtered', () => {
    expect(query('')).toBe('/api/events')
  })

  it('searches by name and venue, trimmed', () => {
    expect(query('q=+coldplay+&venue=Mumbai')).toBe('/api/events/search?name=coldplay&venue=Mumbai')
  })

  it('passes the category through', () => {
    expect(query('category=sports')).toBe('/api/events/search?category=sports')
  })

  it('turns "this week" into a date range from now', () => {
    expect(query('when=week')).toBe(
      '/api/events/search?date_from=2030-01-01T12%3A00%3A00.000Z&date_to=2030-01-08T12%3A00%3A00.000Z',
    )
  })

  it('turns "this month" into a 30-day range', () => {
    expect(query('when=month')).toContain('date_to=2030-01-31T12%3A00%3A00.000Z')
  })

  it('maps price chips to inclusive bounds', () => {
    expect(query('price=under-500')).toBe('/api/events/search?max_price=499.99')
    expect(query('price=500-2000')).toBe('/api/events/search?min_price=500&max_price=2000')
    expect(query('price=2000-plus')).toBe('/api/events/search?min_price=2000.01')
  })

  it('ignores unknown or empty values instead of sending them', () => {
    expect(query('q=&when=someday&price=free&category=')).toBe('/api/events')
  })
})
