#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/plankbevelen-blog
COMPOSE=(docker compose -f "$ROOT/docker/docker-compose.yml")

cd "$ROOT"

git fetch origin main
TARGET=$(git rev-parse --verify "${1:-origin/main}^{commit}")
if ! git merge-base --is-ancestor "$TARGET" origin/main; then
  echo "拒绝部署不属于 main 的提交" >&2
  exit 1
fi
git checkout -B main "$TARGET"

VERSION=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -n 1)
if [ -z "$VERSION" ]; then
  echo "package.json 缺少版本号" >&2
  exit 1
fi
REVISION=$(git rev-parse HEAD)
SHA=$(git rev-parse --short=12 HEAD)
VERSION_TAG="v${VERSION}-${SHA}"

docker build -f docker/Dockerfile \
  --build-arg RELEASE_CHANNEL=main \
  --build-arg APP_VERSION="$VERSION" \
  --build-arg GIT_COMMIT="$REVISION" \
  -t "plankbevelen-blog:${SHA}" \
  -t "plankbevelen-blog:${VERSION_TAG}" .

install -d -o www-data -g www-data -m 755 /var/cache/nginx/plankbevelen
install -m 644 deploy/nginx/plankbevelen-http.conf /etc/nginx/conf.d/plankbevelen-http.conf
install -D -m 644 deploy/nginx/snippets/security-headers.conf /etc/nginx/snippets/plankbevelen-security.conf
install -m 644 deploy/nginx/plankbevelen-blog.conf /etc/nginx/sites-available/plankbevelen-blog.conf
nginx -t
systemctl reload nginx

had_current=0
if docker image inspect plankbevelen-blog:current >/dev/null 2>&1; then
  had_current=1
  docker tag plankbevelen-blog:current plankbevelen-blog:previous
fi
docker tag "plankbevelen-blog:${SHA}" plankbevelen-blog:current

export IMAGE_TAG=current
if ! "${COMPOSE[@]}" up -d --wait --no-build; then
  "${COMPOSE[@]}" down || true
  if [ "$had_current" -eq 1 ]; then
    docker tag plankbevelen-blog:previous plankbevelen-blog:current
    "${COMPOSE[@]}" up -d --wait --no-build
  else
    docker rmi plankbevelen-blog:current || true
  fi
  echo "容器启动失败" >&2
  exit 1
fi

docker images plankbevelen-blog --format '{{.Tag}}' | while read -r tag; do
  case "$tag" in
    current|previous|"$SHA"|v[0-9]*|"<none>") ;;
    *) docker rmi "plankbevelen-blog:${tag}" || true ;;
  esac
done
docker image prune -f >/dev/null || true
