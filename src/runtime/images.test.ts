import { describe, it, expect } from 'vitest'
import { replaceImageUrls } from './images.js'

describe('replaceImageUrls', () => {
  it('returns HTML unchanged when no external images', () => {
    const html = '<img src="data:image/png;base64,abc123" />'
    const result = replaceImageUrls(html, {})
    expect(result).toBe(html)
  })

  it('replaces known URL with base64 from preloaded map', () => {
    const html = '<img src="https://example.com/photo.jpg" />'
    const preloaded = {
      'https://example.com/photo.jpg': 'data:image/jpeg;base64,/9j/abc',
    }
    const result = replaceImageUrls(html, preloaded)
    expect(result).toContain('data:image/jpeg;base64,/9j/abc')
    expect(result).not.toContain('https://example.com')
  })
})
