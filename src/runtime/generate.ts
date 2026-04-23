import fs from 'fs'
import path from 'path'
import Handlebars from 'handlebars'
import puppeteer from 'puppeteer-core'
import { preloadImages, replaceImageUrls } from './images.js'

export type WaitUntil = 'load' | 'domcontentloaded' | 'networkidle0' | 'networkidle2'

export interface PdfOptions {
  format?: 'A4' | 'A3' | 'Letter' | 'Legal'
  margin?: { top?: string; bottom?: string; left?: string; right?: string }
  landscape?: boolean
  printBackground?: boolean
  headerTemplate?: string
  footerTemplate?: string
  displayHeaderFooter?: boolean
  /** Puppeteer page.setContent waitUntil. Default 'networkidle0'. */
  waitUntil?: WaitUntil
  /** Puppeteer page.setContent timeout in ms. Default 60_000. */
  timeout?: number
}

const DEFAULT_OPTIONS: PdfOptions = {
  format: 'A4',
  margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
  landscape: false,
  printBackground: true,
  waitUntil: 'networkidle0',
  timeout: 60_000,
}

export function loadTemplate(templatePath: string, data: Record<string, any>): string {
  const htmlPath = templatePath.endsWith('.html') ? templatePath : `${templatePath}.html`
  const htmlSource = fs.readFileSync(htmlPath, 'utf-8')
  const template = Handlebars.compile(htmlSource)
  return template(data)
}

export async function loadTemplateAsync(
  templatePath: string,
  data: Record<string, any>,
): Promise<string> {
  const transformPath = `${templatePath}.transform.mjs`
  let processedData = data

  if (fs.existsSync(transformPath)) {
    const absolutePath = path.resolve(transformPath).replace(/\\/g, '/')
    const transformModule = await import(`file://${absolutePath}`)
    if (typeof transformModule.transform === 'function') {
      processedData = transformModule.transform(data)
    }
  }

  return loadTemplate(templatePath, processedData)
}

export async function generatePDF(
  templatePath: string,
  data: Record<string, any>,
  options: PdfOptions & { chromiumPath?: string } = {},
): Promise<Buffer> {
  const { chromiumPath, ...pdfOptions } = options
  const mergedOptions = { ...DEFAULT_OPTIONS, ...pdfOptions }

  const html = await loadTemplateAsync(templatePath, data)
  const preloadedImages = await preloadImages(html)
  const finalHtml = replaceImageUrls(html, preloadedImages)

  const browser = await puppeteer.launch({
    executablePath: chromiumPath || process.env.CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()
    await page.setContent(finalHtml, {
      waitUntil: mergedOptions.waitUntil,
      timeout: mergedOptions.timeout,
    })

    const pdfBuffer = await page.pdf({
      format: mergedOptions.format,
      margin: mergedOptions.margin,
      landscape: mergedOptions.landscape,
      printBackground: mergedOptions.printBackground,
      headerTemplate: mergedOptions.headerTemplate,
      footerTemplate: mergedOptions.footerTemplate,
      displayHeaderFooter: mergedOptions.displayHeaderFooter,
    })

    return Buffer.from(pdfBuffer)
  } finally {
    await browser.close()
  }
}
