import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { buildTemplates } from '../../src/compiler/pipeline.js'
import { loadTemplateAsync } from '../../src/runtime/generate.js'

describe('End-to-End: Build → Fill Template', () => {
  let outDir: string

  beforeAll(async () => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-e2e-'))

    await buildTemplates({
      input: path.resolve('tests/e2e/sample-template.tsx'),
      outDir,
      validate: true,
    })
  })

  afterAll(() => {
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  it('builds the template successfully', () => {
    expect(fs.existsSync(path.join(outDir, 'sample-template.html'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'sample-template.precompiled.js'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'sample-template.transform.mjs'))).toBe(true)
  })

  it('generated HTML contains Handlebars syntax', () => {
    const html = fs.readFileSync(path.join(outDir, 'sample-template.html'), 'utf-8')
    expect(html).toContain('{{nomeCliente}}')
    expect(html).toContain('{{#each coberturas}}')
    expect(html).toContain('{{#if temDesconto}}')
    expect(html).toContain('{{else}}')
    expect(html).toContain('{{classificacao}}')
    expect(html).toContain('{{valorFormatado}}')
    expect(html).toContain('page-break-before:always')
    expect(html).toContain('page-break-inside:avoid')
  })

  it('fills template with data including transform', async () => {
    const data = JSON.parse(
      fs.readFileSync(path.resolve('tests/e2e/sample-data.json'), 'utf-8')
    )

    const templatePath = path.join(outDir, 'sample-template')
    const html = await loadTemplateAsync(templatePath, data)

    // Transform should have run
    expect(html).toContain('R$ 650.00')
    expect(html).toContain('Premium')

    // Data should be filled
    expect(html).toContain('João Silva')
    expect(html).toContain('Incêndio')
    expect(html).toContain('50000')
    expect(html).toContain('Desconto aplicado!')

    // No Handlebars syntax remaining
    expect(html).not.toContain('{{')
    expect(html).not.toContain('}}')
  })
})
