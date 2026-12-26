#!/usr/bin/env bash
set -euo pipefail
umask 077
[[ "$EUID" -eq 0 ]] || { echo "请以 root 运行" >&2; exit 1; }
command -v python3 >/dev/null
BACKUP="/root/plankbevelen-legacy-$(date +%Y%m%d-%H%M%S)-$$"
install -d -m 700 "$BACKUP"
for container in plankbevelen-blog mongo; do
  [[ "$(docker inspect -f '{{.State.Running}}' "$container")" == true ]] || {
    echo "$container 未运行，停止清理" >&2; exit 1;
  }
done
docker inspect -f '{{.Name}} {{.Id}} {{.State.StartedAt}}' plankbevelen-blog mongo > "$BACKUP/production-before.txt"
docker inspect --format '{{json .Mounts}}' $(docker ps -aq) > "$BACKUP/mounts.jsonl"
export LEGACY_BACKUP="$BACKUP"
python3 <<'PY'
import glob, json, os
targets = [os.path.realpath(p) for p in ('/var/www/plankbevelen-blog.js', '/var/www/plankbevelen-blog-logs')]
def inside(value, parent):
    return value == parent or value.startswith(parent.rstrip('/') + '/')
with open(os.path.join(os.environ['LEGACY_BACKUP'], 'mounts.jsonl')) as source:
    for line in source:
        for mount in json.loads(line):
            origin = os.path.realpath(mount.get('Source', ''))
            if any(inside(target, origin) or inside(origin, target) for target in targets):
                raise SystemExit('旧文件与 Docker 挂载路径重叠，停止清理：' + origin)
for proc in glob.glob('/proc/[0-9]*'):
    try:
        cwd = os.path.realpath(os.readlink(proc + '/cwd'))
        with open(proc + '/cmdline', 'rb') as source:
            args = source.read().decode(errors='replace').split('\0')
        used = [cwd]
        used.extend(os.path.realpath(os.path.join(cwd, arg)) for arg in args if arg and not arg.startswith('-'))
        for fd in glob.glob(proc + '/fd/*'):
            try: used.append(os.path.realpath(os.readlink(fd)))
            except FileNotFoundError: pass
        if any(inside(value, target) for value in used for target in targets):
            raise SystemExit('有进程正在使用旧文件，停止清理；PID=' + proc.rsplit('/', 1)[1])
    except (FileNotFoundError, ProcessLookupError):
        pass
PY
if command -v pm2 >/dev/null; then
  pm2 jlist > "$BACKUP/pm2-before.json"
  if python3 -c '
import json, sys
items=[p for p in json.load(sys.stdin) if p.get("name")=="plankbevelen-blog-prod"]
if any(p.get("pm2_env",{}).get("status") != "stopped" for p in items):
    raise SystemExit("旧 PM2 应用仍在运行，停止清理")
raise SystemExit(0 if items else 3)
' < "$BACKUP/pm2-before.json"; then
    [[ ! -f /root/.pm2/dump.pm2 ]] || cp -a /root/.pm2/dump.pm2 "$BACKUP/dump.pm2"
    pm2 delete plankbevelen-blog-prod
    pm2 save --force
  else
    result=$?
    [[ "$result" -eq 3 ]] || exit "$result"
  fi
fi
for target in /var/www/plankbevelen-blog.js /var/www/plankbevelen-blog-logs; do
  if [[ -e "$target" || -L "$target" ]]; then mv -- "$target" "$BACKUP/"; fi
done
docker inspect -f '{{.Name}} {{.Id}} {{.State.StartedAt}}' plankbevelen-blog mongo > "$BACKUP/production-after.txt"
diff -u "$BACKUP/production-before.txt" "$BACKUP/production-after.txt"
printf '旧文件已归档到 %s；生产容器及 MongoDB 未重启。SSH 密钥、html、生产代码和 uploads 均保留。\n' "$BACKUP"
