#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/plankbevelen-blog-qa
COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.qa.yml")
cd "$ROOT"

git fetch origin qa
TARGET=$(git rev-parse --verify "${1:-origin/qa}^{commit}")
if ! git merge-base --is-ancestor "$TARGET" origin/qa; then
  echo "拒绝部署不属于 qa 的提交" >&2
  exit 1
fi
git checkout -B qa "$TARGET"
[[ -f .env ]] || { echo "缺少 QA 独立 .env" >&2; exit 1; }
[[ -s /etc/letsencrypt/live/test.plankbevelen.cn/fullchain.pem && -s /etc/letsencrypt/live/test.plankbevelen.cn/privkey.pem ]] || {
  echo "请先申请 test.plankbevelen.cn 的证书" >&2; exit 1;
}
nginx -t

# Parse the effective Compose configuration without printing credentials.
"${COMPOSE[@]}" config --format json | python3 -c '
import json, sys, urllib.parse
settings = json.load(sys.stdin)["services"]["web"]["environment"]
try:
    uri = urllib.parse.urlsplit(settings.get("NUXT_MONGO_URI", ""))
    isolated = uri.scheme == "mongodb" and uri.hostname in ("127.0.0.1", "localhost") and uri.port == 27018
except ValueError:
    isolated = False
if not isolated or settings.get("NUXT_MONGO_DB") != "plankbevelen-blog-qa":
    raise SystemExit("QA must use its separate local MongoDB on port 27018 and database plankbevelen-blog-qa")
for key in ("NUXT_AUTH_SECRET", "NUXT_ADMIN_ACCOUNT", "NUXT_ADMIN_PASSWORD", "NUXT_TURNSTILE_SITE_KEY", "NUXT_TURNSTILE_SECRET_KEY"):
    if not settings.get(key):
        raise SystemExit("Missing QA setting: " + key)
'

if [[ -n "$(ss -H -ltn '( sport = :3001 )')" ]] && [[ "$(docker inspect -f '{{.State.Running}}' plankbevelen-blog-qa 2>/dev/null || true)" != true ]]; then
  echo "3001 端口已被其他服务占用，停止发布" >&2
  exit 1
fi

VERSION=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -n 1)
REVISION=$(git rev-parse HEAD)
SHA=$(git rev-parse --short=12 HEAD)
[[ -n "$VERSION" ]] || { echo "缺少版本号" >&2; exit 1; }
VERSION_TAG="v${VERSION}-${SHA}"
IMAGE="plankbevelen-blog-qa:${SHA}"
image_verified=0
if [[ "$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE" 2>/dev/null || true)" == "$REVISION" ]] &&
   [[ "$(docker image inspect -f '{{index .Config.Labels "io.plankbevelen.site-env"}}' "$IMAGE" 2>/dev/null || true)" == qa ]]; then
  image_verified=1
fi
if [[ "${QA_SKIP_BUILD:-0}" != 1 && "$image_verified" != 1 ]]; then
  bash deploy/build-qa-image.sh
fi
[[ "$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE")" == "$REVISION" ]] || {
  echo "QA 镜像提交与部署提交不一致" >&2; exit 1;
}
[[ "$(docker image inspect -f '{{index .Config.Labels "io.plankbevelen.site-env"}}' "$IMAGE")" == qa ]] || {
  echo "拒绝使用非 QA 镜像" >&2; exit 1;
}
AVAILABLE_KB=$(awk '/MemAvailable:/ { print $2 }' /proc/meminfo)
[[ "${AVAILABLE_KB:-0}" -ge 1048576 ]] || { echo "可用内存不足 1GiB，停止启动 QA" >&2; exit 1; }

install -d -o www-data -g www-data -m 755 /var/www/uploads-qa
had_current=0
old_image_id=''
new_image_id=$(docker image inspect -f '{{.Id}}' "$IMAGE")
if docker image inspect plankbevelen-blog-qa:current >/dev/null 2>&1; then
  had_current=1
  old_image_id=$(docker image inspect -f '{{.Id}}' plankbevelen-blog-qa:current)
  old_revision=$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' plankbevelen-blog-qa:current)
  if [[ "$old_image_id" != "$new_image_id" && "$old_revision" != "$REVISION" ]]; then
    docker tag "$old_image_id" plankbevelen-blog-qa:previous
  fi
fi
docker tag "$IMAGE" plankbevelen-blog-qa:current
docker tag "$IMAGE" "plankbevelen-blog-qa:${VERSION_TAG}"
export IMAGE_TAG=current
restore_qa_app() {
  if [[ "$had_current" -eq 1 ]]; then
    docker tag "$old_image_id" plankbevelen-blog-qa:current || return 1
    "${COMPOSE[@]}" up -d --wait --no-build || return 1
  else
    "${COMPOSE[@]}" stop web || return 1
  fi
}
if ! "${COMPOSE[@]}" up -d --wait --no-build; then
  restore_qa_app || echo "QA 自动恢复失败，请检查 QA 容器" >&2
  echo "QA 启动失败；生产容器未操作" >&2
  exit 1
fi
if ! curl --fail --silent --show-error --max-time 20 http://127.0.0.1:3001/api/health |
  QA_EXPECTED_REVISION="$REVISION" python3 -c 'import json,os,sys; data=json.load(sys.stdin)["data"]; assert data.get("mongo")=="ok" and data.get("revision")==os.environ["QA_EXPECTED_REVISION"], "QA revision or database health mismatch"'; then
  restore_qa_app || echo "QA 自动恢复失败，请检查 QA 容器" >&2
  echo "QA 健康检查未通过，已尝试恢复上一运行镜像" >&2
  exit 1
fi

# Only QA-owned Nginx files are installed. Restore them if validation fails.
QA_SITE=/etc/nginx/sites-available/plankbevelen-qa.conf
QA_LINK=/etc/nginx/sites-enabled/plankbevelen-qa.conf
QA_HEADERS=/etc/nginx/snippets/plankbevelen-qa-security.conf
QA_CACHE=/etc/nginx/conf.d/plankbevelen-qa-cache.conf
[[ ! -d "$QA_LINK" || -L "$QA_LINK" ]] || { echo "QA 站点链接位置被目录占用" >&2; exit 1; }
BACKUP="/var/backups/plankbevelen-qa/$(date +%Y%m%d-%H%M%S)-$$"
install -d -m 700 "$BACKUP"
for target in "$QA_SITE" "$QA_HEADERS" "$QA_CACHE"; do
  [[ ! -L "$target" ]] || { echo "QA 配置不能是符号链接：$target" >&2; exit 1; }
  [[ ! -e "$target" ]] || cp -a -- "$target" "$BACKUP/$(basename "$target")"
done
if [[ -e "$QA_LINK" || -L "$QA_LINK" ]]; then
  cp -a -- "$QA_LINK" "$BACKUP/enabled-link"
fi
restore_qa_config() {
  for target in "$QA_SITE" "$QA_HEADERS" "$QA_CACHE"; do
    if [[ -e "$BACKUP/$(basename "$target")" ]]; then
      cp -a -- "$BACKUP/$(basename "$target")" "$target"
    else
      rm -f -- "$target"
    fi
  done
  rm -f -- "$QA_LINK"
  if [[ -e "$BACKUP/enabled-link" || -L "$BACKUP/enabled-link" ]]; then
    cp -a -- "$BACKUP/enabled-link" "$QA_LINK"
  fi
}
install -d -o www-data -g www-data -m 755 /var/cache/nginx/plankbevelen-qa /var/www/plankbevelen-qa-acme
if ! nginx -T 2>/dev/null | grep -F 'keys_zone=plankbevelen_qa:' >/dev/null; then
  install -m 644 deploy/nginx/plankbevelen-qa-cache.conf "$QA_CACHE"
fi
install -D -m 644 deploy/nginx/snippets/security-headers.conf "$QA_HEADERS"
install -m 644 deploy/nginx/plankbevelen-qa.conf "$QA_SITE"
ln -sfn "$QA_SITE" "$QA_LINK"
if ! nginx -t; then
  restore_qa_config
  restore_qa_app || echo "QA 自动恢复失败，请检查 QA 容器" >&2
  echo "QA Nginx 配置未通过，已恢复 QA 配置；未重载 Nginx" >&2
  exit 1
fi
if ! systemctl reload nginx; then
  restore_qa_config
  restore_qa_app || echo "QA 自动恢复失败，请检查 QA 容器" >&2
  echo "Nginx 重载失败，已恢复磁盘上的 QA 配置；请检查服务状态" >&2
  exit 1
fi
printf 'QA ready: v%s (%s)\n' "$VERSION" "$SHA"
