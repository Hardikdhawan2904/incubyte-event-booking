import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

const admin = { id: 1, email: 'ravi@example.com', is_admin: true }

function api(changePassword: () => [number, unknown?]) {
  return fakeApi({
    'GET /api/auth/me': () => [200, admin],
    'POST /api/auth/change-password': changePassword,
  })
}

async function changePassword(current: string, next: string, confirm = next) {
  await userEvent.type(await screen.findByLabelText('Current password'), current)
  await userEvent.type(screen.getByLabelText('New password'), next)
  await userEvent.type(screen.getByLabelText('Confirm new password'), confirm)
  await userEvent.click(screen.getByRole('button', { name: 'Change password' }))
}

beforeEach(() => tokenStore.set('token-123'))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Account settings', () => {
  it('shows the email and role', async () => {
    api(() => [204])
    renderApp('/account')

    expect(await screen.findByRole('heading', { name: 'Account' })).toBeInTheDocument()
    expect(await screen.findByText('ravi@example.com')).toBeInTheDocument()
    expect(screen.getByText('Admin', { selector: 'dd' })).toBeInTheDocument()
  })

  it('changes the password and says so', async () => {
    const fetchMock = api(() => [204])
    renderApp('/account')

    await changePassword('s3cret-pass', 'n3w-pass!')

    expect(await screen.findByRole('status')).toHaveTextContent('Password changed.')
    const call = fetchMock.mock.calls.find(([url]) => url === '/api/auth/change-password')
    expect(JSON.parse(call?.[1]?.body as string)).toEqual({ current_password: 's3cret-pass', new_password: 'n3w-pass!' })
    expect(screen.getByLabelText('Current password')).toHaveValue('')
  })

  it('shows the API error when the current password is wrong, and stays logged in', async () => {
    api(() => [400, { detail: 'Current password is incorrect' }])
    renderApp('/account')

    await changePassword('wrong-pass1!', 'n3w-pass!')

    expect(await screen.findByRole('alert')).toHaveTextContent('Current password is incorrect')
    expect(tokenStore.get()).toBe('token-123')
  })

  it('does not send a new password that fails the rules or the confirmation', async () => {
    const fetchMock = api(() => [204])
    renderApp('/account')

    await changePassword('s3cret-pass', 'n3w-pass!', 'n3w-pass?')

    expect(await screen.findByRole('alert')).toHaveTextContent("Passwords don't match.")
    expect(fetchMock).not.toHaveBeenCalledWith('/api/auth/change-password', expect.anything())
  })
})
