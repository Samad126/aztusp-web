import { useState } from 'react'
import Async from '@shared/components/state/Async.tsx'
import EmptyState from '@shared/components/state/EmptyState.tsx'
import TaskDialog from './task/TaskDialog.tsx'
import RecordsTable from './RecordsTable.tsx'
import { endpoints } from '@shared/api/endpoints.ts'
import { useApi } from '@shared/api/useApi.ts'
import { useTranslation } from 'react-i18next'
import type { CourseItems, CourseTab } from '@shared/api/types.ts'

export default function ItemsTab({ courseId, tab, emptyTitle }: { courseId: string; tab: Exclude<CourseTab, 'materials'>; emptyTitle: string }) {
  const { t } = useTranslation()
  const items = useApi<CourseItems>(endpoints.courseTab(courseId, tab))
  // A task opens its files and text. Notices and the forum show their rows only.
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
            onRowClick={opensTask ? (row) => setTaskId(row.id || null) : undefined}
          />
        )}
      </Async>
      {opensTask && <TaskDialog courseId={courseId} taskId={taskId} onClose={() => setTaskId(null)} />}
    </>
  )
}
