import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

const ravi = { id: 1, email: 'ravi@example.com', is_admin: true }
const CODE = 'Tk7_aB-9xQ2mZ4pL0wE3rS'
const URL = `/api/admin/check-in/${CODE}`

function ticket(overrides = {}) {
  return {
    ticket_code: CODE,
    holder_email: 'asha@example.com',
    tickets: 2,
    status: 'confirmed',
    checked_in_at: null,
    event: {
      id: 3,
      code: 'PK-SILHOUETTES',
      name: 'Prateek Kuhad: Silhouettes Tour',
      venue: 'NSCI Dome, Mumbai',
      category: 'concert',
      starts_at: '2027-01-18T14:00:00Z',
    },
    ...overrides,
  }
}

function api(lookup: () => [number, unknown?], checkIn: () => [number, unknown?] = () => [500]) {
  return fakeApi({
    'GET /api/auth/me': () => [200, ravi],
    [`GET ${URL}`]: lookup,
    [`POST ${URL}`]: checkIn,
  })
}

beforeEach(() => tokenStore.set('token-123'))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Check-in page', () => {
  it('shows a valid ticket and checks it in', async () => {
    const fetchMock = api(
      () => [200, ticket()],
      () => [200, ticket({ checked_in_at: '2027-01-18T13:40:00Z' })],
    )
    renderApp(`/admin/check-in/${CODE}`)

    expect(await screen.findByText('Valid ticket')).toBeInTheDocument()
    expect(screen.getByText('Prateek Kuhad: Silhouettes Tour')).toBeInTheDocument()
    expect(screen.getByText('asha@example.com')).toBeInTheDocument()
    expect(screen.getByText('2 tickets')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Check in' }))

    expect(await screen.findByText('Checked in')).toBeInTheDocument()
    expect(screen.getByText(/Mon, 18 Jan, 7:10 PM/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([u, init]) => u === URL && init?.method === 'POST')).toBe(true)
  })

  it('says a used ticket is already checked in, and when', async () => {
    api(() => [200, ticket({ checked_in_at: '2027-01-18T13:40:00Z' })])
    renderApp(`/admin/check-in/${CODE}`)

    expect(await screen.findByText('Already checked in')).toBeInTheDocument()
    expect(screen.getByText(/Mon, 18 Jan, 7:10 PM/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument()
  })

  it('refuses a cancelled ticket', async () => {
    api(() => [200, ticket({ status: 'cancelled' })])
    renderApp(`/admin/check-in/${CODE}`)

    expect(await screen.findByText('Cancelled ticket')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Check in' })).not.toBeInTheDocument()
  })

  it('says an unknown code is not a ticket', async () => {
    api(() => [404, { detail: 'No ticket with that code' }])
    renderApp(`/admin/check-in/${CODE}`)

    expect(await screen.findByText('Invalid ticket')).toBeInTheDocument()
    expect(screen.getByText('No ticket with that code')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to Box office' })).toHaveAttribute('href', '/admin')
  })

  it('shows the API message if someone else checked it in first', async () => {
    api(
      () => [200, ticket()],
      () => [409, { detail: 'Already checked in at 7:10 PM IST, 18 Jan 2027' }],
    )
    renderApp(`/admin/check-in/${CODE}`)

    await userEvent.click(await screen.findByRole('button', { name: 'Check in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Already checked in at 7:10 PM IST, 18 Jan 2027')
  })
})

describe('Box office check-in box', () => {
  it('opens the check-in page for a typed code or a pasted link', async () => {
    fakeApi({
      'GET /api/auth/me': () => [200, ravi],
      'GET /api/events': () => [200, []],
      [`GET ${URL}`]: () => [200, ticket()],
    })
    const router = renderApp('/admin')

    await userEvent.type(await screen.findByLabelText('Ticket code'), `http://localhost:5173/admin/check-in/${CODE}`)
    await userEvent.click(screen.getByRole('button', { name: 'Find ticket' }))

    expect(router.state.location.pathname).toBe(`/admin/check-in/${CODE}`)
    expect(await screen.findByText('Valid ticket')).toBeInTheDocument()
  })
})
