import { describe, it, expect } from 'vitest'
import path from 'path'
import { validateTemplate } from './validate.js'

describe('validateTemplate', () => {
  it('passes for a valid template', () => {
    const filePath = path.resolve('fixtures/templates/simple.tsx')
    const result = validateTemplate(filePath)
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('fails for template using useState', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('useState'))).toBe(true)
  })

  it('fails for template using useEffect', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.errors.some(e => e.includes('useEffect'))).toBe(true)
  })

  it('returns line number in errors', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.errors[0]).toMatch(/line \d+/)
  })
})
