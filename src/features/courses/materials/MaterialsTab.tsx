import { useState } from 'react'
import { Button } from '@mui/material'
import DownloadIcon from '@mui/icons-material/Download'
import { useTranslation } from 'react-i18next'
import Async from '@shared/components/state/Async.tsx'
import EmptyState from '@shared/components/state/EmptyState.tsx'
import { endpoints } from '@shared/api/endpoints.ts'
import { useApi } from '@shared/api/useApi.ts'
import type { CourseItems } from '@shared/api/types.ts'
import RecordsTable from '../RecordsTable.tsx'
import MaterialDialog from './MaterialDialog.tsx'
import DownloadStatus from './DownloadStatus.tsx'
import { selectionColumn } from './selectionColumn.tsx'
import { useMaterialDownload } from './useMaterialDownload.ts'

/** A course's materials: each opens its files and text, and their files can be downloaded together. */
export default function MaterialsTab({ courseId }: { courseId: string }) {
  const { t } = useTranslation()
  const items = useApi<CourseItems>(endpoints.courseTab(courseId, 'materials'))
  const [materialId, setMaterialId] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(() => new Set())
  const download = useMaterialDownload()

  const rows = items.data?.items ?? []
  const titleOf = (row: Record<string, string>) => row.subject || row.title || row.id
  const ids = rows.flatMap((row) => (row.id ? [row.id] : []))
  const chosen = ids.filter((id) => selected.has(id))
  const busy = download.state.status === 'running'
  // The API names the zip after the course; this is for an answer without a name.
  const downloadZip = (only?: string[]) => download.start(endpoints.materialsArchive(courseId, only), 'materials.zip')

  return (
    <>
      <Async loading={items.loading} error={items.error} onRetry={items.reload} rows={5}>
        {items.data?.items.length === 0 ? (
          <EmptyState title={t('course.noMaterials')}>{t('course.emptyHint')}</EmptyState>
        ) : (
          <RecordsTable
            rows={rows}
            searchable
            onRowClick={(row) => setMaterialId(row.id || null)}
            leadingColumn={selectionColumn({
              selected,
              onChange: setSelected,
              allLabel: t('materials.selectAll'),
              rowLabel: (row) => t('materials.select', { name: titleOf(row) }),
            })}
            actions={
              <>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<DownloadIcon />}
                  disabled={busy || chosen.length === 0}
                  onClick={() => downloadZip(chosen)}
                >
                  {t('materials.downloadSelected', { n: chosen.length })}
                </Button>
                <Button
                  variant="outlined"
                  size="small"
                  startIcon={<DownloadIcon />}
                  disabled={busy || ids.length === 0}
                  onClick={() => downloadZip()}
                >
                  {t('materials.downloadAll')}
                </Button>
              </>
            }
            summary={
              download.state.status !== 'idle' && (
                <DownloadStatus state={download.state} onCancel={download.cancel} onDismiss={download.dismiss} />
              )
            }
          />
        )}
      </Async>
      <MaterialDialog materialId={materialId} onClose={() => setMaterialId(null)} />
    </>
  )
}
