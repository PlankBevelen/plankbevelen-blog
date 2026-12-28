import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import less from 'less'
import postcss from 'postcss'
import { describe, expect, it } from 'vitest'

const directory = new URL('../../app/assets/css/', import.meta.url)
const variables = fs.readFileSync(new URL('variables.less', directory), 'utf8')
const components = fs.readFileSync(new URL('components.less', directory), 'utf8')
const compiled = postcss.parse((await less.render(`${variables}\n${components}`, {
  filename: fileURLToPath(new URL('components.less', directory)),
})).css)

function declarations(selector: string) {
  const values = new Map<string, string>()
  compiled.walkRules(rule => {
    if (!rule.selectors.includes(selector)) return
    rule.walkDecls(decl => { values.set(decl.prop, decl.value) })
  })
  return values
}

describe('Markdown typography across renderers', () => {
  const preview = ':root .md-editor .md-editor-preview'

  it('keeps preview text, headings, lists, quotes, tables and code consistent with public Markdown', () => {
    const roles = ['', ' p', ' h1', ' h2', ' h3', ' h4', ' h5', ' h6', ' h1 a', ' h2 a', ' li', ' li + li', ' ul', ' ol', ' blockquote', ' table', ' th', ' td', ' :not(pre) > code', ' pre code']
    const properties = ['font-family', 'font-size', 'font-weight', 'line-height', 'letter-spacing', 'margin', 'margin-top', 'padding', 'padding-left', 'text-align']
    for (const role of roles) {
      const publicStyle = declarations(`.markdown-body${role}`)
      const previewStyle = declarations(`${preview}${role}`)
      expect(publicStyle.size, role).toBeGreaterThan(0)
      for (const property of properties) {
        // The editor owns its pane inset; public pages own their card inset.
        if (!role && property === 'padding') continue
        expect(previewStyle.get(property), `${role} ${property}`).toBe(publicStyle.get(property))
      }
    }
  })

  it('aligns editor content and preview insets using responsive shared tokens', () => {
    const source = declarations(':root .md-editor .cm-editor .cm-content[contenteditable="true"]')
    expect(source.get('margin')).toBe('0')
    expect(source.get('padding')).toBe(declarations(preview).get('padding'))
    expect(source.get('padding')).toBe('var(--editor-content-padding)')
    expect(declarations(':root .md-editor .cm-editor').get('font-size')).toBe('var(--font-source)')
    expect(declarations(':root .md-editor .cm-editor .cm-scroller').get('line-height')).toBe('var(--line-height-source)')
    expect(declarations(preview).get('font-size')).toBe('var(--font-reading)')
    expect(declarations(':root .md-editor .cm-editor .cm-line').get('padding')).toBe('0')
  })

  it('removes the plugin first-paragraph offset and keeps inline links on the text baseline', () => {
    expect(declarations(`${preview} > :first-child`).get('margin-top')).toBe('0')
    expect(declarations(`${preview} a`).get('display')).toBe('inline')
    expect(declarations(`${preview} a`).get('line-height')).toBe('inherit')
    expect(declarations(preview).get('content-visibility')).toBe('visible')
    expect(declarations(':root .md-editor-previewOnly .md-editor-preview').get('padding')).toBe('0')
  })

  it('keeps code formatting, tables, and link affordances usable inside the reading column', () => {
    expect(declarations('.markdown-body a').get('text-decoration')).toBe('underline')
    expect(declarations('.markdown-body h2 a').get('text-decoration')).toBe('none')
    expect(declarations(':root .md-editor.md-editor-previewOnly').get('border')).toBe('0')
    expect(declarations('.markdown-body table').get('max-width')).toBe('100%')
    expect(declarations('.markdown-body table').get('overflow-x')).toBe('auto')
    expect(declarations('.markdown-body pre').get('overflow-x')).toBe('auto')
    expect(declarations('.markdown-body pre code').get('white-space')).toBe('pre')
    expect(declarations('.markdown-body h2').get('font-size')).toBe('var(--font-reading-h2)')
  })

  it('stacks the actual custom-scrollbar pane wrappers on narrow screens', () => {
    const pane = declarations(':root .md-editor .md-editor-content-wrapper > .md-editor-custom-scrollbar')
    expect(pane.get('width')).toBe('100%')
    expect(pane.get('min-height')).toBe('0')
    expect(pane.get('flex')).toBe('1 1 0')
    expect(declarations(':root .md-editor .md-editor-resize-operate').get('display')).toBe('none')
  })
})
