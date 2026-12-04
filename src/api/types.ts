// Response shapes of the AZTUSP backend (https://aztuapi.alakbaroff.com/openapi.json).

export interface Section<Row = Record<string, string>> {
  title: string | null
  rows: Row[]
}

export interface Envelope {
  name: string
  url: string
}

export interface StudentInfo {
  student_id: string
  exam_password: string
  last_name: string
  first_name: string
  father_name: string
  id_card_number: string
  gender: string
  education_type: string
  english_name: string
  phone: string
  address: string
  mobile_phone: string
  study_form: string
  language_track: string
  faculty: string
  department: string
  major: string
  specialization: string
  birth_date: string
  year_of_study: string
  status: string
  high_school: string
  high_school_graduation_date: string
  admission_date: string
  graduation_date: string
}

export interface ProfilePage extends Envelope {
  pairs: { info: StudentInfo }
}

export interface SemesterSummary {
  semester: string
  total_courses: string
  attended_courses: string
  total_credits: string
  earned_credits: string
  final_average: string
}

export interface CourseResult {
  course_type: string
  course: string
  credits: string
  column_4: string
  column_5: string
  final_score: string
  grade: string
  retake: string
}

export interface CourseGrades {
  lec_open_idx: string
  code: string
  course: string
  quiz1: string | null
  midterm: string | null
  quiz2: string | null
  individual_work: string | null
  final: string | null
  average: string | null
  max: Record<string, string | null>
}

export interface GradesPage {
  courses: CourseGrades[]
}

export interface ScoresPage extends Envelope {
  tables: {
    student: { faculty_department: string; student_id: string; first_name: string; status: string }[]
    semesters: SemesterSummary[]
  }
  totals: { semesters: SemesterSummary | null }
  sections: { semester_courses: Section<CourseResult>[] }
}

// `ScheduleView` is the layout the student has picked, and it is sent as `?view=`.
export type ScheduleView = 'list' | 'grid'

// `view=grid`: one grid per group in `grids`. `times` are the columns, and each day is a row (`monday` to `friday`).
export interface GridCard {
  type: string // `lecture`, `lab`, or empty when the export does not say
  week: string // `upper` (üst həftə), `lower` (alt həftə), or `both` (every week)
  course: string
  teacher: string
  room: string
}

export interface GridLesson {
  time: string
  cards: GridCard[]
}

export interface GridDay {
  day: string // `monday` to `friday`
  lessons: GridLesson[]
}

export interface GridBlock {
  title: string
  times: string[]
  days: GridDay[]
}

// `view=list` rows are sessions: `day` (`monday` to `friday`), `time`, `week`, `course`, `type`, `room`, `teacher`.
// The university's own timetable is in `sections` in both views, as text, with `Dərs` plus a key per weekday.
export interface SchedulePage extends Envelope {
  sections: { semesters: Section[] }
  grids: GridBlock[]
}

export interface NoticeRow {
  id: string
  number: string
  section: string
  subject: string
  author: string
  created_at: string
  views: string
}

export interface NoticesPage extends Envelope {
  tables: { notices: NoticeRow[] }
}

export interface Attachment {
  name: string
  url: string
  file_no: string
  download: string
}

export interface NoticeDetail {
  id: string
  url: string
  subject: string
  author: string
  created_at: string
  views: string
  attachments: Attachment[]
  body: string
}

export interface TaskDetail {
  id: string
  subject: string
  task_type: string
  start_date: string
  end_date: string
  submission_method: string
  score: string | null
  max_score: string | null
  evaluation: string
  body: string
  links: string[]
  attachments: Attachment[]
  submission_files: Attachment[]
  can_submit: boolean
}

export interface MaterialDetail {
  id: string
  subject: string
  author: string
  date: string
  views: string
  attachments: Attachment[]
  body: string
}

export interface Course {
  lec_open_idx: string
  sem_code: string | null
  name: string
  path: string
}

export interface PlanBlock {
  title: string
  rows?: Record<string, string>[] | null
  text?: string | null
}

export interface LecturePlan {
  params: Record<string, string>
  course: string | null
  semester?: string | null
  info?: Record<string, string> | null
  blocks?: PlanBlock[]
}

export interface CourseItems {
  params: Record<string, string>
  course: string | null
  items: Record<string, string>[]
}

export interface ScoreComponent {
  name: string
  max: string | null
  score: string | null
}

export interface CourseScores {
  params: Record<string, string>
  course: string | null
  table: Record<string, string>[]
  components: ScoreComponent[]
  total: string | null
  notes: string[]
}

export interface AttendanceSession {
  number: string
  date: string | null
  journal_date: string | null
}

export interface AttendanceMark {
  session: string
  status: string | null
  mark: 'present' | 'absent' | 'not_entered' | null
}

export interface AttendanceStudent {
  number: string
  student_id: string
  name: string
  marks: AttendanceMark[]
  score: string | null
  percent: string | null
}

export interface CourseAttendance {
  params: Record<string, string>
  course: string | null
  info: Record<string, string>
  legend: Record<string, string>
  header: Record<string, string | null>
  sessions: AttendanceSession[]
  students: AttendanceStudent[]
}

export type CourseTab = 'notices' | 'board' | 'materials' | 'tasks'

// Change notifications (`/me/notifications`) and the Telegram link (`/me/telegram`).
/** `POST /auth/login` and `POST /auth/refresh`. The refresh token comes as an httpOnly cookie, never in the body. */
export interface TokenResponse {
  access_token: string
  token_type: 'bearer'
  /** Seconds until the access token expires. */
  expires_in: number
}

export type StartPage = 'home' | 'courses' | 'schedule' | 'grades' | 'attendance' | 'notices'

export interface Preferences {
  start_page: StartPage
  stay_signed_in: boolean
}

export interface Subscription {
  email: string | null
  grades: boolean
  absent: boolean
  present: boolean
  telegram_linked: boolean
  status: 'ok' | 'wrong_password' | 'error'
  last_checked_at: string | null
}

export interface TelegramStatus {
  linked: boolean
}

export interface TelegramLink {
  url: string
  expires_at: string
}

// Site password change (`/me/password`).
export interface PasswordChangeResult {
  changed: boolean
  url: string
  messages: string[]
}
