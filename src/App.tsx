import { Navigate, Route, Routes } from 'react-router-dom'
import { CssBaseline } from '@mui/material'
import { ColorModeProvider } from '@shared/theme/ColorModeProvider.tsx'
import '@shared/i18n/index.ts'
import { AuthProvider } from '@shared/auth/AuthProvider.tsx'
import DashboardLayout from '@app/layouts/DashboardLayout.tsx'
import { AttendancePage } from '@features/attendance/index.ts'
import { CoursesPage, CourseDetailPage } from '@features/courses/index.ts'
import { GradesPage } from '@features/grades/index.ts'
import { StartRedirect } from '@features/home/index.ts'
import { LoginPage } from '@features/login/index.ts'
import { NoticesPage } from '@features/notices/index.ts'
import { SchedulePage } from '@features/schedule/index.ts'
import { SettingsPage } from '@features/settings/index.ts'
import Snowfall from '@shared/components/shell/Snowfall.tsx'
import { useDocumentSeo } from '@app/seo/useDocumentSeo.ts'

function App() {
  useDocumentSeo()

  return (
    <ColorModeProvider>
      <CssBaseline />
      <Snowfall />
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<DashboardLayout />}>
            <Route index element={<StartRedirect />} />
            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/:courseId" element={<CourseDetailPage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="grades" element={<GradesPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="notices" element={<NoticesPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </ColorModeProvider>
  )
}

export default App
