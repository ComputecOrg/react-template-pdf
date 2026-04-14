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
