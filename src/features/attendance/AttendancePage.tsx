import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box } from '@mui/material'
import AbsenceInput from '@shared/components/inputs/AbsenceInput.tsx'
import Async from '@shared/components/state/Async.tsx'
import PageHeader from '@shared/components/shell/PageHeader.tsx'
import DataTable from '@shared/components/table/DataTable.tsx'
import { endpoints } from '@shared/api/endpoints.ts'
import { useApi } from '@shared/api/useApi.ts'
import type { AttendanceOverview, ProfilePage } from '@shared/api/types.ts'
import { useTranslation } from 'react-i18next'
import { parseLessons } from '@shared/lib/attendance.ts'
import { attendanceColumns } from './columns.tsx'
import type { Row } from './rows.ts'

export default function AttendancePage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const overview = useApi<AttendanceOverview>(endpoints.attendance)
  const profile = useApi<ProfilePage>(endpoints.profile)
  const studentId = profile.data?.pairs.info.student_id
  const [absence, setAbsence] = useState('')
  const lessons = parseLessons(absence)

  // One request for every course: the server reads the dashboard once and answers with each course's journal.
  const rows = useMemo<Row[]>(
    () =>
      (overview.data?.courses ?? []).map(({ course, attendance, error }): Row =>
        attendance ? { course, state: 'ready', attendance } : { course, state: 'error', error: error ? t('attendance.unreadable') : '' },
      ),
    [overview.data, t],
  )

  const columns = useMemo(() => attendanceColumns(t, studentId, lessons), [t, studentId, lessons])

  return (
    <>
      <PageHeader
        title={t('attendance.title')}
        description={t('attendance.description')}
      />
      <Box sx={{ mb: 2 }}>
        <AbsenceInput value={absence} onChange={setAbsence} helperText={t('absence.overviewHint')} />
      </Box>
      <Async
        loading={overview.loading}
        error={overview.error}
        onRetry={overview.reload}
        rows={5}
      >
        <DataTable
          columns={columns}
          rows={rows}
          getRowKey={(row) => row.course.lec_open_idx}
          paginate={false}
          searchable={rows.length > 8}
          onRowClick={(row) => navigate(`/courses/${encodeURIComponent(row.course.lec_open_idx)}?tab=attendance`)}
          emptyMessage={t('attendance.noCourses')}
          minWidth={820}
        />
      </Async>
    </>
  )
}
