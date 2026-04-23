import { build } from 'esbuild'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { execSync } from 'child_process'

// Resolve node_modules from the host project (cwd), NOT from this package's
// location. This ensures esbuild uses the host project's React version, not
// a potentially different version nested in this package's own node_modules.
function resolveHostNodeModules(): string {
  return path.resolve(process.cwd(), 'node_modules')
}

export interface CompileResult {
  html: string
  templateName: string
  filePath: string
}

export async function compileTemplate(filePath: string): Promise<CompileResult> {
  const templateName = path.basename(filePath, path.extname(filePath))
  const absolutePath = path.resolve(filePath).replace(/\\/g, '/')

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-'))
  const outFile = path.join(tmpDir, 'bundle.cjs')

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
      format: 'cjs',
      platform: 'node',
      target: 'node18',
      nodePaths: [resolveHostNodeModules()],
      alias: {
        'react': path.resolve(resolveHostNodeModules(), 'react'),
        'react-dom': path.resolve(resolveHostNodeModules(), 'react-dom'),
        'react/jsx-runtime': path.resolve(resolveHostNodeModules(), 'react', 'jsx-runtime'),
        'react/jsx-dev-runtime': path.resolve(resolveHostNodeModules(), 'react', 'jsx-dev-runtime'),
      },
      define: { 'process.env.NODE_ENV': '"production"' },
      banner: {
        js: '',
      },
    })

    const rawHtml = execSync(`node "${outFile}"`, {
      encoding: 'utf-8',
      env: { ...process.env, NODE_ENV: 'production' },
      // Large enough for templates with embedded data: URIs (fonts, images).
      // Default is 1 MB, which trips on realistic PDF templates.
      maxBuffer: 64 * 1024 * 1024,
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
