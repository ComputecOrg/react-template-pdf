import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __esmDirname = path.dirname(fileURLToPath(import.meta.url))

export function inlinePaginationCSS(): string {
  const candidates = [
    path.resolve(process.cwd(), 'src/core/pagination.css'),
    path.resolve(__esmDirname, '../core/pagination.css'),
    path.resolve(process.cwd(), 'node_modules/react-template-pdf/src/core/pagination.css'),
  ]

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate, 'utf-8')
    }
  }

  throw new Error('pagination.css not found')
}

export function generateTailwindCSS(html: string, configPath?: string): string {
  try {
    const os = require('os')
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-tw-'))
    const tmpHtml = path.join(tmpDir, 'input.html')
    const tmpOut = path.join(tmpDir, 'output.css')

    fs.writeFileSync(tmpHtml, html)

    const { execSync } = require('child_process')
    const configFlag = configPath ? `--config ${configPath}` : ''
    execSync(
      `npx tailwindcss ${configFlag} --content ${tmpHtml} --output ${tmpOut} --minify 2>/dev/null`,
      { encoding: 'utf-8', stdio: 'pipe' }
    )

    const css = fs.readFileSync(tmpOut, 'utf-8')
    fs.rmSync(tmpDir, { recursive: true, force: true })
    return css
  } catch {
    // Tailwind not installed — skip
    return ''
  }
}

export function wrapWithHTMLDoc(bodyHtml: string, customCSS: string): string {
  const paginationCSS = inlinePaginationCSS()

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
${paginationCSS}
${customCSS}
  </style>
</head>
<body>
${bodyHtml}
</body>
</html>`
}
