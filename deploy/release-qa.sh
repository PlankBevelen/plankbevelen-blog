#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/plankbevelen-blog-qa
COMPOSE=(docker compose -f "$ROOT/docker/docker-compose.qa.yml")

cd "$ROOT"

git fetch origin qa
TARGET=$(git rev-parse --verify "${1:-origin/qa}^{commit}")
if ! git merge-base --is-ancestor "$TARGET" origin/qa; then
  echo "拒绝部署不属于 qa 的提交" >&2
  exit 1
fi
git checkout -B qa "$TARGET"

VERSION=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -n 1)
if [ -z "$VERSION" ]; then
  echo "package.json 缺少版本号" >&2
  exit 1
fi
REVISION=$(git rev-parse HEAD)
SHA=$(git rev-parse --short=12 HEAD)
VERSION_TAG="v${VERSION}-${SHA}"

docker build -f docker/Dockerfile \
  --build-arg RELEASE_CHANNEL=qa \
  --build-arg NUXT_PUBLIC_SITE_URL=https://test.plankbevelen.cn \
  --build-arg NUXT_PUBLIC_SITE_ENV=qa \
  --build-arg APP_VERSION="$VERSION" \
  --build-arg GIT_COMMIT="$REVISION" \
  -t "plankbevelen-blog-qa:${SHA}" \
  -t "plankbevelen-blog-qa:${VERSION_TAG}" .

install -d -o www-data -g www-data -m 755 /var/cache/nginx/plankbevelen-qa
install -d -o www-data -g www-data -m 755 /var/www/uploads-qa
install -m 644 deploy/nginx/plankbevelen-http.conf /etc/nginx/conf.d/plankbevelen-http.conf
install -D -m 644 deploy/nginx/snippets/security-headers.conf /etc/nginx/snippets/plankbevelen-security.conf
install -m 644 deploy/nginx/plankbevelen-qa.conf /etc/nginx/sites-available/plankbevelen-qa.conf
ln -sfn /etc/nginx/sites-available/plankbevelen-qa.conf /etc/nginx/sites-enabled/plankbevelen-qa.conf
nginx -t
systemctl reload nginx

had_current=0
if docker image inspect plankbevelen-blog-qa:current >/dev/null 2>&1; then
  had_current=1
  docker tag plankbevelen-blog-qa:current plankbevelen-blog-qa:previous
fi
docker tag "plankbevelen-blog-qa:${SHA}" plankbevelen-blog-qa:current

export IMAGE_TAG=current
if ! "${COMPOSE[@]}" up -d --wait --no-build; then
  "${COMPOSE[@]}" down || true
  if [ "$had_current" -eq 1 ]; then
    docker tag plankbevelen-blog-qa:previous plankbevelen-blog-qa:current
    "${COMPOSE[@]}" up -d --wait --no-build
  else
    docker rmi plankbevelen-blog-qa:current || true
  fi
  echo "QA 容器启动失败" >&2
  exit 1
fi

docker images plankbevelen-blog-qa --format '{{.Tag}}' | while read -r tag; do
  case "$tag" in
    current|previous|"$SHA"|v[0-9]*|"<none>") ;;
    *) docker rmi "plankbevelen-blog-qa:${tag}" || true ;;
  esac
done
docker image prune -f >/dev/null || true
