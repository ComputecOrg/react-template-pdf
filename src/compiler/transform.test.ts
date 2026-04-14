import { describe, it, expect } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { extractTransform } from './transform.js'

describe('extractTransform', () => {
  it('extracts and bundles the transform function', async () => {
    const filePath = path.resolve('fixtures/templates/with-transform.tsx')
    const result = await extractTransform(filePath)
    expect(result.hasTransform).toBe(true)
    expect(result.code).toContain('transform')
    expect(typeof result.code).toBe('string')
  })

  it('returns hasTransform false when no transform export exists', async () => {
    const filePath = path.resolve('fixtures/templates/simple.tsx')
    const result = await extractTransform(filePath)
    expect(result.hasTransform).toBe(false)
    expect(result.code).toBe(null)
  })

  it('extracted transform function is executable', async () => {
    const filePath = path.resolve('fixtures/templates/with-transform.tsx')
    const result = await extractTransform(filePath)

    // Write to temp file and import
    const tmpFile = path.join(os.tmpdir(), `rtpdf-test-${Date.now()}.mjs`)
    fs.writeFileSync(tmpFile, result.code!)
    const mod = await import(`file://${tmpFile.replace(/\\/g, '/')}`)
    fs.unlinkSync(tmpFile)

    const output = mod.transform({ valorMensal: 600 })
    expect(output.classificacao).toBe('Premium')
    expect(output.valorFormatado).toBe('R$ 600.00')
  })
})
