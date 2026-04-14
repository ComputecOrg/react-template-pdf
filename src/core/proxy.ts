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

// Symbols used by React to identify elements and fragments
const REACT_ELEMENT_TYPE = Symbol.for('react.element')
const REACT_FRAGMENT_TYPE = Symbol.for('react.fragment')

/**
 * Minimal serializer for React element trees produced in build mode.
 * Used to convert the inner JSX of $each / $if callbacks to an HTML string.
 */
function serializeNode(node: any): string {
  if (node === null || node === undefined || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(serializeNode).join('')
  if (typeof node === 'object') {
    const type = node.$$typeof === REACT_ELEMENT_TYPE ? node.type : undefined
    if (type === REACT_FRAGMENT_TYPE) {
      return serializeNode(node.props.children)
    }
    if (typeof type === 'string') {
      const props = node.props ?? {}
      // rtpdf-raw elements carry raw Handlebars/HTML content via dangerouslySetInnerHTML
      if (type === 'rtpdf-raw' && props.dangerouslySetInnerHTML) {
        return String(props.dangerouslySetInnerHTML.__html)
      }
      // Regular HTML element
      const { children, ...rest } = props
      const attrs = Object.entries(rest)
        .map(([k, v]) => ` ${k}="${String(v)}"`)
        .join('')
      const innerHtml = serializeNode(children)
      return `<${type}${attrs}>${innerHtml}</${type}>`
    }
    // Unknown object — try toString
    return String(node)
  }
  return ''
}

/**
 * Wraps a Handlebars string in a React element that renders it as raw (unescaped)
 * HTML. Uses a custom `rtpdf-raw` element with dangerouslySetInnerHTML so that
 * `renderToStaticMarkup` does not escape Handlebars/HTML syntax inside the string.
 * The compiler strips the `<rtpdf-raw>` wrapper tags in post-processing.
 */
function makeReactText(text: string): object {
  return {
    $$typeof: REACT_ELEMENT_TYPE,
    type: 'rtpdf-raw',
    props: { dangerouslySetInnerHTML: { __html: text } },
    key: null,
    ref: null,
    toString: () => text,
    valueOf: () => text,
    [Symbol.toPrimitive]: () => text,
  }
}

/**
 * Creates a proxy for use inside an $each callback.
 * Every property access returns a React-renderable Handlebars expression.
 */
function createEachItemProxy(): any {
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (typeof prop === 'symbol') return undefined
      // makeReactText already includes toString/valueOf/Symbol.toPrimitive
      return makeReactText(`{{this.${prop}}}`)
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

      // React checks these to identify React elements — expose them so React
      // renders this proxy as a Fragment wrapping the Handlebars expression.
      if (prop === '$$typeof') return REACT_ELEMENT_TYPE
      if (prop === 'type') return REACT_FRAGMENT_TYPE
      if (prop === 'props') return { children: `{{${path}}}` }
      if (prop === 'key') return null
      if (prop === 'ref') return null

      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          const itemProxy = createEachItemProxy()
          const inner = fn(itemProxy)
          const innerStr = serializeNode(inner)
          return makeReactText(`{{#each ${path}}}${innerStr}{{/each}}`)
        }
      }

      if (prop === '$if') {
        return (thenFn: () => any, elseFn?: () => any) => {
          const thenContent = thenFn()
          const thenStr = serializeNode(thenContent)
          if (elseFn) {
            const elseContent = elseFn()
            const elseStr = serializeNode(elseContent)
            return makeReactText(`{{#if ${path}}}${thenStr}{{else}}${elseStr}{{/if}}`)
          }
          return makeReactText(`{{#if ${path}}}${thenStr}{{/if}}`)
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
