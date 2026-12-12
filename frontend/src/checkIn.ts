export type CheckInState = 'valid' | 'used' | 'cancelled'

/** The link a ticket's QR code holds: scanning it opens the admin check-in page. */
export function checkInUrl(origin: string, code: string): string {
  return `${origin}/admin/check-in/${encodeURIComponent(code)}`
}

/** A typed code, or the whole link from the QR code, -> the code. */
export function codeFromInput(text: string): string {
  const trimmed = text.trim()
  const fromLink = trimmed.match(/\/check-in\/([^/?#]+)/)
  return fromLink ? decodeURIComponent(fromLink[1]) : trimmed
}

export function checkInState(ticket: { status: 'confirmed' | 'cancelled'; checked_in_at: string | null }): CheckInState {
  if (ticket.status === 'cancelled') return 'cancelled'
  return ticket.checked_in_at ? 'used' : 'valid'
}
