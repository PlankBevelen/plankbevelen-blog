import fs from 'node:fs'
import { describe, expect, it } from 'vitest'
import less from 'less'
import postcss from 'postcss'

const variables = fs.readFileSync(new URL('../../app/assets/css/variables.less', import.meta.url), 'utf8')
const theme = fs.readFileSync(new URL('../../app/assets/css/theme.less', import.meta.url), 'utf8')
const css = postcss.parse((await less.render(`${variables}\n${theme}`)).css)

function palette(mode: string) {
  const values = new Map<string, string>()
  css.walkRules(rule => {
    if (rule.selector.includes('[theme="dark"]') && mode !== 'dark') return
    rule.walkDecls(decl => { values.set(decl.prop, decl.value) })
  })
  return values
}

function channels(value: string) {
  if (value.startsWith('#')) return value.slice(1).match(/../g)!.map(channel => parseInt(channel, 16))
  return value.match(/[\d.]+/g)!.slice(0, 3).map(Number)
}

function luminance(rgb: number[]) {
  return rgb.map(channel => channel / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
}

describe.each(['light', 'dark'])('%s interaction palette', mode => {
  it('keeps the primary color and every authored primary shade neutral', () => {
    const values = palette(mode)
    for (const name of ['--primary-color', '--primary-hover-color', '--primary-color-06', '--primary-color-03']) {
      const rgb = channels(values.get(name)!)
      expect(Math.max(...rgb) - Math.min(...rgb), name).toBeLessThanOrEqual(10)
    }
  })
  it('retains readable text on the primary button', () => {
    const values = palette(mode)
    const levels = ['--primary-color', '--on-primary-color'].map(name => luminance(channels(values.get(name)!)))
    expect((Math.max(...levels) + 0.05) / (Math.min(...levels) + 0.05)).toBeGreaterThanOrEqual(4.5)
  })
})
