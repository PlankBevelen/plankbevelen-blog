import { htmlText, renderMarkdownWithToc, type MarkdownHeading } from '../../utils/markdown'

/** 渲染规则变更时加一。详情读到旧版本会按原文重算并写回。 */
export const RENDERER_VERSION = 6

const EXCERPT_LENGTH = 160

export type ArticleTocItem = MarkdownHeading

export type ArticleReading = {
  html: string
  excerpt: string
  cover: string | null
  toc: ArticleTocItem[]
  rendererVersion: number
}

function excerptOf(html: string): string {
  const text = htmlText(html.replace(/<(pre|table)\b[^>]*>[\s\S]*?<\/\1>/gi, ' '))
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

/** 由 Markdown 原文生成详情 HTML、摘要、封面和目录。列表需要短正文时再截这份 HTML。 */
export function compileArticle(source: string): ArticleReading {
  const content = String(source || '')
  const { html, toc } = renderMarkdownWithToc(content)
  return {
    html,
    excerpt: excerptOf(html),
    cover: coverOf(content),
    toc,
    rendererVersion: RENDERER_VERSION,
  }
}

export function readingIsCurrent(doc: { html?: unknown; rendererVersion?: unknown } | null | undefined): boolean {
  return !!doc && typeof doc.html === 'string' && doc.rendererVersion === RENDERER_VERSION
}
