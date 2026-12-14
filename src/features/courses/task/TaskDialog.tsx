import { Link, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useApi } from '../../../shared/api/useApi.ts'
import { endpoints } from '../../../shared/api/endpoints.ts'
import type { TaskDetail } from '../../../shared/api/types.ts'
import { formatDate, isSafeLink } from '../../../shared/lib/format.ts'
import KeyValueGrid from '../../../shared/components/record/KeyValueGrid.tsx'
import RecordDialog from '../../../shared/components/record/RecordDialog.tsx'
import HandedInFiles from './HandedInFiles.tsx'
import SubmitForm from './SubmitForm.tsx'

const FILE_SLOTS = 2

/** A course task (Qiymətləndirmə) opened from its course's list: its details, the teacher's files and the hand-in form. */
export default function TaskDialog({
  courseId,
  taskId,
  onClose,
}: {
  courseId: string
  taskId: string | null
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.resolvedLanguage ?? 'en'
  const path = taskId ? endpoints.task(courseId, taskId) : null
  const task = useApi<TaskDetail>(path)
  const data = task.data
  const period = data && [data.start_date, data.end_date].filter(Boolean).map((date) => formatDate(date, language)).join(' – ')
  const score = data?.score != null ? (data.max_score ? `${data.score} / ${data.max_score}` : data.score) : null
  const record = data && {
    title: data.subject,
    meta: [data.task_type, period].filter(Boolean).join(' · '),
    attachments: data.attachments,
    body: data.body,
  }

  return (
    <RecordDialog
      open={taskId !== null}
      onClose={onClose}
      record={record}
      loading={task.loading}
      error={task.error}
      onRetry={task.reload}
      attachmentsLabel={t('tasks.attachments')}
      noTextLabel={t('tasks.noText')}
      before={
        data && (
          <KeyValueGrid
            items={[
              { label: t('tasks.method'), value: data.submission_method },
              { label: t('tasks.score'), value: score },
              { label: t('tasks.graded'), value: data.evaluation },
            ]}
          />
        )
      }
      after={
        data && (
          <>
            {data.links.some(isSafeLink) && (
              <Stack spacing={0.5}>
                <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                  {t('tasks.links')}
                </Typography>
                {data.links.filter(isSafeLink).map((link) => (
                  <Link key={link} href={link} target="_blank" rel="noopener noreferrer" sx={{ wordBreak: 'break-all' }}>
                    {link}
                  </Link>
                ))}
              </Stack>
            )}
            {taskId && data.submission_files.length > 0 && (
              <HandedInFiles
                courseId={courseId}
                taskId={taskId}
                files={data.submission_files}
                canDelete={data.can_submit}
                onChanged={task.reload}
              />
            )}
            {data.can_submit && taskId && (
              <SubmitForm
                key={taskId}
                courseId={courseId}
                taskId={taskId}
                freeSlots={FILE_SLOTS - data.submission_files.length}
                onSubmitted={task.reload}
              />
            )}
          </>
        )
      }
    />
  )
}
