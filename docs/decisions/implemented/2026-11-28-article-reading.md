# 文章阅读链路

状态：implemented
类型：architecture
Owner：`server/modules/article/reading.ts`

正文渲染由 `server/utils/markdown.ts` 拥有。列表和详情的对外字段由对应接口拥有。读者看到的 HTML 由文章列表页和详情页拥有。

列表按 [2026-11-30 的决定](2026-11-30-article-list-preview.md) 返回截断后的同一份 `html`，不另存预览字段。下文里「列表不返回 `html`」由该决定取代。

## 问题

打开文章列表时，读者要先看到这一页有哪些文章。列表若渲染一段正文 HTML，浏览器就要排版多篇正文。

## 决策

后台文章编辑页使用 `MdEditor`。作者提交 Markdown 原文 `content`。编辑器里的预览只供写作，发布结果以服务端为准。

`server/utils/markdown.ts` 用 `markdown-it` 把原文转成 HTML，再用 `sanitize-html` 去掉脚本和未知标签。外链补上 `target` 与 `rel`，图片加上 `loading="lazy"`。代码块保持纯文本。

创建和更新在同一次写入前调用 `compileArticle`，把阅读结果和原文一起写入 `articles`。计算失败时接口返回 500，不留下只有原文、没有阅读结果的新文档。

一篇文章保存这些阅读字段：

| 字段 | 谁读 | 内容 |
|---|---|---|
| `content` | 已登录的后台编辑 | Markdown 原文 |
| `html` | 详情页 | 消毒后的正文 HTML |
| `excerpt` | 列表、SEO | 纯文本，160 字；去掉代码块、表格源码和 Markdown 标记 |
| `cover` | 列表，可空 | 文中第一张安全图片，没有就是 `null` |
| `toc` | 详情目录 | `{ level, title }[]`，`title` 是纯文本 |
| `rendererVersion` | 详情读取 | 当前为 3。与之一致才视为已算好 |

`ArticleReading`、列表项、详情和写接口响应都不包含 `previewHtml`。创建不写入该字段。更新、详情补算和 `pnpm articles:render` 在写入阅读字段时 `$unset` 该键。版本 3 不再生成该字段，正文 HTML 的渲染规则与版本 2 相同。

列表 `GET /api/article` 返回 `id`、标题、分类名、标签、`excerpt`、`cover`、创建时间、更新时间、是否置顶，以及 `total`。不返回 `content`、`html`、`toc`。

详情 `GET /api/article/:id` 返回 `html`、`toc`、`excerpt`、`cover` 和上下篇。未登录的响应没有 `content`。带有效登录 cookie 时才附加 `content` 和 `categoryId`。文档的 `rendererVersion` 不是当前版本，或原文与库里的 `content` 不一致时，详情读取当场重算并写回。写回失败则这次详情请求失败。

文章列表页在服务端用 `useAsyncData` 取当前页，调用时不 `await`。服务端 HTML 带上标题和摘要。浏览器注水时使用 payload。从其他页面进入时，页面不等待侧栏数据才切换。列表数据未到时，中间栏显示骨架屏。卡片用文本插值显示 `excerpt`，链接到 `/article/:id`。页码在查询参数 `page` 上，筛选用 `q` 或 `category`。

详情页把保存的 `html` 放入 `v-html`。目录使用保存的 `toc`。首页最新文章和置顶文章只使用标题、分类和时间。

关于页、时间线、项目页的 Markdown 不走这条链路。置顶顺序不变。详情页上一篇和下一篇仍按 `id` 排序。这次不加入代码高亮。

### 实现方案

`MdEditor` 把原文交给创建和更新接口。`compileArticle` 调用 `renderMarkdown`，得到上表里的阅读字段。列表聚合投影只保留卡片需要的键，再经 `toArticleListItem` 输出。详情在版本过期时重算、写回并删除 `previewHtml`。

## 替代方案

换成 `marked`、`remark` 或 Goldmark。已有文章的标签、换行和允许的 HTML 会变，还要整体重算。`MdEditor` 的预览也是 `markdown-it`，换引擎后写作预览和发布结果会分叉。

改成 Ghost 的 Koenig 块编辑器，保存 Lexical 状态再渲成 HTML。编辑器和存储都要重做。当前作者写的是 Markdown。

手写摘要，和数新官网「数新动态」一样。后台用文本框填写摘要，列表用 `v-html` 插入这段文字，点击后打开外链。正文不在本站渲染。这里的正文由本站详情页提供，手写摘要会和原文分开漂移。

保留 `previewHtml`，列表用裁切高度展示一段正文 HTML。打开列表仍要解析和排版多篇正文。

每次打开列表或详情时从 `content` 现算 HTML 和摘要。读路径重新承担 Markdown 渲染。

## 后果

`RENDERER_VERSION` 为 3。已有文章在下次打开详情时重算并写回，同时删掉 `previewHtml`。只浏览列表、尚未打开详情的旧文档可以暂时留着该键，列表投影不读它。执行 `pnpm articles:render` 会一次性重写并删掉该键。

已有文档可能没有 `excerpt`。列表显示标题和空摘要，直到详情打开触发补算，或执行上面的命令。

列表在服务端取数，`/article` 的首字节要等数据库返回。

旧能力不存在：`ArticleReading`、公开列表、详情和写接口响应都不包含 `previewHtml`。

重新引入条件：列表必须展示纯文本摘要无法表达的结构，并且该结构在保存时算好。

## 验证

| 验收主张 | 失败面 | 语义 Owner | 直接证据 / 命令 | 负向案例 | 当前结果 |
|---|---|---|---|---|---|
| `compileArticle` 返回 `html`、`excerpt`、`cover`、`toc`、`rendererVersion`，没有 `previewHtml` | 结果仍带 `previewHtml`，或摘要里仍有代码块和表格源码 | `server/modules/article/reading.ts` | `pnpm exec vitest run test/unit/article.test.ts` | 把 `previewHtml` 放回返回值，断言变红 | `Passed`：34 条通过，含表格进 `html`、摘要不含表格源码、结果没有 `previewHtml` |
| 正文 HTML 仍由 `markdown-it` 生成并消毒 | `html` 含 `<script` | `server/utils/markdown.ts` | 同一条单元测试里的脚本用例 | 去掉 `sanitize-html` 后响应含脚本标签 | `Passed`：脚本用例在上述 34 条内通过 |
| `GET /api/article` 的每条记录没有 `content`、`html`、`toc`、`previewHtml` | 响应仍带这些键 | `server/api/article/index.get.ts` | 请求 `GET /api/article?page=1&limit=10`，检查 JSON 的键 | 在投影中加回 `previewHtml`，键出现 | `Passed`：本机 `GET /api/article?page=1&limit=2` 返回 200。两条记录的键是 `id`、`title`、`tags`、`category`、`excerpt`、`cover`、`createTime`、`updateTime`、`pinned` |
| 未登录的详情响应有 `html` 和 `toc`，没有 `content` 和 `previewHtml` | 未登录也能拿到 Markdown，或响应仍带 `previewHtml` | `server/api/article/[id].get.ts` | 不带 cookie 请求 `GET /api/article/:id` | 去掉登录判断后响应出现 `content` | `Passed`：本机不带 cookie 请求 `GET /api/article/12` 返回 200，有 `html` 和 7 条 `toc`，没有 `content` 和 `previewHtml` |
| `/article` 的服务端 HTML 含文章标题和摘要文本 | HTML 里列表为空 | `app/pages/article/index.vue` | 请求 `/article`，在 `body` 中查找一篇已知标题和它的 `excerpt` | 把列表请求移回 `onMounted` 后，`body` 中没有标题 | `Passed`：本机 `GET /article` 返回 200。HTML 含「做需求开发设计时的误导」和摘要「肌肉记忆很顺」，有 10 个 `article-desc`，没有 `markdown-body` |
| 列表卡片不解析正文 HTML | 卡片内存在 `markdown-body` 或 `v-html` 的预览 | `app/components/article/ArticleDesc.vue` | 读取卡片模板，并在浏览器中确认摘要为文本节点 | 恢复正文预览的 `v-html` 后，卡片里出现正文标签 | `Inspected`：模板用文本插值显示 `excerpt`；浏览器未核对 |
