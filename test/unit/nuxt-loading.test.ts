import fs from 'node:fs'
import ts from 'typescript'
import * as vue from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadVue } from '../helpers/vue-component'
import { renderToString } from 'vue/server-renderer'

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers() })

describe('Nuxt loading integration', () => {
  it('renders the layout using the actual installed loading composable and handles real loading hooks', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('requestAnimationFrame', () => 1)
    vi.stubGlobal('cancelAnimationFrame', () => {})
    vi.stubGlobal('useRouter', () => ({ beforeEach: () => () => {} }))
    vi.stubGlobal('useNuxtApp', () => ({ hook: () => () => {} }))
    const hooks = new Map<string, () => void>()
    const nuxtApp: any = { isHydrating: false, hook(name: string, handler: () => void) {
      hooks.set(name, handler)
      return () => hooks.delete(name)
    } }
    // Load Nuxt's real implementation. Only its application context is replaced.
    const source = fs.readFileSync(new URL('../../node_modules/nuxt/dist/app/composables/loading-indicator.js', import.meta.url), 'utf8')
      .replaceAll('import.meta.client', 'true')
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText
    const imports: any = {}
    new Function('require', 'exports', code)((id: string) => {
      if (id === 'vue') return vue
      if (id === '../nuxt.js') return { useNuxtApp: () => nuxtApp }
      throw new Error(`Unexpected Nuxt dependency: ${id}`)
    }, imports)
    const registry = fs.readFileSync(new URL('../../.nuxt/imports.d.ts', import.meta.url), 'utf8')
    expect(registry).toContain("export { useLoadingIndicator } from '#app/composables/loading-indicator'")
    const layout = loadVue(new URL('../../app/layouts/default.vue', import.meta.url), {
      '#imports': imports, '@/assets/css/public.less': {},
    })
    const app = vue.createSSRApp(layout)
    app.directive('image-placeholder', {})
    for (const name of ['LayoutDefaultHeader', 'LayoutDefaultFooter', 'ClientOnly', 'BasePageSkeleton']) {
      app.component(name, { render: () => null })
    }
    await expect(renderToString(app)).resolves.toContain('aria-busy="false"')
    const indicator = nuxtApp._loadingIndicator
    hooks.get('page:loading:start')!()
    expect(indicator.isLoading.value).toBe(true)
    hooks.get('page:loading:end')!()
    vi.advanceTimersByTime(0)
    expect(indicator.isLoading.value).toBe(false)
    indicator._cleanup()
  })
})
