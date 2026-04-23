import { describe, it, expect } from 'vitest'
import React from 'react'
import { createTemplateProxy } from './proxy.js'

describe('createTemplateProxy', () => {
  describe('dev mode', () => {
    it('returns real values for simple property access', () => {
      const $ = createTemplateProxy({ nome: 'João', idade: 30 }, 'dev')
      expect($.nome.toString()).toBe('João')
      expect($.idade.toString()).toBe('30')
    })

    it('$each maps over array items', () => {
      const $ = createTemplateProxy({
        items: [{ nome: 'A' }, { nome: 'B' }]
      }, 'dev')

      const result = $.items.$each((item: any) => item.nome.toString())
      expect(result).toEqual(['A', 'B'])
    })

    it('$if renders when condition is truthy', () => {
      const $ = createTemplateProxy({ ativo: true }, 'dev')
      const result = $.ativo.$if(() => 'visível')
      expect(result).toBe('visível')
    })

    it('$if does not render when condition is falsy', () => {
      const $ = createTemplateProxy({ ativo: false }, 'dev')
      const result = $.ativo.$if(() => 'visível')
      expect(result).toBe(null)
    })

    it('$if renders else branch when falsy', () => {
      const $ = createTemplateProxy({ premium: false }, 'dev')
      const result = $.premium.$if(() => 'Premium', () => 'Básico')
      expect(result).toBe('Básico')
    })

    it('supports nested property access', () => {
      const $ = createTemplateProxy({
        cliente: { nome: 'João', endereco: { cidade: 'SP' } }
      }, 'dev')
      expect($.cliente.nome.toString()).toBe('João')
      expect($.cliente.endereco.cidade.toString()).toBe('SP')
    })
  })

  describe('build mode', () => {
    it('returns Handlebars expression for simple property', () => {
      const $ = createTemplateProxy({ nome: 'João' }, 'build')
      expect($.nome.toString()).toBe('{{nome}}')
    })

    it('$each returns React element with Handlebars each block', () => {
      const $ = createTemplateProxy({ items: [] }, 'build')
      const result = $.items.$each((item: any) => `<li>${item.nome}</li>`)
      expect(result.props.dangerouslySetInnerHTML.__html).toBe('{{#each items}}<li>{{this.nome}}</li>{{/each}}')
    })

    it('$if returns React element with Handlebars if block', () => {
      const $ = createTemplateProxy({ ativo: true }, 'build')
      const result = $.ativo.$if(() => '<p>Sim</p>')
      expect(result.props.dangerouslySetInnerHTML.__html).toBe('{{#if ativo}}<p>Sim</p>{{/if}}')
    })

    it('$if with else returns React element with Handlebars if/else block', () => {
      const $ = createTemplateProxy({ premium: true }, 'build')
      const result = $.premium.$if(() => '<b>Premium</b>', () => '<b>Básico</b>')
      expect(result.props.dangerouslySetInnerHTML.__html).toBe('{{#if premium}}<b>Premium</b>{{else}}<b>Básico</b>{{/if}}')
    })

    it('nested property returns dotted Handlebars path', () => {
      const $ = createTemplateProxy({ cliente: { nome: '' } }, 'build')
      expect($.cliente.nome.toString()).toBe('{{cliente.nome}}')
    })

    it('$each item properties use this. prefix', () => {
      const $ = createTemplateProxy({ items: [] }, 'build')
      const result = $.items.$each((item: any) => `${item.nome} ${item.valor}`)
      expect(result.props.dangerouslySetInnerHTML.__html).toBe('{{#each items}}{{this.nome}} {{this.valor}}{{/each}}')
    })

    it('supports nested $each inside $each', () => {
      const $ = createTemplateProxy({ groups: [] }, 'build')
      const result = $.groups.$each((group: any) =>
        React.createElement('div', null,
          group.rows.$each((row: any) => React.createElement('span', null, row.cell)),
        ),
      )
      expect(result.props.dangerouslySetInnerHTML.__html).toBe(
        '{{#each groups}}<div>{{#each this.rows}}<span>{{this.cell}}</span>{{/each}}</div>{{/each}}',
      )
    })

    it('supports .map as alias for $each', () => {
      const $ = createTemplateProxy({ items: [] }, 'build')
      const result = $.items.map((item: any) => `<li>${item.nome}</li>`)
      expect(result.props.dangerouslySetInnerHTML.__html).toBe('{{#each items}}<li>{{this.nome}}</li>{{/each}}')
    })

    it('supports arbitrary nested paths on item proxy', () => {
      const $ = createTemplateProxy({ items: [] }, 'build')
      const result = $.items.$each((item: any) => item.meta.author.name)
      expect(result.props.dangerouslySetInnerHTML.__html).toBe(
        '{{#each items}}{{this.meta.author.name}}{{/each}}',
      )
    })

    it('supports $if on nested item property', () => {
      const $ = createTemplateProxy({ groups: [] }, 'build')
      const result = $.groups.$each((group: any) =>
        group.header.$if(() => React.createElement('h1', null, group.header.title)),
      )
      expect(result.props.dangerouslySetInnerHTML.__html).toBe(
        '{{#each groups}}{{#if this.header}}<h1>{{this.header.title}}</h1>{{/if}}{{/each}}',
      )
    })
  })
})
