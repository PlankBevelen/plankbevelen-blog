import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// The Git SHA identifies the build, so release versions omit build metadata.
const releasePattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/

export function validateVersion({ version, changelog, branch = '', tag = '' }) {
  const errors = []
  const match = typeof version === 'string' && releasePattern.exec(version)
  if (!match || (match[4] || '').split('.').some(part => /^0\d+$/.test(part))) {
    return ['package.json version must use MAJOR.MINOR.PATCH or MAJOR.MINOR.PATCH-rc.N without leading zeroes.']
  }
  if (branch === 'main' && match[4]) {
    errors.push('main only accepts stable versions. Finish QA and remove the prerelease suffix before promotion.')
  }
  if (tag && tag !== `v${version}`) {
    errors.push(`Tag ${tag} does not match package.json version v${version}.`)
  }
  if (!String(changelog || '').split(/\r?\n/).some(line => line.startsWith(`## [${version}]`))) {
    errors.push(`CHANGELOG.md is missing a section for ${version}.`)
  }
  return errors
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const option = (name, fallback) => {
    const index = process.argv.indexOf(name)
    if (index === -1) return fallback
    const value = process.argv[index + 1]
    if (!value || value.startsWith('--')) throw new Error(`${name} needs a value`)
    return value
  }
  const pkg = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
  const changelog = fs.readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
  const branch = option('--branch', process.env.GITHUB_BASE_REF || process.env.GITHUB_REF_NAME || '')
  const ref = option('--ref', process.env.GITHUB_REF || '')
  const tag = ref.startsWith('refs/tags/') ? ref.slice('refs/tags/'.length) : ''
  const errors = validateVersion({ version: pkg.version, changelog, branch, tag })
  if (errors.length) {
    for (const error of errors) console.error(error)
    process.exitCode = 1
  } else {
    console.log(`Version v${pkg.version} is valid${tag ? ` and matches ${tag}` : ''}.`)
  }
}
