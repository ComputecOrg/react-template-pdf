import { describe, it, expect } from 'vitest'
import path from 'path'
import { resolveAsset, setAssetBasePath } from './asset.js'

describe('resolveAsset', () => {
  it('in dev mode returns the original path', () => {
    const result = resolveAsset('logo.png', 'dev')
    expect(result).toBe('logo.png')
  })

  it('in build mode converts to base64 data URI', () => {
    const fixtureDir = path.resolve('fixtures/templates/assets')
    setAssetBasePath(fixtureDir)
    const result = resolveAsset('logo.png', 'build')
    expect(result).toMatch(/^data:image\/png;base64,/)
  })

  it('throws for missing file in build mode', () => {
    setAssetBasePath('/nonexistent')
    expect(() => resolveAsset('missing.png', 'build')).toThrow()
  })
})
