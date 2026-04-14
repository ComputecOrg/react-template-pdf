import fs from 'fs'
import path from 'path'

let assetBasePath = process.cwd()

export function setAssetBasePath(basePath: string): void {
  assetBasePath = basePath
}

export function getAssetBasePath(): string {
  return assetBasePath
}

const MIME_TYPES: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
}

export function resolveAsset(filePath: string, mode: 'dev' | 'build'): string {
  if (mode === 'dev') {
    return filePath
  }

  const fullPath = path.resolve(assetBasePath, filePath)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Asset not found: ${fullPath}`)
  }

  const ext = path.extname(filePath).toLowerCase()
  const mime = MIME_TYPES[ext]
  if (!mime) {
    throw new Error(`Unsupported image format: ${ext}`)
  }

  const buffer = fs.readFileSync(fullPath)
  const base64 = buffer.toString('base64')
  return `data:${mime};base64,${base64}`
}

export function asset(filePath: string): string {
  const mode = (globalThis as any).__RTPDF_MODE__ || 'dev'
  return resolveAsset(filePath, mode)
}
