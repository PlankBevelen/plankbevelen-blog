import http from '~/utils/http'
import type { Article } from '@/types/data/article'
import type { NewArticle } from '@/types/request/article'

class ArticleService {
  createArticle(article: NewArticle) {
    return http.post<Article | null>('/article', article)
  }

  getArticles(page = 1, limit = 10, q?: string, sort?: string, categoryId?: string, category?: string) {
    return http.getPage<Article[]>('/article', { page, limit, q, sort, categoryId, category })
  }

  getArticle(id: number | string) {
    return http.get<Article>(`/article/${id}`)
  }

  updateArticle(id: number | string, article: NewArticle) {
    return http.post<Article | null>(`/article/${id}`, article)
  }

  deleteArticle(id: number | string) {
    return http.delete<null>(`/article/${id}`)
  }

  pinArticle(id: number | string, pinned: boolean) {
    return http.post<Pick<Article, 'id' | 'pinned' | 'pinnedAt'>>(`/article/${id}/pin`, { pinned })
  }
}

export default new ArticleService()
