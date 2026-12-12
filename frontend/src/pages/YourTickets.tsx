import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { QRCodeSVG } from 'qrcode.react'
import { useState } from 'react'
import { Link } from 'react-router'
import { api, type MyBooking } from '../api'
import { categoryStrip } from '../categories'
import { checkInState, checkInUrl } from '../checkIn'
import { formatEventDate, formatRupees } from '../format'

const pill =
  'rounded-full px-5 py-2 text-[13px] font-semibold tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60'

/** Upcoming events soonest first, then past ones most recent first. */
function soonestFirst(bookings: MyBooking[], now: number): MyBooking[] {
  const start = (b: MyBooking) => Date.parse(b.event.starts_at)
  const upcoming = bookings.filter((b) => start(b) > now).sort((a, b) => start(a) - start(b))
  const past = bookings.filter((b) => start(b) <= now).sort((a, b) => start(b) - start(a))
  return [...upcoming, ...past]
}

export function YourTickets() {
  const bookings = useQuery({ queryKey: ['bookings'], queryFn: () => api<MyBooking[]>('/api/bookings/me') })
  const [now] = useState(() => Date.now())

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%] sm:text-[56px]">
        Your tickets
      </h1>

      {bookings.isPending && (
        <div aria-busy="true" aria-label="Loading your tickets" className="flex flex-col gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-sm border border-ink/20 bg-ink/5 motion-reduce:animate-none" />
          ))}
        </div>
      )}

      {bookings.isError && (
        <div role="alert" className="flex flex-col items-start gap-4 border border-ink p-6">
          <p className="font-display text-2xl font-bold">Couldn't load your tickets.</p>
          <p className="text-ink/70">Your bookings are safe; we just couldn't reach the box office.</p>
          <button type="button" onClick={() => bookings.refetch()} className={`${pill} bg-ink text-paper hover:bg-signal`}>
            Try again
          </button>
        </div>
      )}

      {bookings.isSuccess && bookings.data.length === 0 && (
        <div className="flex flex-col items-start gap-4 border border-dashed border-ink p-6">
          <p className="font-display text-2xl font-bold">No tickets yet.</p>
          <Link to="/" className={`${pill} bg-ink text-paper hover:bg-signal`}>
            See what's on
          </Link>
        </div>
      )}

      {bookings.isSuccess && bookings.data.length > 0 && (
        <ul className="flex flex-col gap-4">
          {soonestFirst(bookings.data, now).map((b) => (
            <TicketStub key={b.id} booking={b} />
          ))}
        </ul>
      )}
    </div>
  )
}

function TicketStub({ booking }: { booking: MyBooking }) {
  const queryClient = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const cancelled = booking.status === 'cancelled'
  const state = checkInState(booking)
  const ticketWord = booking.tickets === 1 ? 'ticket' : 'tickets'
  const total = formatRupees(booking.total_price)

  const cancel = useMutation({
    mutationFn: () => api(`/api/bookings/${booking.id}/cancel`, { method: 'POST' }),
    onSuccess: async () => {
      setConfirming(false)
      // Seats go back on sale, so What's on is stale too.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
        queryClient.invalidateQueries({ queryKey: ['events'] }),
      ])
    },
  })

  return (
    <li
      className={`flex flex-col overflow-hidden rounded-sm border border-ink bg-stock sm:flex-row ${cancelled ? 'opacity-60' : ''}`}
    >
      <div aria-hidden className={`h-2 shrink-0 sm:h-auto sm:w-2 ${categoryStrip[booking.event.category]}`} />
      <div className="flex min-w-0 flex-1 flex-col gap-1 p-4 sm:p-5">
        <p className="font-mono text-[13px] text-ink/60">{formatEventDate(booking.event.starts_at)}</p>
        <p className={`font-display text-xl leading-tight font-bold ${cancelled ? 'line-through decoration-2' : ''}`}>
          {booking.event.name}
        </p>
        <p className="text-ink/70">{booking.event.venue}</p>
      </div>
      <div className="flex shrink-0 flex-col justify-center gap-2 border-t border-dashed border-ink p-4 sm:w-60 sm:border-t-0 sm:border-l sm:p-5">
        <p className="font-mono font-semibold">
          {booking.tickets} {ticketWord} · {total}
        </p>
        <p
          className={`self-start font-mono text-[12px] tracking-widest uppercase ${cancelled ? 'text-signal' : 'text-ink'}`}
        >
          {{ valid: 'Confirmed', used: 'Checked in', cancelled: 'Cancelled' }[state]}
          {state === 'valid' && !booking.can_cancel && <span className="text-ink/60"> · Event started</span>}
        </p>
        {state === 'valid' && (
          <div className="flex items-center gap-3">
            <QRCodeSVG
              value={checkInUrl(window.location.origin, booking.ticket_code)}
              size={88}
              role="img"
              aria-label="QR code to check in this ticket"
              className="shrink-0 border border-ink bg-paper p-1"
            />
            <p className="font-mono text-[12px] leading-snug break-all text-ink/70">
              Show at the door
              <br />
              <span className="text-ink">{booking.ticket_code}</span>
            </p>
          </div>
        )}
        {booking.can_cancel && !confirming && (
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="inline-flex min-h-11 items-center self-start font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal focus-visible:outline-2 focus-visible:outline-signal"
          >
            Cancel tickets
          </button>
        )}
        {confirming && (
          <div role="alertdialog" aria-label="Confirm cancellation" className="flex flex-col gap-3">
            <p className="text-[14px]">
              Cancel {booking.tickets} {ticketWord} for {booking.event.name}? {total} refund.
            </p>
            {cancel.isError && (
              <p role="alert" className="font-mono text-[13px] text-signal">
                {cancel.error.message}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={cancel.isPending}
                onClick={() => cancel.mutate()}
                className={`${pill} bg-signal text-paper hover:bg-ink`}
              >
                {cancel.isPending ? 'Cancelling…' : 'Yes, cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirming(false)
                  cancel.reset()
                }}
                className={`${pill} border border-ink hover:bg-ink/10`}
              >
                Keep tickets
              </button>
            </div>
          </div>
        )}
      </div>
    </li>
  )
}
