import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { loadVue } from '../helpers/vue-component'
import { formatDate } from '../../app/utils/format'

afterEach(() => vi.unstubAllGlobals())
const card = loadVue(new URL('../../app/components/base/Card.vue', import.meta.url))
const article = loadVue(new URL('../../app/components/article/ArticleDesc.vue', import.meta.url), {
  '@/utils/format': { formatDate },
  '@/utils/article-payload': { prefetchArticle: vi.fn() },
})

async function renderArticle(excerpt: string) {
  vi.stubGlobal('useLocalePath', () => (path: string) => path)
  const app = createSSRApp(article, { article: {
    id: '12', title: 'A readable article', category: 'Design', createTime: '2026-11-09', updateTime: '2026-11-10',
    excerpt, html: '<h1>Full article heading</h1><table><tr><td>Full table</td></tr></table>',
    tags: ['first', 'second', 'third'], pinned: true,
  } })
  app.config.globalProperties.$t = (key: string) => key
  app.component('BaseCard', card)
  app.component('NuxtLink', { props: ['to'], setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default?.()) })
  return renderToString(app)
}

describe('article list presentation', () => {
  it('renders an escaped text excerpt instead of full Markdown blocks, with a real reading link', async () => {
    const html = await renderArticle('A clear\n summary with <unsafe> text')
    expect(html).toContain('A clear summary with &lt;unsafe&gt; text')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('<h1')
    expect(html).not.toContain('Full article heading')
    expect(html).toContain('href="/article/12"')
    expect(html).toContain('datetime="2026-11-09"')
    expect(html).not.toContain('2026-11-10')
    expect(html).toContain('first')
    expect(html).toContain('second')
    expect(html).not.toContain('third')
  })
  it('keeps an empty excerpt from exposing the full article HTML', async () => {
    const html = await renderArticle('')
    expect(html).not.toContain('<table')
    expect(html).not.toContain('class="excerpt"')
    expect(html).toContain('A readable article')
  })
})

it('exposes category filters as keyboard-operable buttons with a selected state', async () => {
  const category = loadVue(new URL('../../app/components/widget/Category.vue', import.meta.url), {
    '~/services/category': { default: { getCategories: vi.fn() } },
  })
  const app = createSSRApp(category, { categories: [{ id: '1', name: 'Design', count: 2 }], activeCategory: 'Design' })
  app.config.globalProperties.$t = (key: string) => key
  app.component('BaseCard', card)
  const html = await renderToString(app)
  expect(html).toMatch(/<button[^>]*type="button"[^>]*aria-pressed="true"/)
  expect(html).toContain('Design')
})
