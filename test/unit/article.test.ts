import { describe, expect, it } from 'vitest'
import { isPinned, resolvePinFields, sortPinnedFirst } from '../../server/utils/article-pin'
import { compileArticle, readingIsCurrent, RENDERER_VERSION } from '../../server/modules/article/reading'
import { truncateHtml } from '../../server/utils/markdown'
import { clampPage, clampPageSize, toArticleListItem } from '../../server/modules/article/payload'
import { articleSearchFilter } from '../../server/modules/article/query'

const now = new Date('2026-11-25T00:00:00.000Z')
const earlier = new Date('2026-01-01T00:00:00.000Z')

describe('resolvePinFields', () => {
  it('stamps pinnedAt when an article becomes pinned', () => {
    expect(resolvePinFields(false, null, true, now)).toEqual({ pinned: true, pinnedAt: now })
  })

  it('keeps the original pinnedAt when it stays pinned', () => {
    expect(resolvePinFields(true, earlier, true, now)).toEqual({ pinned: true, pinnedAt: earlier })
  })

  it('clears pinnedAt when it is unpinned', () => {
    expect(resolvePinFields(true, earlier, false, now)).toEqual({ pinned: false, pinnedAt: null })
  })

  it('ignores a non-boolean pin flag and keeps the current state', () => {
    expect(resolvePinFields(true, earlier, 'yes', now)).toEqual({ pinned: true, pinnedAt: earlier })
    expect(resolvePinFields(false, earlier, undefined, now)).toEqual({ pinned: false, pinnedAt: null })
  })

  it('fills pinnedAt when a pinned article has none', () => {
    expect(resolvePinFields(true, null, true, now)).toEqual({ pinned: true, pinnedAt: now })
    expect(resolvePinFields(true, undefined, undefined, now)).toEqual({ pinned: true, pinnedAt: null })
  })

  it('only treats a real boolean true as pinned', () => {
    expect(isPinned(true)).toBe(true)
    expect(isPinned('true')).toBe(false)
    expect(isPinned(1)).toBe(false)
  })

  it('sorts pinned articles ahead of the caller sort', () => {
    expect(sortPinnedFirst({ createTime: -1 })).toEqual({
      pinnedRank: -1,
      pinnedAt: -1,
      createTime: -1,
    })
  })
})

describe('clampPage', () => {
  it.each([
    [undefined, 1],
    [0, 1],
    [-4, 1],
    ['abc', 1],
    [3, 3],
    ['8', 8],
    ['1.5', 1],
    [Infinity, 1],
    [0.5, 1],
  ])('clampPage(%j) is %s', (input, expected) => {
    expect(clampPage(input)).toBe(expected)
  })
})

describe('clampPageSize', () => {
  it.each([
    [undefined, 10],
    ['', 10],
    [0, 10],
    ['0', 10],
    ['abc', 10],
    [-5, 1],
    [1, 1],
    [50, 50],
    [99999, 50],
    ['20', 20],
    ['2.5', 2],
    [0.5, 1],
    [Infinity, 10],
    [-Infinity, 10],
  ])('clampPageSize(%j) is %s', (input, expected) => {
    expect(clampPageSize(input)).toBe(expected)
  })
})

describe('toArticleListItem', () => {
  it('coerces missing fields and refuses a non-boolean pin', () => {
    expect(toArticleListItem({
      id: 12,
      title: null,
      tags: 'vue',
      cover: '',
      pinned: 'true',
    })).toEqual({
      id: '12',
      title: '',
      tags: [],
      category: '',
      excerpt: '',
      html: '',
      cover: null,
      createTime: '',
      updateTime: '',
      pinned: false,
    })
  })

  it('stringifies tag entries', () => {
    expect(toArticleListItem({ tags: ['vue', 1] }).tags).toEqual(['vue', '1'])
  })
})

describe('compileArticle', () => {
  it('keeps fenced code out of the excerpt and the toc', () => {
    const reading = compileArticle([
      '开头',
      '```js',
      'secret token inside fence',
      '# not a heading',
      '```',
      '# 真正的标题',
      '结尾',
    ].join('\n'))

    expect(reading.excerpt).toContain('开头')
    expect(reading.excerpt).toContain('结尾')
    expect(reading.excerpt).not.toContain('secret')
    expect(reading.excerpt).not.toContain('not a heading')
    expect(reading.toc).toEqual([{ id: 'article-heading-1', level: 1, title: '真正的标题' }])
  })

  it('strips script from the rendered html', () => {
    const reading = compileArticle('<script>alert(1)</script>\n\nhello')
    expect(reading.html.toLowerCase()).not.toContain('<script')
    expect(reading.html).toContain('hello')
    expect(reading.rendererVersion).toBe(RENDERER_VERSION)
  })

  it('uses the first safe markdown image as the cover', () => {
    const reading = compileArticle('![a](https://cdn.example/a.png)\n![b](/uploads/b.jpg)')
    expect(reading.cover).toBe('https://cdn.example/a.png')
  })

  it('falls back to an uploads img and ignores a javascript image', () => {
    expect(compileArticle('![a](images/local.png)\n<img src="/uploads/c.webp">').cover).toBe('/uploads/c.webp')
    expect(compileArticle('![a](javascript:alert(1))').cover).toBeNull()
  })

  it('skips a heading whose text disappears after inline cleanup', () => {
    const reading = compileArticle('## ![](https://cdn.example/a.png)\n### **目录**')
    expect(reading.toc).toEqual([{ id: 'article-heading-2', level: 3, title: '目录' }])
  })

  it('caps the toc at 100 entries', () => {
    const source = Array.from({ length: 101 }, (_, index) => `# h${index}`).join('\n')
    expect(compileArticle(source).toc).toHaveLength(100)
  })

  it('truncates the excerpt at 160 code units', () => {
    expect(compileArticle('字'.repeat(200)).excerpt).toHaveLength(160)
    expect(compileArticle('短').excerpt).toBe('短')
  })

  it('renders the body to html and keeps table markup out of the excerpt', () => {
    const reading = compileArticle('| 服务 | 角色 |\n| --- | --- |\n| api | 网关 |\n\n**加粗**一段说明')
    expect(reading.html).toContain('<table')
    expect(reading.html).toContain('<strong>')
    expect(reading).not.toHaveProperty('previewHtml')
    expect(reading.excerpt).not.toContain('|')
    expect(reading.excerpt).toContain('加粗')
    expect(reading.rendererVersion).toBe(RENDERER_VERSION)
  })

  it('truncates stored html at 160 visible characters and closes tags', () => {
    const html = compileArticle(`${'甲'.repeat(160)}乙尾`).html
    const preview = truncateHtml(html)
    expect(html).toContain('乙尾')
    expect(preview).toContain('甲')
    expect(preview).not.toContain('乙')
    expect(preview).toContain('<p>')
    expect(preview).toContain('</p>')
  })

  it('closes an inline tag when the list cut stops inside it', () => {
    const html = compileArticle(`**${'甲'.repeat(200)}**`).html
    const preview = truncateHtml(html)
    expect(preview).toContain('<strong>')
    expect(preview).toContain('</strong>')
    expect(preview).not.toContain('甲'.repeat(161))
  })
})

describe('readingIsCurrent', () => {
  it('invalidates pre-anchor cached articles', () => {
    expect(readingIsCurrent({ html: '<h2>Old</h2>', rendererVersion: 5 })).toBe(false)
  })
  it('applies lazy loading to list previews even when their cached source HTML is old', () => {
    const preview = truncateHtml('<p>old cached article</p><img src="/uploads/old.webp" loading="eager">')
    expect(preview).toContain('loading="lazy"')
    expect(preview).toContain('decoding="async"')
  })
  it('invalidates cached HTML from before the raw-image loading policy', () => {
    expect(readingIsCurrent({ html: '<img src="/uploads/old.webp">', rendererVersion: 4 })).toBe(false)
  })
  it('requires a string html field and the current renderer version', () => {
    expect(readingIsCurrent(null)).toBe(false)
    expect(readingIsCurrent({ html: '<p></p>' })).toBe(false)
    expect(readingIsCurrent({ html: '<p></p>', rendererVersion: 0 })).toBe(false)
    expect(readingIsCurrent({ html: null, rendererVersion: RENDERER_VERSION })).toBe(false)
    expect(readingIsCurrent({ html: '<p></p>', rendererVersion: RENDERER_VERSION })).toBe(true)
  })
})

describe('article navigation and filtering regressions', () => {
  it('gives duplicate and formatted headings distinct IDs matching the rendered HTML', () => {
    const reading = compileArticle('# A &amp; B\n\n## Hello_world\n\n## Hello_world\n\nSetext\n------\n\n~~~js\n# hidden\n~~~')
    expect(reading.toc.map(item => item.title)).toEqual(['A & B', 'Hello_world', 'Hello_world', 'Setext'])
    expect(new Set(reading.toc.map(item => item.id)).size).toBe(4)
    for (const item of reading.toc) expect(reading.html).toContain(`id="${item.id}"`)
    expect(reading.excerpt).not.toContain('hidden')
  })
  it('preserves inline text, strips unsafe markup, and replaces author-supplied heading IDs', () => {
    const reading = compileArticle('<h2 id="unsafe-id">a<strong>b</strong>c &amp; d</h2>')
    expect(reading.toc).toEqual([{ id: 'article-heading-1', level: 2, title: 'abc & d' }])
    expect(reading.html).not.toContain('unsafe-id')
    expect(reading.html).not.toContain('onclick')
  })
  it('does not break HTML entities or Unicode characters at a list cut', () => {
    expect(truncateHtml('<p>&amp;&amp;&amp;tail</p>', 2)).toBe('<p>&amp;&amp;</p>')
    expect(truncateHtml('<p>😀😀tail</p>', 1)).toBe('<p>😀</p>')
    expect(truncateHtml('<p>a b c tail</p>', 3)).toBe('<p>a b c</p>')
  })
  it('keeps exact category selection separate from keyword matches', () => {
    expect(articleSearchFilter('', 'Vue')).toEqual({ 'category.name': 'Vue' })
    const filter = articleSearchFilter('a+b', 'Vue')
    expect(filter['category.name']).toBe('Vue')
    expect(filter.$or?.[0]?.title?.test('a+b')).toBe(true)
    expect(filter.$or?.[0]?.title?.test('aaab')).toBe(false)
    expect(articleSearchFilter('', '')).toEqual({})
  })
})
