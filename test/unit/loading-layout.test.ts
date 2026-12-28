import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp, h, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { loadVue } from '../helpers/vue-component'
import { SKELETON_MIN_MS, useMinSkeleton } from '../../app/composables/useMinSkeleton'

afterEach(() => vi.unstubAllGlobals())
const skeleton = loadVue(new URL('../../app/components/base/PageSkeleton.vue', import.meta.url))

async function layout(loading: boolean, hashOnly = false) {
  vi.stubGlobal('useRouter', () => ({ beforeEach: (guard: Function) => {
    guard({ path: hashOnly ? '/article/1' : '/article/2', query: {}, hash: '#heading' }, { path: '/article/1', query: {}, hash: '' })
    return () => {}
  } }))
  vi.stubGlobal('useNuxtApp', () => ({ hook: () => () => {} }))
  const useLoadingIndicator = vi.fn(() => ({ isLoading: ref(loading) }))
  const component = loadVue(new URL('../../app/layouts/default.vue', import.meta.url), {
    '#imports': { useLoadingIndicator }, '@/assets/css/public.less': {},
  })
  const app = createSSRApp({ render: () => h(component, null, { default: () => h('p', 'page content') }) })
  app.directive('image-placeholder', {})
  app.config.globalProperties.$t = (key: string) => key
  app.component('LayoutDefaultHeader', { render: () => h('header') })
  app.component('LayoutDefaultFooter', { render: () => h('footer') })
  app.component('BasePageSkeleton', skeleton)
  app.component('ClientOnly', { render: () => null })
  return { html: await renderToString(app), useLoadingIndicator }
}

describe('public route loading shell', () => {
  it('shows an accessible skeleton while an async page is pending, without unmounting its slot', async () => {
    const { html, useLoadingIndicator } = await layout(true)
    expect(html).toContain('role="status"')
    expect(html).toContain('aria-label="common.loading"')
    expect(html).toContain('aria-busy="true"')
    expect(html).toMatch(/class="page-content"[^>]*style="display:none;/)
    expect(html).toContain('page content')
    expect(useLoadingIndicator).toHaveBeenCalledWith({ throttle: 0, hideDelay: 0 })
  })
  it('renders completed SSR content without a skeleton or hidden page', async () => {
    const { html } = await layout(false)
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('display:none')
    expect(html).toContain('page content')
    expect(html).toContain('aria-busy="false"')
  })
  it('keeps headings visible during hash-only navigation even while the indicator is loading', async () => {
    const { html } = await layout(true, true)
    expect(html).not.toContain('role="status"')
    expect(html).not.toContain('display:none')
    expect(html).toContain('aria-busy="false"')
    expect(html).toContain('page content')
  })
})

describe('home data loading states', () => {
  async function home(status: string, error: unknown = null) {
    vi.stubGlobal('useLocalePath', () => (path: string) => path)
    vi.stubGlobal('useI18n', () => ({ t: (key: string) => key, locale: ref('zh') }))
    vi.stubGlobal('useHead', () => {})
    const component = loadVue(new URL('../../app/pages/index.vue', import.meta.url), {
      'nuxt/app': { useAsyncData: async () => ({
        data: ref(null), status: ref(status), error: ref(error), refresh: vi.fn(),
      }) },
      '@/services/home': { default: { getHomeData: vi.fn() } },
      '@/composables/useSeo': { SITE_AUTHOR: 'test', usePageSeo: () => {}, useSiteUrl: () => 'https://example.com' },
    })
    const gate = loadVue(new URL('../../app/components/base/SkeletonGate.vue', import.meta.url), {
      '@/composables/useMinSkeleton': { SKELETON_MIN_MS, useMinSkeleton },
    })
    const app = createSSRApp(component)
    app.config.globalProperties.$t = (key: string) => key
    app.component('NuxtLink', { setup: (_props, { slots }) => () => h('a', slots.default?.()) })
    app.component('BaseSkeletonGate', gate)
    app.component('ElSkeleton', { render: () => h('div', 'skeleton') })
    app.component('WidgetAgent', { render: () => null })
    return renderToString(app)
  }
  it('shows a skeleton while pending instead of an empty or stale error message', async () => {
    const html = await home('pending', new Error('previous failure'))
    expect(html).toContain('skeleton-gate__skeleton')
    expect(html).not.toContain('latest.empty')
    expect(html).not.toContain('home.loadError')
  })
  it('distinguishes failed requests from a completed empty response', async () => {
    const failed = await home('error', new Error('offline'))
    expect(failed).toContain('home.loadError')
    expect(failed).toContain('home.retry')
    expect(failed).not.toContain('skeleton-gate__skeleton')
    const empty = await home('success')
    expect(empty).toContain('latest.empty')
    expect(empty).not.toContain('home.loadError')
  })
})
