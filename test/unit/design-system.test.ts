import fs from 'node:fs'
import less from 'less'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import pxtorem from 'postcss-pxtorem'
import { describe, expect, it } from 'vitest'
import config from '../../tailwind.config'

const read = (name: string) => fs.readFileSync(new URL(`../../app/assets/css/${name}`, import.meta.url), 'utf8')
const source = `${read('variables.less')}\n${read('design-system.less')}\n${read('reset.less')}\n.less-probe { padding: 16px; font-size: 16px; }`
const compiled = await postcss([
  tailwindcss({ ...config, content: [{ raw: 'p-4 gap-6 text-base text-sm', extension: 'html' }] }),
  pxtorem({ rootValue: 24, propList: ['*'], selectorBlackList: ['.norem', 'html'], unitPrecision: 5 }),
]).process(`${(await less.render(source)).css}\n@tailwind utilities;`, { from: undefined })

function declarations(selector: string, mobile = false) {
  const values = new Map<string, string>()
  compiled.root.walkRules(rule => {
    if (rule.selector !== selector) return
    if (rule.parent?.type === 'atrule' && !mobile) return
    rule.walkDecls(decl => { values.set(decl.prop, decl.value) })
  })
  return values
}

describe('shared typography and spacing pipeline', () => {
  it('keeps Tailwind and Less spacing on the same 4px unit after rem conversion', () => {
    const root = declarations(':root:root')
    const unit = parseFloat(root.get('--space-unit')!)
    expect(unit * 24).toBeCloseTo(4, 3)
    expect(parseFloat(root.get('--space-4')!)).toBeCloseTo(unit * 4, 4)
    expect(parseFloat(declarations('.less-probe').get('padding')!)).toBeCloseTo(unit * 4, 4)
    expect(declarations('.p-4').get('padding')).toBe('calc(var(--space-unit) * 4)')
    expect(declarations('.gap-6').get('gap')).toBe('calc(var(--space-unit) * 6)')
  })

  it('uses the same text roles in utilities, body and component-library overlays', () => {
    const root = declarations(':root:root')
    expect(declarations('.text-base').get('font-size')).toBe('var(--font-body)')
    expect(declarations('.text-sm').get('font-size')).toBe('var(--font-ui)')
    expect(declarations('body').get('font-size')).toBe('var(--font-body)')
    expect(root.get('--el-font-size-base')).toBe('var(--font-ui)')
    expect(root.get('--el-component-size')).toBe('var(--control-height)')
    expect(parseFloat(root.get('--font-body')!) * 24).toBeCloseTo(16, 3)
  })

  it('adapts layout without shrinking mobile body text or the rem root', () => {
    const desktop = declarations(':root:root')
    const mobile = declarations(':root:root', true)
    expect(mobile.get('--font-body')).toBe(desktop.get('--font-body'))
    expect(parseFloat(mobile.get('--font-page-title')!)).toBeLessThan(parseFloat(desktop.get('--font-page-title')!))
    expect(parseFloat(mobile.get('--layout-gutter')!) * 24).toBeCloseTo(20, 3)
    expect(parseFloat(mobile.get('--card-padding')!) * 24).toBeCloseTo(20, 3)
    expect(declarations('html').get('font-size')).toBe('150%')
    compiled.root.walkRules(rule => {
      if (rule.selector === 'html') expect(rule.parent?.type).toBe('root')
    })
  })
})
