import https from 'https'
import http from 'http'

export function replaceImageUrls(html: string, preloadedImages: Record<string, string>): string {
  let result = html
  for (const [url, base64] of Object.entries(preloadedImages)) {
    result = result.replaceAll(url, base64)
  }
  return result
}

export async function preloadImages(html: string): Promise<Record<string, string>> {
  const urlRegex = /src="(https?:\/\/[^"]+)"/g
  const urls = new Set<string>()
  let match: RegExpExecArray | null

  while ((match = urlRegex.exec(html)) !== null) {
    urls.add(match[1])
  }

  const entries = await Promise.all(
    Array.from(urls).map(async (url) => {
      try {
        const base64 = await downloadAsBase64(url)
        return [url, base64] as const
      } catch {
        return null
      }
    })
  )

  return Object.fromEntries(entries.filter(Boolean) as [string, string][])
}

function downloadAsBase64(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http
    client.get(url, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode} for ${url}`))
        return
      }
      const chunks: Buffer[] = []
      const contentType = res.headers['content-type'] || 'image/png'
      res.on('data', (chunk: Buffer) => chunks.push(chunk))
      res.on('end', () => {
        const buffer = Buffer.concat(chunks)
        resolve(`data:${contentType};base64,${buffer.toString('base64')}`)
      })
      res.on('error', reject)
    }).on('error', reject)
  })
}
