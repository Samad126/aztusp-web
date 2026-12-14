import { useState, type FormEvent } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Alert, Box, Button, CircularProgress, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material'
import AuthLayout from './AuthLayout.tsx'
import PasswordField from './PasswordField.tsx'
import { useAuth } from '../../shared/auth/AuthContext.ts'
import { session } from '../../shared/api/session.ts'
import { DEMO_USERNAME } from '../../shared/demo/student.ts'
import { useTranslation } from 'react-i18next'
import { errorMessage } from '../../shared/lib/errors.ts'

type Mode = 'live' | 'demo'

export default function LoginPage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { username: signedIn, login, startDemo } = useAuth()
  const { t } = useTranslation()
  const [mode, setMode] = useState<Mode>('live')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Sent here because the sign-in ended (expired or refused), not by signing out: say so once.
  const [ended] = useState(() => session.takeEndedNotice())
  const demo = mode === 'demo'

  // A visitor sent here by DashboardLayout (for example after a 401) returns to the page they were on.
  const from: unknown = state?.from
  const returnTo = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'

  if (signedIn) return <Navigate to={returnTo} replace />

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (demo) {
      startDemo()
      navigate(returnTo, { replace: true })
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      await login(username.trim(), password)
      navigate(returnTo, { replace: true })
    } catch (caught) {
      setError(errorMessage(caught, t('error.signIn')))
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout
      title={t('login.title')}
      subtitle={demo ? t('login.subtitleDemo') : t('login.subtitle')}
      footer={demo ? t('login.demoFooter') : t('login.footer')}
    >
      <Box component="form" onSubmit={handleSubmit}>
        <Stack spacing={2.5}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={mode}
            aria-label={t('login.mode')}
            onChange={(_, value: Mode | null) => {
              if (!value) return
              setMode(value)
              setError(null)
              // A password typed in live mode is not left in the locked demo field.
              if (value === 'demo') setPassword('')
            }}
          >
            <ToggleButton value="live" sx={{ textTransform: 'none' }}>
              {t('login.modeLive')}
            </ToggleButton>
            <ToggleButton value="demo" sx={{ textTransform: 'none' }}>
              {t('login.modeDemo')}
            </ToggleButton>
          </ToggleButtonGroup>

          {error ? <Alert severity="error">{error}</Alert> : ended && <Alert severity="info">{t('login.sessionEnded')}</Alert>}
          <TextField
            name="username"
            label={t('login.username')}
            // Demo mode shows the sample name, read-only, so nothing has to be typed in.
            value={demo ? DEMO_USERNAME : username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="M0000000000"
            autoComplete="username"
            required={!demo}
            fullWidth
            autoFocus={!demo}
            disabled={demo || submitting}
          />
          <PasswordField
            name="password"
            label={t('login.password')}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required={!demo}
            disabled={demo || submitting}
          />
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={submitting}
            startIcon={submitting ? <CircularProgress size={18} color="inherit" /> : undefined}
          >
            {demo ? t('login.demoSubmit') : submitting ? t('login.submitting') : t('login.submit')}
          </Button>
        </Stack>
      </Box>
    </AuthLayout>
  )
}
