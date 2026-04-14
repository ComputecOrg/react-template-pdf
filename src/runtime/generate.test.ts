import { describe, it, expect } from 'vitest'
import { loadTemplate, loadTemplateAsync } from './generate.js'
import path from 'path'
import fs from 'fs'
import os from 'os'

describe('loadTemplate', () => {
  it('loads an HTML template and fills with Handlebars', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-test-'))
    const htmlPath = path.join(tmpDir, 'test.html')
    fs.writeFileSync(htmlPath, '<h1>{{nome}}</h1>')

    const result = loadTemplate(path.join(tmpDir, 'test'), { nome: 'João' })
    expect(result).toBe('<h1>João</h1>')

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })
})

describe('loadTemplateAsync', () => {
  it('applies transform when transform file exists', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-test-'))
    const htmlPath = path.join(tmpDir, 'test.html')
    const transformPath = path.join(tmpDir, 'test.transform.mjs')

    fs.writeFileSync(htmlPath, '<h1>{{label}}</h1>')
    fs.writeFileSync(transformPath, 'export function transform(d) { return { label: d.nome.toUpperCase() }; }')

    const result = await loadTemplateAsync(path.join(tmpDir, 'test'), { nome: 'João' })
    expect(result).toBe('<h1>JOÃO</h1>')

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('works without transform file', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-test-'))
    const htmlPath = path.join(tmpDir, 'test.html')
    fs.writeFileSync(htmlPath, '<h1>{{nome}}</h1>')

    const result = await loadTemplateAsync(path.join(tmpDir, 'test'), { nome: 'João' })
    expect(result).toBe('<h1>João</h1>')

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })
})
