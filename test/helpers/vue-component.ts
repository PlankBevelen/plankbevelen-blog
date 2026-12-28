import fs from 'node:fs'
import * as vue from 'vue'
import { compileScript, compileTemplate, parse } from 'vue/compiler-sfc'
import ts from 'typescript'

/** Compile the real SFC for Node tests without a Nuxt server or a browser DOM. */
export function loadVue(file: URL, modules: Record<string, unknown> = {}) {
  const { descriptor } = parse(fs.readFileSync(file, 'utf8'))
  const source = descriptor.script || descriptor.scriptSetup
    ? compileScript(descriptor, { id: 'component-test', inlineTemplate: true }).content
    : compileTemplate({ source: descriptor.template!.content, filename: file.pathname, id: 'component-test' }).code
  // Node's CommonJS test harness runs SFC setup in the SSR environment.
  const ssrSource = source.replaceAll('import.meta.client', 'false').replaceAll('import.meta.server', 'true')
  const code = ts.transpileModule(ssrSource, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText
  const output: any = {}
  new Function('require', 'exports', code)((id: string) => {
    if (id === 'vue') return vue
    if (id in modules) return modules[id]
    throw new Error(`Unmocked component dependency: ${id}`)
  }, output)
  return output.default || { render: output.render }
}
