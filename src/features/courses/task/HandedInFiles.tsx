import { useState } from 'react'
import { Alert, Button, Stack, Typography } from '@mui/material'
import DeleteIcon from '@mui/icons-material/Delete'
import { useTranslation } from 'react-i18next'
import { apiDelete } from '../../../shared/api/client.ts'
import { endpoints } from '../../../shared/api/endpoints.ts'
import type { Attachment, TaskDetail } from '../../../shared/api/types.ts'
import AttachmentButton from '../../../shared/components/files/AttachmentButton.tsx'
import { errorMessage } from '../../../shared/lib/errors.ts'

/** The files the student already handed in: each downloads, and while the task takes work each can be deleted. */
export default function HandedInFiles({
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
      setError(errorMessage(caught, t('error.network')))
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
