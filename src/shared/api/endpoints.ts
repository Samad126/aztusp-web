import type { CourseTab } from './types.ts'

const V1 = '/api/v1'

export const endpoints = {
  login: `${V1}/auth/login`,
  refresh: `${V1}/auth/refresh`,
  logout: `${V1}/auth/logout`,
  profile: `${V1}/me/profile`,
  preferences: `${V1}/me/preferences`,
  notifications: `${V1}/me/notifications`,
  telegram: `${V1}/me/telegram`,
  telegramLink: `${V1}/me/telegram/link`,
  photo: `${V1}/me/photo`,
  scores: `${V1}/me/scores`,
  grades: `${V1}/me/grades`,
  schedule: `${V1}/me/schedule`,
  notices: `${V1}/me/notices`,
  notice: (id: string) => `${V1}/me/notices/${encodeURIComponent(id)}`,
  courses: `${V1}/courses`,
  coursePlan: (id: string) => `${V1}/courses/${encodeURIComponent(id)}/plan`,
  courseTab: (id: string, tab: CourseTab) => `${V1}/courses/${encodeURIComponent(id)}/${tab}`,
  // No ids means every material of the course.
  materialsArchive: (courseId: string, ids: string[] = []) => {
    const query = ids.map((id) => `id=${encodeURIComponent(id)}`).join('&')
    return `${V1}/courses/${encodeURIComponent(courseId)}/materials/archive${query && `?${query}`}`
  },
  material: (id: string) => `${V1}/courses/materials/${encodeURIComponent(id)}`,
  task: (courseId: string, taskId: string) =>
    `${V1}/courses/${encodeURIComponent(courseId)}/tasks/${encodeURIComponent(taskId)}`,
  taskSubmission: (courseId: string, taskId: string) =>
    `${V1}/courses/${encodeURIComponent(courseId)}/tasks/${encodeURIComponent(taskId)}/submission`,
  taskSubmissionFile: (courseId: string, taskId: string, fileNo: string) =>
    `${V1}/courses/${encodeURIComponent(courseId)}/tasks/${encodeURIComponent(taskId)}/submission/files/${encodeURIComponent(fileNo)}`,
  courseScores: (id: string) => `${V1}/courses/${encodeURIComponent(id)}/scores`,
  attendance: `${V1}/me/attendance`,
  courseAttendance: (id: string) => `${V1}/courses/${encodeURIComponent(id)}/attendance`,
}
