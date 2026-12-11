import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Link, Stack, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { useTranslation } from 'react-i18next'
import { apiDelete, apiPostForm } from '../api/client.ts'
import { useApi } from '../api/useApi.ts'
import { endpoints } from '../api/endpoints.ts'
import type { Attachment, TaskDetail } from '../api/types.ts'
import { formatDate } from '../lib/format.ts'
import AttachmentButton from './AttachmentButton.tsx'
import FileDropZone from './FileDropZone.tsx'
import KeyValueGrid from './KeyValueGrid.tsx'
import RecordDialog from './RecordDialog.tsx'

const MAX_FILE_BYTES = 20 * 1024 * 1024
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
            {data.links.length > 0 && (
              <Stack spacing={0.5}>
                <Typography variant="overline" sx={{ color: 'text.secondary' }}>
                  {t('tasks.links')}
                </Typography>
                {data.links.map((link) => (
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

/** The files the student already handed in: each downloads, and while the task takes work each can be deleted. */
function HandedInFiles({
  courseId,
  taskId,
  files,
  canDelete,
  onChanged,
}: {
  courseId: string
  taskId: string
  files: Attachment[]
  canDelete: boolean
  onChanged: () => void
}) {
  const { t } = useTranslation()
  const [confirming, setConfirming] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = async (fileNo: string) => {
    setBusy(true)
    setError(null)
    try {
      await apiDelete<TaskDetail>(endpoints.taskSubmissionFile(courseId, taskId, fileNo))
      setConfirming(null)
      onChanged()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('error.network'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Stack spacing={1}>
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        {t('tasks.yourFiles')}
      </Typography>
      {files.map((file) => (
        <Stack key={file.file_no} direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
          <AttachmentButton attachment={file} />
          {canDelete &&
            (confirming === file.file_no ? (
              <>
                <Button size="small" color="error" variant="contained" disabled={busy} onClick={() => remove(file.file_no)}>
                  {t('tasks.deleteYes')}
                </Button>
                <Button size="small" disabled={busy} onClick={() => setConfirming(null)}>
                  {t('tasks.deleteNo')}
                </Button>
              </>
            ) : (
              <Button
                size="small"
                color="error"
                startIcon={<DeleteIcon />}
                disabled={busy}
                onClick={() => setConfirming(file.file_no)}
              >
                {t('tasks.deleteFile')}
              </Button>
            ))}
        </Stack>
      ))}
      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  )
}

function SubmitForm({
  courseId,
  taskId,
  freeSlots,
  onSubmitted,
}: {
  courseId: string
  taskId: string
  freeSlots: number
  onSubmitted: () => void
}) {
  const { t } = useTranslation()
  const [files, setFiles] = useState<File[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const choose = (chosen: File[]) => {
    setDone(false)
    setFiles(chosen)
    if (chosen.length > freeSlots) setError(t('tasks.tooMany', { count: freeSlots }))
    else if (chosen.some((file) => file.size > MAX_FILE_BYTES)) setError(t('tasks.tooBig'))
    else setError(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData()
    form.append('file1', files[0])
    if (files[1]) form.append('file2', files[1])
    setBusy(true)
    setError(null)
    try {
      await apiPostForm<TaskDetail>(endpoints.taskSubmission(courseId, taskId), form)
      setFiles([])
      setDone(true)
      // The task reads differently once work is in, so drop the cached copy and load it again.
      onSubmitted()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('error.network'))
    } finally {
      setBusy(false)
    }
  }

  const canSubmit = !busy && files.length >= 1 && files.length <= freeSlots && files.every((file) => file.size <= MAX_FILE_BYTES)

  if (freeSlots <= 0) return <Alert severity="info">{t('tasks.slotsFull')}</Alert>

  return (
    <Box component="form" onSubmit={handleSubmit}>
      <Stack spacing={1.5}>
        <Typography variant="overline" sx={{ color: 'text.secondary' }}>
          {t('tasks.submitTitle')}
        </Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {t('tasks.submitHint')}
        </Typography>
        <FileDropZone onFiles={choose} disabled={busy}>
          <Stack spacing={1} sx={{ alignItems: 'flex-start' }}>
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              {t('tasks.dropHint')}
            </Typography>
            <Button component="label" variant="outlined" size="small" startIcon={<UploadFileIcon />} disabled={busy}>
              {t('tasks.chooseFiles')}
              <input
                hidden
                type="file"
                multiple
                onChange={(event) => {
                  choose(Array.from(event.target.files ?? []))
                  event.target.value = ''
                }}
              />
            </Button>
            {files.map((file) => (
              <Typography key={file.name} variant="body2" noWrap sx={{ maxWidth: '100%' }}>
                {file.name}
              </Typography>
            ))}
          </Stack>
        </FileDropZone>
        {error && <Alert severity="error">{error}</Alert>}
        {done && <Alert severity="success">{t('tasks.submitted')}</Alert>}
        <Box>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {t('tasks.submit')}
          </Button>
        </Box>
      </Stack>
    </Box>
  )
}
