import { afterEach, describe, expect, it } from 'vitest'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

const temporaryRoots: string[] = []
afterEach(() => {
  for (const root of temporaryRoots.splice(0)) fs.rmSync(root, { recursive: true, force: true })
})

// The deployment target is Linux. These tests use its actual Bash and Python,
// while replacing Docker, Git and Nginx with commands that cannot reach a host.
describe.skipIf(process.platform === 'win32')('QA deployment isolation', () => {
  function fixture(environment: Record<string, string>) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'plank-qa-deploy-'))
    temporaryRoots.push(root)
    for (const name of ['bin', 'deploy', 'cert']) fs.mkdirSync(path.join(root, name))
    fs.writeFileSync(path.join(root, '.env'), 'QA_TEST=1\n')
    fs.writeFileSync(path.join(root, 'cert/fullchain.pem'), 'test certificate')
    fs.writeFileSync(path.join(root, 'cert/privkey.pem'), 'test key placeholder')
    fs.writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version: '0.2.0-rc.4' }, null, 2) + '\n')
    fs.writeFileSync(path.join(root, 'compose.json'), JSON.stringify({ services: { web: { environment } } }))
    const command = (name: string, body: string) => {
      const filename = path.join(root, 'bin', name)
      fs.writeFileSync(filename, `#!/usr/bin/env bash\nset -eu\n${body}\n`, { mode: 0o755 })
    }
    command('git', 'case "$1" in fetch|merge-base|checkout) exit 0;; rev-parse) printf "%s\\n" 1234567890123456789012345678901234567890;; *) exit 42;; esac')
    command('nginx', '[[ "$1" == -t ]] || exit 42')
    command('docker', 'if [[ "$1" == compose && " $* " == *" config "* ]]; then [[ "$2" == --env-file && "$3" == "$QA_TEST_ROOT/.env" ]] || { echo "Compose must read the QA root environment file" >&2; exit 42; }; cat "$QA_TEST_ROOT/compose.json"; else echo "$*" >> "$QA_TEST_ROOT/unexpected-docker"; exit 42; fi')
    fs.writeFileSync(path.join(root, 'deploy/build-qa-image.sh'), 'echo build-called > "$QA_TEST_ROOT/build-called"; exit 42\n')
    const env = { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, QA_TEST_ROOT: root }
    return { root, env }
  }
  const settings = {
    NUXT_MONGO_URI: 'mongodb://127.0.0.1:27018',
    NUXT_MONGO_DB: 'plankbevelen-blog-qa',
    NUXT_AUTH_SECRET: 'test-secret-placeholder',
    NUXT_ADMIN_ACCOUNT: 'qa',
    NUXT_ADMIN_PASSWORD: 'test-hash-placeholder',
    NUXT_TURNSTILE_SITE_KEY: 'test-site-key',
    NUXT_TURNSTILE_SECRET_KEY: 'test-secret-key',
  }
  it.each([
    { NUXT_MONGO_URI: 'mongodb://127.0.0.1:27017' },
    { NUXT_MONGO_DB: 'plankbevelen-blog' },
    { NUXT_TURNSTILE_SECRET_KEY: '' },
  ])('rejects unsafe or incomplete settings before building or starting containers: %j', override => {
    const { root, env } = fixture({ ...settings, ...override })
    const source = fs.readFileSync('deploy/release-qa.sh', 'utf8')
      .replace('ROOT=/var/www/plankbevelen-blog-qa', `ROOT="${root}"`)
      .replaceAll('/etc/letsencrypt/live/test.plankbevelen.cn/', `${root}/cert/`)
    const filename = path.join(root, 'deploy/release-qa.sh')
    fs.writeFileSync(filename, source)
    const result = spawnSync('bash', [filename], { env, encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/QA must use|Missing QA setting/)
    expect(fs.existsSync(path.join(root, 'unexpected-docker'))).toBe(false)
    expect(fs.existsSync(path.join(root, 'build-called'))).toBe(false)
  })
  it('refuses an on-host build when available memory is low', () => {
    const { root, env } = fixture(settings)
    fs.writeFileSync(path.join(root, 'meminfo'), 'MemAvailable: 1000000 kB\n')
    const source = fs.readFileSync('deploy/build-qa-image.sh', 'utf8').replace('/proc/meminfo', `${root}/meminfo`)
    const filename = path.join(root, 'deploy/build-qa-image.sh')
    fs.writeFileSync(filename, source)
    const result = spawnSync('bash', [filename], { env, encoding: 'utf8' })
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('3GiB')
    expect(fs.existsSync(path.join(root, 'unexpected-docker'))).toBe(false)
  })
})
