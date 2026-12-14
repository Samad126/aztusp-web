import { Alert, Button } from '@mui/material'
import TextFieldsIcon from '@mui/icons-material/TextFields'
import { useTranslation } from 'react-i18next'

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
