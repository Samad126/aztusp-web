import { Divider, Switch } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { useSnowfall } from '@shared/components/shell/useSnowfall.ts'
import { isWinter } from '@shared/lib/season.ts'
import SettingRow from './SettingRow.tsx'

/** The snow switch; only shown in winter, when the effect exists. */
export default function SnowfallRow() {
  const { t } = useTranslation()
  const [enabled, setEnabled] = useSnowfall()
  if (!isWinter()) return null

  return (
    <>
      <Divider />
      <SettingRow
        title={t('settings.snow')}
        description={t('settings.snowHint')}
        control={<Switch checked={enabled} onChange={(_, on) => setEnabled(on)} slotProps={{ input: { 'aria-label': t('settings.snow') } }} />}
      />
    </>
  )
}
