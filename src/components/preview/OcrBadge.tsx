import { Box, Chip, CircularProgress } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { OcrState } from './ocrState.ts'

/** The OCR status of one page or picture, in its corner. Hidden once the text is in. */
export default function OcrBadge({ state }: { state: OcrState }) {
  const { t } = useTranslation()
  if (state === 'idle' || state === 'done') return null
  const label = state === 'running' ? t('ocr.running') : state === 'empty' ? t('ocr.empty') : t('ocr.failed')
  return (
    <Box sx={{ position: 'absolute', top: 8, right: 8, zIndex: 2 }}>
      <Chip
        size="small"
        color={state === 'failed' ? 'error' : 'default'}
        icon={state === 'running' ? <CircularProgress size={14} /> : undefined}
        label={label}
        sx={{ bgcolor: state === 'failed' ? undefined : 'background.paper', boxShadow: 1 }}
      />
    </Box>
  )
}
