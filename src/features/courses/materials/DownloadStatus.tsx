import { Alert, Box, Button, LinearProgress, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { DownloadState } from './useMaterialDownload.ts'

/** Progress of a materials download, then what it could not include. */
export default function DownloadStatus({
  state,
  onCancel,
  onDismiss,
}: {
  state: Exclude<DownloadState, { status: 'idle' }>
  onCancel: () => void
  onDismiss: () => void
}) {
  const { t } = useTranslation()

  if (state.status === 'running') {
    const { done, total } = state
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: 1 }} aria-live="polite">
          <Typography variant="body2" sx={{ mb: 0.75 }}>
            {done < total ? t('materials.downloading', { current: done + 1, total }) : t('materials.packing')}
          </Typography>
          <LinearProgress variant="determinate" value={(done / total) * 100} />
        </Box>
        <Button size="small" onClick={onCancel}>
          {t('materials.cancel')}
        </Button>
      </Box>
    )
  }

  if (state.status === 'error') {
    return (
      <Alert severity="error" onClose={onDismiss}>
        {state.message}
      </Alert>
    )
  }

  const { saved, empty, failed } = state
  return (
    <Alert severity={failed.length > 0 ? 'warning' : saved > 0 ? 'success' : 'info'} onClose={onDismiss}>
      {saved > 0 ? t('materials.downloaded', { n: saved }) : t('materials.nothingSaved')}
      {empty > 0 && ` ${t('materials.withoutFiles', { n: empty })}`}
      {failed.length > 0 && ` ${t('materials.failed', { names: failed.join(', ') })}`}
    </Alert>
  )
}
