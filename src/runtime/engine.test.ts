import { describe, it, expect } from 'vitest'
import { PdfEngine } from './engine.js'

describe('PdfEngine', () => {
  it('creates an engine with default options', () => {
    const engine = new PdfEngine({ chromiumPath: '/usr/bin/chromium' })
    expect(engine.poolSize).toBe(4)
    expect(engine.isRunning).toBe(false)
  })

  it('creates an engine with custom pool size', () => {
    const engine = new PdfEngine({
      chromiumPath: '/usr/bin/chromium',
      poolSize: 8,
    })
    expect(engine.poolSize).toBe(8)
  })
})
