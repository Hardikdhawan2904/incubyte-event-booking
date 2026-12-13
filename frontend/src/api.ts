export type Category = 'concert' | 'conference' | 'sports' | 'theatre'

export type Event = {
  id: number
  code: string
  name: string
  venue: string
  category: Category
  starts_at: string
  price: string
  seats_available: number
}

type Booking = {
  id: number
  event_id: number
  tickets: number
  unit_price: string
  total_price: string
  booked_at: string
  status: 'confirmed' | 'cancelled'
  ticket_code: string
  checked_in_at: string | null
}

export type MyBooking = Booking & {
  event: Pick<Event, 'id' | 'code' | 'name' | 'venue' | 'category' | 'starts_at'>
  can_cancel: boolean
}

/** What the door sees when a ticket's code is looked up (admin only). */
export type CheckInTicket = Pick<Booking, 'ticket_code' | 'tickets' | 'status' | 'checked_in_at'> & {
  holder_email: string
  event: MyBooking['event']
}

export type Guest = Pick<Booking, 'id' | 'tickets' | 'booked_at' | 'checked_in_at'> & { holder_email: string }

export type User = { id: number; email: string; is_admin: boolean }

export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const TOKEN_KEY = 'boxoffice.token'
export const SESSION_ENDED = 'boxoffice:session-ended'

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token: string) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
}

type Options = { method?: string; body?: unknown }

export async function api<T = unknown>(path: string, { method = 'GET', body }: Options = {}): Promise<T> {
  const headers = new Headers()
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  if (body !== undefined) headers.set('Content-Type', 'application/json')

  const response = await fetch(path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  })

  if (response.status === 401 && token) {
    tokenStore.clear()
    window.dispatchEvent(new Event(SESSION_ENDED)) // lets the app drop the user and show login
  }
  if (!response.ok) throw new ApiError(response.status, await errorMessage(response))
  if (response.status === 204) return undefined as T
  return response.json()
}

async function errorMessage(response: Response): Promise<string> {
  const { detail } = await response.json().catch(() => ({ detail: undefined }))
  if (typeof detail === 'string') return detail
  // FastAPI validation errors are a list; the first one is enough to act on.
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg).replace(/^Value error, /, '')
  return 'Something went wrong. Please try again.'
}

/** Render's free API sleeps when idle; ping it on page load so it wakes while the visitor is still typing. */
export function wakeApi() {
  fetch('/api/health').catch(() => {})
}
