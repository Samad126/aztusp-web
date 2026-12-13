import { Alert, Box, Button, Chip, CircularProgress } from '@mui/material'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import { useTranslation } from 'react-i18next'

export type OcrState = 'idle' | 'running' | 'done' | 'empty' | 'failed'

/** Says a file's text can't be selected yet and offers to recognise it. */
export default function OcrBar({ message, started, onStart }: { message: string; started: boolean; onStart: () => void }) {
  const { t } = useTranslation()
  return (
    <Alert
      severity="info"
      variant="outlined"
      icon={<TextFieldsIcon />}
      sx={{ alignSelf: 'stretch', alignItems: 'center' }}
      action={
        !started && (
          <Button color="inherit" size="small" onClick={onStart} sx={{ whiteSpace: 'nowrap' }}>
            {t('ocr.start')}
          </Button>
        )
      }
    >
      {message}
    </Alert>
  )
}

/** The OCR status of one page or picture, in its corner. Hidden once the text is in. */
export function OcrBadge({ state }: { state: OcrState }) {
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
