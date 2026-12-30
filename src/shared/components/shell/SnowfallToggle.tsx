import { IconButton, Tooltip } from '@mui/material'
import AcUnitIcon from '@mui/icons-material/AcUnit'
import { useTranslation } from 'react-i18next'
import { isWinter } from '@shared/lib/season.ts'
import { useSnowfall } from './useSnowfall.ts'
import SnowflakeOffIcon from './SnowflakeOffIcon.tsx'

/** The snow switch in the header; only shown in winter, when the effect exists. */
export default function SnowfallToggle() {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useSnowfall()
  if (!isWinter()) return null

  return (
    <Tooltip title={t('settings.snow')}>
      <IconButton
        aria-label={t('settings.snow')}
        aria-pressed={enabled}
        color={enabled ? 'primary' : 'default'}
        // Evens out the visible gaps in the header. The theme switch has wide built-in padding, and its knob sticks out
        // to the left in light mode and to the right in dark mode.
        sx={{ mr: (theme) => (theme.palette.mode === 'dark' ? '-13px' : '-6px') }}
        onClick={() => setEnabled(!enabled)}
      >
        {enabled ? <AcUnitIcon /> : <SnowflakeOffIcon />}
      </IconButton>
    </Tooltip>
  )
}
