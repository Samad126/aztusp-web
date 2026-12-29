import type { Attachment, CourseItems, MaterialDetail } from '@shared/api/types.ts'
import { ATTACHMENT_PATH } from './notices.ts'

/** What opens from each demo material. The first of a course has two files, the others one. */
export function materialDetails({ items }: CourseItems): MaterialDetail[] {
  return items.map((row, index) => ({
    id: row.id,
    subject: row.title,
    author: row.author,
    date: row.date,
    views: '12',
    body: '',
    attachments: (index === 0 ? ['part 1', 'part 2'] : ['demo']).map<Attachment>((part, number) => {
      const fileNo = String(number + 1)
      return { name: `${row.title} (${part}).txt`, url: '', file_no: fileNo, download: `${ATTACHMENT_PATH}${row.id}-${fileNo}` }
    }),
  }))
}
