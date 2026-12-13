import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, type Category, type Event } from '../api'
import { BookModal } from '../components/BookModal'
import { TicketCard } from '../components/TicketCard'
import { Toast } from '../components/Toast'
import { PRICE_CHIPS, WHEN_CHIPS, eventsQuery } from '../filters'

const CATEGORY_CHIPS: { value: '' | Category; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'concert', label: 'Concerts' },
  { value: 'conference', label: 'Conferences' },
  { value: 'sports', label: 'Sports' },
  { value: 'theatre', label: 'Theatre' },
]

const TYPING_PAUSE_MS = 300

export function WhatsOn() {
  const [params, setParams] = useSearchParams()
  const queryClient = useQueryClient()
  // Fixed per visit: a fresh Date each render would change the "this week" query and refetch forever.
  const [now] = useState(() => new Date())
  const [booked, setBooked] = useState<{ tickets: number; name: string } | null>(null)

  const path = eventsQuery(params, now)
  const events = useQuery({ queryKey: ['events', path], queryFn: () => api<Event[]>(path) })

  const bookingId = Number(params.get('book'))
  const bookingEvent = events.data?.find((e) => e.id === bookingId)

  const setParam = useCallback(
    (key: string, value: string, replace = false) => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (value) next.set(key, value)
          else next.delete(key)
          return next
        },
        { replace },
      )
    },
    [setParams],
  )

  async function bookTickets(event: Event, tickets: number) {
    await api(`/api/events/${event.id}/book`, { method: 'POST', body: { tickets } })
    setParam('book', '', true)
    setBooked({ tickets, name: event.name })
    await queryClient.invalidateQueries({ queryKey: ['events'] })
    queryClient.invalidateQueries({ queryKey: ['bookings'] })
  }

  const closeModal = useCallback(() => setParam('book', '', true), [setParam])
  const dismissToast = useCallback(() => setBooked(null), [])
  const filtered = path !== '/api/events'

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%] sm:text-[56px]">
          What's on
        </h1>
        <SearchFields params={params} setParam={setParam} />
        <div className="flex flex-col gap-2">
          <ChipRow label="Category" chips={CATEGORY_CHIPS} current={params.get('category') ?? ''} onPick={(v) => setParam('category', v)} />
          <ChipRow label="When" chips={WHEN_CHIPS} current={params.get('when') ?? ''} onPick={(v) => setParam('when', v)} />
          <ChipRow label="Price" chips={PRICE_CHIPS} current={params.get('price') ?? ''} onPick={(v) => setParam('price', v)} />
        </div>
      </div>

      {events.isPending && <LoadingTickets />}

      {events.isError && (
        <div role="alert" className="flex flex-col items-start gap-4 border border-ink p-6">
          <p className="font-display text-2xl font-bold">Couldn't load events.</p>
          <p className="text-ink/70">The box office didn't answer. Check your connection and try again.</p>
          <button
            type="button"
            onClick={() => events.refetch()}
            className="rounded-full bg-ink px-6 py-2 text-[13px] font-semibold tracking-wider text-paper uppercase hover:bg-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
          >
            Try again
          </button>
        </div>
      )}

      {events.isSuccess && events.data.length === 0 && (
        <div className="flex flex-col items-start gap-4 border border-dashed border-ink p-6">
          <p className="font-display text-2xl font-bold">{emptyMessage(params.get('when'), filtered)}</p>
          {filtered && (
            <button
              type="button"
              onClick={() => setParams({})}
              className="font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal focus-visible:outline-2 focus-visible:outline-signal"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {events.isSuccess && events.data.length > 0 && (
        <div className="grid gap-6 lg:grid-cols-2">
          {events.data.map((event) => (
            <TicketCard key={event.id} event={event} now={now} onBook={(e) => setParam('book', String(e.id))} />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookModal event={bookingEvent} onConfirm={(tickets) => bookTickets(bookingEvent, tickets)} onClose={closeModal} />
      )}

      {booked && (
        <Toast onDismiss={dismissToast}>
          <p className="font-semibold">
            {booked.tickets} {booked.tickets === 1 ? 'ticket' : 'tickets'} booked for {booked.name}.
          </p>
          <Link to="/tickets" className="font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal">
            View your tickets
          </Link>
        </Toast>
      )}
    </div>
  )
}

function emptyMessage(when: string | null, filtered: boolean): string {
  if (when === 'week') return 'Nothing on this week. Try a wider date range.'
  if (when === 'month') return 'Nothing on this month. Try a wider date range.'
  if (filtered) return 'Nothing matches those filters. Try removing one.'
  return 'Nothing on sale right now. Check back soon.'
}

type SetParam = (key: string, value: string, replace?: boolean) => void

function SearchFields({ params, setParam }: { params: URLSearchParams; setParam: SetParam }) {
  const [name, setName] = useState(params.get('q') ?? '')
  const [venue, setVenue] = useState(params.get('venue') ?? '')
  const urlName = params.get('q') ?? ''
  const urlVenue = params.get('venue') ?? ''

  // Back/forward changes the URL under us: show what the URL says (adjusted during render, not in an effect).
  const [seen, setSeen] = useState({ urlName, urlVenue })
  if (seen.urlName !== urlName || seen.urlVenue !== urlVenue) {
    setSeen({ urlName, urlVenue })
    setName(urlName)
    setVenue(urlVenue)
  }

  // Typing updates the URL after a pause; replace, so Back skips individual keystrokes.
  useEffect(() => {
    if (name === urlName) return
    const timer = window.setTimeout(() => setParam('q', name, true), TYPING_PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [name, urlName, setParam])
  useEffect(() => {
    if (venue === urlVenue) return
    const timer = window.setTimeout(() => setParam('venue', venue, true), TYPING_PAUSE_MS)
    return () => window.clearTimeout(timer)
  }, [venue, urlVenue, setParam])

  const field =
    'w-full rounded-sm border border-ink bg-stock px-4 py-2 placeholder:text-ink/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal'

  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <input type="search" aria-label="Search events" placeholder="Artist, team, show…" value={name} onChange={(e) => setName(e.target.value)} className={`${field} sm:flex-[2]`} />
      <input type="search" aria-label="Venue or city" placeholder="Venue or city" value={venue} onChange={(e) => setVenue(e.target.value)} className={`${field} sm:flex-1`} />
    </div>
  )
}

type Chip = { value: string; label: string }

function ChipRow({ label, chips, current, onPick }: { label: string; chips: readonly Chip[]; current: string; onPick: (value: string) => void }) {
  return (
    // The label stays outside the row that scrolls sideways on phones, so it never slides away.
    <div role="group" aria-label={label} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2">
      <span className="font-mono text-[13px] tracking-widest text-ink/60 uppercase sm:w-20 sm:shrink-0">{label}</span>
      <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        {chips.map((chip) => (
          <button
            key={chip.value}
            type="button"
            aria-pressed={current === chip.value}
            onClick={() => onPick(chip.value)}
            className="shrink-0 rounded-full border border-ink px-4 py-1 text-[13px] hover:bg-ink/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal aria-pressed:bg-ink aria-pressed:text-paper"
          >
            {chip.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function LoadingTickets() {
  return (
    <div className="grid gap-6 lg:grid-cols-2" aria-busy="true" aria-label="Loading events">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="h-52 animate-pulse rounded-sm border border-ink/20 bg-ink/5 motion-reduce:animate-none" />
      ))}
    </div>
  )
}
