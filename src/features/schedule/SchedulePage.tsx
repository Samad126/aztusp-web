import { useState } from 'react'
import { Stack } from '@mui/material'
import Async from '../../shared/components/state/Async.tsx'
import EmptyState from '../../shared/components/state/EmptyState.tsx'
import PageHeader from '../../shared/components/shell/PageHeader.tsx'
import ScheduleControls from './ScheduleControls.tsx'
import ScheduleStatus from './ScheduleStatus.tsx'
import ScheduleUpdateSnackbar from './ScheduleUpdateSnackbar.tsx'
import TimetableGrid from './timetable/TimetableGrid.tsx'
import TimetableList from './timetable/TimetableList.tsx'
import { endpoints } from '../../shared/api/endpoints.ts'
import { useStoredApi } from '../../shared/api/useStoredApi.ts'
import { useTranslation } from 'react-i18next'
import type { SchedulePage as ScheduleData, ScheduleView } from '../../shared/api/types.ts'
import { readStorage, writeStorage } from '../../shared/lib/storage.ts'
import { buildGrid, buildList } from './lib/timetable/model.ts'
import { resolveWeek, type WeekFilter } from './lib/timetable/week.ts'

const VIEW_KEY = 'userhelper-schedule-view'

// The view the student last chose. Anything but a saved 'list' (including blocked storage) falls back to the grid.
function savedView(): ScheduleView {
  return readStorage(VIEW_KEY) === 'list' ? 'list' : 'grid'
}

function rememberView(view: ScheduleView) {
  writeStorage(VIEW_KEY, view)
}

export default function SchedulePage() {
  const { t } = useTranslation()
  const [view, setView] = useState<ScheduleView>(savedView)
  // The week filter starts on the week today falls in (Baku time, counted from 15 September).
  const [weekFilter, setWeekFilter] = useState<WeekFilter>('current')
  const week = resolveWeek(weekFilter)
  // One response serves both views: the rows are laid out as a list or a grid here, so switching view makes no request.
  // Opens on the copy saved in this browser; a changed timetable from the background check waits for the student.
  const schedule = useStoredApi<ScheduleData>(endpoints.schedule, 'schedule')
  const semesters = schedule.data?.sections.semesters ?? []

  return (
    <>
      <PageHeader
        title={t('schedule.title')}
        description={t('schedule.description')}
        actions={
          <ScheduleControls
            weekFilter={weekFilter}
            onWeekFilterChange={setWeekFilter}
            view={view}
            onViewChange={(next) => {
              setView(next)
              rememberView(next)
            }}
          />
        }
      />
      <ScheduleStatus schedule={schedule} />
      <ScheduleUpdateSnackbar update={schedule.update} onApply={schedule.applyUpdate} />
      <Async loading={schedule.loading} error={schedule.data === undefined ? schedule.error : undefined} onRetry={schedule.reload} rows={6}>
        {semesters.length === 0 ? (
          <EmptyState title={t('schedule.empty')}>{t('schedule.emptyHint')}</EmptyState>
        ) : (
          <Stack spacing={3}>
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
