import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useParams } from 'react-router'
import { ApiError, api, type CheckInTicket } from '../api'
import { checkInState } from '../checkIn'
import { formatEventDate } from '../format'

const pill =
  'rounded-full px-6 py-3 text-[13px] font-semibold tracking-wider uppercase focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal disabled:opacity-60'

export function CheckIn() {
  const { code = '' } = useParams()
  const url = `/api/admin/check-in/${encodeURIComponent(code)}`
  const queryClient = useQueryClient()
  const ticket = useQuery({
    queryKey: ['check-in', code],
    queryFn: () => api<CheckInTicket>(url),
    retry: false, // a 404 is an answer, not a blip
  })
  const checkIn = useMutation({
    mutationFn: () => api<CheckInTicket>(url, { method: 'POST' }),
    onSuccess: (checked) => queryClient.setQueryData(['check-in', code], checked),
    onError: () => queryClient.invalidateQueries({ queryKey: ['check-in', code] }), // show what the ticket is now
  })

  const invalid = ticket.error instanceof ApiError && ticket.error.status === 404

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <Link to="/admin" className="self-start font-mono text-[13px] tracking-widest uppercase underline underline-offset-4 hover:text-signal">
        Back to Box office
      </Link>

      {ticket.isPending && <p aria-busy="true" className="font-mono text-[13px] text-ink/70">Looking up the ticket…</p>}

      {ticket.isError && (
        <Verdict tone="bad" title={invalid ? 'Invalid ticket' : "Couldn't look up the ticket"}>
          <p>{ticket.error.message}</p>
        </Verdict>
      )}

      {ticket.isSuccess && (
        <TicketVerdict ticket={ticket.data} justCheckedIn={checkIn.isSuccess}>
          {checkInState(ticket.data) === 'valid' && (
            <button
              type="button"
              disabled={checkIn.isPending}
              onClick={() => checkIn.mutate()}
              className={`${pill} self-start bg-ink text-paper hover:bg-signal`}
            >
              {checkIn.isPending ? 'Checking in…' : 'Check in'}
            </button>
          )}
        </TicketVerdict>
      )}

      {checkIn.isError && (
        <p role="alert" className="font-mono text-[13px] text-signal">
          {checkIn.error.message}
        </p>
      )}
    </div>
  )
}

function TicketVerdict({ ticket, justCheckedIn, children }: { ticket: CheckInTicket; justCheckedIn: boolean; children: React.ReactNode }) {
  const state = checkInState(ticket)
  const title = { valid: 'Valid ticket', used: justCheckedIn ? 'Checked in' : 'Already checked in', cancelled: 'Cancelled ticket' }[state]
  const ticketWord = ticket.tickets === 1 ? 'ticket' : 'tickets'

  return (
    <Verdict tone={state === 'valid' || justCheckedIn ? 'good' : 'bad'} title={title}>
      {ticket.checked_in_at && <p className="font-mono text-[13px]">at {formatEventDate(ticket.checked_in_at)}</p>}
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-[15px]">
        <dt className="text-ink/60">Event</dt>
        <dd className="font-semibold">{ticket.event.name}</dd>
        <dt className="text-ink/60">When</dt>
        <dd>{formatEventDate(ticket.event.starts_at)}</dd>
        <dt className="text-ink/60">Venue</dt>
        <dd>{ticket.event.venue}</dd>
        <dt className="text-ink/60">Holder</dt>
        <dd className="break-all">{ticket.holder_email}</dd>
        <dt className="text-ink/60">Admits</dt>
        <dd>
          {ticket.tickets} {ticketWord}
        </dd>
        <dt className="text-ink/60">Code</dt>
        <dd className="font-mono text-[13px] break-all">{ticket.ticket_code}</dd>
      </dl>
      {children}
    </Verdict>
  )
}

function Verdict({ tone, title, children }: { tone: 'good' | 'bad'; title: string; children: React.ReactNode }) {
  return (
    <section className={`flex flex-col gap-4 rounded-sm border-2 bg-stock p-6 ${tone === 'good' ? 'border-sports' : 'border-signal'}`}>
      <h1
        className={`font-display text-[40px] leading-none font-extrabold tracking-tight uppercase [font-stretch:75%] ${tone === 'good' ? 'text-sports' : 'text-signal'}`}
      >
        {title}
      </h1>
      {children}
    </section>
  )
}
