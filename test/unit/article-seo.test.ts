import { afterEach, describe, expect, it, vi } from 'vitest'
import { computed, ref } from 'vue'
import { useArticleSeo } from '../../app/composables/useSeo'

afterEach(() => vi.unstubAllGlobals())

describe('localized article SEO', () => {
  it('keeps canonical, Open Graph and structured data in sync with locale and article', () => {
    const locale = ref('en')
    const id = ref('1')
    let meta: any
    let head: any
    vi.stubGlobal('computed', computed)
    vi.stubGlobal('useI18n', () => ({ t: (key: string) => key }))
    vi.stubGlobal('useLocalePath', () => (path: string) => locale.value === 'en' ? `/en${path}` : path)
    vi.stubGlobal('useRuntimeConfig', () => ({ public: { siteUrl: 'https://example.com' } }))
    vi.stubGlobal('useSeoMeta', (value: unknown) => { meta = value })
    vi.stubGlobal('useHead', (value: unknown) => { head = value })
    useArticleSeo({
      id, title: ref('Title'), excerpt: ref('Summary'), cover: ref(null), tags: ref([]),
      createTime: ref(undefined), updateTime: ref(undefined),
    })
    const assertUrls = (url: string) => {
      expect(meta.ogUrl()).toBe(url)
      expect(head().link[0].href).toBe(url)
      const json = JSON.parse(head().script[0].children)
      expect(json.url).toBe(url)
      expect(json.mainEntityOfPage['@id']).toBe(url)
    }
    assertUrls('https://example.com/en/article/1')
    locale.value = 'zh'
    id.value = '2'
    assertUrls('https://example.com/article/2')
  })
})
