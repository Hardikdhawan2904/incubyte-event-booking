export type Attendance = { event_id: number; sold: number; checked_in: number }

/** "N · M in" (tickets sold, tickets in) under the Sold label; events with no bookings are absent from the API's list. */
export function attendanceLabel(rows: readonly Attendance[], eventId: number): string {
  const row = rows.find((r) => r.event_id === eventId)
  return `${row?.sold ?? 0} · ${row?.checked_in ?? 0} in`
}

/** Tickets on the guest list, and how many of them are already through the door. */
export function guestTotals(guests: readonly { tickets: number; checked_in_at: string | null }[]) {
  return guests.reduce(
    (totals, g) => ({ tickets: totals.tickets + g.tickets, checkedIn: totals.checkedIn + (g.checked_in_at ? g.tickets : 0) }),
    { tickets: 0, checkedIn: 0 },
  )
}
