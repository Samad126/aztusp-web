import { Navigate, Route, Routes } from 'react-router-dom'
import { CssBaseline } from '@mui/material'
import { ColorModeProvider } from './shared/theme/ColorModeProvider.tsx'
import './shared/i18n/index.ts'
import { AuthProvider } from './shared/auth/AuthProvider.tsx'
import DashboardLayout from './app/layouts/DashboardLayout.tsx'
import LoginPage from './features/login/LoginPage.tsx'
import StartRedirect from './features/home/StartRedirect.tsx'
import CoursesPage from './features/courses/CoursesPage.tsx'
import CourseDetailPage from './features/courses/CourseDetailPage.tsx'
import SchedulePage from './features/schedule/SchedulePage.tsx'
import GradesPage from './features/grades/GradesPage.tsx'
import AttendancePage from './features/attendance/AttendancePage.tsx'
import NoticesPage from './features/notices/NoticesPage.tsx'
import { useDocumentSeo } from './app/seo/useDocumentSeo.ts'
import SettingsPage from './features/settings/SettingsPage.tsx'

function App() {
  useDocumentSeo()

  return (
    <ColorModeProvider>
      <CssBaseline />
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
