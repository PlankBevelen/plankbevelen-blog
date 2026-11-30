# 文章列表截取同一份 HTML

状态：implemented
类型：simplification
Owner：`server/api/article/index.get.ts`

详情正文仍由 [文章阅读链路](2026-11-28-article-reading.md) 拥有。这里只决定列表怎么使用那份 `html`。

## 问题

列表卡片要和详情使用同一种排版，但一篇文章只有一份正文。

## 决策

数据库和 `compileArticle` 只保存一份 `html`。详情接口原样返回它。列表接口读出这份 `html`，用 `truncateHtml` 保留前 160 个可见字符，补上未闭合的标签，再以 `html` 返回。空白不计入这 160 字。

没有 `previewHtml` 这个字段。更新、详情补算和 `pnpm articles:render` 写入阅读字段时 `$unset` 它。

`excerpt` 仍是 160 字纯文本，给 SEO 用。卡片有 `html` 时放进 `markdown-body`。

### 实现方案

保存路径只调用 `renderMarkdown`。列表聚合取出 `html` 后截断，不把完整正文交给列表页。浏览器排版的是截断后的这一段。

## 替代方案

再存一份 `previewHtml`。它和 `html` 的开头是同一段内容，单独存放会让两份结果分开更新。

列表把完整 `html` 交给浏览器，再用样式裁切。浏览器仍要排版整篇正文。

## 后果

列表响应里的 `html` 短于详情响应里的 `html`。字段名相同，长度按接口决定。

旧能力不存在：`ArticleReading`、文章文档和公开响应都不包含 `previewHtml`。

重新引入条件：列表要展示的内容无法从已保存的 `html` 截出来。

## 验证

| 验收主张 | 失败面 | 语义 Owner | 直接证据 / 命令 | 负向案例 | 当前结果 |
|---|---|---|---|---|---|
| `compileArticle` 只有一份 `html`，没有 `previewHtml` | 返回值再带一份预览 HTML | `server/modules/article/reading.ts` | `pnpm exec vitest run test/unit/article.test.ts` | 把 `previewHtml` 放回返回值，断言变红 | `Passed`：68 条通过，返回值没有 `previewHtml` |
| 列表返回的 `html` 在 160 个可见字符处停止，并闭合标签 | 列表带上全文，或截断后标签不闭合 | `truncateHtml` 与 `server/api/article/index.get.ts` | 同一条测试；再请求 `GET /api/article?page=1&limit=1`，确认有 `html`、没有 `previewHtml`，且短于详情 | 列表投影改成返回未截断的 `html` | `Passed`：本机列表 `html` 去掉标签后 150 字，含 `strong`，开头与详情相同；详情正文 1864 字。两边都没有 `previewHtml` |
