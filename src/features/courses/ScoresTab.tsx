import { Alert, Box, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import Async from '@shared/components/state/Async.tsx'
import DataTable from '@shared/components/table/DataTable.tsx'
import RecordsTable from './RecordsTable.tsx'
import { endpoints } from '@shared/api/endpoints.ts'
import { useApi } from '@shared/api/useApi.ts'
import type { CourseScores } from '@shared/api/types.ts'
import { useTranslation } from 'react-i18next'
import { toNumber } from '@shared/lib/format.ts'
import { SEMESTER_MAX } from '@shared/lib/grades.ts'

// Attendance gives no points any more, so a `Davamiyyət` column is never a score (older API versions still send it).
const isAttendance = (label: string) => /davamiyy/i.test(label)

export default function ScoresTab({ courseId }: { courseId: string }) {
  const { t } = useTranslation()
  const scores = useApi<CourseScores>(endpoints.courseScores(courseId))
  const data = scores.data

  return (
    <Async loading={scores.loading} error={scores.error} onRetry={scores.reload} rows={5}>
      {data && (
        <Stack spacing={3}>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 200px), 1fr))',
            }}
          >
            <Paper
              elevation={0}
              sx={{ p: 2.5, border: 1, borderColor: 'primary.main', bgcolor: 'action.hover' }}
            >
              <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                {t('scores.total')}
              </Typography>
              <Typography variant="h4" sx={{ fontWeight: 700, color: 'primary.main' }}>
                {data.total || '—'}
                {data.total && (
                  <Typography component="span" variant="h6" sx={{ color: 'text.secondary', fontWeight: 400 }}>
                    {' '}
                    / {SEMESTER_MAX}
                  </Typography>
                )}
              </Typography>
            </Paper>

            {data.components.filter((component) => !isAttendance(component.name)).map((component) => {
              const score = toNumber(component.score)
              const max = toNumber(component.max)
              const progress = score !== null && max ? Math.min(100, (score / max) * 100) : 0
              return (
                <Paper key={component.name} elevation={0} sx={{ p: 2.5, border: 1, borderColor: 'divider' }}>
                  <Typography variant="overline" noWrap sx={{ color: 'text.secondary', display: 'block' }}>
                    {component.name}
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {component.score ?? '—'}
                    {component.max && (
                      <Typography component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>
                        {' '}
                        / {component.max}
                      </Typography>
                    )}
                  </Typography>
                  <LinearProgress variant="determinate" value={progress} sx={{ mt: 1.5, height: 6, borderRadius: 3 }} />
                </Paper>
              )
            })}
          </Box>

          {data.assessments.length > 0 && (
            <DataTable
              title={t('scores.assessments')}
              columns={[
                { key: 'name', header: t('scores.assessment'), sortValue: (row) => row.name },
                { key: 'score', header: t('scores.score'), align: 'right', sortValue: (row) => toNumber(row.score), render: (row) => <strong>{row.score ?? '—'}</strong> },
              ]}
              rows={data.assessments}
              getRowKey={(row) => row.id}
              paginate={false}
              minWidth={0}
            />
          )}

          {data.table.length > 0 && <RecordsTable title={t('course.scoreTable')} rows={data.table.map((row) => Object.fromEntries(Object.entries(row).filter(([label]) => !isAttendance(label))))} searchable={false} />}

          {data.notes.map((note, index) => (
            <Alert key={index} severity="info" variant="outlined">
              {note}
            </Alert>
          ))}
        </Stack>
      )}
    </Async>
  )
}
