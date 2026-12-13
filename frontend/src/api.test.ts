import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError, api, tokenStore, wakeApi } from './api'

function respond(status: number, body?: unknown) {
  return vi.fn().mockResolvedValue(
    new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function rejection(promise: Promise<unknown>): Promise<ApiError> {
  return promise.then(
    () => {
      throw new Error('expected the request to fail')
    },
    (e: ApiError) => e,
  )
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.unstubAllGlobals())

describe('api', () => {
  it('returns parsed JSON on success', async () => {
    vi.stubGlobal('fetch', respond(200, [{ id: 1 }]))

    expect(await api('/api/events')).toEqual([{ id: 1 }])
  })

  it('returns nothing for 204 No Content', async () => {
    vi.stubGlobal('fetch', respond(204))

    expect(await api('/api/events/1', { method: 'DELETE' })).toBeUndefined()
  })

  it('sends the stored token as a bearer header and the body as JSON', async () => {
    const fetchMock = respond(201, {})
    vi.stubGlobal('fetch', fetchMock)
    tokenStore.set('abc.def.ghi')

    await api('/api/events/1/book', { method: 'POST', body: { tickets: 2 } })

    const [, init] = fetchMock.mock.calls[0]
    expect(new Headers(init.headers).get('Authorization')).toBe('Bearer abc.def.ghi')
    expect(new Headers(init.headers).get('Content-Type')).toBe('application/json')
    expect(init.body).toBe('{"tickets":2}')
  })

  it('throws the API detail message with its status', async () => {
    vi.stubGlobal('fetch', respond(409, { detail: 'Sold out.' }))

    const error = await rejection(api('/api/events/1/book', { method: 'POST' }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(409)
    expect(error.message).toBe('Sold out.')
  })

  it('turns a 422 validation list into one readable message', async () => {
    vi.stubGlobal(
      'fetch',
      respond(422, {
        detail: [{ loc: ['body', 'password'], msg: 'Value error, Password must be at most 72 bytes' }],
      }),
    )

    const error = await rejection(api('/api/auth/register', { method: 'POST' }))

    expect(error.message).toBe('Password must be at most 72 bytes')
  })

  it('forgets the token when the API says the session is no longer valid', async () => {
    vi.stubGlobal('fetch', respond(401, { detail: 'Not authenticated' }))
    tokenStore.set('expired')

    await api('/api/bookings/me').catch(() => {})

    expect(tokenStore.get()).toBeNull()
  })
})

describe('wakeApi', () => {
  it('pings the health check so a sleeping server starts up before the first real request', () => {
    const fetchMock = respond(200, { status: 'ok' })
    vi.stubGlobal('fetch', fetchMock)

    wakeApi()

    expect(fetchMock).toHaveBeenCalledWith('/api/health')
  })

  it('stays quiet if the ping fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    expect(() => wakeApi()).not.toThrow()
    await new Promise((resolve) => setTimeout(resolve)) // a rejection left unhandled would fail the run
  })
})
