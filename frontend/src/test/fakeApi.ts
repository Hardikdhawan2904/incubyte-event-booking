import { vi } from 'vitest'

type Handler = (init: RequestInit) => [status: number, body?: unknown]

/** Stub fetch with handlers keyed by "METHOD /path" (query string ignored). */
export function fakeApi(handlers: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${input.split('?')[0]}`
    const handler = handlers[key]
    if (!handler) throw new Error(`fakeApi: no handler for ${key}`)
    const [status, body] = handler(init)
    return new Response(body === undefined ? null : JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}
