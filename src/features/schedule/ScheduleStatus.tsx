import { Alert, Button, CircularProgress, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { useStoredApi } from '../../shared/api/useStoredApi.ts'
import type { SchedulePage as ScheduleData } from '../../shared/api/types.ts'
import { formatDateTime } from '../../shared/lib/format.ts'

/** What the saved copy of the timetable is doing: an update waiting, a failed check, a check running, or when it was saved. */
export default function ScheduleStatus({ schedule }: { schedule: ReturnType<typeof useStoredApi<ScheduleData>> }) {
  const { t, i18n } = useTranslation()

  if (schedule.data === undefined) return null

  return (
    <Stack spacing={1.5} sx={{ mb: 2 }}>
      {schedule.update !== undefined && (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={schedule.applyUpdate}>
              {t('schedule.refresh')}
            </Button>
          }
        >
          {t('schedule.updateAvailable')}
        </Alert>
      )}
      {schedule.error && (
        <Alert
          severity="warning"
          action={
            <Button color="inherit" size="small" onClick={schedule.reload}>
              {t('common.retry')}
            </Button>
          }
        >
          {t('schedule.checkFailed')}
        </Alert>
      )}
      {schedule.checking ? (
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', color: 'text.secondary' }}>
          <CircularProgress size={14} color="inherit" />
          <Typography variant="caption">{t('schedule.checking')}</Typography>
        </Stack>
      ) : (
        schedule.savedAt !== undefined &&
        !schedule.error && (
          <Typography variant="caption" color="text.secondary">
            {t('schedule.savedAt', { time: formatDateTime(schedule.savedAt, i18n.language) })}
          </Typography>
        )
      )}
    </Stack>
  )
}
