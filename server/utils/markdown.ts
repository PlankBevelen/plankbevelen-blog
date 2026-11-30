import MarkdownIt from 'markdown-it'
import { sanitizeHtmlText } from './html-sanitize'

const markdown = new MarkdownIt({
  html: true,
  breaks: true,
  linkify: true,
})

const renderLinkOpen = markdown.renderer.rules.link_open
  || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options))
const renderImage = markdown.renderer.rules.image
  || ((tokens, idx, options, env, self) => self.renderToken(tokens, idx, options))

markdown.renderer.rules.link_open = (tokens, idx, options, env, self) => {
  const token = tokens[idx]
  if (!token) return renderLinkOpen(tokens, idx, options, env, self)
  const href = token.attrGet('href') || ''
  if (/^https?:/i.test(href)) {
    token.attrSet('target', '_blank')
    token.attrSet('rel', 'noopener noreferrer')
  }
  return renderLinkOpen(tokens, idx, options, env, self)
}

markdown.renderer.rules.image = (tokens, idx, options, env, self) => {
  tokens[idx]?.attrSet('loading', 'lazy')
  return renderImage(tokens, idx, options, env, self)
}

/** 列表从正文 HTML 截取的可见字符数。 */
export const LIST_HTML_TEXT_LENGTH = 160

const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'])

/** 把 Markdown 渲成可直接输出的 HTML。代码块保持纯文本，不加载高亮器。 */
export function renderMarkdown(source: string): string {
  return sanitizeHtmlText(markdown.render(String(source || '')))
}

/** 从已经渲好的 HTML 保留前若干可见字符，并补上未闭合的标签。空白不计入字数。 */
export function truncateHtml(html: string, limit = LIST_HTML_TEXT_LENGTH): string {
  const source = String(html || '')
  const textLimit = Math.max(0, limit)
  if (!textLimit || !source) return ''
  let index = 0
  let used = 0
  let out = ''
  const stack: string[] = []
  while (index < source.length && used < textLimit) {
    if (source[index] === '<') {
      const end = source.indexOf('>', index)
      if (end === -1) break
      const tag = source.slice(index, end + 1)
      const name = (tag.match(/^<\/?\s*([a-zA-Z0-9]+)/)?.[1] || '').toLowerCase()
      const closing = /^<\s*\//.test(tag)
      const selfClosing = /\/>$/.test(tag) || VOID_TAGS.has(name)
      out += tag
      if (name && !selfClosing) {
        if (closing) {
          if (stack[stack.length - 1] === name) stack.pop()
        } else {
          stack.push(name)
        }
      }
      index = end + 1
      continue
    }
    const next = source.indexOf('<', index)
    const textEnd = next === -1 ? source.length : next
    const text = source.slice(index, textEnd)
    if (!text.trim()) {
      out += text
      index = textEnd
      continue
    }
    const room = textLimit - used
    if (text.length <= room) {
      out += text
      used += text.length
      index = textEnd
      continue
    }
    out += text.slice(0, room)
    used = textLimit
    break
  }
  while (stack.length) out += `</${stack.pop()}>`
  return out
}
