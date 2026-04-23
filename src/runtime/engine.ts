import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import fs from 'fs'
import path from 'path'
import Handlebars from 'handlebars'
import { preloadImages, replaceImageUrls } from './images.js'
import type { PdfOptions } from './generate.js'

export interface EngineOptions {
  chromiumPath: string
  poolSize?: number
  defaultPdfOptions?: PdfOptions
}

const DEFAULT_PDF_OPTIONS: PdfOptions = {
  format: 'A4',
  margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
  landscape: false,
  printBackground: true,
  waitUntil: 'networkidle0',
  timeout: 60_000,
}

export class PdfEngine {
  readonly poolSize: number
  private chromiumPath: string
  private browser: Browser | null = null
  private availablePages: Page[] = []
  private waitQueue: ((page: Page) => void)[] = []
  private defaultPdfOptions: PdfOptions
  private templateCache = new Map<string, HandlebarsTemplateDelegate>()
  private transformCache = new Map<string, ((data: any) => any) | null>()

  constructor(options: EngineOptions) {
    this.chromiumPath = options.chromiumPath
    this.poolSize = options.poolSize ?? 4
    this.defaultPdfOptions = { ...DEFAULT_PDF_OPTIONS, ...options.defaultPdfOptions }
  }

  get isRunning(): boolean {
    return this.browser !== null
  }

  async start(): Promise<void> {
    if (this.browser) return

    this.browser = await puppeteer.launch({
      executablePath: this.chromiumPath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    })

    this.availablePages = []
    for (let i = 0; i < this.poolSize; i++) {
      const page = await this.browser.newPage()
      this.availablePages.push(page)
    }
  }

  async stop(): Promise<void> {
    if (!this.browser) return
    await this.browser.close()
    this.browser = null
    this.availablePages = []
    this.templateCache.clear()
    this.transformCache.clear()
  }

  async generate(
    templatePath: string,
    data: Record<string, any>,
    options?: PdfOptions,
  ): Promise<Buffer> {
    if (!this.browser) {
      throw new Error('Engine not started. Call engine.start() first.')
    }

    const mergedOptions = { ...this.defaultPdfOptions, ...options }
    const html = await this.fillTemplate(templatePath, data)
    const preloadedImages = await preloadImages(html)
    const finalHtml = replaceImageUrls(html, preloadedImages)

    const page = await this.acquirePage()

    try {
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
      this.releasePage(page)
    }
  }

  private async fillTemplate(
    templatePath: string,
    data: Record<string, any>,
  ): Promise<string> {
    let processedData = data
    if (!this.transformCache.has(templatePath)) {
      const transformFile = `${templatePath}.transform.mjs`
      if (fs.existsSync(transformFile)) {
        const absolutePath = path.resolve(transformFile).replace(/\\/g, '/')
        const mod = await import(`file://${absolutePath}`)
        this.transformCache.set(templatePath, mod.transform)
      } else {
        this.transformCache.set(templatePath, null)
      }
    }

    const transform = this.transformCache.get(templatePath)
    if (transform) {
      processedData = transform(data)
    }

    if (!this.templateCache.has(templatePath)) {
      const htmlPath = templatePath.endsWith('.html')
        ? templatePath
        : `${templatePath}.html`
      const source = fs.readFileSync(htmlPath, 'utf-8')
      this.templateCache.set(templatePath, Handlebars.compile(source))
    }

    const template = this.templateCache.get(templatePath)!
    return template(processedData)
  }

  private acquirePage(): Promise<Page> {
    const page = this.availablePages.pop()
    if (page) return Promise.resolve(page)

    return new Promise<Page>((resolve) => {
      this.waitQueue.push(resolve)
    })
  }

  private releasePage(page: Page): void {
    const waiting = this.waitQueue.shift()
    if (waiting) {
      waiting(page)
    } else {
      this.availablePages.push(page)
    }
  }
}
