import { useEffect, useRef, useState } from 'react'
import type { Event } from '../api'
import { formatEventDate, formatRupees, totalPrice } from '../format'

// The API rejects more than this in one booking (BookingRequest in the backend).
const MAX_TICKETS_PER_BOOKING = 10

type Props = {
  event: Event
  onConfirm: (tickets: number) => Promise<void>
  onClose: () => void
}

export function BookModal({ event, onConfirm, onClose }: Props) {
  const [tickets, setTickets] = useState(1)
  const [error, setError] = useState<string | null>(null)
  const [booking, setBooking] = useState(false)
  const confirmButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    confirmButton.current?.focus()
    const closeOnEscape = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', closeOnEscape)
    return () => {
      window.removeEventListener('keydown', closeOnEscape)
      opener?.focus() // keyboard users land back on the Book button they came from
    }
  }, [onClose])

  const maxTickets = Math.min(event.seats_available, MAX_TICKETS_PER_BOOKING)
  const atBookingLimit = tickets >= MAX_TICKETS_PER_BOOKING && event.seats_available > MAX_TICKETS_PER_BOOKING
  const total = formatRupees(totalPrice(event.price, tickets))
  const label = `Book ${tickets} ${tickets === 1 ? 'ticket' : 'tickets'} · ${total}`

  async function bookTickets() {
    setBooking(true)
    setError(null)
    try {
      await onConfirm(tickets)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
    } finally {
      setBooking(false)
    }
  }

  const stepper =
    'size-10 rounded-full border border-ink font-mono text-xl leading-none hover:bg-ink hover:text-paper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:hover:text-ink'

  return (
    <div className="fixed inset-0 z-20 flex items-end justify-center bg-ink/50 sm:items-center sm:p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full rounded-t-xl border border-ink bg-stock p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] animate-[sheet_200ms_ease-out] motion-reduce:animate-none sm:max-w-md sm:rounded-sm sm:pb-6 sm:animate-none"
      >
        <p className="font-mono text-[13px] tracking-widest text-ink/60 uppercase">
          {formatEventDate(event.starts_at)}
        </p>
        <h2
          id="book-title"
          className="mt-2 font-display text-[40px] leading-[0.95] font-extrabold tracking-tight uppercase [font-stretch:75%]"
        >
          {event.name}
        </h2>
        <p className="mt-2 text-ink/80">{event.venue}</p>

        <div className="mt-6 flex items-center justify-between border-y border-dashed border-ink py-4">
          <button
            type="button"
            aria-label="One fewer ticket"
            className={stepper}
            disabled={tickets <= 1 || booking}
            onClick={() => setTickets(tickets - 1)}
          >
            −
          </button>
          <p className="font-mono font-semibold" aria-live="polite">
            {tickets} × {formatRupees(event.price)} = {total}
          </p>
          <button
            type="button"
            aria-label="One more ticket"
            className={stepper}
            disabled={tickets >= maxTickets || booking}
            onClick={() => setTickets(tickets + 1)}
          >
            +
          </button>
        </div>
        {atBookingLimit && <p className="mt-2 font-mono text-[13px] text-ink/70">Up to {MAX_TICKETS_PER_BOOKING} tickets per booking.</p>}

        {error && (
          <p role="alert" className="mt-4 font-mono text-[13px] text-signal">
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-4 py-2 text-[13px] font-semibold tracking-wider uppercase hover:underline focus-visible:outline-2 focus-visible:outline-signal"
          >
            Not now
          </button>
          <button
            ref={confirmButton}
            type="button"
            disabled={booking}
            onClick={bookTickets}
            className="rounded-full bg-ink px-6 py-2 text-[13px] font-semibold tracking-wider text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60"
          >
            {booking ? 'Booking…' : label}
          </button>
        </div>
      </div>
    </div>
  )
}
