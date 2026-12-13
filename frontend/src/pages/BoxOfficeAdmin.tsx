import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { api, type Category, type Event, type Guest } from '../api'
import { codeFromInput } from '../checkIn'
import { fieldClass } from '../components/PasswordField'
import { formatEventDate, formatRupees, fromIstInput, toIstInput } from '../format'
import { attendanceLabel, guestTotals, type Attendance } from '../guestList'

const CATEGORIES: Category[] = ['concert', 'conference', 'sports', 'theatre']
const pill =
  'rounded-full px-4 py-2 text-[13px] font-semibold tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60'
const solid = `${pill} bg-ink text-paper hover:bg-signal`
const outline = `${pill} border border-ink hover:bg-ink/10`
const textButton =
  'inline-flex min-h-11 items-center whitespace-nowrap font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal focus-visible:outline-2 focus-visible:outline-signal'

type Panel =
  | { kind: 'form'; event?: Event }
  | { kind: 'seats' | 'delete' | 'guests'; id: number }
  | null

export function BoxOfficeAdmin() {
  const events = useQuery({ queryKey: ['events', '/api/events'], queryFn: () => api<Event[]>('/api/events') })
  // Under the 'events' key, so any change to events (or a check-in elsewhere, on refetch) refreshes the counts too.
  const attendance = useQuery({
    queryKey: ['events', '/api/admin/events/attendance'],
    queryFn: () => api<Attendance[]>('/api/admin/events/attendance'),
  })
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%] sm:text-[56px]">
            Box office (admin)
          </h1>
          <p className="mt-2 text-ink/70">Upcoming events. Times are in IST.</p>
        </div>
        {!(panel?.kind === 'form' && !panel.event) && (
          <button type="button" onClick={() => setPanel({ kind: 'form' })} className={solid}>
            New event
          </button>
        )}
      </div>

      {panel?.kind === 'form' && !panel.event && <EventForm onDone={close} />}

      <CheckInBox />

      {events.isPending && <p aria-busy="true" className="font-mono text-[13px] text-ink/70">Loading events…</p>}
      {events.isError && (
        <div role="alert" className="flex flex-col items-start gap-4 border border-ink p-6">
          <p className="font-display text-2xl font-bold">Couldn't load events.</p>
          <button type="button" onClick={() => events.refetch()} className={solid}>
            Try again
          </button>
        </div>
      )}
      {events.isSuccess && events.data.length === 0 && (
        <p className="border border-dashed border-ink p-6 font-display text-2xl font-bold">No upcoming events. Add one.</p>
      )}

      {events.isSuccess && events.data.length > 0 && (
        // On phones each row becomes a stacked card (no sideways scroll); a table from sm up.
        <div className="border border-ink bg-stock sm:overflow-x-auto">
          <table className="w-full text-left text-[14px] max-sm:block sm:min-w-[720px]">
            <thead className="border-b border-ink font-mono text-[12px] tracking-widest whitespace-nowrap text-ink/70 uppercase max-sm:hidden">
              <tr>
                <th className="p-3 font-normal">Code</th>
                <th className="p-3 font-normal">Event</th>
                <th className="p-3 font-normal">Starts</th>
                <th className="p-3 text-right font-normal">Price</th>
                <th className="p-3 text-right font-normal">Seats left</th>
                <th className="p-3 text-right font-normal">Sold</th>
                <th className="p-3 font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="max-sm:block">
              {events.data.map((event) => (
                <EventRow
                  key={event.id}
                  event={event}
                  sold={attendance.isSuccess ? attendanceLabel(attendance.data, event.id) : '–'}
                  panel={panel}
                  setPanel={setPanel}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function EventRow({ event, sold, panel, setPanel }: { event: Event; sold: string; panel: Panel; setPanel: (p: Panel) => void }) {
  const open =
    panel?.kind === 'form' ? (panel.event?.id === event.id ? 'edit' : null) : panel && panel.id === event.id ? panel.kind : null

  return (
    <>
      <tr className="border-b border-dashed border-ink/40 align-top last:border-b-0 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-4 max-sm:gap-y-1 max-sm:p-4">
        <td className="p-3 font-mono text-[13px] whitespace-nowrap max-sm:p-0">{event.code}</td>
        <td className="p-3 max-sm:order-first max-sm:col-span-2 max-sm:p-0">
          <p className="font-semibold">{event.name}</p>
          <p className="text-ink/70">{event.venue}</p>
        </td>
        <td className="p-3 font-mono text-[13px] max-sm:p-0 sm:whitespace-nowrap">
          <WhenNoSplit iso={event.starts_at} />
        </td>
        <td className="p-3 text-right font-mono max-sm:p-0 max-sm:text-left">
          <MobileLabel>Price</MobileLabel>
          {formatRupees(event.price)}
        </td>
        <td className={`p-3 text-right font-mono max-sm:p-0 max-sm:text-left ${event.seats_available === 0 ? 'text-signal' : ''}`}>
          <MobileLabel>Seats left</MobileLabel>
          {event.seats_available}
        </td>
        <td className="p-3 text-right font-mono whitespace-nowrap max-sm:col-span-2 max-sm:p-0 max-sm:text-left">
          <MobileLabel>Sold</MobileLabel>
          {sold}
        </td>
        <td className="p-3 max-sm:col-span-2 max-sm:p-0">
          <div className="flex flex-wrap justify-end gap-x-4 gap-y-2 max-sm:justify-start">
            <button type="button" onClick={() => setPanel({ kind: 'guests', id: event.id })} className={textButton}>
              Guests
            </button>
            <button type="button" onClick={() => setPanel({ kind: 'form', event })} className={textButton}>
              Edit
            </button>
            <button type="button" onClick={() => setPanel({ kind: 'seats', id: event.id })} className={textButton}>
              Add seats
            </button>
            <button type="button" onClick={() => setPanel({ kind: 'delete', id: event.id })} className={`${textButton} text-signal`}>
              Delete
            </button>
          </div>
        </td>
      </tr>
      {open && (
        <tr className="border-b border-dashed border-ink/40 bg-paper max-sm:block">
          <td colSpan={7} className="p-3 max-sm:block">
            {open === 'edit' && <EventForm event={event} onDone={() => setPanel(null)} />}
            {open === 'seats' && <AddSeats event={event} onDone={() => setPanel(null)} />}
            {open === 'delete' && <ConfirmDelete event={event} onDone={() => setPanel(null)} />}
            {open === 'guests' && <GuestList event={event} onDone={() => setPanel(null)} />}
          </td>
        </tr>
      )}
    </>
  )
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function GuestList({ event, onDone }: { event: Event; onDone: () => void }) {
  const guests = useQuery({
    queryKey: ['events', 'guests', event.id],
    queryFn: () => api<Guest[]>(`/api/admin/events/${event.id}/bookings`),
  })
  const totals = guests.isSuccess ? guestTotals(guests.data) : null

  return (
    <section aria-label={`Guest list for ${event.name}`} className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-xl font-bold">Guest list</h2>
        {totals && guests.data!.length > 0 && (
          <p className="font-mono text-[13px] text-ink/70">
            {plural(totals.tickets, 'ticket')} · {totals.checkedIn} checked in
          </p>
        )}
      </div>
      {guests.isPending && <p aria-busy="true" className="font-mono text-[13px] text-ink/70">Loading guests…</p>}
      {guests.isError && <p role="alert" className="text-signal">Couldn't load the guest list.</p>}
      {guests.isSuccess && guests.data.length === 0 && <p className="text-ink/70">No bookings yet.</p>}
      {guests.isSuccess && guests.data.length > 0 && (
        <ul className="flex flex-col">
          {guests.data.map((guest) => (
            <li key={guest.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t border-dashed border-ink/40 py-2">
              <span className="break-all">{guest.holder_email}</span>
              <span className="flex gap-4 font-mono text-[13px]">
                <span>{plural(guest.tickets, 'ticket')}</span>
                <span className={guest.checked_in_at ? 'text-sports' : 'text-ink/70'}>
                  {guest.checked_in_at ? `In at ${formatEventDate(guest.checked_in_at)}` : 'Not in yet'}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div>
        <button type="button" onClick={onDone} className={outline}>
          Close
        </button>
      </div>
    </section>
  )
}

/** The date may wrap on a phone, but "8:00 PM" stays together. */
function WhenNoSplit({ iso }: { iso: string }) {
  const when = formatEventDate(iso)
  const time = when.lastIndexOf(', ') + 2
  return (
    <>
      {when.slice(0, time)}
      <span className="whitespace-nowrap">{when.slice(time)}</span>
    </>
  )
}

function MobileLabel({ children }: { children: ReactNode }) {
  return <span className="mr-2 font-mono text-[12px] tracking-widest text-ink/70 uppercase sm:hidden">{children}</span>
}

function useEventsChanged() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: ['events'] })
}

function ErrorLine({ error }: { error: Error | null }) {
  return error ? (
    <p role="alert" className="font-mono text-[13px] text-signal">
      {error.message}
    </p>
  ) : null
}

function EventForm({ event, onDone }: { event?: Event; onDone: () => void }) {
  const eventsChanged = useEventsChanged()
  const formRef = useRef<HTMLFormElement>(null)
  const idBase = useId()
  const id = (name: string) => `${idBase}-${name}`

  // Focus (and so scroll to) the first field when the form opens.
  useEffect(() => formRef.current?.querySelector('input')?.focus(), [])

  const [fields, setFields] = useState({
    code: event?.code ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? ('concert' as Category),
    startsAt: event ? toIstInput(event.starts_at) : '',
    price: event ? String(Number(event.price)) : '',
    seats: '',
  })
  const set = (key: keyof typeof fields) => (e: { target: { value: string } }) => setFields({ ...fields, [key]: e.target.value })

  const save = useMutation({
    mutationFn: () => {
      const details = {
        code: fields.code,
        name: fields.name,
        venue: fields.venue,
        category: fields.category,
        starts_at: fromIstInput(fields.startsAt),
        price: fields.price,
      }
      // Seats are never sent on edit: the API rejects them there (use Add seats).
      return event
        ? api(`/api/events/${event.id}`, { method: 'PUT', body: details })
        : api('/api/events', { method: 'POST', body: { ...details, seats_available: Number(fields.seats) } })
    },
    onSuccess: async () => {
      await eventsChanged()
      onDone()
    },
  })

  function submit(e: FormEvent) {
    e.preventDefault()
    save.mutate()
  }

  const title = event ? `Edit ${event.name}` : 'New event'
  const label = 'flex flex-col gap-1'
  const caption = 'font-mono text-[13px] tracking-widest uppercase'

  return (
    <form ref={formRef} aria-label={title} onSubmit={submit} className="flex flex-col gap-4 border border-ink bg-stock p-4 sm:p-6">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={label}>
          <label htmlFor={id('code')} className={caption}>Code</label>
          <input id={id('code')} required aria-describedby={id('code-hint')} value={fields.code} onChange={set('code')} className={`${fieldClass} font-mono uppercase`} />
          <span id={id('code-hint')} className="text-[12px] text-ink/70">3–20 letters, numbers or dashes.</span>
        </div>
        <div className={label}>
          <label htmlFor={id('category')} className={caption}>Category</label>
          <select id={id('category')} value={fields.category} onChange={set('category')} className={`${fieldClass} capitalize`}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div className={label}>
          <label htmlFor={id('name')} className={caption}>Name</label>
          <input id={id('name')} required value={fields.name} onChange={set('name')} className={fieldClass} />
        </div>
        <div className={label}>
          <label htmlFor={id('venue')} className={caption}>Venue</label>
          <input id={id('venue')} required value={fields.venue} onChange={set('venue')} className={fieldClass} />
        </div>
        <div className={label}>
          <label htmlFor={id('starts')} className={caption}>Starts (IST)</label>
          <input id={id('starts')} type="datetime-local" required value={fields.startsAt} onChange={set('startsAt')} className={fieldClass} />
        </div>
        <div className={label}>
          <label htmlFor={id('price')} className={caption}>Price (₹)</label>
          <input id={id('price')} type="number" required min="0" step="0.01" value={fields.price} onChange={set('price')} className={fieldClass} />
        </div>
        {!event && (
          <div className={label}>
            <label htmlFor={id('seats')} className={caption}>Seats</label>
            <input id={id('seats')} type="number" required min="0" step="1" value={fields.seats} onChange={set('seats')} className={fieldClass} />
          </div>
        )}
      </div>
      {event && <p className="text-[13px] text-ink/70">Seats aren't edited here, so bookings made meanwhile aren't overwritten. Use Add seats.</p>}
      <ErrorLine error={save.error} />
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={save.isPending} className={solid}>
          {save.isPending ? 'Saving…' : event ? 'Save changes' : 'Add event'}
        </button>
        <button type="button" onClick={onDone} className={outline}>
          Cancel
        </button>
      </div>
    </form>
  )
}

function AddSeats({ event, onDone }: { event: Event; onDone: () => void }) {
  const eventsChanged = useEventsChanged()
  const [seats, setSeats] = useState('')
  const count = Number(seats)
  const add = useMutation({
    mutationFn: () => api(`/api/events/${event.id}/add-seats`, { method: 'POST', body: { seats: count } }),
    onSuccess: async () => {
      await eventsChanged()
      onDone()
    },
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        add.mutate()
      }}
      className="flex flex-wrap items-center gap-3"
    >
      <label className="flex items-center gap-2">
        <span className="font-mono text-[13px] tracking-widest uppercase">Seats to add</span>
        <input
          type="number"
          required
          min="1"
          step="1"
          aria-label={`Seats to add to ${event.name}`}
          value={seats}
          onChange={(e) => setSeats(e.target.value)}
          className={`${fieldClass} w-28`}
        />
      </label>
      <button type="submit" disabled={add.isPending} className={solid}>
        {count > 0 ? `Add ${count} ${count === 1 ? 'seat' : 'seats'}` : 'Add'}
      </button>
      <button type="button" onClick={onDone} className={outline}>
        Cancel
      </button>
      <ErrorLine error={add.error} />
    </form>
  )
}

function ConfirmDelete({ event, onDone }: { event: Event; onDone: () => void }) {
  const eventsChanged = useEventsChanged()
  const remove = useMutation({
    mutationFn: () => api(`/api/events/${event.id}`, { method: 'DELETE' }),
    onSuccess: async () => {
      await eventsChanged()
      onDone()
    },
  })

  return (
    <div role="alertdialog" aria-label={`Delete ${event.name}`} className="flex flex-wrap items-center gap-3">
      <p>Delete {event.name}? This can't be undone.</p>
      <button type="button" disabled={remove.isPending} onClick={() => remove.mutate()} className={`${pill} bg-signal text-paper hover:bg-ink`}>
        {remove.isPending ? 'Deleting…' : 'Yes, delete'}
      </button>
      <button type="button" onClick={onDone} className={outline}>
        Keep event
      </button>
      <ErrorLine error={remove.error} />
    </div>
  )
}

function CheckInBox() {
  const navigate = useNavigate()
  const id = useId()
  const [text, setText] = useState('')

  function find(e: FormEvent) {
    e.preventDefault()
    const code = codeFromInput(text)
    if (code) navigate(`/admin/check-in/${encodeURIComponent(code)}`)
  }

  return (
    <form onSubmit={find} aria-labelledby={`${id}-title`} className="flex flex-col gap-2 border border-ink bg-stock p-4 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-1">
        <h2 id={`${id}-title`} className="font-display text-xl font-bold">
          Check in a ticket
        </h2>
        <label htmlFor={id} className="font-mono text-[13px] tracking-widest uppercase">
          Ticket code
        </label>
        <input
          id={id}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Code or QR link"
          autoComplete="off"
          spellCheck={false}
          className={`${fieldClass} font-mono`}
        />
      </div>
      <button type="submit" className={solid}>
        Find ticket
      </button>
    </form>
  )
}
