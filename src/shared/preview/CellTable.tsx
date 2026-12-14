import { Box, Table, TableBody, TableCell, TableRow } from '@mui/material'

/** A plain grid of text cells (a slide's table or a spreadsheet), scrolling sideways when it is wide. */
export default function CellTable({ rows, rowNumbers = false }: { rows: string[][]; rowNumbers?: boolean }) {
  return (
    <Box sx={{ overflowX: 'auto', border: 1, borderColor: 'divider', borderRadius: 1 }}>
      <Table size="small">
        <TableBody>
          {rows.map((row, rowIndex) => (
            <TableRow key={rowIndex}>
              {rowNumbers && (
                <TableCell sx={{ color: 'text.secondary', bgcolor: 'action.hover', width: 0, borderRight: 1, borderColor: 'divider' }}>
                  {rowIndex + 1}
                </TableCell>
              )}
              {row.map((cell, cellIndex) => (
                <TableCell key={cellIndex} sx={{ whiteSpace: 'pre-wrap', minWidth: 80, maxWidth: 320, verticalAlign: 'top' }}>
                  {cell}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}
