import { Alert, Box, Button, LinearProgress, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { DownloadState } from './useMaterialDownload.ts'

/** Progress of a materials download. The size of the zip is only known at its end, so the bar has no percentage. */
export default function DownloadStatus({
  state,
  onCancel,
  onDismiss,
}: {
  state: Exclude<DownloadState, { status: 'idle' }>
  onCancel: () => void
  onDismiss: () => void
}) {
  const { t, i18n } = useTranslation()

  if (state.status === 'running') {
    const size = (state.bytes / 1024 / 1024).toLocaleString(i18n.resolvedLanguage, { maximumFractionDigits: 1 })
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="body2" sx={{ mb: 0.75 }}>
            {state.bytes > 0 ? t('materials.downloading', { size }) : t('materials.preparing')}
          </Typography>
          <LinearProgress />
        </Box>
        <Button size="small" onClick={onCancel}>
          {t('materials.cancel')}
        </Button>
      </Box>
    )
  }

  return (
    <Alert severity={state.status === 'error' ? 'error' : 'success'} onClose={onDismiss}>
      {state.status === 'error' ? state.message : t('materials.downloaded')}
    </Alert>
  )
}
