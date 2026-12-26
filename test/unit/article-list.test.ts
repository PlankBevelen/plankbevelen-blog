import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, toWebHandler } from 'h3'
import articleList from '../../server/api/article/index.get'

const { aggregate, getDb } = vi.hoisted(() => ({ aggregate: vi.fn(), getDb: vi.fn() }))
vi.mock('../../server/utils/mongo', () => ({
  getDb,
  getCollections: () => ({ articles: { aggregate } }),
}))

beforeEach(() => {
  aggregate.mockReturnValue({ toArray: async () => [{ data: [], total: [] }] })
})

const handle = toWebHandler(createApp().use('/api/article', articleList))
const request = (query: string) => handle(new Request(`http://localhost/api/article${query}`))

describe('article category filtering', () => {
  it('filters by category ID before lookup instead of searching names and titles', async () => {
    expect((await request('?categoryId=123')).status).toBe(200)
    const pipeline = aggregate.mock.calls[0][0]
    expect(pipeline[0].$match.categoryId).toBe(123)
    expect(pipeline.some((stage: any) => stage.$match?.$or?.some((clause: any) => clause.title))).toBe(false)
  })

  it('keeps legacy category-name links exact while allowing a separate keyword', async () => {
    await request('?category=Vue&q=guide')
    const pipeline = aggregate.mock.calls[0][0]
    expect(pipeline).toContainEqual({ $match: { 'category.name': 'Vue' } })
    const keyword = pipeline.find((stage: any) => stage.$match?.$or?.some((clause: any) => clause.title))
    expect(keyword.$match.$or[0].title.source).toBe('guide')
  })

  it('prefers a stable ID over a stale category name', async () => {
    await request('?categoryId=123&category=old')
    const pipeline = aggregate.mock.calls[0][0]
    expect(pipeline[0].$match.categoryId).toBe(123)
    expect(pipeline).not.toContainEqual({ $match: { 'category.name': 'old' } })
  })

  it.each(['0', '-1', 'abc', '1.5', '9007199254740992', '', '1&categoryId=2'])(
    'rejects invalid category ID %j without querying the database', async (id) => {
      const response = await request(`?categoryId=${id}`)
      expect(response.status).toBe(400)
      expect(getDb).not.toHaveBeenCalled()
    },
  )
})
