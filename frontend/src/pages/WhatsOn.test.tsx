import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore, type Event } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

const inFuture = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString()

const kuhad: Event = {
  id: 3,
  code: 'KUHAD-DEL',
  name: 'Prateek Kuhad: Silhouettes Tour',
  venue: 'JLN Indoor Stadium, Delhi',
  category: 'concert',
  starts_at: inFuture(9),
  price: '2499.00',
  seats_available: 340,
}
const pkl: Event = {
  id: 4,
  code: 'PKL-PUN-MUM',
  name: 'Pro Kabaddi: Puneri Paltan vs U Mumba',
  venue: 'Balewadi Sports Complex, Pune',
  category: 'sports',
  starts_at: inFuture(2),
  price: '350.00',
  seats_available: 150,
}

function api(events: Event[] = [kuhad, pkl], overrides = {}) {
  return fakeApi({
    'GET /api/auth/me': () => [200, { id: 1, email: 'asha@example.com', is_admin: false }],
    'GET /api/events': () => [200, events],
    'GET /api/events/search': () => [200, events],
    ...overrides,
  })
}

const calledUrls = (fetchMock: ReturnType<typeof api>) => fetchMock.mock.calls.map(([url]) => url as string)

beforeEach(() => {
  localStorage.clear()
  tokenStore.set('token-123')
})
afterEach(() => vi.unstubAllGlobals())

describe("What's on", () => {
  it('lists upcoming events as tickets', async () => {
    api()
    renderApp('/')

    expect(await screen.findByRole('heading', { name: 'Prateek Kuhad: Silhouettes Tour' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Pro Kabaddi: Puneri Paltan vs U Mumba' })).toBeInTheDocument()
  })

  it('filters by category through the URL', async () => {
    const fetchMock = api()
    const router = renderApp('/')

    await userEvent.click(await screen.findByRole('button', { name: 'Sports' }))

    expect(router.state.location.search).toBe('?category=sports')
    await waitFor(() => expect(calledUrls(fetchMock)).toContain('/api/events/search?category=sports'))
    expect(screen.getByRole('button', { name: 'Sports' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('searches by name as you type, after a short pause', async () => {
    const fetchMock = api()
    const router = renderApp('/')

    await userEvent.type(await screen.findByRole('searchbox', { name: 'Search events' }), 'kuhad')

    await waitFor(() => expect(router.state.location.search).toBe('?q=kuhad'))
    await waitFor(() => expect(calledUrls(fetchMock)).toContain('/api/events/search?name=kuhad'))
    expect(calledUrls(fetchMock)).not.toContain('/api/events/search?name=k') // not one request per keystroke
  })

  it('says so in plain words when nothing matches', async () => {
    api([])
    renderApp('/?when=week')

    expect(await screen.findByText('Nothing on this week. Try a wider date range.')).toBeInTheDocument()
  })

  it('books tickets, confirms with a toast and shows the seat count drop', async () => {
    let seats = 340
    const fetchMock = api(undefined, {
      'GET /api/events': () => [200, [{ ...kuhad, seats_available: seats }]],
      'POST /api/events/3/book': () => {
        seats -= 2
        return [201, { id: 9, event_id: 3, tickets: 2, status: 'confirmed' }]
      },
    })
    renderApp('/')

    const card = (await screen.findByRole('heading', { name: kuhad.name })).closest('article')!
    await userEvent.click(within(card).getByRole('button', { name: 'Book' }))
    await userEvent.click(screen.getByRole('button', { name: 'One more ticket' }))
    await userEvent.click(screen.getByRole('button', { name: 'Book 2 tickets · ₹4,998' }))

    const [, init] = fetchMock.mock.calls.find(([url]) => url === '/api/events/3/book')!
    expect(init?.body).toBe('{"tickets":2}')
    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('2 tickets booked for Prateek Kuhad: Silhouettes Tour.')
    expect(within(toast).getByRole('link', { name: 'View your tickets' })).toHaveAttribute('href', '/tickets')
    expect(await screen.findByText('338 seats left')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens the book modal straight from a ?book= link', async () => {
    api()
    renderApp('/?book=3')

    expect(await screen.findByRole('dialog', { name: kuhad.name })).toBeInTheDocument()
  })

  it('offers a retry when events fail to load', async () => {
    let fail = true
    api(undefined, { 'GET /api/events': () => (fail ? [500, {}] : [200, [kuhad]]) })
    renderApp('/')

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load events.")
    fail = false
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: kuhad.name })).toBeInTheDocument()
  })
})
