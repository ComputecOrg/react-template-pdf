# react-template-pdf — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an npm package that lets developers write PDF templates in React+TypeScript, compiles them to Handlebars+HTML at build time, and generates PDFs via puppeteer-core at runtime.

**Architecture:** Three-phase pipeline — dev (React + Proxy `$`), build (renderToStaticMarkup → Handlebars HTML), runtime (Handlebars fill + Puppeteer PDF). Single npm package with separate entry points (`react-template-pdf` for dev, `react-template-pdf/runtime` for production).

**Tech Stack:** TypeScript, React 18, Handlebars, puppeteer-core, esbuild, Tailwind CSS 3, Vitest

---

## File Structure

```
react-template-pdf/
├── src/
│   ├── core/
│   │   ├── proxy.ts           # useTemplate — Proxy with dev/build modes
│   │   ├── proxy.test.ts
│   │   ├── components.tsx     # PageBreak, KeepTogether
│   │   ├── components.test.tsx
│   │   ├── asset.ts           # asset() — resolve image path / base64
│   │   ├── asset.test.ts
│   │   ├── pagination.css     # Smart pagination base CSS
│   │   └── index.ts           # Public exports
│   │
│   ├── compiler/
│   │   ├── validate.ts        # Detect forbidden hooks/patterns in .tsx
│   │   ├── validate.test.ts
│   │   ├── compile.ts         # renderToStaticMarkup + Proxy build mode
│   │   ├── compile.test.ts
│   │   ├── css.ts             # Tailwind extraction + CSS inline
│   │   ├── css.test.ts
│   │   ├── images.ts          # Static asset() → base64 processing
│   │   ├── images.test.ts
│   │   ├── transform.ts       # Extract transform function via esbuild
│   │   ├── transform.test.ts
│   │   ├── pipeline.ts        # Orchestrate full compilation
│   │   ├── pipeline.test.ts
│   │   └── index.ts
│   │
│   ├── runtime/
│   │   ├── images.ts          # Pre-download dynamic images → base64
│   │   ├── images.test.ts
│   │   ├── generate.ts        # generatePDF (simple, single use)
│   │   ├── generate.test.ts
│   │   ├── engine.ts          # PdfEngine with tab pool
│   │   ├── engine.test.ts
│   │   └── index.ts
│   │
│   └── cli/
│       ├── index.ts           # CLI entry point (build, validate, preview)
│       └── cli.test.ts
│
├── package.json
├── tsconfig.json
├── tsconfig.build.json
├── vitest.config.ts
└── fixtures/                  # Test fixtures
    ├── templates/
    │   ├── simple.tsx
    │   ├── with-loop.tsx
    │   ├── with-conditional.tsx
    │   ├── with-transform.tsx
    │   ├── with-tailwind.tsx
    │   ├── invalid-hooks.tsx
    │   └── assets/
    │       └── logo.png
    └── expected/
        ├── simple.html
        ├── with-loop.html
        └── with-conditional.html
```

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `tsconfig.build.json`
- Create: `vitest.config.ts`
- Create: `src/core/index.ts`
- Create: `src/compiler/index.ts`
- Create: `src/runtime/index.ts`
- Create: `src/cli/index.ts`

- [ ] **Step 1: Initialize package.json**

```bash
cd C:/Users/Zigoto/Documents/Projetos/PDF
npm init -y
```

Then replace `package.json` with:

```json
{
  "name": "react-template-pdf",
  "version": "0.1.0",
  "description": "Write PDF templates in React+TypeScript, compile to Handlebars, generate PDFs with Puppeteer",
  "type": "module",
  "exports": {
    ".": {
      "types": "./dist/core/index.d.ts",
      "import": "./dist/core/index.js"
    },
    "./runtime": {
      "types": "./dist/runtime/index.d.ts",
      "import": "./dist/runtime/index.js"
    },
    "./compiler": {
      "types": "./dist/compiler/index.d.ts",
      "import": "./dist/compiler/index.js"
    }
  },
  "bin": {
    "rtpdf": "./dist/cli/index.js"
  },
  "files": [
    "dist",
    "src/core/pagination.css"
  ],
  "scripts": {
    "build": "tsc -p tsconfig.build.json",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "keywords": ["pdf", "react", "template", "handlebars", "puppeteer"],
  "license": "MIT",
  "peerDependencies": {
    "react": ">=18.0.0",
    "react-dom": ">=18.0.0"
  },
  "dependencies": {
    "handlebars": "^4.7.8",
    "puppeteer-core": "^22.0.0",
    "esbuild": "^0.20.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.0",
    "@types/react-dom": "^18.2.0",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "typescript": "^5.4.0",
    "vitest": "^1.6.0"
  }
}
```

- [ ] **Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "esModuleInterop": true,
    "declaration": true,
    "declarationMap": true,
    "sourceMap": true,
    "outDir": "./dist",
    "rootDir": "./src",
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "isolatedModules": true
  },
  "include": ["src/**/*"],
  "exclude": ["**/*.test.*", "fixtures"]
}
```

- [ ] **Step 3: Create tsconfig.build.json**

```json
{
  "extends": "./tsconfig.json",
  "exclude": ["**/*.test.*", "fixtures", "src/**/*.test.ts", "src/**/*.test.tsx"]
}
```

- [ ] **Step 4: Create vitest.config.ts**

```ts
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
  },
})
```

- [ ] **Step 5: Create entry point stubs**

`src/core/index.ts`:
```ts
export {}
```

`src/compiler/index.ts`:
```ts
export {}
```

`src/runtime/index.ts`:
```ts
export {}
```

`src/cli/index.ts`:
```ts
#!/usr/bin/env node
console.log('rtpdf cli')
```

- [ ] **Step 6: Install dependencies and verify**

```bash
npm install
npx tsc --noEmit
npx vitest run
```

Expected: all commands succeed with no errors.

- [ ] **Step 7: Commit**

```bash
git init
echo "node_modules\ndist\n.DS_Store" > .gitignore
git add .
git commit -m "chore: scaffold react-template-pdf project"
```

---

## Task 2: Core — Proxy `useTemplate`

**Files:**
- Create: `src/core/proxy.ts`
- Create: `src/core/proxy.test.ts`
- Modify: `src/core/index.ts`

The Proxy has two modes:
- **Dev mode** (`mode: 'dev'`): property access returns real values, `$each` calls `.map()`, `$if` evaluates the condition
- **Build mode** (`mode: 'build'`): property access returns `{{propName}}`, `$each` returns `{{#each}}...{{/each}}`, `$if` returns `{{#if}}...{{/if}}`

- [ ] **Step 1: Write failing tests for dev mode**

`src/core/proxy.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { createTemplateProxy } from './proxy.js'

describe('createTemplateProxy', () => {
  describe('dev mode', () => {
    it('returns real values for simple property access', () => {
      const $ = createTemplateProxy({ nome: 'João', idade: 30 }, 'dev')
      expect($.nome.toString()).toBe('João')
      expect($.idade.toString()).toBe('30')
    })

    it('$each maps over array items', () => {
      const $ = createTemplateProxy({
        items: [{ nome: 'A' }, { nome: 'B' }]
      }, 'dev')

      const result = $.items.$each((item: any) => item.nome.toString())
      expect(result).toEqual(['A', 'B'])
    })

    it('$if renders when condition is truthy', () => {
      const $ = createTemplateProxy({ ativo: true }, 'dev')
      const result = $.ativo.$if(() => 'visível')
      expect(result).toBe('visível')
    })

    it('$if does not render when condition is falsy', () => {
      const $ = createTemplateProxy({ ativo: false }, 'dev')
      const result = $.ativo.$if(() => 'visível')
      expect(result).toBe(null)
    })

    it('$if renders else branch when falsy', () => {
      const $ = createTemplateProxy({ premium: false }, 'dev')
      const result = $.premium.$if(() => 'Premium', () => 'Básico')
      expect(result).toBe('Básico')
    })

    it('supports nested property access', () => {
      const $ = createTemplateProxy({
        cliente: { nome: 'João', endereco: { cidade: 'SP' } }
      }, 'dev')
      expect($.cliente.nome.toString()).toBe('João')
      expect($.cliente.endereco.cidade.toString()).toBe('SP')
    })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/core/proxy.test.ts
```

Expected: FAIL — `createTemplateProxy` not found.

- [ ] **Step 3: Implement dev mode**

`src/core/proxy.ts`:
```ts
type ProxyMode = 'dev' | 'build'

interface TemplateValue {
  toString(): string
  $each(fn: (item: any) => any): any
  $if(thenFn: () => any, elseFn?: () => any): any
}

function createValueProxy(value: any, mode: ProxyMode, path: string): any {
  if (mode === 'dev') {
    return createDevProxy(value, path)
  }
  return createBuildProxy(path)
}

function createDevProxy(value: any, path: string): any {
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'toString' || prop === Symbol.toPrimitive as any) {
        return () => String(value)
      }
      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          if (!Array.isArray(value)) {
            throw new Error(`$each called on non-array at path: ${path}`)
          }
          return value.map((item, index) =>
            fn(createDevProxy(item, `${path}.${index}`))
          )
        }
      }
      if (prop === '$if') {
        return (thenFn: () => any, elseFn?: () => any) => {
          if (value) return thenFn()
          if (elseFn) return elseFn()
          return null
        }
      }
      if (typeof value === 'object' && value !== null && prop in value) {
        return createDevProxy(value[prop], `${path}.${prop}`)
      }
      return undefined
    },
  }
  return new Proxy(Object.create(null), handler)
}

function createBuildProxy(path: string): any {
  // Build mode — implemented in next step
  throw new Error('Build mode not implemented')
}

export function createTemplateProxy<T extends Record<string, any>>(
  data: T,
  mode: ProxyMode,
): any {
  const handler: ProxyHandler<T> = {
    get(_target, prop: string) {
      return createValueProxy(data[prop], mode, prop)
    },
  }
  return new Proxy(data, handler)
}

export function useTemplate<T extends Record<string, any>>(data: T): any {
  const mode = (globalThis as any).__RTPDF_MODE__ || 'dev'
  return createTemplateProxy(data, mode)
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/core/proxy.test.ts
```

Expected: all 6 tests PASS.

- [ ] **Step 5: Write failing tests for build mode**

Add to `src/core/proxy.test.ts`:
```ts
describe('build mode', () => {
  it('returns Handlebars expression for simple property', () => {
    const $ = createTemplateProxy({ nome: 'João' }, 'build')
    expect($.nome.toString()).toBe('{{nome}}')
  })

  it('$each returns Handlebars each block', () => {
    const $ = createTemplateProxy({ items: [] }, 'build')
    const result = $.items.$each((item: any) => `<li>${item.nome}</li>`)
    expect(result).toBe('{{#each items}}<li>{{this.nome}}</li>{{/each}}')
  })

  it('$if returns Handlebars if block', () => {
    const $ = createTemplateProxy({ ativo: true }, 'build')
    const result = $.ativo.$if(() => '<p>Sim</p>')
    expect(result).toBe('{{#if ativo}}<p>Sim</p>{{/if}}')
  })

  it('$if with else returns Handlebars if/else block', () => {
    const $ = createTemplateProxy({ premium: true }, 'build')
    const result = $.premium.$if(() => '<b>Premium</b>', () => '<b>Básico</b>')
    expect(result).toBe('{{#if premium}}<b>Premium</b>{{else}}<b>Básico</b>{{/if}}')
  })

  it('nested property returns dotted Handlebars path', () => {
    const $ = createTemplateProxy({ cliente: { nome: '' } }, 'build')
    expect($.cliente.nome.toString()).toBe('{{cliente.nome}}')
  })

  it('$each item properties use this. prefix', () => {
    const $ = createTemplateProxy({ items: [] }, 'build')
    const result = $.items.$each((item: any) => `${item.nome} ${item.valor}`)
    expect(result).toBe('{{#each items}}{{this.nome}} {{this.valor}}{{/each}}')
  })
})
```

- [ ] **Step 6: Run tests to verify build mode tests fail**

```bash
npx vitest run src/core/proxy.test.ts
```

Expected: 6 dev mode PASS, 6 build mode FAIL.

- [ ] **Step 7: Implement build mode**

Replace `createBuildProxy` in `src/core/proxy.ts`:

```ts
function createBuildProxy(path: string): any {
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'toString' || prop === Symbol.toPrimitive as any) {
        return () => `{{${path}}}`
      }
      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          const itemProxy = createEachItemProxy()
          const content = fn(itemProxy)
          return `{{#each ${path}}}${content}{{/each}}`
        }
      }
      if (prop === '$if') {
        return (thenFn: () => any, elseFn?: () => any) => {
          const thenContent = thenFn()
          if (elseFn) {
            const elseContent = elseFn()
            return `{{#if ${path}}}${thenContent}{{else}}${elseContent}{{/if}}`
          }
          return `{{#if ${path}}}${thenContent}{{/if}}`
        }
      }
      return createBuildProxy(`${path}.${prop}`)
    },
  }
  return new Proxy(Object.create(null), handler)
}

function createEachItemProxy(): any {
  const handler: ProxyHandler<object> = {
    get(_target, prop: string) {
      if (prop === 'toString' || prop === Symbol.toPrimitive as any) {
        return () => `{{this}}`
      }
      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          const itemProxy = createEachItemProxy()
          const content = fn(itemProxy)
          return `{{#each this.${prop}}}${content}{{/each}}`
        }
      }
      if (prop === '$if') {
        return (thenFn: () => any, elseFn?: () => any) => {
          const thenContent = thenFn()
          if (elseFn) {
            return `{{#if this.${prop}}}${thenContent}{{else}}${elseFn()}{{/if}}`
          }
          return `{{#if this.${prop}}}${thenContent}{{/if}}`
        }
      }
      return createEachItemPropertyProxy(prop)
    },
  }
  return new Proxy(Object.create(null), handler)
}

function createEachItemPropertyProxy(prop: string): any {
  const handler: ProxyHandler<object> = {
    get(_target, childProp: string) {
      if (childProp === 'toString' || childProp === Symbol.toPrimitive as any) {
        return () => `{{this.${prop}}}`
      }
      return createEachItemPropertyProxy(`${prop}.${childProp}`)
    },
  }
  return new Proxy(Object.create(null), handler)
}
```

- [ ] **Step 8: Run all tests to verify they pass**

```bash
npx vitest run src/core/proxy.test.ts
```

Expected: all 12 tests PASS.

- [ ] **Step 9: Export from core/index.ts**

`src/core/index.ts`:
```ts
export { useTemplate, createTemplateProxy } from './proxy.js'
```

- [ ] **Step 10: Commit**

```bash
git add src/core/proxy.ts src/core/proxy.test.ts src/core/index.ts
git commit -m "feat: implement useTemplate Proxy with dev and build modes"
```

---

## Task 3: Core — Components (PageBreak, KeepTogether)

**Files:**
- Create: `src/core/components.tsx`
- Create: `src/core/components.test.tsx`
- Modify: `src/core/index.ts`

- [ ] **Step 1: Write failing tests**

`src/core/components.test.tsx`:
```tsx
import { describe, it, expect } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PageBreak, KeepTogether } from './components.js'

describe('PageBreak', () => {
  it('renders a div with page-break-before: always', () => {
    const html = renderToStaticMarkup(<PageBreak />)
    expect(html).toContain('page-break-before:always')
  })
})

describe('KeepTogether', () => {
  it('wraps children in a div with page-break-inside: avoid', () => {
    const html = renderToStaticMarkup(
      <KeepTogether>
        <p>content</p>
      </KeepTogether>
    )
    expect(html).toContain('page-break-inside:avoid')
    expect(html).toContain('<p>content</p>')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/core/components.test.tsx
```

Expected: FAIL — modules not found.

- [ ] **Step 3: Implement components**

`src/core/components.tsx`:
```tsx
import React from 'react'

export function PageBreak(): React.ReactElement {
  return <div style={{ pageBreakBefore: 'always' }} />
}

export function KeepTogether({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div style={{ pageBreakInside: 'avoid' }}>{children}</div>
}
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/core/components.test.tsx
```

Expected: all 2 tests PASS.

- [ ] **Step 5: Update core/index.ts and commit**

`src/core/index.ts`:
```ts
export { useTemplate, createTemplateProxy } from './proxy.js'
export { PageBreak, KeepTogether } from './components.js'
```

```bash
git add src/core/components.tsx src/core/components.test.tsx src/core/index.ts
git commit -m "feat: add PageBreak and KeepTogether components"
```

---

## Task 4: Core — `asset()` Function

**Files:**
- Create: `src/core/asset.ts`
- Create: `src/core/asset.test.ts`
- Create: `fixtures/templates/assets/logo.png`
- Modify: `src/core/index.ts`

- [ ] **Step 1: Create a test fixture image**

```bash
mkdir -p fixtures/templates/assets
# Create a minimal 1x1 PNG (base64 of a 1x1 red pixel PNG)
echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==" | base64 -d > fixtures/templates/assets/logo.png
```

- [ ] **Step 2: Write failing tests**

`src/core/asset.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import path from 'path'
import { resolveAsset, setAssetBasePath } from './asset.js'

describe('resolveAsset', () => {
  it('in dev mode returns the original path', () => {
    const result = resolveAsset('logo.png', 'dev')
    expect(result).toBe('logo.png')
  })

  it('in build mode converts to base64 data URI', () => {
    const fixtureDir = path.resolve('fixtures/templates/assets')
    setAssetBasePath(fixtureDir)
    const result = resolveAsset('logo.png', 'build')
    expect(result).toMatch(/^data:image\/png;base64,/)
  })

  it('throws for missing file in build mode', () => {
    setAssetBasePath('/nonexistent')
    expect(() => resolveAsset('missing.png', 'build')).toThrow()
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run src/core/asset.test.ts
```

Expected: FAIL — modules not found.

- [ ] **Step 4: Implement asset()**

`src/core/asset.ts`:
```ts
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
```

- [ ] **Step 5: Run tests, update exports, commit**

```bash
npx vitest run src/core/asset.test.ts
```

Expected: all 3 tests PASS.

`src/core/index.ts`:
```ts
export { useTemplate, createTemplateProxy } from './proxy.js'
export { PageBreak, KeepTogether } from './components.js'
export { asset, resolveAsset, setAssetBasePath } from './asset.js'
```

```bash
git add src/core/asset.ts src/core/asset.test.ts src/core/index.ts fixtures/
git commit -m "feat: add asset() function for static image embedding"
```

---

## Task 5: Core — Pagination Base CSS

**Files:**
- Create: `src/core/pagination.css`

- [ ] **Step 1: Create the smart pagination CSS**

`src/core/pagination.css`:
```css
/* react-template-pdf — Smart Pagination Defaults */

/* Never break inside a table row */
tr {
  page-break-inside: avoid;
}

/* Never leave a heading orphaned at the bottom of a page */
h1, h2, h3, h4, h5, h6 {
  page-break-after: avoid;
  orphans: 2;
  widows: 2;
}

/* Keep figures (image + caption) together */
figure {
  page-break-inside: avoid;
}

/* Keep label/value pairs together */
dl, .field-group {
  page-break-inside: avoid;
}

/* Keep definition terms with their descriptions */
dt {
  page-break-after: avoid;
}

/* Avoid breaking inside blockquotes and pre blocks */
blockquote, pre {
  page-break-inside: avoid;
}
```

- [ ] **Step 2: Commit**

```bash
git add src/core/pagination.css
git commit -m "feat: add smart pagination base CSS"
```

---

## Task 6: Compiler — Validation

**Files:**
- Create: `src/compiler/validate.ts`
- Create: `src/compiler/validate.test.ts`
- Create: `fixtures/templates/invalid-hooks.tsx`
- Create: `fixtures/templates/simple.tsx`

- [ ] **Step 1: Create test fixtures**

`fixtures/templates/simple.tsx`:
```tsx
import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { nome: string }

export default function Simple(props: Props) {
  const $ = useTemplate(props)
  return <div><h1>{$.nome}</h1></div>
}
```

`fixtures/templates/invalid-hooks.tsx`:
```tsx
import React, { useState, useEffect } from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { nome: string }

export default function InvalidTemplate(props: Props) {
  const [count, setCount] = useState(0)
  const $ = useTemplate(props)

  useEffect(() => {
    console.log('mounted')
  }, [])

  return <div>{$.nome}</div>
}
```

- [ ] **Step 2: Write failing tests**

`src/compiler/validate.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import path from 'path'
import { validateTemplate } from './validate.js'

describe('validateTemplate', () => {
  it('passes for a valid template', () => {
    const filePath = path.resolve('fixtures/templates/simple.tsx')
    const result = validateTemplate(filePath)
    expect(result.valid).toBe(true)
    expect(result.errors).toEqual([])
  })

  it('fails for template using useState', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.valid).toBe(false)
    expect(result.errors.some(e => e.includes('useState'))).toBe(true)
  })

  it('fails for template using useEffect', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.errors.some(e => e.includes('useEffect'))).toBe(true)
  })

  it('returns file path and line number in errors', () => {
    const filePath = path.resolve('fixtures/templates/invalid-hooks.tsx')
    const result = validateTemplate(filePath)
    expect(result.errors[0]).toMatch(/line \d+/)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run src/compiler/validate.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement validation**

`src/compiler/validate.ts`:
```ts
import fs from 'fs'

const FORBIDDEN_HOOKS = [
  'useState',
  'useEffect',
  'useRef',
  'useContext',
  'useReducer',
  'useCallback',
  'useMemo',
  'useLayoutEffect',
  'useImperativeHandle',
  'useDebugValue',
  'useDeferredValue',
  'useTransition',
  'useId',
  'useSyncExternalStore',
  'useInsertionEffect',
]

const FORBIDDEN_EVENTS = [
  'onClick',
  'onChange',
  'onSubmit',
  'onInput',
  'onFocus',
  'onBlur',
  'onKeyDown',
  'onKeyUp',
  'onMouseDown',
  'onMouseUp',
  'onMouseEnter',
  'onMouseLeave',
]

export interface ValidationResult {
  valid: boolean
  errors: string[]
  filePath: string
}

export function validateTemplate(filePath: string): ValidationResult {
  const source = fs.readFileSync(filePath, 'utf-8')
  const lines = source.split('\n')
  const errors: string[] = []

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNum = i + 1

    for (const hook of FORBIDDEN_HOOKS) {
      const regex = new RegExp(`\\b${hook}\\b`)
      if (regex.test(line)) {
        errors.push(
          `${hook} is not allowed in PDF templates (line ${lineNum}). Templates are static — use only props and the Proxy $.`
        )
      }
    }

    for (const event of FORBIDDEN_EVENTS) {
      const regex = new RegExp(`\\b${event}\\s*=`)
      if (regex.test(line)) {
        errors.push(
          `Event handler ${event} is not allowed in PDF templates (line ${lineNum}). PDFs are not interactive.`
        )
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    filePath,
  }
}

export function validateTemplates(filePaths: string[]): ValidationResult[] {
  return filePaths.map(validateTemplate)
}
```

- [ ] **Step 5: Run tests, update exports, commit**

```bash
npx vitest run src/compiler/validate.test.ts
```

Expected: all 4 tests PASS.

`src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
```

```bash
git add src/compiler/validate.ts src/compiler/validate.test.ts src/compiler/index.ts fixtures/templates/
git commit -m "feat: add template validation for forbidden hooks and events"
```

---

## Task 7: Compiler — Core Compilation (React → Handlebars)

**Files:**
- Create: `src/compiler/compile.ts`
- Create: `src/compiler/compile.test.ts`
- Create: `fixtures/templates/with-loop.tsx`
- Create: `fixtures/templates/with-conditional.tsx`

- [ ] **Step 1: Create test fixtures**

`fixtures/templates/with-loop.tsx`:
```tsx
import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { items: { nome: string; valor: number }[] }

export default function WithLoop(props: Props) {
  const $ = useTemplate(props)
  return (
    <table>
      <tbody>
        {$.items.$each((item: any) => (
          <tr><td>{item.nome}</td><td>{item.valor}</td></tr>
        ))}
      </tbody>
    </table>
  )
}
```

`fixtures/templates/with-conditional.tsx`:
```tsx
import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { ativo: boolean; nome: string }

export default function WithConditional(props: Props) {
  const $ = useTemplate(props)
  return (
    <div>
      <h1>{$.nome}</h1>
      {$.ativo.$if(
        () => <p>Ativo</p>,
        () => <p>Inativo</p>
      )}
    </div>
  )
}
```

- [ ] **Step 2: Write failing tests**

`src/compiler/compile.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import path from 'path'
import { compileTemplate } from './compile.js'

describe('compileTemplate', () => {
  it('compiles a simple template to Handlebars HTML', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/simple.tsx')
    )
    expect(result.html).toContain('{{nome}}')
    expect(result.html).toContain('<h1>')
    expect(result.html).not.toContain('useTemplate')
  })

  it('compiles $each to Handlebars each blocks', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/with-loop.tsx')
    )
    expect(result.html).toContain('{{#each items}}')
    expect(result.html).toContain('{{this.nome}}')
    expect(result.html).toContain('{{this.valor}}')
    expect(result.html).toContain('{{/each}}')
  })

  it('compiles $if to Handlebars if/else blocks', async () => {
    const result = await compileTemplate(
      path.resolve('fixtures/templates/with-conditional.tsx')
    )
    expect(result.html).toContain('{{#if ativo}}')
    expect(result.html).toContain('{{else}}')
    expect(result.html).toContain('{{/if}}')
    expect(result.html).toContain('{{nome}}')
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run src/compiler/compile.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement compileTemplate**

`src/compiler/compile.ts`:
```ts
import { build } from 'esbuild'
import path from 'path'
import fs from 'fs'
import os from 'os'

export interface CompileResult {
  html: string
  templateName: string
  filePath: string
}

export async function compileTemplate(filePath: string): Promise<CompileResult> {
  const templateName = path.basename(filePath, path.extname(filePath))
  const absolutePath = path.resolve(filePath)

  // Bundle the template file with esbuild to resolve imports
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-'))
  const outFile = path.join(tmpDir, 'bundle.mjs')

  // Create a wrapper that imports the component and renders it
  const wrapperCode = `
    import { createElement } from 'react';
    import { renderToStaticMarkup } from 'react-dom/server';
    import Component from '${absolutePath.replace(/\\/g, '/')}';

    // Set build mode
    globalThis.__RTPDF_MODE__ = 'build';

    // Create a dummy proxy-compatible props object
    const html = renderToStaticMarkup(createElement(Component, {}));
    
    // Write to stdout
    process.stdout.write(html);
  `

  const wrapperFile = path.join(tmpDir, 'wrapper.mjs')
  fs.writeFileSync(wrapperFile, wrapperCode)

  await build({
    entryPoints: [wrapperFile],
    bundle: true,
    outfile: outFile,
    format: 'esm',
    platform: 'node',
    target: 'node18',
    external: [],
    banner: {
      js: `import { createRequire } from 'module'; const require = createRequire(import.meta.url);`,
    },
  })

  // Execute the bundle
  const { execSync } = await import('child_process')
  const html = execSync(`node ${outFile}`, { encoding: 'utf-8' })

  // Cleanup
  fs.rmSync(tmpDir, { recursive: true, force: true })

  return {
    html,
    templateName,
    filePath,
  }
}
```

- [ ] **Step 5: Run tests to verify they pass**

```bash
npx vitest run src/compiler/compile.test.ts
```

Expected: all 3 tests PASS.

- [ ] **Step 6: Update exports, commit**

Update `src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
export { compileTemplate } from './compile.js'
export type { CompileResult } from './compile.js'
```

```bash
git add src/compiler/compile.ts src/compiler/compile.test.ts src/compiler/index.ts fixtures/templates/
git commit -m "feat: implement React to Handlebars compilation via renderToStaticMarkup"
```

---

## Task 8: Compiler — CSS Processing (Tailwind Inline)

**Files:**
- Create: `src/compiler/css.ts`
- Create: `src/compiler/css.test.ts`
- Create: `fixtures/templates/with-tailwind.tsx`

- [ ] **Step 1: Create test fixture**

`fixtures/templates/with-tailwind.tsx`:
```tsx
import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { nome: string }

export default function WithTailwind(props: Props) {
  const $ = useTemplate(props)
  return (
    <div className="p-8 font-sans">
      <h1 className="text-2xl font-bold text-gray-800">{$.nome}</h1>
    </div>
  )
}
```

- [ ] **Step 2: Write failing tests**

`src/compiler/css.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { inlinePaginationCSS, wrapWithHTMLDoc } from './css.js'

describe('inlinePaginationCSS', () => {
  it('reads pagination.css and returns its content', () => {
    const css = inlinePaginationCSS()
    expect(css).toContain('page-break-inside')
    expect(css).toContain('page-break-after')
    expect(css).toContain('orphans')
  })
})

describe('wrapWithHTMLDoc', () => {
  it('wraps body HTML in a full HTML document with CSS inlined', () => {
    const body = '<div><h1>Hello</h1></div>'
    const css = 'h1 { color: red; }'
    const result = wrapWithHTMLDoc(body, css)
    expect(result).toContain('<!DOCTYPE html>')
    expect(result).toContain('<html>')
    expect(result).toContain('<style>')
    expect(result).toContain('h1 { color: red; }')
    expect(result).toContain('<div><h1>Hello</h1></div>')
    expect(result).toContain('page-break-inside')
  })

  it('includes meta charset UTF-8', () => {
    const result = wrapWithHTMLDoc('<p>test</p>', '')
    expect(result).toContain('charset="UTF-8"')
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run src/compiler/css.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement CSS processing**

`src/compiler/css.ts`:
```ts
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

export function inlinePaginationCSS(): string {
  const cssPath = path.resolve(
    path.dirname(fileURLToPath(import.meta.url)),
    '../core/pagination.css'
  )
  // Fallback for when running from source (not dist)
  const fallbackPath = path.resolve(process.cwd(), 'src/core/pagination.css')
  const resolvedPath = fs.existsSync(cssPath) ? cssPath : fallbackPath
  return fs.readFileSync(resolvedPath, 'utf-8')
}

export function generateTailwindCSS(html: string, configPath?: string): string {
  // Uses Tailwind CLI to scan the HTML and generate only used classes
  // For now, returns empty string — Tailwind integration added when user has tailwind installed
  try {
    const { execSync } = require('child_process')
    const os = require('os')
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-tw-'))
    const tmpHtml = path.join(tmpDir, 'input.html')
    const tmpOut = path.join(tmpDir, 'output.css')

    fs.writeFileSync(tmpHtml, html)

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
```

- [ ] **Step 5: Run tests, update exports, commit**

```bash
npx vitest run src/compiler/css.test.ts
```

Expected: all 3 tests PASS.

Update `src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
export { compileTemplate } from './compile.js'
export type { CompileResult } from './compile.js'
export { wrapWithHTMLDoc, generateTailwindCSS, inlinePaginationCSS } from './css.js'
```

```bash
git add src/compiler/css.ts src/compiler/css.test.ts src/compiler/index.ts fixtures/templates/with-tailwind.tsx
git commit -m "feat: add CSS processing with pagination defaults and Tailwind support"
```

---

## Task 9: Compiler — Transform Extraction

**Files:**
- Create: `src/compiler/transform.ts`
- Create: `src/compiler/transform.test.ts`
- Create: `fixtures/templates/with-transform.tsx`

- [ ] **Step 1: Create test fixture**

`fixtures/templates/with-transform.tsx`:
```tsx
import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Input = { valorMensal: number }
type View = Input & { valorFormatado: string; classificacao: string }

export function transform(data: Input): View {
  return {
    ...data,
    valorFormatado: `R$ ${data.valorMensal.toFixed(2)}`,
    classificacao: data.valorMensal > 500 ? 'Premium' : 'Básico',
  }
}

export default function WithTransform(props: View) {
  const $ = useTemplate(props)
  return (
    <div>
      <span>{$.valorFormatado}</span>
      <span>{$.classificacao}</span>
    </div>
  )
}
```

- [ ] **Step 2: Write failing tests**

`src/compiler/transform.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import path from 'path'
import { extractTransform } from './transform.js'

describe('extractTransform', () => {
  it('extracts and bundles the transform function', async () => {
    const filePath = path.resolve('fixtures/templates/with-transform.tsx')
    const result = await extractTransform(filePath)
    expect(result.hasTransform).toBe(true)
    expect(result.code).toContain('transform')
    expect(typeof result.code).toBe('string')
  })

  it('returns hasTransform false when no transform export exists', async () => {
    const filePath = path.resolve('fixtures/templates/simple.tsx')
    const result = await extractTransform(filePath)
    expect(result.hasTransform).toBe(false)
    expect(result.code).toBe(null)
  })

  it('extracted transform function is executable', async () => {
    const filePath = path.resolve('fixtures/templates/with-transform.tsx')
    const result = await extractTransform(filePath)
    // Evaluate the bundled code
    const module = await importFromString(result.code!)
    const output = module.transform({ valorMensal: 600 })
    expect(output.classificacao).toBe('Premium')
    expect(output.valorFormatado).toBe('R$ 600.00')
  })
})

async function importFromString(code: string): Promise<any> {
  const fs = await import('fs')
  const os = await import('os')
  const pathMod = await import('path')
  const tmpFile = pathMod.join(os.tmpdir(), `rtpdf-test-${Date.now()}.mjs`)
  fs.writeFileSync(tmpFile, code)
  const mod = await import(tmpFile)
  fs.unlinkSync(tmpFile)
  return mod
}
```

- [ ] **Step 3: Run tests to verify they fail**

```bash
npx vitest run src/compiler/transform.test.ts
```

Expected: FAIL.

- [ ] **Step 4: Implement transform extraction**

`src/compiler/transform.ts`:
```ts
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
    external: ['react', 'react-dom', 'react-template-pdf'],
    // Ignore React-related imports since we only want transform
    plugins: [{
      name: 'ignore-react',
      setup(build) {
        build.onResolve({ filter: /^react|react-dom|react\/|\.\.\/\.\.\/src\/core/ }, () => ({
          path: 'react',
          namespace: 'ignore',
        }))
        build.onLoad({ filter: /.*/, namespace: 'ignore' }, () => ({
          contents: 'export default {}; export function useTemplate() { return {}; }',
          loader: 'js',
        }))
      },
    }],
  })

  const code = fs.readFileSync(outFile, 'utf-8')
  fs.rmSync(tmpDir, { recursive: true, force: true })

  return { hasTransform: true, code }
}
```

- [ ] **Step 5: Run tests, update exports, commit**

```bash
npx vitest run src/compiler/transform.test.ts
```

Expected: all 3 tests PASS.

Update `src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
export { compileTemplate } from './compile.js'
export type { CompileResult } from './compile.js'
export { wrapWithHTMLDoc, generateTailwindCSS, inlinePaginationCSS } from './css.js'
export { extractTransform } from './transform.js'
export type { TransformResult } from './transform.js'
```

```bash
git add src/compiler/transform.ts src/compiler/transform.test.ts src/compiler/index.ts fixtures/templates/with-transform.tsx
git commit -m "feat: extract transform functions from templates via esbuild"
```

---

## Task 10: Compiler — Full Pipeline

**Files:**
- Create: `src/compiler/pipeline.ts`
- Create: `src/compiler/pipeline.test.ts`

- [ ] **Step 1: Write failing tests**

`src/compiler/pipeline.test.ts`:
```ts
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { buildTemplates } from './pipeline.js'

describe('buildTemplates', () => {
  let outDir: string

  beforeEach(() => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-out-'))
  })

  afterEach(() => {
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  it('builds a single template file into output directory', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/simple.tsx'),
      outDir,
    })
    expect(result.success).toBe(true)
    expect(result.templates).toHaveLength(1)
    expect(fs.existsSync(path.join(outDir, 'simple.html'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'simple.precompiled.js'))).toBe(true)
  })

  it('builds a directory of templates', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates'),
      outDir,
    })
    expect(result.success).toBe(true)
    expect(result.templates.length).toBeGreaterThan(1)
  })

  it('extracts transform when present', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/with-transform.tsx'),
      outDir,
    })
    expect(result.success).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'with-transform.transform.mjs'))).toBe(true)
  })

  it('fails gracefully for invalid templates', async () => {
    const result = await buildTemplates({
      input: path.resolve('fixtures/templates/invalid-hooks.tsx'),
      outDir,
      validate: true,
    })
    expect(result.success).toBe(false)
    expect(result.errors.length).toBeGreaterThan(0)
  })

  it('generated HTML is a valid HTML document with CSS', async () => {
    await buildTemplates({
      input: path.resolve('fixtures/templates/simple.tsx'),
      outDir,
    })
    const html = fs.readFileSync(path.join(outDir, 'simple.html'), 'utf-8')
    expect(html).toContain('<!DOCTYPE html>')
    expect(html).toContain('page-break-inside')
    expect(html).toContain('{{nome}}')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/compiler/pipeline.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement the pipeline**

`src/compiler/pipeline.ts`:
```ts
import fs from 'fs'
import path from 'path'
import Handlebars from 'handlebars'
import { validateTemplate } from './validate.js'
import { compileTemplate } from './compile.js'
import { wrapWithHTMLDoc, generateTailwindCSS } from './css.js'
import { extractTransform } from './transform.js'

export interface BuildOptions {
  input: string          // File or directory path
  outDir: string         // Output directory
  validate?: boolean     // Run validation (default: true)
  tailwindConfig?: string // Path to tailwind.config.js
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

  // Resolve input files
  const inputFiles = resolveInputFiles(input)

  if (inputFiles.length === 0) {
    return { success: false, templates: [], errors: ['No .tsx files found'] }
  }

  // Ensure output directory exists
  fs.mkdirSync(outDir, { recursive: true })

  for (const filePath of inputFiles) {
    const templateName = path.basename(filePath, path.extname(filePath))

    // Validate
    if (validate) {
      const validation = validateTemplate(filePath)
      if (!validation.valid) {
        errors.push(...validation.errors.map(e => `${templateName}: ${e}`))
        continue
      }
    }

    try {
      // Compile React → Handlebars HTML
      const compiled = await compileTemplate(filePath)

      // Generate Tailwind CSS (if available)
      const tailwindCSS = generateTailwindCSS(compiled.html, tailwindConfig)

      // Wrap in full HTML document with CSS
      const fullHtml = wrapWithHTMLDoc(compiled.html, tailwindCSS)

      // Write HTML
      const htmlPath = path.join(outDir, `${templateName}.html`)
      fs.writeFileSync(htmlPath, fullHtml)

      // Pre-compile Handlebars template
      const precompiledSpec = Handlebars.precompile(fullHtml)
      const precompiledCode = `import Handlebars from 'handlebars/runtime';\nexport default Handlebars.template(${precompiledSpec});\n`
      const precompiledPath = path.join(outDir, `${templateName}.precompiled.js`)
      fs.writeFileSync(precompiledPath, precompiledCode)

      // Extract transform function
      const transformResult = await extractTransform(filePath)
      let transformPath: string | null = null
      if (transformResult.hasTransform && transformResult.code) {
        transformPath = path.join(outDir, `${templateName}.transform.mjs`)
        fs.writeFileSync(transformPath, transformResult.code)
      }

      const size = Buffer.byteLength(fullHtml)
      templates.push({
        name: templateName,
        htmlPath,
        precompiledPath,
        transformPath,
        size,
      })
    } catch (err: any) {
      errors.push(`${templateName}: ${err.message}`)
    }
  }

  return {
    success: errors.length === 0,
    templates,
    errors,
  }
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
```

- [ ] **Step 4: Run tests to verify they pass**

```bash
npx vitest run src/compiler/pipeline.test.ts
```

Expected: all 5 tests PASS.

- [ ] **Step 5: Update exports, commit**

Update `src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
export { compileTemplate } from './compile.js'
export type { CompileResult } from './compile.js'
export { wrapWithHTMLDoc, generateTailwindCSS, inlinePaginationCSS } from './css.js'
export { extractTransform } from './transform.js'
export type { TransformResult } from './transform.js'
export { buildTemplates } from './pipeline.js'
export type { BuildOptions, BuildResult, TemplateOutput } from './pipeline.js'
```

```bash
git add src/compiler/pipeline.ts src/compiler/pipeline.test.ts src/compiler/index.ts
git commit -m "feat: implement full compilation pipeline (validate → compile → CSS → transform → output)"
```

---

## Task 11: Runtime — Dynamic Image Pre-download

**Files:**
- Create: `src/runtime/images.ts`
- Create: `src/runtime/images.test.ts`

- [ ] **Step 1: Write failing tests**

`src/runtime/images.test.ts`:
```ts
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
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/runtime/images.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement image handling**

`src/runtime/images.ts`:
```ts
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
        // If download fails, keep original URL — Puppeteer will try to load it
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
```

- [ ] **Step 4: Run tests, commit**

```bash
npx vitest run src/runtime/images.test.ts
```

Expected: all 2 tests PASS.

```bash
git add src/runtime/images.ts src/runtime/images.test.ts
git commit -m "feat: add dynamic image pre-download and URL replacement"
```

---

## Task 12: Runtime — `generatePDF` (Simple API)

**Files:**
- Create: `src/runtime/generate.ts`
- Create: `src/runtime/generate.test.ts`

- [ ] **Step 1: Write failing tests**

`src/runtime/generate.test.ts`:
```ts
import { describe, it, expect, vi } from 'vitest'
import { loadTemplate } from './generate.js'
import path from 'path'
import fs from 'fs'
import os from 'os'

describe('loadTemplate', () => {
  it('loads an HTML template and fills with Handlebars', () => {
    // Create a temp template
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-test-'))
    const htmlPath = path.join(tmpDir, 'test.html')
    fs.writeFileSync(htmlPath, '<h1>{{nome}}</h1>')

    const result = loadTemplate(path.join(tmpDir, 'test'), { nome: 'João' })
    expect(result).toBe('<h1>João</h1>')

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })

  it('applies transform when transform file exists', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-test-'))
    const htmlPath = path.join(tmpDir, 'test.html')
    const transformPath = path.join(tmpDir, 'test.transform.mjs')

    fs.writeFileSync(htmlPath, '<h1>{{label}}</h1>')
    fs.writeFileSync(transformPath, 'export function transform(d) { return { label: d.nome.toUpperCase() }; }')

    const { loadTemplateAsync } = await import('./generate.js')
    const result = await loadTemplateAsync(path.join(tmpDir, 'test'), { nome: 'João' })
    expect(result).toBe('<h1>JOÃO</h1>')

    fs.rmSync(tmpDir, { recursive: true, force: true })
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/runtime/generate.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement generatePDF**

`src/runtime/generate.ts`:
```ts
import fs from 'fs'
import path from 'path'
import Handlebars from 'handlebars'
import puppeteer, { type Browser, type Page } from 'puppeteer-core'
import { preloadImages, replaceImageUrls } from './images.js'

export interface PdfOptions {
  format?: 'A4' | 'A3' | 'Letter' | 'Legal'
  margin?: { top?: string; bottom?: string; left?: string; right?: string }
  landscape?: boolean
  printBackground?: boolean
  headerTemplate?: string
  footerTemplate?: string
  displayHeaderFooter?: boolean
}

const DEFAULT_OPTIONS: PdfOptions = {
  format: 'A4',
  margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
  landscape: false,
  printBackground: true,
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
  // Check for transform
  const transformPath = `${templatePath}.transform.mjs`
  let processedData = data

  if (fs.existsSync(transformPath)) {
    const transformModule = await import(`file://${path.resolve(transformPath)}`)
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

  // Fill template
  const html = await loadTemplateAsync(templatePath, data)

  // Pre-download dynamic images
  const preloadedImages = await preloadImages(html)
  const finalHtml = replaceImageUrls(html, preloadedImages)

  // Launch browser, generate PDF
  const browser = await puppeteer.launch({
    executablePath: chromiumPath || process.env.CHROMIUM_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()
    await page.setContent(finalHtml, { waitUntil: 'networkidle0' })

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
```

- [ ] **Step 4: Run tests, commit**

```bash
npx vitest run src/runtime/generate.test.ts
```

Expected: all 2 tests PASS.

```bash
git add src/runtime/generate.ts src/runtime/generate.test.ts
git commit -m "feat: implement generatePDF with template loading and Handlebars fill"
```

---

## Task 13: Runtime — `PdfEngine` (Tab Pool)

**Files:**
- Create: `src/runtime/engine.ts`
- Create: `src/runtime/engine.test.ts`

- [ ] **Step 1: Write failing tests**

`src/runtime/engine.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { PdfEngine } from './engine.js'

describe('PdfEngine', () => {
  it('creates an engine with default options', () => {
    const engine = new PdfEngine({ chromiumPath: '/usr/bin/chromium' })
    expect(engine.poolSize).toBe(4)
    expect(engine.isRunning).toBe(false)
  })

  it('creates an engine with custom pool size', () => {
    const engine = new PdfEngine({
      chromiumPath: '/usr/bin/chromium',
      poolSize: 8,
    })
    expect(engine.poolSize).toBe(8)
  })
})
```

Note: Integration tests that actually launch Chromium are skipped in unit test suite. They require `CHROMIUM_PATH` env var and are run separately.

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/runtime/engine.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement PdfEngine**

`src/runtime/engine.ts`:
```ts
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

    // Create pool of pages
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

    // Load and cache template
    const html = await this.fillTemplate(templatePath, data)

    // Pre-download dynamic images
    const preloadedImages = await preloadImages(html)
    const finalHtml = replaceImageUrls(html, preloadedImages)

    // Acquire a page from the pool
    const page = await this.acquirePage()

    try {
      await page.setContent(finalHtml, { waitUntil: 'networkidle0' })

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
    // Apply transform if exists
    let processedData = data
    if (!this.transformCache.has(templatePath)) {
      const transformFile = `${templatePath}.transform.mjs`
      if (fs.existsSync(transformFile)) {
        const mod = await import(`file://${path.resolve(transformFile)}`)
        this.transformCache.set(templatePath, mod.transform)
      } else {
        this.transformCache.set(templatePath, null)
      }
    }

    const transform = this.transformCache.get(templatePath)
    if (transform) {
      processedData = transform(data)
    }

    // Compile and cache Handlebars template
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

    // Wait for a page to become available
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
```

- [ ] **Step 4: Run tests, update exports, commit**

```bash
npx vitest run src/runtime/engine.test.ts
```

Expected: all 2 tests PASS.

`src/runtime/index.ts`:
```ts
export { generatePDF, loadTemplate, loadTemplateAsync } from './generate.js'
export type { PdfOptions } from './generate.js'
export { PdfEngine } from './engine.js'
export type { EngineOptions } from './engine.js'
```

```bash
git add src/runtime/engine.ts src/runtime/engine.test.ts src/runtime/images.ts src/runtime/generate.ts src/runtime/index.ts
git commit -m "feat: implement PdfEngine with tab pool for high-throughput PDF generation"
```

---

## Task 14: CLI — Build Command

**Files:**
- Create: `src/cli/index.ts`
- Create: `src/cli/cli.test.ts`

- [ ] **Step 1: Write failing tests**

`src/cli/cli.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { parseArgs } from './index.js'

describe('parseArgs', () => {
  it('parses build command with input path', () => {
    const args = parseArgs(['build', './src/templates'])
    expect(args.command).toBe('build')
    expect(args.input).toBe('./src/templates')
  })

  it('parses build command with --out flag', () => {
    const args = parseArgs(['build', './src/templates', '--out', './dist'])
    expect(args.command).toBe('build')
    expect(args.out).toBe('./dist')
  })

  it('parses validate command', () => {
    const args = parseArgs(['validate', './src/templates'])
    expect(args.command).toBe('validate')
    expect(args.input).toBe('./src/templates')
  })

  it('parses preview command with --data flag', () => {
    const args = parseArgs(['preview', './template.tsx', '--data', 'mock.json'])
    expect(args.command).toBe('preview')
    expect(args.input).toBe('./template.tsx')
    expect(args.data).toBe('mock.json')
  })

  it('parses preview command with --out flag', () => {
    const args = parseArgs(['preview', './t.tsx', '--data', 'm.json', '--out', 'out.pdf'])
    expect(args.command).toBe('preview')
    expect(args.out).toBe('out.pdf')
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

```bash
npx vitest run src/cli/cli.test.ts
```

Expected: FAIL.

- [ ] **Step 3: Implement CLI**

`src/cli/index.ts`:
```ts
#!/usr/bin/env node

import path from 'path'
import fs from 'fs'
import { buildTemplates } from '../compiler/pipeline.js'
import { validateTemplates } from '../compiler/validate.js'
import { generatePDF } from '../runtime/generate.js'

export interface ParsedArgs {
  command: 'build' | 'validate' | 'preview'
  input: string
  out?: string
  data?: string
}

export function parseArgs(argv: string[]): ParsedArgs {
  const command = argv[0] as ParsedArgs['command']
  const input = argv[1]
  let out: string | undefined
  let data: string | undefined

  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--out' && argv[i + 1]) {
      out = argv[i + 1]
      i++
    }
    if (argv[i] === '--data' && argv[i + 1]) {
      data = argv[i + 1]
      i++
    }
  }

  return { command, input, out, data }
}

async function runBuild(args: ParsedArgs): Promise<void> {
  const outDir = args.out || './dist/templates'
  console.log(`Building templates from ${args.input}...`)

  const result = await buildTemplates({
    input: path.resolve(args.input),
    outDir: path.resolve(outDir),
    validate: true,
  })

  for (const t of result.templates) {
    const sizeKb = (t.size / 1024).toFixed(1)
    console.log(`  ✓ ${t.name} — compiled (${sizeKb}kb)`)
  }

  for (const err of result.errors) {
    console.error(`  ✗ ${err}`)
  }

  if (!result.success) {
    process.exit(1)
  }

  console.log(`\n${result.templates.length} template(s) built to ${outDir}`)
}

async function runValidate(args: ParsedArgs): Promise<void> {
  const inputPath = path.resolve(args.input)
  const stat = fs.statSync(inputPath)
  const files = stat.isDirectory()
    ? fs.readdirSync(inputPath)
        .filter(f => f.endsWith('.tsx') && !f.includes('.test.'))
        .map(f => path.join(inputPath, f))
    : [inputPath]

  const results = validateTemplates(files)
  let hasErrors = false

  for (const r of results) {
    const name = path.basename(r.filePath)
    if (r.valid) {
      console.log(`  ✓ ${name} — valid`)
    } else {
      hasErrors = true
      for (const err of r.errors) {
        console.error(`  ✗ ${name} — ${err}`)
      }
    }
  }

  if (hasErrors) process.exit(1)
}

async function runPreview(args: ParsedArgs): Promise<void> {
  if (!args.data) {
    console.error('Error: --data <file.json> is required for preview')
    process.exit(1)
  }

  const dataPath = path.resolve(args.data)
  const data = JSON.parse(fs.readFileSync(dataPath, 'utf-8'))

  // Build template to temp directory first
  const os = await import('os')
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-preview-'))

  const buildResult = await buildTemplates({
    input: path.resolve(args.input),
    outDir: tmpDir,
    validate: true,
  })

  if (!buildResult.success) {
    for (const err of buildResult.errors) {
      console.error(`  ✗ ${err}`)
    }
    process.exit(1)
  }

  const templateName = buildResult.templates[0].name
  const templatePath = path.join(tmpDir, templateName)

  const outPath = args.out
    ? path.resolve(args.out)
    : path.join(tmpDir, `${templateName}.pdf`)

  console.log(`Generating preview for ${templateName}...`)

  const pdfBuffer = await generatePDF(templatePath, data)
  fs.writeFileSync(outPath, pdfBuffer)

  console.log(`PDF saved to ${outPath}`)

  // Open the PDF if no --out specified
  if (!args.out) {
    const { exec } = await import('child_process')
    const openCmd = process.platform === 'win32' ? 'start' :
                    process.platform === 'darwin' ? 'open' : 'xdg-open'
    exec(`${openCmd} "${outPath}"`)
  }

  // Cleanup temp dir (but not if output is there)
  if (args.out) {
    fs.rmSync(tmpDir, { recursive: true, force: true })
  }
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2))

  if (!args.command || !args.input) {
    console.log('Usage:')
    console.log('  rtpdf build <path>              Build templates')
    console.log('  rtpdf build <path> --out <dir>   Build to specific directory')
    console.log('  rtpdf validate <path>            Validate templates')
    console.log('  rtpdf preview <file> --data <json>  Preview a template')
    console.log('  rtpdf preview <file> --data <json> --out <pdf>  Preview and save')
    process.exit(1)
  }

  switch (args.command) {
    case 'build':
      await runBuild(args)
      break
    case 'validate':
      await runValidate(args)
      break
    case 'preview':
      await runPreview(args)
      break
    default:
      console.error(`Unknown command: ${args.command}`)
      process.exit(1)
  }
}

// Run if executed directly
const isDirectRun = process.argv[1]?.includes('rtpdf') || process.argv[1]?.includes('cli')
if (isDirectRun) {
  main().catch((err) => {
    console.error(err.message)
    process.exit(1)
  })
}
```

- [ ] **Step 4: Run tests, commit**

```bash
npx vitest run src/cli/cli.test.ts
```

Expected: all 5 tests PASS.

```bash
git add src/cli/index.ts src/cli/cli.test.ts
git commit -m "feat: implement CLI with build, validate, and preview commands"
```

---

## Task 15: Package Exports & Final Wiring

**Files:**
- Modify: `package.json`
- Modify: `src/core/index.ts`
- Modify: `src/runtime/index.ts`
- Modify: `src/compiler/index.ts`

- [ ] **Step 1: Verify all exports are correct**

`src/core/index.ts`:
```ts
export { useTemplate, createTemplateProxy } from './proxy.js'
export { PageBreak, KeepTogether } from './components.js'
export { asset, resolveAsset, setAssetBasePath } from './asset.js'
```

`src/runtime/index.ts`:
```ts
export { generatePDF, loadTemplate, loadTemplateAsync } from './generate.js'
export type { PdfOptions } from './generate.js'
export { PdfEngine } from './engine.js'
export type { EngineOptions } from './engine.js'
```

`src/compiler/index.ts`:
```ts
export { validateTemplate, validateTemplates } from './validate.js'
export type { ValidationResult } from './validate.js'
export { compileTemplate } from './compile.js'
export type { CompileResult } from './compile.js'
export { wrapWithHTMLDoc, generateTailwindCSS, inlinePaginationCSS } from './css.js'
export { extractTransform } from './transform.js'
export type { TransformResult } from './transform.js'
export { buildTemplates } from './pipeline.js'
export type { BuildOptions, BuildResult, TemplateOutput } from './pipeline.js'
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Run all tests**

```bash
npx vitest run
```

Expected: all tests PASS.

- [ ] **Step 4: Build the package**

```bash
npm run build
```

Expected: `dist/` directory created with all compiled files.

- [ ] **Step 5: Verify package exports resolve**

```bash
node -e "import('file://./dist/core/index.js').then(m => console.log(Object.keys(m)))"
node -e "import('file://./dist/runtime/index.js').then(m => console.log(Object.keys(m)))"
```

Expected: lists of exported names printed.

- [ ] **Step 6: Commit**

```bash
git add .
git commit -m "feat: finalize package exports and verify build"
```

---

## Task 16: End-to-End Test

**Files:**
- Create: `tests/e2e/e2e.test.ts`
- Create: `tests/e2e/sample-template.tsx`
- Create: `tests/e2e/sample-data.json`

- [ ] **Step 1: Create e2e test fixtures**

`tests/e2e/sample-template.tsx`:
```tsx
import React from 'react'
import { useTemplate, PageBreak, KeepTogether } from '../../src/core/index.js'

type Input = {
  nomeCliente: string
  valorMensal: number
  coberturas: { nome: string; valor: number }[]
  temDesconto: boolean
}

type View = Input & {
  valorFormatado: string
  classificacao: string
}

export function transform(data: Input): View {
  return {
    ...data,
    valorFormatado: `R$ ${data.valorMensal.toFixed(2)}`,
    classificacao: data.valorMensal > 500 ? 'Premium' : 'Básico',
  }
}

export default function SampleTemplate(props: View) {
  const $ = useTemplate(props)

  return (
    <div style={{ fontFamily: 'sans-serif', padding: '32px' }}>
      <h1>Cotação - {$.nomeCliente}</h1>
      <p>Classificação: {$.classificacao}</p>
      <p>Valor mensal: {$.valorFormatado}</p>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ textAlign: 'left', padding: '8px', borderBottom: '1px solid #ccc' }}>Cobertura</th>
            <th style={{ textAlign: 'right', padding: '8px', borderBottom: '1px solid #ccc' }}>Valor</th>
          </tr>
        </thead>
        <tbody>
          {$.coberturas.$each((c: any) => (
            <tr>
              <td style={{ padding: '8px' }}>{c.nome}</td>
              <td style={{ padding: '8px', textAlign: 'right' }}>{c.valor}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {$.temDesconto.$if(
        () => <p style={{ color: 'green' }}>Desconto aplicado!</p>,
        () => <p style={{ color: 'gray' }}>Sem desconto</p>,
      )}

      <PageBreak />

      <KeepTogether>
        <h2>Resumo Final</h2>
        <p>Valor: {$.valorFormatado}</p>
      </KeepTogether>
    </div>
  )
}
```

`tests/e2e/sample-data.json`:
```json
{
  "nomeCliente": "João Silva",
  "valorMensal": 650.00,
  "coberturas": [
    { "nome": "Incêndio", "valor": 50000 },
    { "nome": "Roubo", "valor": 30000 },
    { "nome": "Danos Elétricos", "valor": 15000 }
  ],
  "temDesconto": true
}
```

- [ ] **Step 2: Write e2e test**

`tests/e2e/e2e.test.ts`:
```ts
import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import path from 'path'
import fs from 'fs'
import os from 'os'
import { buildTemplates } from '../../src/compiler/pipeline.js'
import { loadTemplateAsync } from '../../src/runtime/generate.js'

describe('End-to-End: Build → Fill Template', () => {
  let outDir: string

  beforeAll(async () => {
    outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rtpdf-e2e-'))

    await buildTemplates({
      input: path.resolve('tests/e2e/sample-template.tsx'),
      outDir,
      validate: true,
    })
  })

  afterAll(() => {
    fs.rmSync(outDir, { recursive: true, force: true })
  })

  it('builds the template successfully', () => {
    expect(fs.existsSync(path.join(outDir, 'sample-template.html'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'sample-template.precompiled.js'))).toBe(true)
    expect(fs.existsSync(path.join(outDir, 'sample-template.transform.mjs'))).toBe(true)
  })

  it('generated HTML contains Handlebars syntax', () => {
    const html = fs.readFileSync(path.join(outDir, 'sample-template.html'), 'utf-8')
    expect(html).toContain('{{nomeCliente}}')
    expect(html).toContain('{{#each coberturas}}')
    expect(html).toContain('{{#if temDesconto}}')
    expect(html).toContain('{{else}}')
    expect(html).toContain('{{classificacao}}')
    expect(html).toContain('{{valorFormatado}}')
    expect(html).toContain('page-break-before:always')
    expect(html).toContain('page-break-inside:avoid')
  })

  it('fills template with data including transform', async () => {
    const data = JSON.parse(
      fs.readFileSync(path.resolve('tests/e2e/sample-data.json'), 'utf-8')
    )

    const templatePath = path.join(outDir, 'sample-template')
    const html = await loadTemplateAsync(templatePath, data)

    // Transform should have run
    expect(html).toContain('R$ 650.00')
    expect(html).toContain('Premium')

    // Data should be filled
    expect(html).toContain('João Silva')
    expect(html).toContain('Incêndio')
    expect(html).toContain('50000')
    expect(html).toContain('Desconto aplicado!')

    // No Handlebars syntax remaining
    expect(html).not.toContain('{{')
    expect(html).not.toContain('}}')
  })
})
```

- [ ] **Step 3: Run e2e tests**

```bash
npx vitest run tests/e2e/e2e.test.ts
```

Expected: all 3 tests PASS.

- [ ] **Step 4: Run full test suite**

```bash
npx vitest run
```

Expected: ALL tests PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/ 
git commit -m "test: add end-to-end test covering full build → fill pipeline"
```

---

## Summary

| Task | Description | Files |
|------|-------------|-------|
| 1 | Project scaffolding | package.json, tsconfig, vitest |
| 2 | Proxy `useTemplate` (dev + build modes) | core/proxy.ts |
| 3 | PageBreak, KeepTogether components | core/components.tsx |
| 4 | `asset()` function | core/asset.ts |
| 5 | Pagination base CSS | core/pagination.css |
| 6 | Template validation | compiler/validate.ts |
| 7 | Core compilation (React → Handlebars) | compiler/compile.ts |
| 8 | CSS processing + Tailwind | compiler/css.ts |
| 9 | Transform extraction | compiler/transform.ts |
| 10 | Full compilation pipeline | compiler/pipeline.ts |
| 11 | Dynamic image pre-download | runtime/images.ts |
| 12 | `generatePDF` simple API | runtime/generate.ts |
| 13 | `PdfEngine` with tab pool | runtime/engine.ts |
| 14 | CLI (build, validate, preview) | cli/index.ts |
| 15 | Package exports & final wiring | package.json, index files |
| 16 | End-to-end test | tests/e2e/ |
