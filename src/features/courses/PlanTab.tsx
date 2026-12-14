import { Link, Paper, Stack, Typography } from '@mui/material'
import KeyValueGrid from '../../shared/components/record/KeyValueGrid.tsx'
import Async from '../../shared/components/state/Async.tsx'
import EmptyState from '../../shared/components/state/EmptyState.tsx'
import RecordsTable from '../../shared/components/table/RecordsTable.tsx'
import { endpoints } from '../../shared/api/endpoints.ts'
import { useApi } from '../../shared/api/useApi.ts'
import type { LecturePlan } from '../../shared/api/types.ts'
import { fieldLabel } from '../../shared/i18n/index.ts'
import { useTranslation } from 'react-i18next'

/** Plan text with its web addresses turned into links. The split keeps each address at an odd index. */
function linkify(text: string) {
  return text.split(/(https?:\/\/[^\s]*[^\s.,;:!?)\]])/i).map((part, index) =>
    index % 2 === 1 ? (
      <Link key={index} href={part} target="_blank" rel="noreferrer" underline="hover">
        {part}
      </Link>
    ) : (
      part
    ),
  )
}

export default function PlanTab({ courseId }: { courseId: string }) {
  const { t } = useTranslation()
  const plan = useApi<LecturePlan>(endpoints.coursePlan(courseId))
  const info = Object.entries(plan.data?.info ?? {}).map(([key, value]) => ({ label: fieldLabel(key), value }))
  const blocks = plan.data?.blocks ?? []

  return (
    <Async loading={plan.loading} error={plan.error} onRetry={plan.reload} rows={6}>
      <Stack spacing={3}>
        {info.length > 0 && <KeyValueGrid title={plan.data?.semester ?? t('course.info')} items={info} />}
        {blocks.length === 0 && info.length === 0 && <EmptyState title={t('course.noPlan')} />}
        {blocks.map((block, index) =>
          block.rows ? (
            <RecordsTable key={index} title={block.title} rows={block.rows} />
          ) : (
            <Paper key={index} elevation={0} sx={{ border: 1, borderColor: 'divider', p: 2.5 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>
                {block.title}
              </Typography>
              <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', color: 'text.secondary' }}>
                {block.text ? linkify(block.text) : '—'}
              </Typography>
            </Paper>
          ),
        )}
      </Stack>
    </Async>
  )
}
