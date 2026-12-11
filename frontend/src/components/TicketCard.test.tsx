import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Event } from '../api'
import { TicketCard } from './TicketCard'

const now = new Date('2030-01-01T12:00:00Z')
const pycon: Event = {
  id: 7,
  code: 'PYCON-IN-26',
  name: 'PyCon India 2026',
  venue: 'NIMHANS Convention Centre, Bengaluru',
  category: 'conference',
  starts_at: '2030-01-18T04:00:00Z',
  price: '1800.00',
  seats_available: 120,
}

function renderCard(overrides: Partial<Event> = {}, onBook = vi.fn()) {
  render(<TicketCard event={{ ...pycon, ...overrides }} now={now} onBook={onBook} />)
  return onBook
}

describe('TicketCard', () => {
  it('shows the name, venue, IST date and the single ticket price, but not the internal code', () => {
    renderCard()

    expect(screen.getByRole('heading', { name: 'PyCon India 2026' })).toBeInTheDocument()
    expect(screen.getByText('NIMHANS Convention Centre, Bengaluru')).toBeInTheDocument()
    expect(screen.getByText('Fri, 18 Jan, 9:30 AM')).toBeInTheDocument()
    expect(screen.getByText('₹1,800')).toBeInTheDocument()
    expect(screen.queryByText(/From/)).not.toBeInTheDocument()
    expect(screen.queryByText('PYCON-IN-26')).not.toBeInTheDocument()
    expect(screen.getByText('120 seats left')).toBeInTheDocument()
  })

  it('calls onBook with the event when Book is pressed', async () => {
    const onBook = renderCard()

    await userEvent.click(screen.getByRole('button', { name: 'Book' }))

    expect(onBook).toHaveBeenCalledWith(expect.objectContaining({ id: 7 }))
  })

  it('flags few seats left', () => {
    renderCard({ seats_available: 3 })

    expect(screen.getByText('Few left')).toBeInTheDocument()
    expect(screen.getByText('3 seats left')).toBeInTheDocument()
  })

  it('stamps sold-out events and disables booking', () => {
    renderCard({ seats_available: 0 })

    expect(screen.getByText('SOLD OUT')).toBeInTheDocument() // the rubber stamp
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled()
  })

  it('disables booking once the event has started', () => {
    renderCard({ starts_at: '2030-01-01T11:00:00Z' })

    expect(screen.getByRole('button', { name: 'Started' })).toBeDisabled()
  })
})
