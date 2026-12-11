import { describe, expect, it } from 'vitest'
import { formatEventDate, formatRupees, fromIstInput, toIstInput, totalPrice } from './format'

describe('formatRupees', () => {
  it('drops paise when the amount is whole', () => {
    expect(formatRupees('4500.00')).toBe('₹4,500')
  })

  it('groups digits the Indian way', () => {
    expect(formatRupees('120000.00')).toBe('₹1,20,000')
  })

  it('keeps paise when there are any', () => {
    expect(formatRupees('99.50')).toBe('₹99.50')
  })
})

describe('totalPrice', () => {
  it('multiplies exactly, without floating-point drift', () => {
    // 0.1 * 3 in floats is 0.30000000000000004
    expect(totalPrice('0.10', 3)).toBe('0.30')
    expect(totalPrice('2499.00', 2)).toBe('4998.00')
  })
})

describe('formatEventDate', () => {
  it('shows the venue time in IST, District style', () => {
    expect(formatEventDate('2030-01-18T14:00:00Z')).toBe('Fri, 18 Jan, 7:30 PM')
  })

  it('crosses midnight correctly when converting from UTC', () => {
    expect(formatEventDate('2030-01-18T20:00:00Z')).toBe('Sat, 19 Jan, 1:30 AM')
  })
})

describe('IST form fields', () => {
  it('turns a UTC time into the IST value a datetime-local input shows', () => {
    expect(toIstInput('2027-01-18T14:00:00Z')).toBe('2027-01-18T19:30')
    expect(toIstInput('2027-01-18T20:00:00Z')).toBe('2027-01-19T01:30') // crosses midnight in IST
  })

  it('reads a datetime-local value as IST', () => {
    expect(fromIstInput('2027-01-18T19:30')).toBe('2027-01-18T19:30:00+05:30')
  })
})
