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
