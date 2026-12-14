import { useState } from 'react'
import Async from '../../shared/components/state/Async.tsx'
import EmptyState from '../../shared/components/state/EmptyState.tsx'
import MaterialDialog from './MaterialDialog.tsx'
import TaskDialog from './task/TaskDialog.tsx'
import RecordsTable from '../../shared/components/table/RecordsTable.tsx'
import { endpoints } from '../../shared/api/endpoints.ts'
import { useApi } from '../../shared/api/useApi.ts'
import { useTranslation } from 'react-i18next'
import type { CourseItems, CourseTab } from '../../shared/api/types.ts'

export default function ItemsTab({ courseId, tab, emptyTitle }: { courseId: string; tab: CourseTab; emptyTitle: string }) {
  const { t } = useTranslation()
  const items = useApi<CourseItems>(endpoints.courseTab(courseId, tab))
  // A material or task opens its files and text. The other tabs show their rows only.
  const [materialId, setMaterialId] = useState<string | null>(null)
  const opensMaterial = tab === 'materials'
  const [taskId, setTaskId] = useState<string | null>(null)
  const opensTask = tab === 'tasks'

  return (
    <>
      <Async loading={items.loading} error={items.error} onRetry={items.reload} rows={5}>
        {items.data?.items.length === 0 ? (
          <EmptyState title={emptyTitle}>{t('course.emptyHint')}</EmptyState>
        ) : (
          <RecordsTable
            rows={items.data?.items ?? []}
            searchable
            onRowClick={
              opensMaterial
                ? (row) => setMaterialId(row.id || null)
                : opensTask
                  ? (row) => setTaskId(row.id || null)
                  : undefined
            }
          />
        )}
      </Async>
      {opensTask && <TaskDialog courseId={courseId} taskId={taskId} onClose={() => setTaskId(null)} />}
      {opensMaterial && <MaterialDialog materialId={materialId} onClose={() => setMaterialId(null)} />}
    </>
  )
}
