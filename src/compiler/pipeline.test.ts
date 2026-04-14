import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { buildTemplates } from './pipeline.js'

describe('buildTemplates', () => {
  let outDir: string

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-out-'))
  })

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  it('builds a single template file into output directory', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/simple.tsx'),
      outDir,
    })
    expect(result.success).toBe(true)
    expect(result.templates).toHaveLength(1)
    expect(fs.existsSync(path.join(outDir, 'simple.html'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'simple.precompiled.js'))).toBe(true)
  })

  it('extracts transform when present', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/with-transform.tsx'),
      outDir,
    })
    expect(result.success).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'with-transform.transform.mjs'))).toBe(true)
  })

  it('fails gracefully for invalid templates', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/invalid-hooks.tsx'),
      outDir,
      validate: true,
    })
    expect(result.success).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('generated HTML is a valid HTML document with CSS', async () => {
    await buildTemplates({
      input: path.resolve('fixtures/templates/simple.tsx'),
      outDir,
    })
    const html = fs.readFileSync(path.join(outDir, 'simple.html'), 'utf-8')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('page-break-inside')
    expect(html).toContain('{{nome}}')
  })
})
