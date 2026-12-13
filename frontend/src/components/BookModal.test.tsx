import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, type Event } from '../api'
import { BookModal } from './BookModal'

const gig: Event = {
  id: 3,
  code: 'KUHAD-DEL',
  name: 'Prateek Kuhad: Silhouettes Tour',
  venue: 'JLN Indoor Stadium, Delhi',
  category: 'concert',
  starts_at: '2030-01-18T14:00:00Z',
  price: '4500.00',
  seats_available: 3,
}

function renderModal(onConfirm = vi.fn().mockResolvedValue(undefined), onClose = vi.fn(), event = gig) {
  render(<BookModal event={event} onConfirm={onConfirm} onClose={onClose} />)
  return { onConfirm, onClose }
}

const more = () => screen.getByRole('button', { name: 'One more ticket' })
const fewer = () => screen.getByRole('button', { name: 'One fewer ticket' })

describe('BookModal', () => {
  it('starts at one ticket with the live total and an honest button label', () => {
    renderModal()

    expect(screen.getByRole('dialog', { name: 'Prateek Kuhad: Silhouettes Tour' })).toBeInTheDocument()
    expect(screen.getByText('1 × ₹4,500 = ₹4,500')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Book 1 ticket · ₹4,500' })).toBeInTheDocument()
    expect(fewer()).toBeDisabled()
  })

  it('updates the total as tickets are added', async () => {
    renderModal()

    await userEvent.click(more())

    expect(screen.getByText('2 × ₹4,500 = ₹9,000')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Book 2 tickets · ₹9,000' })).toBeInTheDocument()
  })

  it('cannot go above the seats left', async () => {
    renderModal()

    await userEvent.click(more())
    await userEvent.click(more())

    expect(screen.getByText('3 × ₹4,500 = ₹13,500')).toBeInTheDocument()
    expect(more()).toBeDisabled()
  })

  it('stops at 10 tickets a booking, and says so', async () => {
    renderModal(undefined, undefined, { ...gig, seats_available: 50 })

    expect(screen.queryByText(/up to 10 tickets/i)).not.toBeInTheDocument()
    for (let i = 0; i < 9; i++) await userEvent.click(more())

    expect(screen.getByText('10 × ₹4,500 = ₹45,000')).toBeInTheDocument()
    expect(more()).toBeDisabled()
    expect(screen.getByText('Up to 10 tickets per booking.')).toBeInTheDocument()
  })

  it('confirms with the chosen number of tickets', async () => {
    const { onConfirm } = renderModal()

    await userEvent.click(more())
    await userEvent.click(screen.getByRole('button', { name: 'Book 2 tickets · ₹9,000' }))

    expect(onConfirm).toHaveBeenCalledWith(2)
  })

  it('shows why the API refused, and lets the user try again', async () => {
    renderModal(vi.fn().mockRejectedValue(new ApiError(409, 'Only 1 seat available')))

    await userEvent.click(screen.getByRole('button', { name: 'Book 1 ticket · ₹4,500' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat available')
    expect(screen.getByRole('button', { name: 'Book 1 ticket · ₹4,500' })).toBeEnabled()
  })

  it('closes on Escape', async () => {
    const { onClose } = renderModal()

    await userEvent.keyboard('{Escape}')

    expect(onClose).toHaveBeenCalled()
  })
})
