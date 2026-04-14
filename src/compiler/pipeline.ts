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
    return fs.readdirSync(input)
      .filter(f => f.endsWith('.tsx') && !f.includes('.test.'))
      .map(f => path.join(input, f))
  }

  return []
}
