import { useState } from 'react'
import {
  Alert,
  Button,
  CircularProgress,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import ViewModuleOutlinedIcon from '@mui/icons-material/ViewModuleOutlined'
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined'
import { Async, EmptyState, PageHeader } from '../components/PageState.tsx'
import TimetableGrid from '../components/timetable/TimetableGrid.tsx'
import TimetableList from '../components/timetable/TimetableList.tsx'
import { endpoints } from '../api/endpoints.ts'
import { useStoredApi } from '../api/useStoredApi.ts'
import { useTranslation } from 'react-i18next'
import type { SchedulePage as ScheduleData, ScheduleView } from '../api/types.ts'
import { weekLabel } from '../i18n/index.ts'
import { formatDateTime } from '../lib/format.ts'
import { readStorage, writeStorage } from '../lib/storage.ts'
import { buildGrid, buildList, gridFromApi } from '../lib/timetable/model.ts'
import { currentWeek, resolveWeek, type WeekFilter } from '../lib/timetable/week.ts'

const VIEW_KEY = 'userhelper-schedule-view'

// The view the student last chose. Anything but a saved 'list' (including blocked storage) falls back to the grid.
function savedView(): ScheduleView {
  return readStorage(VIEW_KEY) === 'list' ? 'list' : 'grid'
}

function rememberView(view: ScheduleView) {
  writeStorage(VIEW_KEY, view)
}

export default function SchedulePage() {
  const { t, i18n } = useTranslation()
  const [view, setView] = useState<ScheduleView>(savedView)
  // The week filter starts on the week today falls in (Baku time, counted from 15 September).
  const [weekFilter, setWeekFilter] = useState<WeekFilter>('current')
  const week = resolveWeek(weekFilter)
  // The API fills `grids` for `view=grid` and `sections` for `view=list`. The university's own timetable is in `sections`
  // in both, so when `grids` is empty the sections are shown in the chosen view.
  // Opens on the copy saved in this browser; a changed timetable from the background check waits for the student.
  const schedule = useStoredApi<ScheduleData>(`${endpoints.schedule}?view=${view}`, 'schedule')
  // The snackbar closes on its own or when dismissed; the alert above the timetable stays until the update is applied.
  const [dismissed, setDismissed] = useState<ScheduleData | undefined>()
  const grids = schedule.data?.grids ?? []
  const semesters = schedule.data?.sections.semesters ?? []

  return (
    <>
      <PageHeader
        title={t('schedule.title')}
        description={t('schedule.description')}
        actions={
          <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
            <TextField
              select
              size="small"
              label={t('schedule.week')}
              value={weekFilter}
              onChange={(event) => setWeekFilter(event.target.value as WeekFilter)}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="current">{t('schedule.weekCurrent', { week: weekLabel(currentWeek()) })}</MenuItem>
              <MenuItem value="all">{t('schedule.weekAll')}</MenuItem>
              <MenuItem value="upper">{weekLabel('upper')}</MenuItem>
              <MenuItem value="lower">{weekLabel('lower')}</MenuItem>
            </TextField>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={view}
              aria-label={t('schedule.view')}
              onChange={(_, value: ScheduleView | null) => {
                if (!value) return
                setView(value)
                rememberView(value)
              }}
            >
              <ToggleButton value="grid" sx={{ px: 2, textTransform: 'none' }}>
                <ViewModuleOutlinedIcon fontSize="small" sx={{ mr: 0.75 }} />
                {t('schedule.viewGrid')}
              </ToggleButton>
              <ToggleButton value="list" sx={{ px: 2, textTransform: 'none' }}>
                <ViewListOutlinedIcon fontSize="small" sx={{ mr: 0.75 }} />
                {t('schedule.viewList')}
              </ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        }
      />
      {schedule.data !== undefined && (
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
      )}
      <Snackbar
        open={schedule.update !== undefined && dismissed !== schedule.update}
        autoHideDuration={10000}
        onClose={(_, reason) => {
          if (reason !== 'clickaway') setDismissed(schedule.update)
        }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="info"
          variant="filled"
          action={
            <Button color="inherit" size="small" onClick={schedule.applyUpdate}>
              {t('schedule.refresh')}
            </Button>
          }
        >
          {t('schedule.updateAvailable')}
        </Alert>
      </Snackbar>
      <Async loading={schedule.loading} error={schedule.data === undefined ? schedule.error : undefined} onRetry={schedule.reload} rows={6}>
        {grids.length === 0 && semesters.length === 0 ? (
          <EmptyState title={t('schedule.empty')}>{t('schedule.emptyHint')}</EmptyState>
        ) : (
          <Stack spacing={3}>
            {grids.map((block, index) => (
              <TimetableGrid key={`grid-${index}`} title={block.title} grid={gridFromApi(block)} week={week} />
            ))}
            {semesters.map((semester, index) => {
              const title = semester.title ?? t('schedule.semester', { n: index + 1 })
              if (semester.rows.length === 0) {
                return (
                  <EmptyState key={`semester-${index}`} title={title}>
                    {t('schedule.noLessons')}
                  </EmptyState>
                )
              }
              return view === 'grid' ? (
                <TimetableGrid key={`semester-${index}`} title={title} grid={buildGrid(buildList(semester.rows))} week={week} />
              ) : (
                <TimetableList key={`semester-${index}`} title={title} rows={semester.rows} week={week} />
              )
            })}
          </Stack>
        )}
      </Async>
    </>
  )
}
