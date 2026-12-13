import { describe, expect, it } from 'vitest'
import { attendanceLabel, guestTotals } from './guestList'

describe('attendanceLabel', () => {
  it('says how many tickets were sold and how many are in', () => {
    expect(attendanceLabel([{ event_id: 7, sold: 5, checked_in: 2 }], 7)).toBe('5 sold · 2 in')
  })

  it('reads 0 sold · 0 in for an event with no bookings', () => {
    expect(attendanceLabel([{ event_id: 7, sold: 5, checked_in: 2 }], 8)).toBe('0 sold · 0 in')
  })
})

describe('guestTotals', () => {
  it('adds up tickets, and the tickets already checked in', () => {
    const guests = [
      { tickets: 2, checked_in_at: '2030-01-01T12:00:00Z' },
      { tickets: 3, checked_in_at: null },
    ]

    expect(guestTotals(guests)).toEqual({ tickets: 5, checkedIn: 2 })
  })

  it('is zero for an empty guest list', () => {
    expect(guestTotals([])).toEqual({ tickets: 0, checkedIn: 0 })
  })
})
