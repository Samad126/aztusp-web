import { Box, Button, CircularProgress, Divider, Paper, Stack, ToggleButton, ToggleButtonGroup } from '@mui/material'
import LogoutIcon from '@mui/icons-material/Logout'
import ThemeToggle from '@shared/components/shell/ThemeToggle.tsx'
import PreferenceRows from './PreferenceRows.tsx'
import InstallAppRow from './InstallAppRow.tsx'
import ProfilePhoto from './ProfilePhoto.tsx'
import SnowfallRow from './SnowfallRow.tsx'
import SettingRow from './SettingRow.tsx'
import Subscriptions from './Subscriptions.tsx'
import { useAuth } from '@shared/auth/AuthContext.ts'
import { useSignOut } from '@shared/auth/useSignOut.ts'
import { useTranslation } from 'react-i18next'
import { languages } from '@shared/i18n/languages.ts'

export default function SettingsPage() {
  const { username } = useAuth()
  const { t, i18n } = useTranslation()
  const { signingOut, signOut } = useSignOut()

  return (
    <Stack spacing={3}>
      <Paper elevation={0} sx={{ maxWidth: 720, px: 3, py: 1, border: 1, borderColor: 'divider' }}>
        <SettingRow
          title={t('settings.account')}
          description={t('settings.signedIn', { name: username ?? '' })}
          control={
            <Button
              variant="outlined"
              color="error"
              disabled={signingOut}
              onClick={signOut}
              startIcon={signingOut ? <CircularProgress size={16} color="inherit" /> : <LogoutIcon />}
            >
              {t('settings.signOut')}
            </Button>
          }
        />
        <Divider />
        <SettingRow
          title={t('settings.dark')}
          description={t('settings.darkHint')}
          // The switch has built-in padding; on phones the negative margin lines its track up with the text.
          control={
            <Box sx={{ ml: { xs: -1.5, sm: 0 } }}>
              <ThemeToggle />
            </Box>
          }
        />
        <Divider />
        <SettingRow
          title={t('settings.language')}
          description={t('settings.languageHint')}
          control={
            <ToggleButtonGroup
              exclusive
              size="small"
              value={i18n.resolvedLanguage}
              aria-label={t('settings.language')}
              onChange={(_, value: string | null) => {
                if (value) void i18n.changeLanguage(value)
              }}
            >
              {languages.map((item) => (
                <ToggleButton key={item.code} value={item.code} sx={{ px: 2, textTransform: 'none' }}>
                  {item.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          }
        />
        <SnowfallRow />
        <PreferenceRows />
        <InstallAppRow />
      </Paper>
      <ProfilePhoto />
      <Subscriptions />
    </Stack>
  )
}
