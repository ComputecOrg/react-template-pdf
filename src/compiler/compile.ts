import { build } from 'esbuild'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { execSync } from 'child_process'
import { createRequire } from 'module'

// Resolve the project root's node_modules so esbuild can find react etc.
// __filename is not available in ESM, so we use import.meta.url approach via createRequire.
const _require = createRequire(import.meta.url)
const projectNodeModules = path.dirname(_require.resolve('react/package.json'))
  .split('node_modules')[0] + 'node_modules'

export interface CompileResult {
  html: string
  templateName: string
  filePath: string
}

export async function compileTemplate(filePath: string): Promise<CompileResult> {
  const templateName = path.basename(filePath, path.extname(filePath))
  const absolutePath = path.resolve(filePath).replace(/\\/g, '/')

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-'))
  const outFile = path.join(tmpDir, 'bundle.mjs')

  // Create wrapper that renders the component in build mode.
  // globalThis.__RTPDF_MODE__ is set before createElement so that useTemplate
  // reads 'build' when called inside the component function body.
  const wrapperCode = `
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Component from '${absolutePath}';

globalThis.__RTPDF_MODE__ = 'build';
const html = renderToStaticMarkup(createElement(Component, {}));
process.stdout.write(html);
`

  const wrapperFile = path.join(tmpDir, 'wrapper.mjs')
  fs.writeFileSync(wrapperFile, wrapperCode)

  try {
    await build({
      entryPoints: [wrapperFile],
      bundle: true,
      outfile: outFile,
      format: 'esm',
      platform: 'node',
      target: 'node18',
      nodePaths: [projectNodeModules],
      define: { 'process.env.NODE_ENV': '"production"' },
      banner: {
        js: `import { createRequire } from 'module'; const require = createRequire(import.meta.url);`,
      },
    })

    const rawHtml = execSync(`node "${outFile}"`, {
      encoding: 'utf-8',
      env: { ...process.env, NODE_ENV: 'production' },
    })
    // Strip the <rtpdf-raw> wrapper elements inserted by the build proxy.
    // These are used to pass Handlebars expressions through renderToStaticMarkup
    // without HTML escaping (via dangerouslySetInnerHTML).
    const html = rawHtml.replace(/<rtpdf-raw>/g, '').replace(/<\/rtpdf-raw>/g, '')
    return { html, templateName, filePath }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}
