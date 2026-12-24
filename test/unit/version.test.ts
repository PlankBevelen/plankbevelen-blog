import { describe, expect, it } from 'vitest'
import { validateVersion } from '../../scripts/check-version.mjs'

const release = (version: string, options: Record<string, string> = {}) => validateVersion({
  version,
  changelog: `# Changelog\n\n## [${version}] - 2026-12-24\n`,
  ...options,
})

describe('release version rules', () => {
  it.each(['0.1.0', '0.2.0-rc.1', '0.2.0-rc.2', '1.0.0'])('accepts %s', version => {
    expect(release(version)).toEqual([])
  })
  it.each(['v0.1.0', '0.123', '01.2.3', '0.02.3', '0.2.03', '0.2.0-rc.01', '0.2.0+build', ''])('rejects %j', version => {
    expect(release(version)).not.toEqual([])
  })
  it('rejects prereleases when targeting main', () => {
    expect(release('0.2.0-rc.1', { branch: 'main' })).not.toEqual([])
  })
  it('allows a stable release on main', () => {
    expect(release('0.2.0', { branch: 'main' })).toEqual([])
  })
  it('allows candidate and stable versions on qa', () => {
    expect(release('0.2.0-rc.1', { branch: 'qa' })).toEqual([])
    expect(release('0.2.0', { branch: 'qa' })).toEqual([])
  })
  it('requires the exact version tag', () => {
    expect(release('0.2.0-rc.1', { tag: 'v0.2.0-rc.1' })).toEqual([])
    expect(release('0.2.0-rc.1', { tag: 'v0.2.0' })).not.toEqual([])
  })
  it('requires release notes for the current version', () => {
    expect(release('0.2.0-rc.1', { changelog: '## [0.1.0]\n' })).not.toEqual([])
  })
})
