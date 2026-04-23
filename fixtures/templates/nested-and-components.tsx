import React from 'react'
import { useTemplate } from '../../src/core/index.js'

type Row = { cell: string }
type Group = { title: string; rows: Row[] }
type Props = { groups: Group[] }

function Cell({ value }: { value: any }) {
  return <td className="cell">{value}</td>
}

export default function NestedAndComponents(props: Props) {
  const $ = useTemplate(props)
  return (
    <table className="report" htmlFor="ignored">
      <tbody>
        {$.groups.$each((group: any) => (
          <>
            <tr className="group-header"><th>{group.title}</th></tr>
            {group.rows.map((row: any) => (
              <tr className="group-row">
                <Cell value={row.cell} />
              </tr>
            ))}
          </>
        ))}
      </tbody>
    </table>
  )
}
