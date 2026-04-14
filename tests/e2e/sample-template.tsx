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
