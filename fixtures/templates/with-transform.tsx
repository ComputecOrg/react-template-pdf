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
