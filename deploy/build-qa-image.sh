#!/usr/bin/env bash
set -euo pipefail

ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"

VERSION=$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' package.json | head -n 1)
REVISION=$(git rev-parse HEAD)
SHA=$(git rev-parse --short=12 HEAD)
[[ -n "$VERSION" ]] || { echo "缺少版本号" >&2; exit 1; }

# Refuse to compete with a busy production host. Off-host builds can use the same script.
AVAILABLE_KB=$(awk '/MemAvailable:/ { print $2 }' /proc/meminfo)
if [[ "${AVAILABLE_KB:-0}" -lt 3145728 ]]; then
  echo "QA 本机构建需要至少 3GiB 可用内存；请在其他 Linux 构建机生成镜像，再用 QA_SKIP_BUILD=1 部署。" >&2
  exit 1
fi
docker buildx version >/dev/null
DOCKER_ROOT=$(docker info --format '{{.DockerRootDir}}')
AVAILABLE_DISK_KB=$(df -Pk "$DOCKER_ROOT" | awk 'NR == 2 { print $4 }')
if [[ "${AVAILABLE_DISK_KB:-0}" -lt 10485760 ]]; then
  echo "Docker 数据目录至少需要 10GiB 可用磁盘；停止 QA 构建，避免挤占生产存储。" >&2
  exit 1
fi
BUILDER="plankbevelen-qa-$(date +%s)-$$"
docker buildx create --name "$BUILDER" --driver docker-container \
  --driver-opt memory=2g,memory-swap=2g,cpu-period=100000,cpu-quota=100000,cpu-shares=128 >/dev/null
trap 'docker buildx rm "$BUILDER" >/dev/null 2>&1 || true' EXIT

docker buildx build --builder "$BUILDER" --load -f docker/Dockerfile \
  --build-arg RELEASE_CHANNEL=qa \
  --build-arg NUXT_PUBLIC_SITE_URL=https://test.plankbevelen.cn \
  --build-arg NUXT_PUBLIC_SITE_ENV=qa \
  --build-arg APP_VERSION="$VERSION" \
  --build-arg GIT_COMMIT="$REVISION" \
  -t "plankbevelen-blog-qa:${SHA}" \
  -t "plankbevelen-blog-qa:v${VERSION}-${SHA}" .
