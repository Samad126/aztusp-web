import { useEffect } from 'react'
import * as Sentry from '@sentry/react'
import { Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AppBar, Box, Drawer, IconButton, Toolbar, Typography } from '@mui/material'
import MenuIcon from '@mui/icons-material/Menu'
import AccountMenu from '@shared/components/shell/AccountMenu.tsx'
import CrashFallback from '@shared/components/shell/CrashFallback.tsx'
import DemoBanner from '@shared/components/shell/DemoBanner.tsx'
import Sidebar from '@shared/components/shell/Sidebar.tsx'
import SnowfallToggle from '@shared/components/shell/SnowfallToggle.tsx'
import ThemeToggle from '@shared/components/shell/ThemeToggle.tsx'
import { markStartPageHandled } from '@features/home/index.ts'
import { findNavItem } from '@shared/navigation.ts'
import { useAuth } from '@shared/auth/AuthContext.ts'
import { useTranslation } from 'react-i18next'
import { DRAWER_WIDTH, HEADER_HEIGHT, MOBILE_DRAWER_WIDTH } from '@shared/theme/layout.ts'

const drawerPaperSx = {
  '& .MuiDrawer-paper': {
    width: { xs: MOBILE_DRAWER_WIDTH, md: DRAWER_WIDTH },
    maxWidth: '100vw',
    boxSizing: 'border-box',
  },
}

export default function DashboardLayout() {
  const navigate = useNavigate()
  const { pathname, search, hash, state } = useLocation()
  const { username, demo } = useAuth()
  const { t } = useTranslation()
  const currentPage = findNavItem(pathname)

  // Opening the app on any page but Home (e.g. a reload on Attendance) makes that the start page for this session.
  useEffect(() => {
    if (username && pathname !== '/') markStartPageHandled(username)
  }, [username, pathname])

  // The open mobile drawer is marked on its own history entry, so the system back button closes it
  // instead of leaving the page. Closing it from the UI steps back over that entry again.
  const mobileOpen = Boolean(state?.drawer)
  const openDrawer = () => navigate({ pathname, search, hash }, { state: { drawer: true } })
  const closeDrawer = () => {
    if (mobileOpen) navigate(-1)
  }

  // Keeps the page so sign-in can bring the visitor back to it (see LoginPage).
  if (!username) return <Navigate to="/login" replace state={{ from: pathname + search + hash }} />

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <Box sx={{ width: { md: DRAWER_WIDTH }, flexShrink: { md: 0 } }}>
        {/* Off-canvas drawer on small screens */}
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={closeDrawer}
          sx={{ display: { xs: 'block', md: 'none' }, ...drawerPaperSx }}
        >
          <Sidebar inDrawer />
        </Drawer>

        {/* Fixed sidebar on desktop */}
        <Drawer variant="permanent" sx={{ display: { xs: 'none', md: 'block' }, ...drawerPaperSx }}>
          <Sidebar />
        </Drawer>
      </Box>

      <Box sx={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          sx={{ bgcolor: 'background.default' }}
        >
          <Toolbar sx={{ minHeight: HEADER_HEIGHT, gap: 2, px: { xs: 2, md: 3 } }}>
            <IconButton
              edge="start"
              aria-label={t('nav.open')}
              onClick={openDrawer}
              sx={{ display: { md: 'none' } }}
            >
              <MenuIcon />
            </IconButton>

            <Typography variant="h6" noWrap sx={{ flexGrow: 1, fontWeight: 700 }}>
              {currentPage && t(currentPage.labelKey)}
            </Typography>

            <SnowfallToggle />
            <ThemeToggle />
            <AccountMenu />
          </Toolbar>
        </AppBar>

        <Box component="main" sx={{ flexGrow: 1, p: { xs: 2, md: 3 } }}>
          {demo && <DemoBanner />}
          {/* A page that crashes shows its error here and leaves the menu working; moving to another page starts fresh. */}
          <Sentry.ErrorBoundary key={pathname} fallback={<CrashFallback />}>
            <Outlet />
          </Sentry.ErrorBoundary>
        </Box>
      </Box>
    </Box>
  )
}
