import { Alert, Box, Button } from '@mui/material'
import RefreshIcon from '@mui/icons-material/Refresh'
import i18n from '@shared/i18n/index.ts'

/** Shown when rendering crashes. It sits outside the app's providers, so it uses i18n directly. */
export default function CrashFallback() {
  return (
    <Box sx={{ p: 3, maxWidth: 560, mx: 'auto' }}>
      <Alert
        severity="error"
        variant="outlined"
        action={
          <Button color="inherit" size="small" startIcon={<RefreshIcon />} onClick={() => window.location.reload()}>
            {i18n.t('error.reload')}
          </Button>
        }
      >
        {i18n.t('error.crash')}
      </Alert>
    </Box>
  )
}
