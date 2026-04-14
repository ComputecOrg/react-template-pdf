import { describe, it, expect } from 'vitest'
import { parseArgs } from './index.js'

describe('parseArgs', () => {
  it('parses build command with input path', () => {
    const args = parseArgs(['build', './src/templates'])
    expect(args.command).toBe('build')
    expect(args.input).toBe('./src/templates')
  })

  it('parses build command with --out flag', () => {
    const args = parseArgs(['build', './src/templates', '--out', './dist'])
    expect(args.command).toBe('build')
    expect(args.out).toBe('./dist')
  })

  it('parses validate command', () => {
    const args = parseArgs(['validate', './src/templates'])
    expect(args.command).toBe('validate')
    expect(args.input).toBe('./src/templates')
  })

  it('parses preview command with --data flag', () => {
    const args = parseArgs(['preview', './template.tsx', '--data', 'mock.json'])
    expect(args.command).toBe('preview')
    expect(args.input).toBe('./template.tsx')
    expect(args.data).toBe('mock.json')
  })

  it('parses preview command with --out flag', () => {
    const args = parseArgs(['preview', './t.tsx', '--data', 'm.json', '--out', 'out.pdf'])
    expect(args.command).toBe('preview')
    expect(args.out).toBe('out.pdf')
  })
})
