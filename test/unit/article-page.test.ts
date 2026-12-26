import fs from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as vue from 'vue'
import { compileScript, parse } from 'vue/compiler-sfc'
import { renderToString } from 'vue/server-renderer'
import ts from 'typescript'
import { createError } from 'h3'
import { ApiError, toApiError } from '../../app/utils/api-error'

afterEach(() => vi.unstubAllGlobals())

// Execute the actual SFC setup inside Vue SSR, replacing only Nuxt services.
// This covers the page's useAsyncData error handling rather than a duplicate helper.
async function renderArticle(load: () => Promise<unknown>) {
  const source = fs.readFileSync(new URL('../../app/pages/article/[id].vue', import.meta.url), 'utf8')
  const script = compileScript(parse(source).descriptor, { id: 'article-page-test' }).content
    .replaceAll('import.meta.client', 'false')
  const code = ts.transpileModule(script, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
  vi.stubGlobal('useLocalePath', () => (path: string) => `/en${path}`)
  const nuxt = {
    createError, showError: vi.fn(), navigateTo: vi.fn(),
    useAsyncData: async (_key: unknown, handler: () => Promise<unknown>) => {
      try {
        return { data: vue.ref(await handler()), pending: vue.ref(false), error: vue.ref(null) }
      } catch (error) {
        return { data: vue.ref(null), pending: vue.ref(false), error: vue.ref(error) }
      }
    },
  }
  const modules: Record<string, unknown> = {
    vue,
    'vue-router': { useRoute: () => ({ params: { id: '404' } }) },
    'nuxt/app': nuxt,
    '@/utils/format': { formatDateTime: () => '' },
    '@/utils/article-payload': {
      articleDataKey: (id: string) => `article-${id}`, prefetchArticle: load, readArticleCache: () => undefined,
    },
    '@/composables/useSeo': { useArticleSeo: () => {} },
    '@/composables/useSidebarData': { useSidebarData: () => ({ data: vue.ref(null) }) },
    '@/utils/api-error': { toApiError },
  }
  const output: any = {}
  new Function('require', 'exports', code)((id: string) => {
    if (!(id in modules)) throw new Error(`Unexpected SFC dependency: ${id}`)
    return modules[id]
  }, output)
  output.default.render = () => null
  const app = vue.createSSRApp(output.default)
  let failure: unknown
  app.config.errorHandler = (error) => { failure = error }
  await renderToString(app)
  if (failure) throw failure
}

describe('article detail error page', () => {
  it('turns a missing article payload into HTTP 404', async () => {
    await expect(renderArticle(async () => null)).rejects.toMatchObject({ statusCode: 404 })
  })
  it.each([404, 500, 503])('preserves HTTP %s from the article API', async (status) => {
    await expect(renderArticle(async () => { throw new ApiError(status, 'API failure') }))
      .rejects.toMatchObject({ statusCode: status, fatal: true })
  })
  it('renders a valid article without raising an error', async () => {
    await expect(renderArticle(async () => ({ id: '404', title: 'Exists', html: '<p>Content</p>' })))
      .resolves.toBeUndefined()
  })
})
