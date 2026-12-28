# 在生产服务器上整理旧部署并初始化 QA

适用当前布局：生产容器 `plankbevelen-blog`、生产数据库容器 `mongo`、生产上传 `/var/www/uploads`。下面命令以 root 在 Ubuntu 上运行。

## 准备

- DNS 中 `test.plankbevelen.cn` 指向本服务器；如有 AAAA 记录，也必须指向可用的本机 IPv6。
- 在 Cloudflare Turnstile 中准备允许此域名的 Site Key、Secret Key。
- 已有 Git、Python 3、OpenSSL、curl、Nginx、Certbot、Docker Compose、Docker Buildx。不升级或重启 Docker/Nginx 服务。
- 同机构建需要至少 3GiB 可用内存、Docker 数据目录至少 10GiB 可用磁盘；QA 初始化至少需要 1.5GiB 可用内存。资源不足会停止，不能通过降低检查阈值强行运行。

```bash
free -h
df -h / /var/lib/docker
docker compose version
docker buildx version
command -v python3 openssl curl nginx certbot
```

## 获取独立代码

不要在生产代码目录中切换分支。

```bash
test ! -e /var/www/plankbevelen-blog-qa || {
  echo 'QA 目录已存在，请先检查，不要覆盖'; exit 1;
}
git clone --branch qa --single-branch \
  git@github.com:PlankBevelen/plankbevelen-blog.git \
  /var/www/plankbevelen-blog-qa
cd /var/www/plankbevelen-blog-qa
```

## 先归档旧部署

```bash
bash deploy/cleanup-legacy.sh
```

脚本检查全部容器挂载和主机进程是否引用旧 JS、日志路径；有引用就停止。只删除已停止的旧 PM2 应用记录，将旧 JS 和日志移动到 `/root/plankbevelen-legacy-时间戳/`。密钥、`html`、生产代码、生产上传、Docker 容器和数据库数据均保留。备份目录包含私有配置，不要公开上传。

## 初始化 QA

```bash
bash deploy/bootstrap-qa.sh
```

按提示输入 Turnstile 两个 Key 和 QA 管理员密码。Certbot 可能询问邮箱与服务条款。

脚本会：

1. 使用限制为 1 CPU、2GiB 内存的临时构建容器生成 QA 镜像，结束后只移除这个构建器。
2. 生成独立登录密钥、密码哈希、MongoDB 密码；写入权限为 600 的 QA `.env`。
3. 创建独立 MongoDB 容器 `plankbevelen-mongo-qa`、卷 `plankbevelen-mongo-qa-data`，仅映射 `127.0.0.1:27018`，内存上限 512MiB。
4. 增加只匹配测试域名的临时 HTTP 站点，用 webroot 申请证书，保留生产站点配置。
5. 启动仅监听 `127.0.0.1:3001` 的 QA 应用，内存上限 768MiB、CPU 上限 0.5。
6. 检查健康接口后安装 QA 专用 Nginx 配置，通过 `nginx -t` 后平滑重载。
7. 比较生产容器和生产 MongoDB 的 ID、启动时间，确认它们没有被重建或重启。

初始化不会复制生产数据库，也不复用生产 AI 服务；QA 助手默认使用独立的 6544 端口，未启动时显示离线。

发布和回滚必须用 `docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.qa.yml"` 指定项目根目录的环境文件。Compose 的服务级 `env_file` 不参与配置文件中 `${NUXT_MONGO_URI}` 的插值。发布脚本会验证并复用已导入、提交及环境标签匹配的 QA 镜像。

## 校验

```bash
curl -fsS https://plankbevelen.cn/api/health
curl -fsS https://test.plankbevelen.cn/api/health
curl -fsS https://test.plankbevelen.cn/robots.txt
docker ps --format 'table {{.Names}}\t{{.Status}}\t{{.Ports}}'
```

QA 健康接口应返回当前版本与提交 SHA，MongoDB 为 `ok`；robots 应禁止收录。QA 后台 `/admin/login`，账号 `qa-admin`，密码是初始化时输入的密码。

## 后续自动发布

PR 合入 `qa` 后产生的 push 会自动运行 `Deploy QA`：

1. GitHub 构建机执行版本检查、Node 单元测试、Python 部署保护测试和构建。
2. 构建相同提交的 `linux/amd64` QA 镜像，推送到 `ghcr.io/plankbevelen/plankbevelen-blog-qa`。允许使用公开或私有镜像包，流程不修改包的可见性。
3. 构建机将镜像导出为 tar，服务器从当前 QA 镜像生成传输基线。两端通过 `normalize-qa-image.py` 将镜像内部压缩层也展开成一致的 Docker 归档格式，核对各层 diff ID，再通过 rsync over SSH 压缩传输有变化的数据。两端需要安装 rsync；不压缩整个 tar 文件，以便复用其中未变化的内容。传输只更新 QA 专用缓存文件，服务器先校验构建机返回的 SHA256，再加载镜像并验证 OCI 提交、版本、QA 环境标签及架构，最后启动 QA 应用。服务器不执行构建，也不依赖 GHCR 下载链路；缓存保留供下次增量传输复用。
4. 镜像发布使用短期 `GITHUB_TOKEN` 和 `packages: write`；SSH 传输沿用已有 Secrets，服务器无需接收仓库令牌，不修改生产 Docker 登录配置。`pull-qa-image.py` 仍保留手动使用短期令牌从 GHCR 拉取的备用入口。
5. 更新前后核对生产容器和 MongoDB 的 ID、启动时间。QA 健康检查失败时恢复原 QA 镜像；重复发布同一提交保留已有 `previous`。

仓库仍只需原有四项 SSH Secrets，不需要新增个人访问令牌、服务器公钥或手工上传镜像。工作流只操作 QA 容器和 QA 专用 Nginx 文件。代码发布不会同步生产数据，也不会清空 QA 数据库、上传目录或重建数据库容器。

增量传输使用 `/var/backups/plankbevelen-qa-images/transfer/qa-image.tar` 作为持久缓存；超时重试保留已有数据，不从零开始。首次启用时可复用旧任务中已展开的完整或部分归档。此缓存只用于字节比对，每次加载前仍校验本次构建的完整 SHA256。工作流按 `deploy-qa` 串行执行，避免并发修改缓存。

回滚时在 Actions 中选择 `Deploy QA`、分支 `qa`，勾选 `rollback`，会直接使用本机 `previous` 镜像，不重新构建或拉取。

## 手动发布的备用方式

以下只用于自动工作流不可用时的手动恢复；正常合入 QA 不需要这些步骤。

在另一台相同 CPU 架构的 Linux 构建机检出相同 QA 提交，执行：

```bash
bash deploy/build-qa-image.sh
QA_SHA=$(git rev-parse --short=12 HEAD)
docker save "plankbevelen-blog-qa:${QA_SHA}" | gzip > plankbevelen-qa-image.tar.gz
scp plankbevelen-qa-image.tar.gz root@你的服务器地址:/root/
```

生产服务器读取预构建镜像后初始化，不在本机构建：

```bash
gzip -dc /root/plankbevelen-qa-image.tar.gz | docker load
cd /var/www/plankbevelen-blog-qa
QA_SKIP_BUILD=1 bash deploy/bootstrap-qa.sh
```

脚本校验镜像提交与 QA 环境标签。首次初始化完成后，后续发布也支持 `QA_SKIP_BUILD=1 bash deploy/release-qa.sh 提交SHA`。内存不足的服务器不能直接使用默认的同机构建发布流程。

## 首次初始化中断后

不要删除 MongoDB 卷，也不要重新生成已有 `.env`。日志分别查看：

```bash
docker logs --tail 80 plankbevelen-mongo-qa
docker logs --tail 80 plankbevelen-blog-qa
nginx -t
```

如果只是证书验证失败，修好 DNS/80 端口访问后继续：

```bash
certbot certonly --webroot -w /var/www/plankbevelen-qa-acme \
  --cert-name test.plankbevelen.cn -d test.plankbevelen.cn \
  --deploy-hook 'nginx -t && systemctl reload nginx'
cd /var/www/plankbevelen-blog-qa
QA_SKIP_BUILD=1 bash deploy/release-qa.sh "$(cat /root/plankbevelen-qa-bootstrap/revision)"
```

禁止使用 `docker system prune`、`docker volume prune`、`docker compose down -v` 清理本次初始化。

构建器资源限制采用 [Docker 容器驱动](https://docs.docker.com/build/builders/drivers/docker-container/) 的参数；证书采用 [Certbot webroot](https://eff-certbot.readthedocs.io/en/stable/using.html#webroot)，不使用需要停止 Nginx 的 standalone 模式。
