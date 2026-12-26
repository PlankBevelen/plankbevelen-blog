import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../app/utils/api-error'
import { prefetchArticle, readArticleCache } from '../../app/utils/article-payload'

const { getArticle } = vi.hoisted(() => ({ getArticle: vi.fn() }))
vi.mock('@/services/article', () => ({ default: { getArticle } }))
afterEach(() => vi.unstubAllGlobals())

function app() {
  return { payload: { data: {} as Record<string, unknown> } }
}

describe('article request cache', () => {
  it('isolates simultaneous admin and visitor results for the same article', async () => {
    const admin = app()
    const visitor = app()
    let resolveAdmin!: (article: unknown) => void
    let resolveVisitor!: (article: unknown) => void
    getArticle.mockImplementationOnce(() => new Promise(resolve => { resolveAdmin = resolve }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveVisitor = resolve }))
    vi.stubGlobal('useNuxtApp', () => admin)
    const adminPending = prefetchArticle('1')
    vi.stubGlobal('useNuxtApp', () => visitor)
    const visitorPending = prefetchArticle('1')
    expect(visitorPending).not.toBe(adminPending)
    resolveAdmin({ id: '1', content: 'private markdown' })
    resolveVisitor({ id: '1', html: '<p>public</p>' })
    await Promise.all([adminPending, visitorPending])
    expect(visitor.payload.data['article-1']).toEqual({ id: '1', html: '<p>public</p>' })
    expect(admin.payload.data['article-1']).toHaveProperty('content', 'private markdown')
    expect(readArticleCache('article-1')).toBe(visitor.payload.data['article-1'])
  })

  it('deduplicates within one app and reuses its completed payload', async () => {
    vi.stubGlobal('useNuxtApp', () => current)
    const current = app()
    getArticle.mockResolvedValueOnce({ id: '2' })
    const first = prefetchArticle('2')
    expect(prefetchArticle('2')).toBe(first)
    expect(await first).toEqual({ id: '2' })
    expect(await prefetchArticle('2')).toEqual({ id: '2' })
    expect(getArticle).toHaveBeenCalledTimes(1)
  })

  it.each([404, 500])('preserves HTTP %s and allows a later retry', async (status) => {
    const current = app()
    vi.stubGlobal('useNuxtApp', () => current)
    getArticle.mockRejectedValueOnce(new ApiError(status, 'failed'))
      .mockResolvedValueOnce({ id: '3' })
    await expect(prefetchArticle('3')).rejects.toMatchObject({ status })
    expect(current.payload.data).toEqual({})
    expect(await prefetchArticle('3')).toEqual({ id: '3' })
  })
})
