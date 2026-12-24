#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/plankbevelen-blog-qa
COMPOSE=(docker compose -f "$ROOT/docker/docker-compose.qa.yml")

cd "$ROOT"

git fetch origin qa
git checkout -B qa origin/qa

SHA=$(git rev-parse --short HEAD)

docker build -f docker/Dockerfile \
  --build-arg NUXT_PUBLIC_SITE_URL=https://test.plankbevelen.cn \
  --build-arg NUXT_PUBLIC_SITE_ENV=qa \
  -t "plankbevelen-blog-qa:${SHA}" .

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
    current|previous|"$SHA"|"<none>") ;;
    *) docker rmi "plankbevelen-blog-qa:${tag}" || true ;;
  esac
done
docker image prune -f >/dev/null || true
