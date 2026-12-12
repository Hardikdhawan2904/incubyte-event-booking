import { describe, expect, it } from 'vitest'
import { checkInState, checkInUrl, codeFromInput } from './checkIn'

describe('checkInUrl', () => {
  it('points at the admin check-in page for the code', () => {
    expect(checkInUrl('https://boxoffice.example', 'Ab_c-12')).toBe('https://boxoffice.example/admin/check-in/Ab_c-12')
  })
})

describe('codeFromInput', () => {
  it('accepts a bare code, ignoring spaces around it', () => {
    expect(codeFromInput('  Ab_c-12 ')).toBe('Ab_c-12')
  })

  it('accepts the full link from the QR code', () => {
    expect(codeFromInput('http://localhost:5173/admin/check-in/Ab_c-12')).toBe('Ab_c-12')
    expect(codeFromInput('https://x.example/admin/check-in/Ab_c-12/?from=qr')).toBe('Ab_c-12')
  })

  it('gives nothing for blank input', () => {
    expect(codeFromInput('   ')).toBe('')
  })
})

describe('checkInState', () => {
  it('is valid for a confirmed ticket not yet checked in', () => {
    expect(checkInState({ status: 'confirmed', checked_in_at: null })).toBe('valid')
  })

  it('is used once checked in', () => {
    expect(checkInState({ status: 'confirmed', checked_in_at: '2030-01-01T12:00:00Z' })).toBe('used')
  })

  it('is cancelled for a cancelled booking', () => {
    expect(checkInState({ status: 'cancelled', checked_in_at: null })).toBe('cancelled')
  })
})
