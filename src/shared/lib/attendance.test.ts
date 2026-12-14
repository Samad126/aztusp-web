import { describe, expect, it } from 'vitest'
import type { AttendanceMark, AttendanceStudent, CourseAttendance } from '@shared/api/types.ts'
import { absenceLimit, absenceStatus, countHeld, countMarks, findMyRow, parseLessons } from './attendance.ts'

function student(id: string, marks: AttendanceMark['mark'][]): AttendanceStudent {
  return { number: '1', student_id: id, name: id, score: null, percent: null, marks: marks.map((mark, index) => ({ session: String(index + 1), status: null, mark })) }
}

function journal(students: AttendanceStudent[], dates: (string | null)[] = []): CourseAttendance {
  return {
    params: {}, course: 'Course', info: {}, legend: {}, header: {}, students,
    sessions: dates.map((date, index) => ({ number: String(index + 1), date, journal_date: null })),
  }
}

describe('absenceLimit', () => {
  // 25% of the class hours, one absence being two academic hours, rounded down.
  it.each([
    ['60', 7], ['30', 3], ['45', 5], ['90', 11], ['0', 0],
  ])('%s class hours allows %s absences', (hours, limit) => {
    expect(absenceLimit(hours)).toBe(limit)
  })

  it('reads decimal commas and is null when the course has no hours', () => {
    expect(absenceLimit('60,0')).toBe(7)
    expect(absenceLimit(undefined)).toBeNull()
    expect(absenceLimit('')).toBeNull()
  })
})

describe('absenceStatus', () => {
  it('is fine below the limit, in limit exactly at it, and failing past it', () => {
    expect(absenceStatus(0, 7)).toBe('allGood')
    expect(absenceStatus(6, 7)).toBe('allGood')
    expect(absenceStatus(7, 7)).toBe('inLimit')
    expect(absenceStatus(8, 7)).toBe('fail')
  })

  it('a course that allows none is in limit at zero and failing at the first absence', () => {
    expect(absenceStatus(0, 0)).toBe('inLimit')
    expect(absenceStatus(1, 0)).toBe('fail')
  })
})

describe('countMarks', () => {
  it('counts present, absent and not entered, and ignores sessions with no mark', () => {
    expect(countMarks(student('M1', ['present', 'absent', 'absent', 'not_entered', null, 'present']))).toEqual({ present: 2, absent: 2, not_entered: 1 })
  })

  it('is all zeros for a student who is not in the journal', () => {
    expect(countMarks(undefined)).toEqual({ present: 0, absent: 0, not_entered: 0 })
  })
})

describe('countHeld', () => {
  it('counts the sessions the journal has a date for', () => {
    expect(countHeld(journal([], ['2026-10-01', null, '2026-10-08', null]))).toBe(2)
  })
})

describe('findMyRow', () => {
  const attendance = journal([student('M1', []), student('M2', ['absent'])])

  it('finds the student by id', () => {
    expect(findMyRow(attendance, 'M2')?.student_id).toBe('M2')
  })

  it('is undefined when the id is missing or not in the journal', () => {
    expect(findMyRow(attendance, undefined)).toBeUndefined()
    expect(findMyRow(attendance, 'M9')).toBeUndefined()
  })
})

describe('parseLessons', () => {
  it('takes whole numbers from zero up and treats anything else as zero', () => {
    expect(parseLessons('4')).toBe(4)
    expect(parseLessons('2.9')).toBe(2)
    expect(parseLessons('-3')).toBe(0)
    expect(parseLessons('abc')).toBe(0)
    expect(parseLessons('')).toBe(0)
  })
})
