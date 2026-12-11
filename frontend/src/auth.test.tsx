import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from './api'
import { fakeApi } from './test/fakeApi'
import { renderApp } from './test/renderApp'

const asha = { id: 1, email: 'asha@example.com', is_admin: false }

function loggedInApi() {
  return fakeApi({
    'POST /api/auth/login': () => [200, { access_token: 'token-123', token_type: 'bearer' }],
    'GET /api/auth/me': () => [200, asha],
    'GET /api/events': () => [200, []],
    'GET /api/events/search': () => [200, []],
    'GET /api/bookings/me': () => [200, []],
  })
}

async function logIn() {
  await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
  await userEvent.type(screen.getByLabelText('Password'), 's3cret-pass')
  await userEvent.click(screen.getByRole('button', { name: 'Log in' }))
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('auth flow', () => {
  it('sends a logged-out visitor to log in, remembering where they were going', async () => {
    loggedInApi()

    const router = renderApp('/tickets')

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?next=%2Ftickets')
  })

  it('returns to that exact place after logging in', async () => {
    loggedInApi()
    const router = renderApp('/login?next=%2F%3Fbook%3D3')

    await logIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(router.state.location.search).toBe('?book=3')
    expect(tokenStore.get()).toBe('token-123')
  })

  it('ignores a next= that points to another site', async () => {
    loggedInApi()
    const router = renderApp('/login?next=%2F%2Fevil.example')

    await logIn()

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(router.state.location.search).toBe('')
  })

  it('shows the API error when the credentials are wrong', async () => {
    fakeApi({ 'POST /api/auth/login': () => [401, { detail: 'Invalid email or password' }] })
    renderApp('/login')

    await logIn()

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password')
  })

  it('logs out and forgets the token', async () => {
    loggedInApi()
    tokenStore.set('token-123')
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })
})
