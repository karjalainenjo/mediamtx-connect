import { afterEach, describe, expect, it, vi } from 'vitest'
import { mediaMtxApi } from './mediamtx'

const CONFIG = { mediaMtxUrl: 'http://127.0.0.1', mediaMtxApiPort: 9997 }

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

afterEach(() => {
  vi.unstubAllGlobals()
})

// MediaMTX's own wire shape for `forward` is `{dest: string}[]`; the contract
// holds it as `string[]` so the field reuses the plain list-field UI. This is
// the only place that translation happens (apps/api/src/mediamtx.ts).
describe('forward field translation', () => {
  it('flattens the wire shape into destination strings on read', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ forward: [{ dest: 'srt://relay:9000' }, { dest: 'rtmp://relay/live' }] }),
    )
    vi.stubGlobal('fetch', fetchMock)

    const conf = await mediaMtxApi(CONFIG).configPathGet('stream1')

    expect(conf?.forward).toEqual(['srt://relay:9000', 'rtmp://relay/live'])
  })

  it('wraps destination strings back into the wire shape on write', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)

    await mediaMtxApi(CONFIG).configPathPatch('stream1', { forward: ['srt://relay:9000'] })

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    expect(JSON.parse(init.body as string)).toEqual({ forward: [{ dest: 'srt://relay:9000' }] })
  })

  it('round-trips an absent forward key as undefined, not an empty array', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ record: true }))
    vi.stubGlobal('fetch', fetchMock)

    const conf = await mediaMtxApi(CONFIG).configPathGet('stream1')

    expect(conf?.forward).toBeUndefined()
  })
})
