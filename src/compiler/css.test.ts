import { describe, it, expect } from 'vitest'
import { inlinePaginationCSS, wrapWithHTMLDoc } from './css.js'

describe('inlinePaginationCSS', () => {
  it('reads pagination.css and returns its content', () => {
    const css = inlinePaginationCSS()
    expect(css).toContain('page-break-inside')
    expect(css).toContain('page-break-after')
    expect(css).toContain('orphans')
  })
})

describe('wrapWithHTMLDoc', () => {
  it('wraps body HTML in a full HTML document with CSS inlined', () => {
    const body = '<div><h1>Hello</h1></div>'
    const css = 'h1 { color: red; }'
    const result = wrapWithHTMLDoc(body, css)
    expect(result).toContain('<!DOCTYPE html>')
    expect(result).toContain('<html>')
    expect(result).toContain('<style>')
    expect(result).toContain('h1 { color: red; }')
    expect(result).toContain('<div><h1>Hello</h1></div>')
    expect(result).toContain('page-break-inside')
  })

  it('includes meta charset UTF-8', () => {
    const result = wrapWithHTMLDoc('<p>test</p>', '')
    expect(result).toContain('charset="UTF-8"')
  })
})
