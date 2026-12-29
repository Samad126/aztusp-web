import { endpoints } from '@shared/api/endpoints.ts'
import type { CourseTab } from '@shared/api/types.ts'
import i18n from '@shared/i18n/index.ts'
import { demoCourses } from './courses.ts'
import { materialDetails } from './materials.ts'
import { ATTACHMENT_PATH, attachmentText, noticeDetails, noticesPage } from './notices.ts'
import { scheduleFor } from './schedule.ts'
import { grades, preferences, profile, scores, subscription, telegram } from './student.ts'

const COURSE_TABS: CourseTab[] = ['notices', 'board', 'materials', 'tasks']

// Every GET the app makes, with the sample response for it.
const responses = new Map<string, unknown>([
  [endpoints.profile, profile],
  [endpoints.scores, scores],
  [endpoints.grades, grades],
  [endpoints.notices, noticesPage],
  [endpoints.notifications, subscription],
  [endpoints.preferences, preferences],
  [endpoints.telegram, telegram],
  [endpoints.courses, demoCourses.map((demo) => demo.course)],
  [endpoints.schedule, scheduleFor()],
  [endpoints.attendance, { courses: demoCourses.map((demo) => ({ course: demo.course, attendance: demo.attendance, error: null })) }],
])
for (const detail of noticeDetails) responses.set(endpoints.notice(detail.id), detail)
for (const demo of demoCourses) {
  const id = demo.course.lec_open_idx
  responses.set(endpoints.coursePlan(id), demo.plan)
  for (const tab of COURSE_TABS) responses.set(endpoints.courseTab(id, tab), demo.items[tab])
  for (const material of materialDetails(demo.items.materials)) responses.set(endpoints.material(material.id), material)
  for (const task of demo.taskDetails) responses.set(endpoints.task(id, task.id), task)
  responses.set(endpoints.courseScores(id), demo.scores)
  responses.set(endpoints.courseAttendance(id), demo.attendance)
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * Answers a request made in demo mode from the sample data. It never calls fetch, so a demo session cannot
 * reach the API, and every write is refused so nothing changes on the university side.
 */
export function demoResponse(method: string, path: string): Response {
  if (method.toUpperCase() !== 'GET') return json({ detail: i18n.t('demo.readOnly') }, 403)
  if (path.startsWith(ATTACHMENT_PATH)) {
    return new Response(attachmentText, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
  }
  // The demo has no zip to build: one sample text file stands in for it.
  if (path.includes('/materials/archive')) {
    const headers = { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Disposition': 'attachment; filename="materials-demo.txt"' }
    return new Response(attachmentText, { headers })
  }
  const body = responses.get(path)
  // Anything without sample data, such as a profile photo, looks the same as it does for a student without one.
  return body === undefined ? json({ detail: 'Not part of the demo data.' }, 404) : json(body)
}
