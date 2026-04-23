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

import React from 'react'

/**
 * Minimal serializer for React element trees produced in build mode.
 * Uses React.isValidElement for reliable detection across React versions.
 */
function serializeNode(node: any): string {
  if (node === null || node === undefined || node === false || node === true) return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(serializeNode).join('')
  if (React.isValidElement(node)) {
    const element = node as React.ReactElement<any>
    const type = element.type
    if (type === React.Fragment) {
      return serializeNode((element.props as any).children)
    }
    if (typeof type === 'string') {
      const props = (element.props ?? {}) as Record<string, any>
      if (type === 'rtpdf-raw' && props.dangerouslySetInnerHTML) {
        return String(props.dangerouslySetInnerHTML.__html)
      }
      const { children, ...rest } = props
      const attrs = Object.entries(rest)
        .map(([k, v]) => {
          // React prop name → HTML attribute name
          const attrName = k === 'className' ? 'class' : k === 'htmlFor' ? 'for' : k
          if (k === 'style' && typeof v === 'object' && v !== null) {
            const css = Object.entries(v)
              .map(([prop, val]) => {
                const cssProp = prop.replace(/[A-Z]/g, m => `-${m.toLowerCase()}`)
                return `${cssProp}:${val}`
              })
              .join(';')
            return ` style="${css}"`
          }
          return ` ${attrName}="${String(v)}"`
        })
        .join('')
      const innerHtml = serializeNode(children)
      return `<${type}${attrs}>${innerHtml}</${type}>`
    }
    // Function component — call it with its props and recurse. Hooks are not
    // supported here (build mode has no React runtime), which is fine since
    // hooks don't make sense at compile time anyway.
    if (typeof type === 'function') {
      const rendered = (type as (props: any) => any)(element.props ?? {})
      return serializeNode(rendered)
    }
    return ''
  }
  if (typeof node === 'object') return String(node)
  return ''
}

/**
 * Creates a real React element that renders raw (unescaped) HTML.
 * Uses React.createElement for compatibility with all React versions.
 */
function makeReactText(text: string): React.ReactElement {
  return React.createElement('rtpdf-raw', {
    dangerouslySetInnerHTML: { __html: text },
  })
}

/**
 * Creates a proxy for use inside an $each callback.
 *
 * Each property access returns a regular build proxy anchored at `this.<prop>`,
 * which yields the same behavior as top-level proxies: string coercion,
 * arbitrary nested paths, $each/$if, and React element rendering. Handlebars
 * resolves `this` to the current iteration item, so `this.cell` on a rows item
 * means `row.cell`.
 */
function createEachItemProxy(): any {
  const handler: ProxyHandler<object> = {
    get(_, prop) {
      if (prop === Symbol.toPrimitive || prop === 'toString' || prop === 'valueOf') {
        return () => `{{this}}`
      }
      if (typeof prop === 'symbol') return undefined
      return createBuildProxy(`this.${String(prop)}`)
    },
  }
  return new Proxy({}, handler)
}

// React internal properties that should NOT be intercepted as template paths
const REACT_INTERNAL_PROPS = new Set([
  '$$typeof', 'type', 'props', 'key', 'ref',
  '_owner', '_store', '_self', '_source',
])

function createBuildProxy(path: string): any {
  // Create a real React element and copy its properties to a plain object.
  // We can't use the element directly as Proxy target because React elements
  // have non-configurable properties that conflict with Proxy invariants.
  const element = React.createElement('rtpdf-raw', {
    dangerouslySetInnerHTML: { __html: `{{${path}}}` },
  })
  const target: Record<string | symbol, any> = {}
  for (const key of Reflect.ownKeys(element as any)) {
    target[key] = (element as any)[key]
  }

  const handler: ProxyHandler<any> = {
    get(target, prop) {
      if (prop === Symbol.toPrimitive || prop === 'toString' || prop === 'valueOf') {
        return () => `{{${path}}}`
      }

      if (prop === '$each') {
        return (fn: (item: any) => any) => {
          const itemProxy = createEachItemProxy()
          const inner = fn(itemProxy)
          const innerStr = serializeNode(inner)
          return makeReactText(`{{#each ${path}}}${innerStr}{{/each}}`)
        }
      }

      // Idiomatic alias for $each — lets authors write `items.map(item => …)`
      // exactly like regular JS arrays. The index argument is accepted but
      // ignored (Handlebars exposes it as {{@index}} inside the block).
      if (prop === 'map') {
        return (fn: (item: any, index?: number) => any) => {
          const itemProxy = createEachItemProxy()
          const inner = fn(itemProxy, 0)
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

      // Template data property — create nested proxy
      if (typeof prop === 'string' && !REACT_INTERNAL_PROPS.has(prop)) {
        return createBuildProxy(`${path}.${prop}`)
      }

      // React internal props and symbols — delegate to copied element props
      return target[prop]
    },

    ownKeys(target) {
      return Reflect.ownKeys(target)
    },

    getOwnPropertyDescriptor(target, prop) {
      return Reflect.getOwnPropertyDescriptor(target, prop)
    },
  }

  return new Proxy(target, handler)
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
