export type Mode = 'dev' | 'build'

// Augment globalThis so TypeScript knows about our mode flag
declare global {
  // eslint-disable-next-line no-var
  var __RTPDF_MODE__: Mode | undefined
}

// ─── Dev-mode proxy ──────────────────────────────────────────────────────────

function createDevProxy(value: unknown): any {
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (prop === Symbol.toPrimitive || prop === 'toString' || prop === 'valueOf') {
        return () => String(value)
      }

      if (prop === '$each') {
        if (!Array.isArray(value)) {
          throw new Error('$each used on a non-array value')
        }
        return (fn: (item: any) => any) =>
          (value as unknown[]).map((item) => fn(createDevProxy(item)))
      }

      if (prop === '$if') {
        return (thenFn: () => any, elseFn?: () => any) => {
          if (value) {
            return thenFn()
          }
          return elseFn ? elseFn() : null
        }
      }

      // Nested property access
      if (value !== null && typeof value === 'object') {
        const child = (value as Record<string | symbol, unknown>)[prop as string]
        return createDevProxy(child)
      }

      return createDevProxy(undefined)
    },
  }

  // We need a target object for the Proxy; use a function so we can intercept
  // call-like patterns, but we only use `get` traps here.
  return new Proxy(Object(value), handler)
}

// ─── Build-mode proxy ────────────────────────────────────────────────────────

/**
 * Creates a proxy for use inside an $each callback.
 * Every property access returns `{{this.propName}}`.
 */
function createEachItemProxy(): any {
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (typeof prop === 'symbol') return undefined
      return {
        toString: () => `{{this.${prop}}}`,
        valueOf: () => `{{this.${prop}}}`,
        [Symbol.toPrimitive]: () => `{{this.${prop}}}`,
      }
    },
  }
  return new Proxy({}, handler)
}

function createBuildProxy(path: string): any {
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (prop === Symbol.toPrimitive || prop === 'toString' || prop === 'valueOf') {
        return () => `{{${path}}}`
      }

      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          const itemProxy = createEachItemProxy()
          const inner = fn(itemProxy)
          return `{{#each ${path}}}${inner}{{/each}}`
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

      if (typeof prop === 'string') {
        const childPath = `${path}.${prop}`
        return createBuildProxy(childPath)
      }

      return undefined
    },
  }

  return new Proxy({}, handler)
}

// ─── Public API ──────────────────────────────────────────────────────────────

/**
 * Creates a template proxy over `data`.
 *
 * - `mode: 'dev'`   — property accesses return real wrapped values
 * - `mode: 'build'` — property accesses return Handlebars expression strings
 */
export function createTemplateProxy<T extends object>(data: T, mode: Mode): any {
  if (mode === 'dev') {
    return createDevProxy(data)
  }

  // Build mode: the top-level proxy maps each key to a build proxy seeded
  // with that key as its path.
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (typeof prop === 'symbol') return undefined
      return createBuildProxy(prop as string)
    },
  }

  return new Proxy({}, handler)
}

/**
 * Hook for use inside React components rendered by react-template-pdf.
 *
 * Reads `globalThis.__RTPDF_MODE__` (set by the compiler/runtime) to decide
 * whether to return real values (dev) or Handlebars syntax (build).
 */
export function useTemplate<T extends object>(data: T): any {
  const mode: Mode = globalThis.__RTPDF_MODE__ ?? 'dev'
  return createTemplateProxy(data, mode)
}
