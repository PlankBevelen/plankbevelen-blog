import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { loadVue } from '../helpers/vue-component'
import { formatDateTime } from '../../app/utils/format'
import { toApiError } from '../../app/utils/api-error'

afterEach(() => vi.unstubAllGlobals())

describe('article directory rendering', () => {
  it('renders distinct accessible links for identical titles and keeps full long titles', async () => {
    const component = loadVue(new URL('../../app/components/article/ArticleToc.vue', import.meta.url), {
      'vue-router': { useRouter: () => ({ push: vi.fn(), currentRoute: ref({ query: {} }) }) },
    })
    const items = [
      { id: 'article-heading-1', title: 'Same', level: 2 },
      { id: 'article-heading-2', title: 'Same', level: 2 },
      { id: 'article-heading-3', title: 'Long heading '.repeat(12), level: 3 },
    ]
    const app = createSSRApp({ render: () => h(component, { items }) })
    app.config.globalProperties.$t = (key: string) => key
    const html = await renderToString(app)
    expect(html).toContain('href="#article-heading-1"')
    expect(html).toContain('href="#article-heading-2"')
    expect(html).toContain(items[2]!.title.trim())
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-controls="toc-')
    expect(html).toContain('<nav')
  })
})

describe('article failure states', () => {
  it.each([404, 503])('surfaces HTTP %s from async article loading instead of rendering an empty article', async status => {
    vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
    vi.stubGlobal('useLocalePath', () => (path: string) => path)
    vi.stubGlobal('definePageMeta', vi.fn())
    const failure = Object.assign(new Error('Article failed'), { statusCode: status })
    const createError = (error: object) => Object.assign(new Error(), error)
    const component = loadVue(new URL('../../app/pages/article/[id].vue', import.meta.url), {
      '#imports': { useRoute: () => ({ params: { id: '404' } }) },
      'nuxt/app': { useAsyncData: async () => ({ data: ref(null), error: ref(failure) }), createError, showError: vi.fn(), navigateTo: vi.fn() },
      '@/utils/format': { formatDateTime },
      '@/utils/article-payload': { articleDataKey: (id: string) => id, loadArticle: vi.fn(), prefetchArticle: vi.fn(), readArticleCache: vi.fn() },
      '@/utils/api-error': { toApiError },
      '@/composables/useSeo': { useArticleSeo: vi.fn() },
    })
    const app = createSSRApp(component)
    app.config.warnHandler = () => {}
    const handleError = vi.fn()
    app.config.errorHandler = handleError
    const html = await renderToString(app)
    expect(handleError.mock.calls[0]?.[0]).toMatchObject({ statusCode: status })
    expect(html).not.toContain('NaN')
  })
  it('never formats invalid dates as NaN', () => {
    expect(formatDateTime('')).toBe('')
    expect(formatDateTime('not-a-date')).toBe('')
  })
})
