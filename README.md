# plankbevelen

[plankbevelen](https://plankbevelen.cn) 的个人空间，记录想法、分享作品与生活中的探索。前台用 Nuxt 做服务端渲染，后台管理文章、分类、友链和站点配置，数据存在 MongoDB。

当前候选版本：`v0.2.0-rc.5`。版本规则见 [版本与分支管理](docs/VERSIONING.md)，变更见 [更新记录](CHANGELOG.md)。

[![首页](docs/images/home.png)](https://plankbevelen.cn)

## 功能

- 首页、文章列表与详情、分类、标签和站内搜索
- 关于、时间线、项目、友链、隐私政策
- 中英文界面，默认中文；英文页面走 `/en` 前缀
- 后台：登录、文章编辑（Markdown）、分类、统计、站点内容、友链审核、访问日志
- 站点地图与 `robots.txt`，后台路径不进入收录
- 可选：Redis、Cloudflare Turnstile、本地助手服务

## 技术栈

- [Nuxt 4](https://nuxt.com) / Vue 3 / Nitro
- Pinia、Vue I18n、Tailwind CSS、Element Plus
- MongoDB
- Redis（可选，验证码和限流；未配置时使用进程内内存）

## 环境要求

- Node.js 20+
- pnpm 10.18.2（由 `packageManager` 固定，可通过 `corepack enable` 启用）
- 本机或远程可访问的 MongoDB

## 本地开发

任务分支只使用 `feat/*` 和 `hotfix/*`：功能、文档、维护和发布准备归入 `feat/*`，问题修复归入 `hotfix/*`。默认沿用当前开发分支，仅在明确拆分任务或当前位于共享分支时另开分支。修改默认止于本地修改和必要验证；提交、推送、创建 PR、合并和部署均需明确授权。授权后通过 PR 合入 `qa` 测试，验收后 PR → `main` 发布。完整规则见 [开发与版本管理](docs/VERSIONING.md)。

```bash
pnpm install
```

在项目根目录新建 `.env`（该文件已被 git 忽略，不会进仓库）：

```bash
NUXT_MONGO_URI=mongodb://127.0.0.1:27017
NUXT_MONGO_DB=plankbevelen-blog

NUXT_AUTH_SECRET=至少32位的随机字符串
NUXT_ADMIN_ACCOUNT=admin
NUXT_ADMIN_PASSWORD=$argon2id$...
```

`NUXT_ADMIN_PASSWORD` 填密码哈希，不填明文。安装依赖后可以这样生成 Argon2id 哈希和登录密钥：

```bash
node --input-type=module -e "import { hash } from '@node-rs/argon2'; console.log(await hash('换成你的密码'))"
node --input-type=module -e "import { randomBytes } from 'node:crypto'; console.log(randomBytes(32).toString('hex'))"
```

也兼容历史的 SHA-256 十六进制哈希。以 `$argon2` 开头时按 Argon2 校验，否则按 SHA-256 校验。

```bash
pnpm dev
```

开发服务默认在 `http://127.0.0.1:3000`。后台入口是 `/admin/login`。

管理员账号、登录密钥和大部分运行参数只在数据库里还没有 `runtime-settings` 时，从 `.env` 写入一次。之后到后台「站点设置」里改。已经写入的账号和密码，再改 `.env` 不会覆盖数据库。

## 环境变量

| 变量 | 说明 |
| --- | --- |
| `NUXT_MONGO_URI` | MongoDB 连接串，默认 `mongodb://127.0.0.1:27017` |
| `NUXT_MONGO_DB` | 数据库名，默认 `plankbevelen-blog` |
| `NUXT_AUTH_SECRET` | 会话签名密钥 |
| `NUXT_ADMIN_ACCOUNT` | 首次种子管理员账号 |
| `NUXT_ADMIN_PASSWORD` | 首次种子密码哈希（Argon2id 或 SHA-256 hex） |
| `REDIS_URL` | 可选。验证码、限流等短时数据 |
| `NUXT_TURNSTILE_SITE_KEY` / `NUXT_TURNSTILE_SECRET_KEY` | 可选。Cloudflare Turnstile |
| `NUXT_PUBLIC_AGENT_CHAT_URL` / `NUXT_PUBLIC_AGENT_HEALTH_URL` | 可选。本地助手服务，默认 `127.0.0.1:6543` |
| `TRUST_PROXY` | 设为 `1` 时信任反向代理转发的客户端 IP |
| `COOKIE_SECURE` | `1` 强制 Secure Cookie，`0` 关闭；生产环境默认开启 |
| `UPLOAD_DIR` | 生产环境上传目录，默认 `/var/www/uploads`；QA 默认 `/var/www/uploads-qa` |
| `UPLOAD_MAX_BYTES` | 单文件大小上限，默认 5MB |
| `NUXT_PUBLIC_SITE_URL` | 站点根 URL。生产 `https://plankbevelen.cn`，QA `https://test.plankbevelen.cn` |
| `NUXT_PUBLIC_SITE_ENV` | `production` 或 `qa`。`qa` 时 `robots.txt` 禁止收录 |

## 脚本

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 开发服务 |
| `pnpm dev:local` | 使用 `.env.development`，监听 `127.0.0.1:3000` |
| `pnpm build` | 生产构建 |
| `pnpm preview` | 本地预览生产构建 |
| `pnpm start` | 运行 `.output/server/index.mjs` |
| `pnpm test` | 单元测试。不需要启动服务，也不连接数据库 |
| `pnpm version:check` | 检查版本号、更新记录及 CI 中的标签一致性 |

## 目录

```text
app/        前台与后台页面、组件
server/     API、鉴权、MongoDB
i18n/       中英文文案
public/     静态资源
docs/       开发记录（docs/records）和首页截图
docker/     生产 / QA 镜像与 Compose
deploy/     发布脚本与 Nginx 站点配置
.github/    main → 生产，qa → QA
```

## 部署

同机跑两套环境，互不影响：

| | 生产 | QA |
| --- | --- | --- |
| 域名 | `plankbevelen.cn` | `test.plankbevelen.cn` |
| 目录 | `/var/www/plankbevelen-blog` | `/var/www/plankbevelen-blog-qa` |
| 分支 | `main` | `qa` |
| 容器端口 | `127.0.0.1:3000` | `127.0.0.1:3001` |
| 上传目录 | `/var/www/uploads` | `/var/www/uploads-qa` |
| 镜像名 | `plankbevelen-blog` | `plankbevelen-blog-qa` |

Nginx 和证书留在宿主机，反代到对应端口。

推送到 `main` 触发 **Deploy production**；推送到 `qa` 触发 **Deploy QA**。也可在 Actions 里手动触发，勾选 `rollback` 回滚到上一版镜像。工作流共用这些仓库 Secrets：

- `SSH_HOST`
- `SSH_PORT`
- `SSH_USER`
- `SSH_KEY`

服务器上各自目录单独放 `.env`，不要提交到仓库。Actions 使用的 SSH 用户需要能构建镜像、重载 Nginx。

### 首次上线 QA

先将 `test.plankbevelen.cn` 指到服务器，准备允许该域名的 Turnstile Site Key 与 Secret Key。

```bash
git clone --branch qa --single-branch git@github.com:PlankBevelen/plankbevelen-blog.git /var/www/plankbevelen-blog-qa
cd /var/www/plankbevelen-blog-qa
bash deploy/cleanup-legacy.sh
bash deploy/bootstrap-qa.sh
```

脚本只归档确认未被使用的旧部署文件，保留 SSH 密钥。QA 数据库使用独立容器、数据卷和 `127.0.0.1:27018`；QA 应用使用 3001 端口，Nginx 使用 QA 专用文件。初始化交互生成 QA `.env`，不复制生产凭据。

同机构建需要至少 3GiB 可用内存、10GiB 可用磁盘；资源不足时停止，可改用其他 Linux 机器构建的镜像。完整命令、恢复步骤和限制见 [QA 初始化说明](docs/QA-SETUP.md)。
