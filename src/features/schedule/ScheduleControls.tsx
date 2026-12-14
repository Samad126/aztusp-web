import { MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import ViewModuleOutlinedIcon from '@mui/icons-material/ViewModuleOutlined'
import ViewListOutlinedIcon from '@mui/icons-material/ViewListOutlined'
import { useTranslation } from 'react-i18next'
import type { ScheduleView } from '../../shared/api/types.ts'
import { weekLabel } from '../../shared/i18n/index.ts'
import { currentWeek, type WeekFilter } from './lib/timetable/week.ts'

/** The week filter and the grid/list switch above the timetable. */
export default function ScheduleControls({
  weekFilter,
  onWeekFilterChange,
  view,
  onViewChange,
}: {
  weekFilter: WeekFilter
  onWeekFilterChange: (filter: WeekFilter) => void
  view: ScheduleView
  onViewChange: (view: ScheduleView) => void
}) {
  const { t } = useTranslation()

  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', alignItems: 'center', gap: 1.5 }}>
      <TextField
        select
        size="small"
        label={t('schedule.week')}
        value={weekFilter}
        onChange={(event) => onWeekFilterChange(event.target.value as WeekFilter)}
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
          if (value) onViewChange(value)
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
  )
}
