import { createRequire } from 'node:module'
import { defineNuxtModule } from 'nuxt/kit'

export default defineNuxtModule({
  meta: { name: 'project-router-types' },
  setup(_options, nuxt) {
    const resolveFromNuxt = createRequire(createRequire(import.meta.url).resolve('nuxt/package.json'))
    nuxt.hook('modules:done', () => {
      nuxt.hook('prepare:types', ({ tsConfig }) => {
        // Resolve the language plugin against Nuxt's own Router version.
        const plugins = tsConfig.vueCompilerOptions?.plugins
        if (plugins) {
          tsConfig.vueCompilerOptions!.plugins = plugins.map(plugin =>
            plugin === 'vue-router/volar/sfc-route-blocks'
              ? resolveFromNuxt.resolve(plugin).replaceAll('\\', '/')
              : plugin,
          )
        }
      })
    })
  },
})
