import { describe, expect, it } from 'vitest'
import { unmetPasswordRules } from './passwordRules'

describe('unmetPasswordRules', () => {
  it('passes a password with 8+ characters, a letter, a number and a special character', () => {
    expect(unmetPasswordRules('s3cret-pass')).toEqual([])
  })

  it('lists every rule the password misses, in checklist order', () => {
    expect(unmetPasswordRules('abc')).toEqual(['At least 8 characters', 'A number', 'A special character'])
    expect(unmetPasswordRules('12345678!')).toEqual(['A letter'])
  })

  it('counts a space as a special character, like the API does', () => {
    expect(unmetPasswordRules('pass word1')).toEqual([])
  })
})
