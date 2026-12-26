#!/usr/bin/env bash
set -euo pipefail
umask 077
ROOT=/var/www/plankbevelen-blog-qa
STATE=/root/plankbevelen-qa-bootstrap
MONGO_CONTAINER=plankbevelen-mongo-qa
MONGO_VOLUME=plankbevelen-mongo-qa-data
[[ "$EUID" -eq 0 ]] || { echo "请以 root 运行" >&2; exit 1; }
cd "$ROOT"
for tool in python3 openssl curl nginx certbot ss; do command -v "$tool" >/dev/null; done
docker compose version >/dev/null
nginx -t
[[ ! -e .env ]] || { echo "QA .env 已存在；请复用它，脚本不覆盖现有凭据" >&2; exit 1; }
AVAILABLE_KB=$(awk '/MemAvailable:/ { print $2 }' /proc/meminfo)
[[ "${AVAILABLE_KB:-0}" -ge 1572864 ]] || { echo "至少需要 1.5GiB 可用内存才能初始化同机 QA；停止操作" >&2; exit 1; }
install -d -m 700 "$STATE"
docker inspect -f '{{.Name}} {{.Id}} {{.State.StartedAt}}' plankbevelen-blog mongo > "$STATE/production-before.txt"
for port in 3001 27018; do
  [[ -z "$(ss -H -ltn "( sport = :$port )")" ]] || { echo "$port 端口已占用，停止初始化" >&2; exit 1; }
done
if docker container inspect "$MONGO_CONTAINER" >/dev/null 2>&1 || docker volume inspect "$MONGO_VOLUME" >/dev/null 2>&1; then
  echo "QA MongoDB 容器或数据卷已存在，停止初始化；不会重置数据" >&2
  exit 1
fi
QA_SITE=/etc/nginx/sites-available/plankbevelen-qa.conf
QA_LINK=/etc/nginx/sites-enabled/plankbevelen-qa.conf
[[ ! -e "$QA_SITE" && ! -L "$QA_SITE" && ! -e "$QA_LINK" && ! -L "$QA_LINK" ]] || {
  echo "QA Nginx 配置已存在，请先核对；不会覆盖已有站点" >&2; exit 1;
}
printf '请先确认 test.plankbevelen.cn 的 DNS 已指向本机，且 Turnstile 已允许该域名。\n'
read -r -p 'Turnstile Site Key: ' SITE_KEY
read -r -s -p 'Turnstile Secret Key: ' SECRET_KEY
printf '\n'
read -r -s -p 'QA 管理员密码（至少 12 位）: ' ADMIN_PASSWORD
printf '\n'
read -r -s -p '再次输入 QA 管理员密码: ' ADMIN_PASSWORD_AGAIN
printf '\n'
[[ "$SITE_KEY" =~ ^[A-Za-z0-9_-]+$ && "$SECRET_KEY" =~ ^[A-Za-z0-9_-]+$ && "${#ADMIN_PASSWORD}" -ge 12 && "$ADMIN_PASSWORD" == "$ADMIN_PASSWORD_AGAIN" ]] || {
  echo "密钥为空或管理员密码不符合要求" >&2; exit 1;
}

SHA=$(git rev-parse --short=12 HEAD)
REVISION=$(git rev-parse HEAD)
IMAGE="plankbevelen-blog-qa:${SHA}"
if [[ "${QA_SKIP_BUILD:-0}" != 1 ]]; then bash deploy/build-qa-image.sh; fi
[[ "$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE")" == "$REVISION" ]] || {
  echo "预构建 QA 镜像提交不匹配" >&2; exit 1;
}
[[ "$(docker image inspect -f '{{index .Config.Labels "io.plankbevelen.site-env"}}' "$IMAGE")" == qa ]] || {
  echo "预构建镜像不是 QA 镜像" >&2; exit 1;
}
ADMIN_HASH=$(printf '%s' "$ADMIN_PASSWORD" | docker run --rm -i --network none --memory 256m --memory-swap 256m --cpus 0.5 --entrypoint node "$IMAGE" -e '
const { createRequire } = require("node:module");
const { hash } = createRequire("/app/.output/server/index.mjs")("@node-rs/argon2");
const chunks=[];
process.stdin.on("data", chunk=>chunks.push(chunk));
process.stdin.on("end", async()=>{
  try { console.log(await hash(Buffer.concat(chunks))); }
  catch { console.error("QA password hash failed"); process.exitCode=1; }
});
')
unset ADMIN_PASSWORD ADMIN_PASSWORD_AGAIN
[[ "$ADMIN_HASH" == '$argon2'* ]] || { echo "密码哈希生成失败" >&2; exit 1; }
AUTH_SECRET=$(openssl rand -hex 32)
MONGO_PASSWORD=$(openssl rand -hex 24)
install -d -m 700 "$STATE"
{
  printf 'MONGO_INITDB_ROOT_USERNAME=qaadmin\n'
  printf 'MONGO_INITDB_ROOT_PASSWORD=%s\n' "$MONGO_PASSWORD"
} > "$STATE/mongo.env"
{
  printf 'NUXT_MONGO_URI=mongodb://qaadmin:%s@127.0.0.1:27018/?authSource=admin\n' "$MONGO_PASSWORD"
  printf 'NUXT_MONGO_DB=plankbevelen-blog-qa\n'
  printf 'NUXT_PUBLIC_SITE_URL=https://test.plankbevelen.cn\nNUXT_PUBLIC_SITE_ENV=qa\n'
  printf 'NUXT_ADMIN_ACCOUNT=qa-admin\nNUXT_AUTH_SECRET=%s\n' "$AUTH_SECRET"
  printf "NUXT_ADMIN_PASSWORD='%s'\n" "$ADMIN_HASH"
  printf 'NUXT_PUBLIC_COOKIE_PREFIX=plankbevelen_qa_\nTRUST_PROXY=1\nCOOKIE_SECURE=1\n'
  printf 'UPLOAD_DIR=/var/www/uploads-qa\n'
  printf 'NUXT_PUBLIC_AGENT_HEALTH_URL=http://127.0.0.1:6544/health\nNUXT_PUBLIC_AGENT_CHAT_URL=http://127.0.0.1:6544/chat\n'
  printf 'NUXT_TURNSTILE_SITE_KEY=%s\nNUXT_TURNSTILE_SECRET_KEY=%s\n' "$SITE_KEY" "$SECRET_KEY"
} > .env
chmod 600 .env "$STATE/mongo.env"
unset MONGO_PASSWORD AUTH_SECRET ADMIN_HASH SECRET_KEY
printf '%s\n' "$REVISION" > "$STATE/revision"
docker volume create "$MONGO_VOLUME" >/dev/null
docker run -d --name "$MONGO_CONTAINER" --restart unless-stopped \
  --publish 127.0.0.1:27018:27017 --memory 512m --memory-swap 512m \
  --cpus 0.5 --oom-score-adj 500 --pids-limit 256 \
  --env-file "$STATE/mongo.env" --mount "type=volume,src=$MONGO_VOLUME,dst=/data/db" \
  mongo:7.0 --wiredTigerCacheSizeGB 0.25 >/dev/null
ready=0
for attempt in {1..60}; do
  if docker exec "$MONGO_CONTAINER" mongosh --quiet --eval '
const result=db.getSiblingDB("admin").auth(process.env.MONGO_INITDB_ROOT_USERNAME, process.env.MONGO_INITDB_ROOT_PASSWORD);
if (result !== 1 && result?.ok !== 1) quit(1);
if (db.adminCommand({ping:1}).ok !== 1) quit(1);
' >/dev/null 2>&1; then ready=1; break; fi
  sleep 2
done
[[ "$ready" -eq 1 ]] || { echo "QA MongoDB 未就绪，请查看其日志" >&2; exit 1; }

install -d -o www-data -g www-data -m 755 /var/www/plankbevelen-qa-acme/.well-known/acme-challenge
cp -a /etc/nginx "$STATE/nginx-before"
cat > "$QA_SITE" <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name test.plankbevelen.cn;
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/plankbevelen-qa-acme;
        try_files $uri =404;
    }
    location / { return 404; }
}
NGINX
chmod 644 "$QA_SITE"
ln -s "$QA_SITE" "$QA_LINK"
if ! nginx -t; then
  rm -f -- "$QA_LINK" "$QA_SITE"
  echo "临时 QA 配置验证失败，已撤销；未重载 Nginx" >&2
  exit 1
fi
systemctl reload nginx
if ! openssl x509 -checkend 86400 -noout -in /etc/letsencrypt/live/test.plankbevelen.cn/fullchain.pem >/dev/null 2>&1; then
  certbot certonly --webroot -w /var/www/plankbevelen-qa-acme \
    --cert-name test.plankbevelen.cn -d test.plankbevelen.cn \
    --deploy-hook 'nginx -t && systemctl reload nginx'
fi
QA_SKIP_BUILD=1 bash deploy/release-qa.sh "$REVISION"
curl --fail --silent --show-error https://test.plankbevelen.cn/api/health
docker inspect -f '{{.Name}} {{.Id}} {{.State.StartedAt}}' plankbevelen-blog mongo > "$STATE/production-after.txt"
diff -u "$STATE/production-before.txt" "$STATE/production-after.txt"
printf '\nQA 初始化完成。后台：https://test.plankbevelen.cn/admin/login；账号：qa-admin\n'
