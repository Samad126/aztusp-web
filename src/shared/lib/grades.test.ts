import { describe, expect, it } from 'vitest'
import type { CourseGrades } from '@shared/api/types.ts'
import { courseTotal, letterFor, semesterPoints } from './grades.ts'

function course(parts: Partial<CourseGrades>): CourseGrades {
  return { lec_open_idx: '1', code: 'C1', course: 'Course', assessments: [], seminar: null, individual_work: null, final: null, average: null, max: {}, ...parts }
}

describe('letterFor', () => {
  // The AzTU scale: below 51 is F, then a letter every ten points.
  it.each([
    [0, 'F'], [50, 'F'], [50.9, 'F'],
    [51, 'E'], [60, 'E'],
    [61, 'D'], [70, 'D'],
    [71, 'C'], [80, 'C'],
    [81, 'B'], [90, 'B'],
    [91, 'A'], [100, 'A'],
  ] as const)('%s points is %s', (total, letter) => {
    expect(letterFor(total)).toBe(letter)
  })
})

describe('semesterPoints', () => {
  it('adds the assessments and individual work', () => {
    expect(semesterPoints(course({ seminar: '34', individual_work: '10' }))).toBe(44)
  })

  it('reads the decimal commas the portal prints and counts blanks as zero', () => {
    expect(semesterPoints(course({ seminar: '7,5', individual_work: '10' }))).toBe(17.5)
    expect(semesterPoints(course({ seminar: null, individual_work: '' }))).toBe(0)
  })

  it('does not count the final exam', () => {
    expect(semesterPoints(course({ seminar: '10', final: '50' }))).toBe(10)
  })
})

describe('courseTotal', () => {
  it('is null until the portal has the exam score', () => {
    expect(courseTotal(course({ seminar: '30' }))).toBeNull()
    expect(courseTotal(course({ seminar: '10', final: '' }))).toBeNull()
  })

  it('is the semester points plus the exam', () => {
    expect(courseTotal(course({ seminar: '37', individual_work: '9', final: '40' }))).toBe(86)
  })

  it('counts a zero exam, which is a score and not a missing one', () => {
    expect(courseTotal(course({ seminar: '10', final: '0' }))).toBe(10)
  })
})
