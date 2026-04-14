import fs from 'fs'

const FORBIDDEN_HOOKS = [
  'useState', 'useEffect', 'useRef', 'useContext', 'useReducer',
  'useCallback', 'useMemo', 'useLayoutEffect', 'useImperativeHandle',
  'useDebugValue', 'useDeferredValue', 'useTransition', 'useId',
  'useSyncExternalStore', 'useInsertionEffect',
]

const FORBIDDEN_EVENTS = [
  'onClick', 'onChange', 'onSubmit', 'onInput', 'onFocus', 'onBlur',
  'onKeyDown', 'onKeyUp', 'onMouseDown', 'onMouseUp', 'onMouseEnter', 'onMouseLeave',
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

  return { valid: errors.length === 0, errors, filePath }
}

export function validateTemplates(filePaths: string[]): ValidationResult[] {
  return filePaths.map(validateTemplate)
}
