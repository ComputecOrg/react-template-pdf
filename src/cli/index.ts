#!/usr/bin/env node

import path from 'path'
import fs from 'fs'
import { buildTemplates } from '../compiler/pipeline.js'
import { validateTemplates } from '../compiler/validate.js'
import { generatePDF } from '../runtime/generate.js'

export interface ParsedArgs {
  command: 'build' | 'validate' | 'preview'
  input: string
  out?: string
  data?: string
}

export function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] as ParsedArgs['command']
  const input = argv[1]
  let out: string | undefined
  let data: string | undefined

  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) {
      out = argv[i + 1]
      i++
    }
    if (argv[i] === '--data' && argv[i + 1]) {
      data = argv[i + 1]
      i++
    }
  }

  return { command, input, out, data }
}

async function runBuild(args: ParsedArgs): Promise<void> {
  const outDir = args.out || './dist/templates'
  console.log(`Building templates from ${args.input}...`)

  const result = await buildTemplates({
    input: path.resolve(args.input),
    outDir: path.resolve(outDir),
    validate: true,
  })

  for (const t of result.templates) {
    const sizeKb = (t.size / 1024).toFixed(1)
    console.log(`  ✓ ${t.name} — compiled (${sizeKb}kb)`)
  }

  for (const err of result.errors) {
    console.error(`  ✗ ${err}`)
  }

  if (!result.success) {
    process.exit(1)
  }

  console.log(`\n${result.templates.length} template(s) built to ${outDir}`)
}

async function runValidate(args: ParsedArgs): Promise<void> {
  const inputPath = path.resolve(args.input)
  const stat = fs.statSync(inputPath)
  const files = stat.isDirectory()
    ? fs.readdirSync(inputPath)
        .filter(f => f.endsWith('.tsx') && !f.includes('.test.'))
        .map(f => path.join(inputPath, f))
    : [inputPath]

  const results = validateTemplates(files)
  let hasErrors = false

  for (const r of results) {
    const name = path.basename(r.filePath)
    if (r.valid) {
      console.log(`  ✓ ${name} — valid`)
    } else {
      hasErrors = true
      for (const err of r.errors) {
        console.error(`  ✗ ${name} — ${err}`)
      }
    }
  }

  if (hasErrors) process.exit(1)
}

async function runPreview(args: ParsedArgs): Promise<void> {
  if (!args.data) {
    console.error('Error: --data <file.json> is required for preview')
    process.exit(1)
  }

  const dataPath = path.resolve(args.data)
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'))

  const os = await import('os')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-preview-'))

  const buildResult = await buildTemplates({
    input: path.resolve(args.input),
    outDir: tmpDir,
    validate: true,
  })

  if (!buildResult.success) {
    for (const err of buildResult.errors) {
      console.error(`  ✗ ${err}`)
    }
    process.exit(1)
  }

  const templateName = buildResult.templates[0].name
  const templatePath = path.join(tmpDir, templateName)

  const outPath = args.out
    ? path.resolve(args.out)
    : path.join(tmpDir, `${templateName}.pdf`)

  console.log(`Generating preview for ${templateName}...`)

  const pdfBuffer = await generatePDF(templatePath, data)
  fs.writeFileSync(outPath, pdfBuffer)

  console.log(`PDF saved to ${outPath}`)

  if (!args.out) {
    const { exec } = await import('child_process')
    const openCmd = process.platform === 'win32' ? 'start' :
                    process.platform === 'darwin' ? 'open' : 'xdg-open'
    exec(`${openCmd} "${outPath}"`)
  }

  if (args.out) {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (!args.command || !args.input) {
    console.log('Usage:')
    console.log('  rtpdf build <path>              Build templates')
    console.log('  rtpdf build <path> --out <dir>   Build to specific directory')
    console.log('  rtpdf validate <path>            Validate templates')
    console.log('  rtpdf preview <file> --data <json>  Preview a template')
    console.log('  rtpdf preview <file> --data <json> --out <pdf>  Preview and save')
    process.exit(1)
  }

  switch (args.command) {
    case 'build':
      await runBuild(args)
      break
    case 'validate':
      await runValidate(args)
      break
    case 'preview':
      await runPreview(args)
      break
    default:
      console.error(`Unknown command: ${args.command}`)
      process.exit(1)
  }
}

const isDirectRun = process.argv[1]?.includes('rtpdf') || process.argv[1]?.includes('cli')
if (isDirectRun) {
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
