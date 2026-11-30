import { renderMarkdown } from '../../utils/markdown'

/** 渲染规则变更时加一。详情读到旧版本会按原文重算并写回。 */
export const RENDERER_VERSION = 4

const EXCERPT_LENGTH = 160

export type ArticleTocItem = {
  level: number
  title: string
}

export type ArticleReading = {
  html: string
  excerpt: string
  cover: string | null
  toc: ArticleTocItem[]
  rendererVersion: number
}

function inlineText(raw: string): string {
  return raw
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function isSkippableLine(line: string): boolean {
  const text = line.trim()
  if (!text) return false
  if (text.startsWith('|')) return true
  if (/^([-*_])\1{2,}$/.test(text)) return true
  return false
}

function excerptOf(source: string): string {
  const withoutFence = source.replace(/```[\s\S]*?```/g, ' ')
  const lines = withoutFence.split('\n').flatMap((line) => {
    if (isSkippableLine(line)) return []
    return [
      line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s?/, '')
        .replace(/^\s*([-*+]|\d+\.)\s+/, '')
    ]
  })
  const text = inlineText(lines.join(' '))
  if (text.length <= EXCERPT_LENGTH) return text
  return text.slice(0, EXCERPT_LENGTH).trimEnd()
}

function coverOf(source: string): string | null {
  const markdown = source.match(/!\[[^\]]*\]\((https?:\/\/[^)\s]+|\/uploads\/[^)\s]+)\)/)
  if (markdown?.[1]) return markdown[1].trim()
  const html = source.match(/<img[^>]+src=["'](https?:\/\/[^"']+|\/uploads\/[^"']+)["']/i)
  if (html?.[1]) return html[1].trim()
  return null
}

function tocOf(source: string): ArticleTocItem[] {
  const items: ArticleTocItem[] = []
  let inFence = false
  for (const line of source.split('\n')) {
    if (/^[ \t]*```/.test(line)) {
      inFence = !inFence
      continue
    }
    if (inFence) continue
    const matched = line.match(/^(#{1,6})\s+(\S.*)$/)
    if (!matched?.[1] || !matched[2]) continue
    const title = inlineText(matched[2])
    if (!title) continue
    items.push({ level: matched[1].length, title })
    if (items.length >= 100) break
  }
  return items
}
/** 由 Markdown 原文生成详情 HTML、摘要、封面和目录。列表需要短正文时再截这份 HTML。 */
export function compileArticle(source: string): ArticleReading {
  const content = String(source || '')
  return {
    html: renderMarkdown(content),
    excerpt: excerptOf(content),
    cover: coverOf(content),
    toc: tocOf(content),
    rendererVersion: RENDERER_VERSION,
  }
}

export function readingIsCurrent(doc: { html?: unknown; rendererVersion?: unknown } | null | undefined): boolean {
  return !!doc && typeof doc.html === 'string' && doc.rendererVersion === RENDERER_VERSION
}
