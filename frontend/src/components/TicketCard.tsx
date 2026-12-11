import type { Category, Event } from '../api'
import { formatEventDate, formatRupees } from '../format'
import { ticketState } from '../ticketState'

export const categoryStrip: Record<Category, string> = {
  concert: 'bg-concert',
  conference: 'bg-conference',
  sports: 'bg-sports',
  theatre: 'bg-theatre',
}

const bookLabel = { available: 'Book', 'few-left': 'Book', 'sold-out': 'Sold out', started: 'Started' }

type Props = { event: Event; now: Date; onBook: (event: Event) => void }

export function TicketCard({ event, now, onBook }: Props) {
  const state = ticketState(event, now)
  const bookable = state === 'available' || state === 'few-left'

  return (
    <article
      className={`relative flex overflow-hidden rounded-sm border border-ink bg-stock transition-transform duration-150 hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 ${
        state === 'started' ? 'opacity-55 grayscale' : ''
      }`}
    >
      <div className={`w-2 shrink-0 ${categoryStrip[event.category]}`} />

      <div className="flex min-w-0 flex-1 flex-col sm:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-2 p-4 sm:p-6">
          <p className="font-mono text-[13px] tracking-widest text-ink/60 uppercase">{event.category}</p>
          <h2 className="font-display text-[28px] leading-[1.05] font-bold tracking-tight">{event.name}</h2>
          <p className="text-ink/80">{event.venue}</p>
          <p className="mt-auto pt-2 font-mono font-medium">{formatEventDate(event.starts_at)}</p>
        </div>

        {/* Perforation: a dashed rule plus two notches punched out of the card's edges
            (left/right on phones where the stub sits below, top/bottom on wider screens). */}
        <div className="relative border-t border-dashed border-ink sm:border-t-0 sm:border-l">
          <span className="absolute -top-3 -left-5 size-6 rounded-full border border-ink bg-paper sm:-left-3" />
          <span className="absolute -top-3 -right-3 size-6 rounded-full border border-ink bg-paper sm:top-auto sm:right-auto sm:-bottom-3 sm:-left-3" />
        </div>

        <div className="flex shrink-0 flex-col gap-2 p-4 sm:w-44 sm:p-6">
          <p className="font-mono font-semibold">From {formatRupees(event.price)}</p>
          <p className="font-mono text-[13px] tracking-wider uppercase">
            {state === 'few-left' && <span className="mr-2 text-signal">Few left</span>}
            <span className={state === 'few-left' ? 'text-signal' : 'text-ink/60'}>
              {event.seats_available} {event.seats_available === 1 ? 'seat' : 'seats'} left
            </span>
          </p>
          <p className="font-mono text-[13px] tracking-wider text-ink/60">{event.code}</p>
          <button
            type="button"
            disabled={!bookable}
            onClick={() => onBook(event)}
            className="mt-auto rounded-full bg-ink px-4 py-2 text-[13px] font-semibold tracking-wider text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:cursor-not-allowed disabled:bg-ink/15 disabled:text-ink/50"
          >
            {bookLabel[state]}
          </button>
        </div>
      </div>

      {state === 'sold-out' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-hidden>
          <span className="-rotate-12 rounded-sm border-4 border-signal px-4 py-1 font-display text-[28px] font-extrabold tracking-widest text-signal/85">
            SOLD OUT
          </span>
        </div>
      )}
    </article>
  )
}
