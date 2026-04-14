import fs from 'fs'
import path from 'path'
import Handlebars from 'handlebars'
import { validateTemplate } from './validate.js'
import { compileTemplate } from './compile.js'
import { wrapWithHTMLDoc, generateTailwindCSS } from './css.js'
import { extractTransform } from './transform.js'

export interface BuildOptions {
  input: string
  outDir: string
  validate?: boolean
  tailwindConfig?: string
}

export interface BuildResult {
  success: boolean
  templates: TemplateOutput[]
  errors: string[]
}

export interface TemplateOutput {
  name: string
  htmlPath: string
  precompiledPath: string
  transformPath: string | null
  size: number
}

export async function buildTemplates(options: BuildOptions): Promise<BuildResult> {
  const { input, outDir, validate = true, tailwindConfig } = options
  const errors: string[] = []
  const templates: TemplateOutput[] = []

  const inputFiles = resolveInputFiles(input)
  if (inputFiles.length === 0) {
    return { success: false, templates: [], errors: ['No .tsx files found'] }
  }

  fs.mkdirSync(outDir, { recursive: true })

  for (const filePath of inputFiles) {
    const templateName = path.basename(filePath, path.extname(filePath))

    if (validate) {
      const validation = validateTemplate(filePath)
      if (!validation.valid) {
        errors.push(...validation.errors.map(e => `${templateName}: ${e}`))
        continue
      }
    }

    try {
      const compiled = await compileTemplate(filePath)
      const tailwindCSS = generateTailwindCSS(compiled.html, tailwindConfig)
      const fullHtml = wrapWithHTMLDoc(compiled.html, tailwindCSS)

      const htmlPath = path.join(outDir, `${templateName}.html`)
      fs.writeFileSync(htmlPath, fullHtml)

      const precompiledSpec = Handlebars.precompile(fullHtml)
      const precompiledCode = `import Handlebars from 'handlebars/runtime';\nexport default Handlebars.template(${precompiledSpec});\n`
      const precompiledPath = path.join(outDir, `${templateName}.precompiled.js`)
      fs.writeFileSync(precompiledPath, precompiledCode)

      const transformResult = await extractTransform(filePath)
      let transformPath: string | null = null
      if (transformResult.hasTransform && transformResult.code) {
        transformPath = path.join(outDir, `${templateName}.transform.mjs`)
        fs.writeFileSync(transformPath, transformResult.code)
      }

      const size = Buffer.byteLength(fullHtml)
      templates.push({ name: templateName, htmlPath, precompiledPath, transformPath, size })
    } catch (err: any) {
      errors.push(`${templateName}: ${err.message}`)
    }
  }

  return { success: errors.length === 0, templates, errors }
}

function resolveInputFiles(input: string): string[] {
  const stat = fs.statSync(input, { throwIfNoEntry: false })
  if (!stat) return []

  if (stat.isFile()) {
    return input.endsWith('.tsx') ? [input] : []
  }

  if (stat.isDirectory()) {
    return findTsxFiles(input)
  }

  return []
}

function hasDefaultExport(filePath: string): boolean {
  const source = fs.readFileSync(filePath, 'utf-8')
  return /export\s+default\s/.test(source)
}

function findTsxFiles(dir: string): string[] {
  const results: string[] = []
  const entries = fs.readdirSync(dir, { withFileTypes: true })

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...findTsxFiles(fullPath))
    } else if (
      entry.name.endsWith('.tsx') &&
      !entry.name.includes('.test.') &&
      hasDefaultExport(fullPath)
    ) {
      results.push(fullPath)
    }
  }

  return results
}
