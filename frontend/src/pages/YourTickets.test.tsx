import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore, type MyBooking } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

const asha = { id: 1, email: 'asha@example.com', is_admin: false }

function booking(overrides: Partial<MyBooking> = {}): MyBooking {
  return {
    id: 1,
    event_id: 3,
    tickets: 2,
    unit_price: '2499.00',
    total_price: '4998.00',
    booked_at: '2026-12-01T10:00:00Z',
    status: 'confirmed',
    ticket_code: 'Tk7_aB-9xQ2mZ4pL0wE3rS',
    checked_in_at: null,
    can_cancel: true,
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

function api(bookings: () => [number, unknown?], cancel: () => [number, unknown?] = () => [200, {}]) {
  return fakeApi({
    'GET /api/auth/me': () => [200, asha],
    'GET /api/bookings/me': bookings,
    'POST /api/bookings/1/cancel': cancel,
  })
}

const row = async (name: string) => (await screen.findByText(name)).closest('li')!

beforeEach(() => tokenStore.set('token-123'))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Your tickets', () => {
  it('shows a QR code for check-in and the ticket code as text', async () => {
    api(() => [200, [booking()]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(within(ticket).getByRole('img', { name: 'QR code to check in this ticket' })).toBeInTheDocument()
    expect(ticket).toHaveTextContent('Tk7_aB-9xQ2mZ4pL0wE3rS')
  })

  it('shows a checked-in ticket as used, with no QR code and no cancel', async () => {
    api(() => [200, [booking({ checked_in_at: '2027-01-18T13:40:00Z', can_cancel: false })]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(ticket).toHaveTextContent('Checked in')
    expect(within(ticket).queryByRole('img', { name: /QR code/ })).not.toBeInTheDocument()
    expect(within(ticket).queryByRole('button', { name: 'Cancel tickets' })).not.toBeInTheDocument()
  })

  it('shows no QR code for a cancelled booking', async () => {
    api(() => [200, [booking({ status: 'cancelled', can_cancel: false })]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(within(ticket).queryByRole('img', { name: /QR code/ })).not.toBeInTheDocument()
  })

  it('shows each booking with date, event, venue, tickets and total', async () => {
    api(() => [200, [booking()]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(ticket).toHaveTextContent('Mon, 18 Jan, 7:30 PM')
    expect(ticket).toHaveTextContent('NSCI Dome, Mumbai')
    expect(ticket).toHaveTextContent('2 tickets · ₹4,998')
    expect(ticket).toHaveTextContent('Confirmed')
  })

  it('marks cancelled bookings and offers no cancel', async () => {
    api(() => [200, [booking({ status: 'cancelled', can_cancel: false })]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(ticket).toHaveTextContent('Cancelled')
    expect(within(ticket).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument()
  })

  it('offers no cancel once the event has started', async () => {
    api(() => [200, [booking({ can_cancel: false })]])
    renderApp('/tickets')

    const ticket = await row('Prateek Kuhad: Silhouettes Tour')
    expect(ticket).toHaveTextContent('Event started')
    expect(within(ticket).queryByRole('button', { name: /cancel/i })).not.toBeInTheDocument()
  })

  it('cancels after saying exactly what happens, then shows it cancelled', async () => {
    let cancelled = false
    const fetchMock = api(
      () => [200, [booking(cancelled ? { status: 'cancelled', can_cancel: false } : {})]],
      () => {
        cancelled = true
        return [200, {}]
      },
    )
    renderApp('/tickets')

    await userEvent.click(within(await row('Prateek Kuhad: Silhouettes Tour')).getByRole('button', { name: 'Cancel tickets' }))
    const confirm = screen.getByRole('alertdialog')
    expect(confirm).toHaveTextContent('Cancel 2 tickets for Prateek Kuhad: Silhouettes Tour? ₹4,998 refund.')
    await userEvent.click(within(confirm).getByRole('button', { name: 'Yes, cancel' }))

    expect(fetchMock).toHaveBeenCalledWith('/api/bookings/1/cancel', expect.objectContaining({ method: 'POST' }))
    await waitFor(async () => expect(await row('Prateek Kuhad: Silhouettes Tour')).toHaveTextContent('Cancelled'))
  })

  it('keeps the tickets when the visitor backs out', async () => {
    const fetchMock = api(() => [200, [booking()]])
    renderApp('/tickets')

    await userEvent.click(within(await row('Prateek Kuhad: Silhouettes Tour')).getByRole('button', { name: 'Cancel tickets' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep tickets' }))

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalledWith('/api/bookings/1/cancel', expect.anything())
  })

  it('shows the API error if cancelling fails', async () => {
    api(() => [200, [booking()]], () => [409, { detail: 'Event has already started' }])
    renderApp('/tickets')

    await userEvent.click(within(await row('Prateek Kuhad: Silhouettes Tour')).getByRole('button', { name: 'Cancel tickets' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, cancel' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Event has already started')
  })

  it('points to what is on when there are no tickets yet', async () => {
    api(() => [200, []])
    renderApp('/tickets')

    expect(await screen.findByText('No tickets yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: "See what's on" })).toHaveAttribute('href', '/')
  })

  it('says so and offers a retry when tickets cannot load', async () => {
    let calls = 0
    api(() => (++calls === 1 ? [500, {}] : [200, [booking()]]))
    renderApp('/tickets')

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load your tickets.")
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Prateek Kuhad: Silhouettes Tour')).toBeInTheDocument()
  })

  it('lists upcoming events soonest first, then past ones most recent first', async () => {
    const at = (id: number, name: string, starts_at: string) =>
      booking({ id, event: { ...booking().event, id, name, starts_at } })
    api(() => [200, [
      at(1, 'Booked first, on in March', '2099-03-01T14:00:00Z'),
      at(2, 'Long gone', '2020-01-01T14:00:00Z'),
      at(3, 'On in January', '2099-01-01T14:00:00Z'),
      at(4, 'Just finished', '2026-01-01T14:00:00Z'),
    ]])
    renderApp('/tickets')

    await screen.findByText('On in January')
    const names = screen.getAllByRole('listitem').map((li) => li.querySelector('p:nth-of-type(2)')?.textContent)
    expect(names).toEqual(['On in January', 'Booked first, on in March', 'Just finished', 'Long gone'])
  })
})
