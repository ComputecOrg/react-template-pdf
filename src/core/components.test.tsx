import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageBreak, KeepTogether } from './components.js'

describe('PageBreak', () => {
  it('renders a div with page-break-before: always', () => {
    const html = renderToStaticMarkup(<PageBreak />)
    expect(html).toContain('page-break-before:always')
  })
})

describe('KeepTogether', () => {
  it('wraps children in a div with page-break-inside: avoid', () => {
    const html = renderToStaticMarkup(
      <KeepTogether>
        <p>content</p>
      </KeepTogether>
    )
    expect(html).toContain('page-break-inside:avoid')
    expect(html).toContain('<p>content</p>')
  })
})
