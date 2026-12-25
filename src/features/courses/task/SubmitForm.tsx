import { useState, type FormEvent } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import UploadFileIcon from '@mui/icons-material/UploadFile'
import { useTranslation } from 'react-i18next'
import { ApiError, apiPostForm } from '@shared/api/client.ts'
import { endpoints } from '@shared/api/endpoints.ts'
import type { TaskDetail } from '@shared/api/types.ts'
import FileDropZone from './FileDropZone.tsx'
import FileName from '@shared/components/files/FileName.tsx'
import { errorMessage } from '@shared/lib/errors.ts'

const MAX_FILE_BYTES = 20 * 1024 * 1024

export default function SubmitForm({
  courseId,
  taskId,
  freeSlots,
  onChanged,
}: {
  courseId: string
  taskId: string
  freeSlots: number
  /** Called when the handed-in files may have changed, so the task is read again. */
  onChanged: () => void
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
      onChanged()
    } catch (caught) {
      setError(errorMessage(caught, t('error.network')))
      // Some of the files may have arrived: show what the portal lists now, so the student can tell before trying again.
      if (caught instanceof ApiError && caught.code === 'submission_unconfirmed') onChanged()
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
              <FileName key={file.name} name={file.name} />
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
