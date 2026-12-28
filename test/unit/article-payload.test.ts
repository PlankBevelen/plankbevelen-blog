import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Article } from '../../app/types/data/article'
import articleService from '../../app/services/article'
import { ApiError } from '../../app/utils/api-error'
import { articleDataKey, loadArticle, prefetchArticle } from '../../app/utils/article-payload'

vi.mock('../../app/services/article', () => ({ default: { getArticle: vi.fn() } }))
afterEach(() => { vi.unstubAllGlobals(); vi.resetAllMocks() })
const app = () => ({ payload: { data: {} as Record<string, Article> } })
const article = (title: string) => ({ id: '1', title } as Article)

describe('article request isolation', () => {
  it('deduplicates within one app while isolating concurrent SSR requests and their cookies', async () => {
    const admin = app(), visitor = app()
    let resolveAdmin!: (value: Article) => void, resolveVisitor!: (value: Article) => void
    vi.mocked(articleService.getArticle)
      .mockImplementationOnce(() => new Promise(resolve => { resolveAdmin = resolve }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveVisitor = resolve }))
    vi.stubGlobal('useNuxtApp', () => admin)
    const first = loadArticle('1'), duplicate = loadArticle('1')
    vi.stubGlobal('useNuxtApp', () => visitor)
    const second = loadArticle('1')
    expect(first).toBe(duplicate)
    expect(second).not.toBe(first)
    resolveAdmin({ ...article('admin'), content: 'private Markdown', categoryId: '2' })
    resolveVisitor(article('visitor'))
    await Promise.all([first, second])
    expect(visitor.payload.data[articleDataKey('1')]).not.toHaveProperty('content')
    expect(admin.payload.data[articleDataKey('1')]?.title).toBe('admin')
    expect(articleService.getArticle).toHaveBeenCalledTimes(2)
  })
  it('propagates page errors, clears failed requests for retry, and ignores only optional warming errors', async () => {
    vi.stubGlobal('useNuxtApp', () => appInstance)
    const appInstance = app()
    const missing = new ApiError(404, 'missing')
    vi.mocked(articleService.getArticle).mockRejectedValueOnce(missing).mockResolvedValueOnce(article('retry')).mockRejectedValueOnce(missing)
    await expect(loadArticle('1')).rejects.toBe(missing)
    await expect(loadArticle('1')).resolves.toMatchObject({ title: 'retry' })
    await expect(prefetchArticle('404')).resolves.toBeNull()
    await expect(loadArticle('')).rejects.toMatchObject({ status: 400 })
  })
})
