import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, type Category, type Event } from '../api'
import { fieldClass } from '../components/PasswordField'
import { formatEventDate, formatRupees, fromIstInput, toIstInput } from '../format'

const CATEGORIES: Category[] = ['concert', 'conference', 'sports', 'theatre']
const pill =
  'rounded-full px-4 py-2 text-[13px] font-semibold tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60'
const solid = `${pill} bg-ink text-paper hover:bg-signal`
const outline = `${pill} border border-ink hover:bg-ink/10`
const textButton =
  'inline-flex min-h-11 items-center font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal focus-visible:outline-2 focus-visible:outline-signal'

type Panel = { kind: 'form'; event?: Event } | { kind: 'seats'; id: number } | { kind: 'delete'; id: number } | null

export function BoxOfficeAdmin() {
  const events = useQuery({ queryKey: ['events', '/api/events'], queryFn: () => api<Event[]>('/api/events') })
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
        {panel?.kind !== 'form' && (
          <button type="button" onClick={() => setPanel({ kind: 'form' })} className={solid}>
            New event
          </button>
        )}
      </div>

      {panel?.kind === 'form' && <EventForm key={panel.event?.id ?? 'new'} event={panel.event} onDone={close} />}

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
        <div className="overflow-x-auto border border-ink bg-stock">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead className="border-b border-ink font-mono text-[12px] tracking-widest text-ink/70 uppercase">
              <tr>
                <th className="p-3 font-normal">Code</th>
                <th className="p-3 font-normal">Event</th>
                <th className="p-3 font-normal">Starts</th>
                <th className="p-3 text-right font-normal">Price</th>
                <th className="p-3 text-right font-normal">Seats left</th>
                <th className="p-3 font-normal"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {events.data.map((event) => (
                <EventRow key={event.id} event={event} panel={panel} setPanel={setPanel} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function EventRow({ event, panel, setPanel }: { event: Event; panel: Panel; setPanel: (p: Panel) => void }) {
  const open = panel && panel.kind !== 'form' && panel.id === event.id ? panel.kind : null

  return (
    <>
      <tr className="border-b border-dashed border-ink/40 align-top last:border-b-0">
        <td className="p-3 font-mono text-[13px]">{event.code}</td>
        <td className="p-3">
          <p className="font-semibold">{event.name}</p>
          <p className="text-ink/70">{event.venue}</p>
        </td>
        <td className="p-3 font-mono text-[13px] whitespace-nowrap">{formatEventDate(event.starts_at)}</td>
        <td className="p-3 text-right font-mono">{formatRupees(event.price)}</td>
        <td className={`p-3 text-right font-mono ${event.seats_available === 0 ? 'text-signal' : ''}`}>{event.seats_available}</td>
        <td className="p-3">
          <div className="flex justify-end gap-4">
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
        <tr className="border-b border-dashed border-ink/40 bg-paper">
          <td colSpan={6} className="p-3">
            {open === 'seats' ? (
              <AddSeats event={event} onDone={() => setPanel(null)} />
            ) : (
              <ConfirmDelete event={event} onDone={() => setPanel(null)} />
            )}
          </td>
        </tr>
      )}
    </>
  )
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
    <form aria-label={title} onSubmit={submit} className="flex flex-col gap-4 border border-ink bg-stock p-4 sm:p-6">
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className={label}>
          <label className={label}>
            <span className={caption}>Code</span>
            <input required aria-describedby="code-hint" value={fields.code} onChange={set('code')} className={`${fieldClass} font-mono uppercase`} />
          </label>
          <span id="code-hint" className="text-[12px] text-ink/70">3–20 letters, numbers or dashes.</span>
        </div>
        <label className={label}>
          <span className={caption}>Category</span>
          <select value={fields.category} onChange={set('category')} className={`${fieldClass} capitalize`}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          <span className={caption}>Name</span>
          <input required value={fields.name} onChange={set('name')} className={fieldClass} />
        </label>
        <label className={label}>
          <span className={caption}>Venue</span>
          <input required value={fields.venue} onChange={set('venue')} className={fieldClass} />
        </label>
        <label className={label}>
          <span className={caption}>Starts (IST)</span>
          <input type="datetime-local" required value={fields.startsAt} onChange={set('startsAt')} className={fieldClass} />
        </label>
        <label className={label}>
          <span className={caption}>Price (₹)</span>
          <input type="number" required min="0" step="0.01" value={fields.price} onChange={set('price')} className={fieldClass} />
        </label>
        {!event && (
          <label className={label}>
            <span className={caption}>Seats</span>
            <input type="number" required min="0" step="1" value={fields.seats} onChange={set('seats')} className={fieldClass} />
          </label>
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
