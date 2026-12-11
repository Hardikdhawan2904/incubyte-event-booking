import { describe, expect, it } from 'vitest'
import { ticketState } from './ticketState'

const now = new Date('2030-01-01T12:00:00Z')
const later = '2030-01-02T12:00:00Z'

describe('ticketState', () => {
  it('is available with plenty of seats before the show', () => {
    expect(ticketState({ starts_at: later, seats_available: 50 }, now)).toBe('available')
  })

  it('is few-left at 10 seats or fewer', () => {
    expect(ticketState({ starts_at: later, seats_available: 10 }, now)).toBe('few-left')
    expect(ticketState({ starts_at: later, seats_available: 11 }, now)).toBe('available')
  })

  it('is sold-out at 0 seats', () => {
    expect(ticketState({ starts_at: later, seats_available: 0 }, now)).toBe('sold-out')
  })

  it('is started from the start time on, even if seats remain', () => {
    expect(ticketState({ starts_at: '2030-01-01T12:00:00Z', seats_available: 50 }, now)).toBe('started')
  })

  it('reports started over sold-out: a past show is not bookable either way', () => {
    expect(ticketState({ starts_at: '2029-12-31T12:00:00Z', seats_available: 0 }, now)).toBe('started')
  })
})
