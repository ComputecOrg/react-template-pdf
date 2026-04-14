import React from 'react'

export function PageBreak(): React.ReactElement {
  return <div style={{ pageBreakBefore: 'always' }} />
}

export function KeepTogether({ children }: { children: React.ReactNode }): React.ReactElement {
  return <div style={{ pageBreakInside: 'avoid' }}>{children}</div>
}
