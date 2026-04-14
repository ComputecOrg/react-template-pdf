import { build } from 'esbuild'
import fs from 'fs'
import path from 'path'
import os from 'os'

export interface TransformResult {
  hasTransform: boolean
  code: string | null
}

export async function extractTransform(filePath: string): Promise<TransformResult> {
  const source = fs.readFileSync(filePath, 'utf-8')

  // Check if the file exports a transform function
  const hasTransformExport = /export\s+function\s+transform\b/.test(source)
    || /export\s+const\s+transform\b/.test(source)

  if (!hasTransformExport) {
    return { hasTransform: false, code: null }
  }

  const absolutePath = path.resolve(filePath).replace(/\\/g, '/')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-transform-'))

  // Create a wrapper that re-exports only the transform function
  const wrapperCode = `export { transform } from '${absolutePath}';\n`
  const wrapperFile = path.join(tmpDir, 'wrapper.ts')
  fs.writeFileSync(wrapperFile, wrapperCode)

  const outFile = path.join(tmpDir, 'transform.mjs')

  await build({
    entryPoints: [wrapperFile],
    bundle: true,
    outfile: outFile,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    // Ignore React and core imports since we only want the transform function
    plugins: [{
      name: 'ignore-react',
      setup(build) {
        build.onResolve({ filter: /^react$|^react-dom$|^react\/jsx-runtime$|^react\/jsx-dev-runtime$/ }, (args) => ({
          path: args.path,
          namespace: 'ignore',
        }))
        build.onResolve({ filter: /\.\.\/\.\.\/src\/core/ }, () => ({
          path: 'core',
          namespace: 'ignore',
        }))
        build.onLoad({ filter: /.*/, namespace: 'ignore' }, () => ({
          contents: [
            'export default {};',
            'export const jsx = () => null;',
            'export const jsxs = () => null;',
            'export const jsxDEV = () => null;',
            'export const Fragment = null;',
            'export const createElement = () => null;',
            'export function useTemplate() { return {}; }',
            'export function PageBreak() { return null; }',
            'export function KeepTogether() { return null; }',
            'export function asset() { return ""; }',
            'export function resolveAsset() { return ""; }',
            'export function setAssetBasePath() {}',
          ].join('\n'),
          loader: 'js',
        }))
      },
    }],
  })

  const code = fs.readFileSync(outFile, 'utf-8')
  fs.rmSync(tmpDir, { recursive: true, force: true })

  return { hasTransform: true, code }
}
