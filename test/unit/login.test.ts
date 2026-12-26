import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, toWebHandler } from 'h3'
import login from '../../server/api/admin/login.post'

const mocks = vi.hoisted(() => ({
  settings: vi.fn(), verifyCaptcha: vi.fn(), verifyPassword: vi.fn(), rateLimit: vi.fn(), setCookies: vi.fn(),
}))
vi.mock('../../server/core/runtime-settings', () => ({ getRuntimeSettings: mocks.settings }))
vi.mock('../../server/modules/captcha/turnstile', () => ({ verifyTurnstileToken: mocks.verifyCaptcha }))
vi.mock('../../server/core/password', () => ({ verifyAdminPassword: mocks.verifyPassword }))
vi.mock('../../server/core/rate-limit', () => ({ assertRateLimit: mocks.rateLimit }))
vi.mock('../../server/core/auth-cookies', () => ({ setAuthCookies: mocks.setCookies, sessionMaxAgeSeconds: () => 3600 }))
vi.mock('../../server/core/proxy-trust', () => ({ getClientIp: () => '127.0.0.1' }))

const settings = {
  adminAccount: 'admin', adminPasswordHash: 'hash', authSecret: 'test-login-secret',
  turnstileSiteKey: '', turnstileSecretKey: '', loginRateLimitMax: 5, loginRateLimitWindowSeconds: 60,
}
beforeEach(() => {
  mocks.settings.mockResolvedValue({ ...settings })
  mocks.verifyPassword.mockResolvedValue(true)
  mocks.rateLimit.mockResolvedValue(true)
  mocks.verifyCaptcha.mockResolvedValue(false)
})
const handle = toWebHandler(createApp().use('/api/admin/login', login))
const request = (body: Record<string, unknown> = {}) => handle(new Request('http://localhost/api/admin/login', {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ account: 'admin', password: 'password', ...body }),
}))

describe('optional login Turnstile', () => {
  it('allows password login without either key, retaining rate limiting and password checks', async () => {
    expect((await request()).status).toBe(200)
    expect(mocks.verifyCaptcha).not.toHaveBeenCalled()
    expect(mocks.rateLimit).toHaveBeenCalled()
    expect(mocks.verifyPassword).toHaveBeenCalledWith('password', 'hash')
    expect(mocks.setCookies).toHaveBeenCalled()
  })
  it('still rejects invalid credentials when Turnstile is disabled', async () => {
    mocks.verifyPassword.mockResolvedValue(false)
    expect((await request()).status).toBe(401)
    expect(mocks.setCookies).not.toHaveBeenCalled()
  })
  it('still enforces login rate limiting when Turnstile is disabled', async () => {
    mocks.rateLimit.mockImplementation(async (event: any) => { event.node.res.statusCode = 429; return false })
    expect((await request()).status).toBe(429)
    expect(mocks.verifyPassword).not.toHaveBeenCalled()
  })
  it.each([
    { turnstileSiteKey: 'site', turnstileSecretKey: '' },
    { turnstileSiteKey: '', turnstileSecretKey: 'secret' },
  ])('fails closed with partial configuration %j', async (keys) => {
    mocks.settings.mockResolvedValue({ ...settings, ...keys })
    expect((await request()).status).toBe(503)
    expect(mocks.setCookies).not.toHaveBeenCalled()
  })
  it('requires successful verification when both keys are configured', async () => {
    mocks.settings.mockResolvedValue({ ...settings, turnstileSiteKey: 'site', turnstileSecretKey: 'secret' })
    expect((await request()).status).toBe(400)
    expect(mocks.setCookies).not.toHaveBeenCalled()
    mocks.verifyCaptcha.mockResolvedValue(true)
    expect((await request({ turnstileToken: 'valid-token' })).status).toBe(200)
    expect(mocks.verifyCaptcha).toHaveBeenLastCalledWith('valid-token', '127.0.0.1')
  })
})
