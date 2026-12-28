import articleService from '@/services/article'
import type { Article } from '@/types/data/article'
import { ApiError } from '@/utils/api-error'

// Each SSR request owns a Nuxt app. Never share authenticated responses across apps.
const inflightByApp = new WeakMap<object, Map<string, Promise<Article>>>()

export function articleDataKey(id: string) {
  return `article-${id}`
}

/** 列表悬停或预取时写入 Nuxt payload，详情页命中后不再发请求。 */
export function loadArticle(id: string): Promise<Article> {
  const key = articleDataKey(id)
  if (!id) return Promise.reject(new ApiError(400, '参数错误'))

  const nuxtApp = useNuxtApp()
  let inflight = inflightByApp.get(nuxtApp)
  if (!inflight) {
    inflight = new Map()
    inflightByApp.set(nuxtApp, inflight)
  }
  const cached = nuxtApp.payload.data[key]
  if (cached) return Promise.resolve(cached as Article)

  const pending = inflight.get(key)
  if (pending) return pending

  const task = articleService.getArticle(id).then((data) => {
    if (!data) throw new ApiError(404, '未找到文章')
    nuxtApp.payload.data[key] = data
    return data
  }).finally(() => {
    inflight!.delete(key)
  })
  inflight.set(key, task)
  return task
}

/** Optional hover/neighbor warming must not produce unhandled rejections. */
export function prefetchArticle(id: string) {
  return loadArticle(id).catch(() => null)
}

export function readArticleCache(key: string) {
  const data = useNuxtApp().payload.data[key]
  return data || undefined
}
