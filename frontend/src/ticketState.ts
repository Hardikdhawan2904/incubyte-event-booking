export type TicketState = 'available' | 'few-left' | 'sold-out' | 'started'

const FEW_LEFT = 10

export function ticketState(
  event: { starts_at: string; seats_available: number },
  now: Date,
): TicketState {
  if (new Date(event.starts_at) <= now) return 'started'
  if (event.seats_available === 0) return 'sold-out'
  if (event.seats_available <= FEW_LEFT) return 'few-left'
  return 'available'
}
