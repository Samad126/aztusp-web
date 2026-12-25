import { useMemo } from 'react'
import { Stack, TableCell, TableRow } from '@mui/material'
import GradeInfoButton from './GradeInfoButton.tsx'
import LetterChip from './LetterChip.tsx'
import AssessmentList from './AssessmentList.tsx'
import DataTable from '@shared/components/table/DataTable.tsx'
import type { Column } from '@shared/components/table/tableRows.ts'
import Async from '@shared/components/state/Async.tsx'
import EmptyState from '@shared/components/state/EmptyState.tsx'
import PageHeader from '@shared/components/shell/PageHeader.tsx'
import { endpoints } from '@shared/api/endpoints.ts'
import { useApi } from '@shared/api/useApi.ts'
import type { CourseGrades, GradesPage, ScoresPage, SemesterSummary } from '@shared/api/types.ts'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { toNumber } from '@shared/lib/format.ts'
import { courseTotal, letterFor, MAX_POINTS } from '@shared/lib/grades.ts'

const summaryColumns = (t: TFunction): Column<SemesterSummary>[] => [
  { key: 'semester', header: t('grades.semester'), sortValue: (row) => row.semester, noWrap: true },
  { key: 'total_courses', header: t('grades.courses'), align: 'right', sortValue: (row) => toNumber(row.total_courses) },
  { key: 'attended_courses', header: t('grades.attended'), align: 'right', sortValue: (row) => toNumber(row.attended_courses) },
  { key: 'total_credits', header: t('common.credits'), align: 'right', sortValue: (row) => toNumber(row.total_credits) },
  { key: 'earned_credits', header: t('grades.earned'), align: 'right', sortValue: (row) => toNumber(row.earned_credits) },
  {
    key: 'final_average',
    header: t('grades.average'),
    align: 'right',
    sortValue: (row) => toNumber(row.final_average),
    render: (row) => <strong>{row.final_average || '—'}</strong>,
  },
]

const pointCell = (value: string | null) => (value ? value : '—')

const gradeColumns = (t: TFunction): Column<CourseGrades>[] => {
  const points = (key: keyof Pick<CourseGrades, 'seminar' | 'individual_work' | 'final'>, header: string): Column<CourseGrades> => ({
    key,
    header: `${header} (${MAX_POINTS[key]})`,
    align: 'right',
    sortValue: (row) => toNumber(row[key]),
    render: (row) => pointCell(row[key]),
  })
  return [
    { key: 'code', header: t('grades.code'), sortValue: (row) => row.code, noWrap: true },
    { key: 'course', header: t('courses.course'), sortValue: (row) => row.course },
    // Teachers post any number of assessments under their own titles, so they are listed in one cell, not one column each.
    { key: 'assessments', header: t('scores.assessments'), render: (row) => <AssessmentList assessments={row.assessments} /> },
    points('seminar', t('grades.seminar')),
    points('individual_work', t('grades.individualWork')),
    points('final', t('grades.final')),
    {
      key: 'average',
      header: `${t('grades.totalPoints')} (100)`,
      align: 'right',
      sortValue: (row) => courseTotal(row) ?? toNumber(row.average),
      render: (row) => {
        // The letter is only shown once the exam score is in; before it the total is partial.
        const total = courseTotal(row)
        return (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
            <strong>{total ?? pointCell(row.average)}</strong>
            {total !== null && <LetterChip letter={letterFor(total)} />}
            <GradeInfoButton />
          </Stack>
        )
      },
    },
  ]
}

export default function GradesPage() {
  const { t } = useTranslation()
  const summaryCols = useMemo(() => summaryColumns(t), [t])
  const gradeCols = useMemo(() => gradeColumns(t), [t])
  const scores = useApi<ScoresPage>(endpoints.scores)
  const grades = useApi<GradesPage>(endpoints.grades)
  const data = scores.data
  const total = data?.totals.semesters

  return (
    <>
      <PageHeader title={t('grades.title')} description={t('grades.description')} />
      <Async loading={scores.loading} error={scores.error} onRetry={scores.reload} rows={6}>
        {data && (
          <Stack spacing={3}>
            <DataTable
              title={t('grades.summary')}
              columns={summaryCols}
              rows={data.tables.semesters}
              getRowKey={(row, index) => `${row.semester}-${index}`}
              paginate={false}
              minWidth={620}
              emptyMessage={t('grades.noSemesters')}
              footer={
                total && (
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>{t('common.total')}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{total.total_courses}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{total.attended_courses}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{total.total_credits}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{total.earned_credits}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{total.final_average}</TableCell>
                  </TableRow>
                )
              }
            />

            <Async loading={grades.loading} error={grades.error} onRetry={grades.reload} rows={5}>
              {grades.data && grades.data.courses.length === 0 ? (
                <EmptyState title={t('grades.noResults')}>{t('grades.noResultsHint')}</EmptyState>
              ) : (
                <DataTable
                  title={t('grades.current')}
                  columns={gradeCols}
                  rows={grades.data?.courses ?? []}
                  getRowKey={(row) => row.lec_open_idx}
                  paginate={false}
                  minWidth={860}
                />
              )}
            </Async>
          </Stack>
        )}
      </Async>
    </>
  )
}
