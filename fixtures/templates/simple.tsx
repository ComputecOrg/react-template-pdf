import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { nome: string }

export default function Simple(props: Props) {
  const $ = useTemplate(props)
  return <div><h1>{$.nome}</h1></div>
}
