import { Navigate, Route, Routes } from 'react-router-dom'
import { CssBaseline } from '@mui/material'
import { ColorModeProvider } from './theme/ColorModeProvider.tsx'
import './i18n/index.ts'
import { AuthProvider } from './auth/AuthProvider.tsx'
import DashboardLayout from './layouts/DashboardLayout.tsx'
import LoginPage from './pages/login/LoginPage.tsx'
import StartRedirect from './pages/home/StartRedirect.tsx'
import CoursesPage from './pages/course/CoursesPage.tsx'
import CourseDetailPage from './pages/course/CourseDetailPage.tsx'
import SchedulePage from './pages/schedule/SchedulePage.tsx'
import GradesPage from './pages/grades/GradesPage.tsx'
import AttendancePage from './pages/attendance/AttendancePage.tsx'
import NoticesPage from './pages/notices/NoticesPage.tsx'
import { useDocumentSeo } from './seo/useDocumentSeo.ts'
import SettingsPage from './pages/settings/SettingsPage.tsx'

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
