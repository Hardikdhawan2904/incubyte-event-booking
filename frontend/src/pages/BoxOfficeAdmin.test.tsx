import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { tokenStore, type Event } from '../api'
import { fakeApi } from '../test/fakeApi'
import { renderApp } from '../test/renderApp'

const ravi = { id: 1, email: 'ravi@example.com', is_admin: true }

const pycon: Event = {
  id: 7,
  code: 'PYCON-IN-26',
  name: 'PyCon India 2026',
  venue: 'NIMHANS Convention Centre, Bengaluru',
  category: 'conference',
  starts_at: '2027-01-18T04:00:00Z',
  price: '1800.00',
  seats_available: 120,
}

type Handlers = Parameters<typeof fakeApi>[0]

function api(events: Event[], extra: Handlers = {}) {
  return fakeApi({
    'GET /api/auth/me': () => [200, ravi],
    'GET /api/events': () => [200, events],
    'GET /api/admin/events/attendance': () => [200, []],
    ...extra,
  })
}

const bodyOf = (fetchMock: ReturnType<typeof fakeApi>, method: string, url: string) => {
  const call = fetchMock.mock.calls.find(([u, init]) => u === url && init?.method === method)
  return call ? JSON.parse(call[1]?.body as string) : undefined
}

const row = async (name: string) => (await screen.findByText(name)).closest('tr')!

beforeEach(() => tokenStore.set('token-123'))
afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('Box office', () => {
  it('lists events with code, time in IST, price and seats left', async () => {
    api([pycon])
    renderApp('/admin')

    const ticket = await row('PyCon India 2026')
    expect(ticket).toHaveTextContent('PYCON-IN-26')
    expect(ticket).toHaveTextContent('Mon, 18 Jan, 9:30 AM')
    expect(ticket).toHaveTextContent('₹1,800')
    expect(ticket).toHaveTextContent('120')
  })

  it('adds an event, reading the time as IST', async () => {
    const events: Event[] = []
    const fetchMock = api(events, {
      'POST /api/events': (init) => {
        const body = JSON.parse(init.body as string)
        // Like the API: the code is saved in capitals.
        const created = { id: 8, ...body, code: body.code.toUpperCase(), starts_at: '2027-02-01T14:00:00Z' }
        events.push(created)
        return [201, created]
      },
    })
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'New event' }))
    const form = screen.getByRole('form', { name: 'New event' })
    await userEvent.type(within(form).getByLabelText('Code'), 'kuhad-mum')
    await userEvent.type(within(form).getByLabelText('Name'), 'Prateek Kuhad')
    await userEvent.type(within(form).getByLabelText('Venue'), 'NSCI Dome, Mumbai')
    await userEvent.selectOptions(within(form).getByLabelText('Category'), 'concert')
    await userEvent.type(within(form).getByLabelText('Starts (IST)'), '2027-02-01T19:30')
    await userEvent.type(within(form).getByLabelText('Price (₹)'), '2499')
    await userEvent.type(within(form).getByLabelText('Seats'), '500')
    await userEvent.click(within(form).getByRole('button', { name: 'Add event' }))

    await waitFor(() =>
      expect(bodyOf(fetchMock, 'POST', '/api/events')).toEqual({
        code: 'kuhad-mum',
        name: 'Prateek Kuhad',
        venue: 'NSCI Dome, Mumbai',
        category: 'concert',
        starts_at: '2027-02-01T19:30:00+05:30',
        price: '2499',
        seats_available: 500,
      }),
    )
    expect(await row('Prateek Kuhad')).toHaveTextContent('KUHAD-MUM')
    expect(screen.queryByRole('form', { name: 'New event' })).not.toBeInTheDocument()
  })

  it('shows the API error when the code is taken, keeping the form', async () => {
    api([pycon], { 'POST /api/events': () => [409, { detail: 'Event code PYCON-IN-26 already exists' }] })
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'New event' }))
    const form = screen.getByRole('form', { name: 'New event' })
    await userEvent.type(within(form).getByLabelText('Code'), 'PYCON-IN-26')
    await userEvent.type(within(form).getByLabelText('Name'), 'Again')
    await userEvent.type(within(form).getByLabelText('Venue'), 'Somewhere')
    await userEvent.type(within(form).getByLabelText('Starts (IST)'), '2027-02-01T19:30')
    await userEvent.type(within(form).getByLabelText('Price (₹)'), '100')
    await userEvent.type(within(form).getByLabelText('Seats'), '10')
    await userEvent.click(within(form).getByRole('button', { name: 'Add event' }))

    expect(await within(form).findByRole('alert')).toHaveTextContent('Event code PYCON-IN-26 already exists')
  })

  it('edits an event without sending seats', async () => {
    const fetchMock = api([pycon], { 'PUT /api/events/7': () => [200, pycon] })
    renderApp('/admin')

    await userEvent.click(within(await row('PyCon India 2026')).getByRole('button', { name: 'Edit' }))
    const form = screen.getByRole('form', { name: 'Edit PyCon India 2026' })
    expect(within(form).getByLabelText('Starts (IST)')).toHaveValue('2027-01-18T09:30')
    expect(within(form).queryByLabelText('Seats')).not.toBeInTheDocument()
    await userEvent.clear(within(form).getByLabelText('Price (₹)'))
    await userEvent.type(within(form).getByLabelText('Price (₹)'), '2000')
    await userEvent.click(within(form).getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(bodyOf(fetchMock, 'PUT', '/api/events/7')).toEqual({
        code: 'PYCON-IN-26',
        name: 'PyCon India 2026',
        venue: 'NIMHANS Convention Centre, Bengaluru',
        category: 'conference',
        starts_at: '2027-01-18T09:30:00+05:30',
        price: '2000',
      }),
    )
  })

  it('shows how many tickets are sold and how many are in', async () => {
    api([pycon], { 'GET /api/admin/events/attendance': () => [200, [{ event_id: 7, sold: 5, checked_in: 2 }]] })
    renderApp('/admin')

    expect(await within(await row('PyCon India 2026')).findByText('5 sold · 2 in')).toBeInTheDocument()
  })

  it('opens the guest list for an event', async () => {
    api([pycon], {
      'GET /api/admin/events/7/bookings': () => [200, [
        { id: 1, holder_email: 'asha@example.com', tickets: 2, booked_at: '2027-01-10T05:00:00Z', checked_in_at: '2027-01-18T03:45:00Z' },
        { id: 2, holder_email: 'vikram@example.com', tickets: 3, booked_at: '2027-01-11T05:00:00Z', checked_in_at: null },
      ]],
    })
    renderApp('/admin')

    await userEvent.click(within(await row('PyCon India 2026')).getByRole('button', { name: 'Guests' }))

    const list = await screen.findByRole('region', { name: 'Guest list for PyCon India 2026' })
    expect(list).toHaveTextContent('5 tickets · 2 checked in')
    const asha = within(list).getByText('asha@example.com').closest('li')!
    expect(asha).toHaveTextContent('2 tickets')
    expect(asha).toHaveTextContent('In at Mon, 18 Jan, 9:15 AM')
    expect(within(list).getByText('vikram@example.com').closest('li')).toHaveTextContent('Not in yet')
  })

  it('says so when nobody has booked yet', async () => {
    api([pycon], { 'GET /api/admin/events/7/bookings': () => [200, []] })
    renderApp('/admin')

    await userEvent.click(within(await row('PyCon India 2026')).getByRole('button', { name: 'Guests' }))

    expect(await screen.findByRole('region', { name: 'Guest list for PyCon India 2026' })).toHaveTextContent('No bookings yet.')
  })

  it('adds seats to an event', async () => {
    const fetchMock = api([pycon], { 'POST /api/events/7/add-seats': () => [200, { ...pycon, seats_available: 170 }] })
    renderApp('/admin')

    const ticket = await row('PyCon India 2026')
    await userEvent.click(within(ticket).getByRole('button', { name: 'Add seats' }))
    await userEvent.type(screen.getByLabelText('Seats to add to PyCon India 2026'), '50')
    await userEvent.click(screen.getByRole('button', { name: 'Add 50 seats' }))

    await waitFor(() => expect(bodyOf(fetchMock, 'POST', '/api/events/7/add-seats')).toEqual({ seats: 50 }))
  })

  it('deletes only after confirming', async () => {
    const fetchMock = api([pycon], { 'DELETE /api/events/7': () => [204] })
    renderApp('/admin')

    await userEvent.click(within(await row('PyCon India 2026')).getByRole('button', { name: 'Delete' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent("Delete PyCon India 2026? This can't be undone.")
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/events/7', expect.objectContaining({ method: 'DELETE' })),
    )
  })

  it('explains why an event with bookings cannot be deleted', async () => {
    api([pycon], {
      'DELETE /api/events/7': () => [409, { detail: "Can't delete: 2 people hold tickets for this event." }],
    })
    renderApp('/admin')

    await userEvent.click(within(await row('PyCon India 2026')).getByRole('button', { name: 'Delete' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))

    expect(await screen.findByRole('alert')).toHaveTextContent("Can't delete: 2 people hold tickets for this event.")
  })

  it('opens Edit under its own row and puts focus in the form', async () => {
    api([pycon])
    renderApp('/admin')

    const ticket = await row('PyCon India 2026')
    await userEvent.click(within(ticket).getByRole('button', { name: 'Edit' }))

    const form = screen.getByRole('form', { name: 'Edit PyCon India 2026' })
    expect(form.closest('tr')?.previousElementSibling).toBe(ticket)
    expect(within(form).getByLabelText('Code')).toHaveFocus()
  })

  it('puts focus in the New event form', async () => {
    api([pycon])
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'New event' }))

    expect(within(screen.getByRole('form', { name: 'New event' })).getByLabelText('Code')).toHaveFocus()
  })

  it('links every form label to its field explicitly', async () => {
    api([pycon])
    renderApp('/admin')

    await userEvent.click(await screen.findByRole('button', { name: 'New event' }))

    const labels = within(screen.getByRole('form', { name: 'New event' })).getAllByText(
      /^(Code|Category|Name|Venue|Starts \(IST\)|Price \(₹\)|Seats)$/,
    )
    expect(labels).toHaveLength(7)
    for (const label of labels) {
      const forId = label.closest('label')?.htmlFor
      expect(forId).toBeTruthy()
      expect(document.getElementById(forId!)).toBeInstanceOf(HTMLElement)
    }
  })

  it('sends non-admins back to What’s on', async () => {
    fakeApi({
      'GET /api/auth/me': () => [200, { ...ravi, is_admin: false }],
      'GET /api/events': () => [200, []],
    })
    const router = renderApp('/admin')

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})
