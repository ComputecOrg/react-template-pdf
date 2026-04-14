import React, { useState, useEffect } from 'react'
import { useTemplate } from '../../src/core/index.js'

type Props = { nome: string }

export default function InvalidTemplate(props: Props) {
  const [count, setCount] = useState(0)
  const $ = useTemplate(props)

  useEffect(() => {
    console.log('mounted')
  }, [])

  return <div>{$.nome}</div>
}
