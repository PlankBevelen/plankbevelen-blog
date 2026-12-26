#!/usr/bin/env bash
set -euo pipefail

ROOT=/var/www/plankbevelen-blog-qa
COMPOSE=(docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.qa.yml")

cd "$ROOT"

if ! docker image inspect plankbevelen-blog-qa:previous >/dev/null 2>&1; then
  echo "没有 previous 镜像，无法回滚 QA" >&2
  exit 1
fi

docker tag plankbevelen-blog-qa:current plankbevelen-blog-qa:rollback-tmp
docker tag plankbevelen-blog-qa:previous plankbevelen-blog-qa:current
docker tag plankbevelen-blog-qa:rollback-tmp plankbevelen-blog-qa:previous
docker rmi plankbevelen-blog-qa:rollback-tmp >/dev/null

export IMAGE_TAG=current
"${COMPOSE[@]}" up -d --wait --no-build
