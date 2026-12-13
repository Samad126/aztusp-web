import { useEffect, useState } from 'react'
import { Alert, Box, CircularProgress, Stack, Tab, Tabs } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { Sheet } from '../../lib/officeFiles.ts'
import CellTable from './CellTable.tsx'

/** An Excel workbook's cell values, one tab per sheet. Formulas show their last saved result. */
export default function SheetPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const [sheets, setSheets] = useState<Sheet[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [tab, setTab] = useState(0)

  useEffect(() => {
    let cancelled = false
    import('../../lib/officeFiles.ts')
      .then(({ readSheets }) => readSheets(blob))
      .then((read) => !cancelled && setSheets(read))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
    }
  }, [blob])

  if (failed) return <Alert severity="warning">{t('preview.failed')}</Alert>
  if (!sheets) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress />
      </Box>
    )
  }
  const sheet = sheets[Math.min(tab, sheets.length - 1)]
  if (!sheet) return <Alert severity="info">{t('preview.empty')}</Alert>

  return (
    <Stack spacing={1.5}>
      {sheets.length > 1 && (
        <Tabs value={Math.min(tab, sheets.length - 1)} onChange={(_, value: number) => setTab(value)} variant="scrollable" allowScrollButtonsMobile>
          {sheets.map((item, index) => (
            <Tab key={index} label={item.name} />
          ))}
        </Tabs>
      )}
      {sheet.truncated && <Alert severity="info">{t('preview.sheetTruncated')}</Alert>}
      {sheet.rows.length ? <CellTable rows={sheet.rows} rowNumbers /> : <Alert severity="info">{t('preview.empty')}</Alert>}
    </Stack>
  )
}
