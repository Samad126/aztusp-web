import { useState } from 'react'
import { Alert, Button, Snackbar } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { SchedulePage as ScheduleData } from '../../shared/api/types.ts'

/** Tells the student a changed timetable is ready. It closes on its own or when dismissed; the alert above the timetable stays. */
export default function ScheduleUpdateSnackbar({ update, onApply }: { update: ScheduleData | undefined; onApply: () => void }) {
  const { t } = useTranslation()
  const [dismissed, setDismissed] = useState<ScheduleData | undefined>()

  return (
    <Snackbar
      open={update !== undefined && dismissed !== update}
      autoHideDuration={10000}
      onClose={(_, reason) => {
        if (reason !== 'clickaway') setDismissed(update)
      }}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert
        severity="info"
        variant="filled"
        action={
          <Button color="inherit" size="small" onClick={onApply}>
            {t('schedule.refresh')}
          </Button>
        }
      >
        {t('schedule.updateAvailable')}
      </Alert>
    </Snackbar>
  )
}
