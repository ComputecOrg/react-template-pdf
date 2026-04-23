import { describe, it, expect } from 'vitest'
import path from 'path'
import { compileTemplate } from './compile.js'

describe('compileTemplate', () => {
  it('compiles a simple template to Handlebars HTML', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/simple.tsx')
    )
    expect(result.html).toContain('{{nome}}')
    expect(result.html).toContain('<h1>')
    expect(result.html).not.toContain('useTemplate')
  })

  it('compiles $each to Handlebars each blocks', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/with-loop.tsx')
    )
    expect(result.html).toContain('{{#each items}}')
    expect(result.html).toContain('{{this.nome}}')
    expect(result.html).toContain('{{this.valor}}')
    expect(result.html).toContain('{{/each}}')
  })

  it('compiles $if to Handlebars if/else blocks', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/with-conditional.tsx')
    )
    expect(result.html).toContain('{{#if ativo}}')
    expect(result.html).toContain('{{else}}')
    expect(result.html).toContain('{{/if}}')
    expect(result.html).toContain('{{nome}}')
  })

  it('compiles nested loops, function components, and className', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/nested-and-components.tsx')
    )

    // className → class (React-specific attribute names converted to HTML)
    expect(result.html).toContain('class="report"')
    expect(result.html).toContain('class="cell"')
    expect(result.html).not.toContain('className=')

    // Nested iteration: outer $each + inner .map
    expect(result.html).toContain('{{#each groups}}')
    expect(result.html).toContain('{{#each this.rows}}')
    expect(result.html).toContain('{{this.title}}')

    // Function component rendered inside the loop (Cell emits <td class="cell">)
    expect(result.html).toContain('<td class="cell">{{this.cell}}</td>')
  })
})
