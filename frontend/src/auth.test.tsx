import { screen, waitFor, within } from '@testing-library/react'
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

  it('logs out from the account menu and forgets the token', async () => {
    loggedInApi()
    tokenStore.set('token-123')
    renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: /account menu/i }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Log in' })).toBeInTheDocument()
    expect(tokenStore.get()).toBeNull()
  })

  it('shows who is logged in and links to account settings from the menu', async () => {
    loggedInApi()
    tokenStore.set('token-123')
    const router = renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: /account menu/i }))

    expect(screen.getByRole('menu')).toHaveTextContent('asha@example.com')
    await userEvent.click(screen.getByRole('menuitem', { name: 'Account settings' }))
    expect(router.state.location.pathname).toBe('/account')
  })
})

describe('registering', () => {
  function registerApi() {
    return fakeApi({
      'POST /api/auth/register': () => [201, asha],
      'POST /api/auth/login': () => [200, { access_token: 'token-123', token_type: 'bearer' }],
      'GET /api/auth/me': () => [200, asha],
      'GET /api/events': () => [200, []],
    })
  }

  async function fillIn(password: string, confirm: string) {
    await userEvent.type(screen.getByLabelText('Email'), 'asha@example.com')
    await userEvent.type(screen.getByLabelText('Password'), password)
    await userEvent.type(screen.getByLabelText('Confirm password'), confirm)
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
  }

  it('creates the account when the password is strong and confirmed', async () => {
    const fetchMock = registerApi()
    const router = renderApp('/register')

    await fillIn('s3cret-pass', 's3cret-pass')

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(fetchMock).toHaveBeenCalledWith('/api/auth/register', expect.objectContaining({ method: 'POST' }))
  })

  it('does not send a weak password and says what is missing', async () => {
    const fetchMock = registerApi()
    renderApp('/register')

    await fillIn('password', 'password')

    expect(await screen.findByRole('alert')).toHaveTextContent('Password needs: a number, a special character.')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/register', expect.anything())
  })

  it('does not send when the two passwords differ', async () => {
    const fetchMock = registerApi()
    renderApp('/register')

    await fillIn('s3cret-pass', 's3cret-pas')

    expect(await screen.findByRole('alert')).toHaveTextContent("Passwords don't match.")
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/register', expect.anything())
  })

  it('ticks off each rule as it is met', async () => {
    registerApi()
    renderApp('/register')

    await userEvent.type(screen.getByLabelText('Password'), 'abc1')

    const rules = screen.getByRole('list', { name: 'Password rules' })
    expect(within(rules).getByText('A number').closest('li')).toHaveAttribute('data-met', 'true')
    expect(within(rules).getByText('A special character').closest('li')).toHaveAttribute('data-met', 'false')
  })

  it('shows and hides the password with the eye button', async () => {
    registerApi()
    renderApp('/register')
    const input = screen.getByLabelText('Password')

    await userEvent.click(screen.getAllByRole('button', { name: 'Show password' })[0])
    expect(input).toHaveAttribute('type', 'text')

    await userEvent.click(screen.getAllByRole('button', { name: 'Hide password' })[0])
    expect(input).toHaveAttribute('type', 'password')
  })
})
