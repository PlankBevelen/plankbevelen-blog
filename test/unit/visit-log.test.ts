import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })

async function plugin(beaconResult = true) {
  const hooks = new Map<string, () => void>()
  const location = { pathname: '/', search: '' }
  const sendBeacon = vi.fn((_url: string, _body: Blob) => beaconResult)
  const fetch = vi.fn().mockResolvedValue({})
  vi.stubGlobal('window', { location })
  vi.stubGlobal('navigator', { sendBeacon })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('defineNuxtPlugin', (setup: unknown) => setup)
  const { default: setup } = await import('../../app/plugins/visit-log.client')
  ;(setup as Function)({ hook: (name: string, callback: () => void) => hooks.set(name, callback) })
  return { hooks, location, sendBeacon, fetch }
}

describe('client page visit logging', () => {
  it('records initial hydration and subsequent page changes once, including back navigation', async () => {
    const { hooks, location, sendBeacon } = await plugin()
    hooks.get('page:finish')!(); hooks.get('app:mounted')!()
    expect(sendBeacon).toHaveBeenCalledTimes(1)
    location.pathname = '/article/11'; hooks.get('page:finish')!()
    location.pathname = '/'; hooks.get('page:finish')!()
    expect(sendBeacon).toHaveBeenCalledTimes(3)
    location.pathname = '/en/admin/content/article'; hooks.get('page:finish')!()
    expect(sendBeacon).toHaveBeenCalledTimes(3)
    location.pathname = '/article'; location.search = '?page=2'; hooks.get('page:finish')!()
    const body = sendBeacon.mock.calls.at(-1)?.[1] as unknown as Blob
    expect(JSON.parse(await body.text())).toEqual({ path: '/article?page=2' })
  })
  it('falls back to fetch when the browser rejects a beacon', async () => {
    const { hooks, fetch } = await plugin(false)
    hooks.get('app:mounted')!()
    expect(fetch).toHaveBeenCalledWith('/api/visit', expect.objectContaining({ method: 'POST', keepalive: true }))
  })
})
