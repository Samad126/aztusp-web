import { Checkbox } from '@mui/material'
import type { Column } from '@shared/components/table/tableRows.ts'

type Row = Record<string, string>

/** The checkbox column. The one in the header ticks every row the search shows, on all pages. */
export function selectionColumn({
  selected,
  onChange,
  allLabel,
  rowLabel,
}: {
  selected: ReadonlySet<string>
  onChange: (selected: Set<string>) => void
  allLabel: string
  rowLabel: (row: Row) => string
}): Column<Row> {
  const set = (rows: Row[], checked: boolean) => {
    const next = new Set(selected)
    for (const { id } of rows) {
      if (!id) continue
      if (checked) next.add(id)
      else next.delete(id)
    }
    onChange(next)
  }

  return {
    key: '_select',
    header: null,
    width: 48,
    renderHeader: (visible) => {
      const ticked = visible.filter((row) => selected.has(row.id)).length
      return (
        <Checkbox
          size="small"
          sx={{ p: 0.5 }}
          checked={ticked > 0 && ticked === visible.length}
          indeterminate={ticked > 0 && ticked < visible.length}
          onChange={(_, checked) => set(visible, checked)}
          slotProps={{ input: { 'aria-label': allLabel } }}
        />
      )
    },
    render: (row) => (
      <Checkbox
        size="small"
        sx={{ p: 0.5 }}
        disabled={!row.id}
        checked={selected.has(row.id)}
        // The row opens the material; ticking it must not.
        onClick={(event) => event.stopPropagation()}
        onChange={(_, checked) => set([row], checked)}
        slotProps={{ input: { 'aria-label': rowLabel(row) } }}
      />
    ),
  }
}
