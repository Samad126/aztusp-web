import { useMemo, type ReactNode } from 'react'
import { Link } from '@mui/material'
import { fieldLabel } from '@shared/i18n/index.ts'
import { useTranslation } from 'react-i18next'
import { formatDate, isUrl } from '@shared/lib/format.ts'
import DataTable from '@shared/components/table/DataTable.tsx'
import type { Column } from '@shared/components/table/tableRows.ts'

const HIDDEN_KEYS = new Set(['id', 'link'])
const DATE_KEYS = new Set(['start_date', 'end_date'])

/** A table for records whose columns aren't known up front (plan blocks, course tabs, timetable). */
export default function RecordsTable({
  rows,
  title,
  subtitle,
  emptyMessage,
  searchable,
  hiddenKeys = HIDDEN_KEYS,
  minWidth,
  onRowClick,
  leadingColumn,
  actions,
  summary,
}: {
  rows: Record<string, string>[]
  title?: string
  subtitle?: string
  emptyMessage?: string
  searchable?: boolean
  hiddenKeys?: Set<string>
  minWidth?: number
  onRowClick?: (row: Record<string, string>) => void
  /** A column before the data ones, such as checkboxes. */
  leadingColumn?: Column<Record<string, string>>
  actions?: ReactNode
  summary?: ReactNode
}) {
  const { t, i18n } = useTranslation()

  const columns = useMemo(() => {
    const keys: string[] = []
    for (const row of rows) {
      for (const key of Object.keys(row)) {
        if (!keys.includes(key) && !hiddenKeys.has(key)) keys.push(key)
      }
    }
    return keys.map<Column<Record<string, string>>>((key) => ({
      key,
      header: fieldLabel(key),
      sortValue: (row) => row[key],
      render: (row) => {
        const value = DATE_KEYS.has(key) ? formatDate(row[key], i18n.resolvedLanguage ?? 'en') : (row[key] ?? '')
        // A task's score is empty until it is graded (the portal's `hələ`).
        if (key === 'score' && !value) return '—'
        if (isUrl(value)) {
          return (
            <Link href={value} target="_blank" rel="noreferrer" underline="hover">
              {t('common.open')}
            </Link>
          )
        }
        return <span style={{ whiteSpace: 'pre-line' }}>{value}</span>
      },
    }))
    // `t` changes with the language, which also refreshes the header text fieldLabel reads.
  }, [rows, hiddenKeys, t, i18n.resolvedLanguage])

  return (
    <DataTable
      columns={leadingColumn ? [leadingColumn, ...columns] : columns}
      rows={rows}
      getRowKey={(_, index) => String(index)}
      title={title}
      actions={actions}
      summary={summary}
      subtitle={subtitle}
      emptyMessage={emptyMessage ?? t('common.nothingListed')}
      searchable={searchable ?? rows.length > 8}
      minWidth={minWidth ?? Math.max(480, columns.length * 140)}
      onRowClick={onRowClick}
    />
  )
}
