import { screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

async function footer() {
  return within(await screen.findByRole('contentinfo'))
}

describe('footer', () => {
  it('credits the author and links to the repo, even when logged out', async () => {
    fakeApi({})
    renderApp('/login')

    const credits = await footer()
    expect(credits.getByText(/Built by Hardik Dhawan/)).toBeInTheDocument()
    expect(credits.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/Hardikdhawan2904/incubyte-event-booking',
    )
  })

  it('is on the logged-in pages too', async () => {
    tokenStore.set('token-123')
    fakeApi({
      'GET /api/auth/me': () => [200, { id: 1, email: 'asha@example.com', is_admin: false }],
      'GET /api/events': () => [200, []],
      'GET /api/events/search': () => [200, []],
    })
    renderApp('/')

    expect(await screen.findByRole('heading', { name: "What's on" })).toBeInTheDocument()
    expect((await footer()).getByRole('link', { name: 'GitHub' })).toBeInTheDocument()
  })
})
