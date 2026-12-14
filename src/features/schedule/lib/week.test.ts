import { describe, expect, it } from 'vitest'
import type { ScheduleDay, ScheduleGrid, ScheduleItem } from './model.ts'
import { currentWeek, filterDaysWeek, filterGridWeek, openingTab, resolveWeek } from './week.ts'

// Baku is UTC+4. Weeks run Monday to Sunday and alternate, starting with the upper week in the week that holds 15 September.
const baku = (iso: string) => new Date(`${iso}+04:00`)

describe('currentWeek', () => {
  it('starts the term on the upper week, in the Monday-to-Sunday week that holds 15 September', () => {
    // 15 September 2026 is a Tuesday, so the first week starts on Monday the 14th.
    expect(currentWeek(baku('2026-09-14T00:00:00'))).toBe('upper')
    expect(currentWeek(baku('2026-09-15T12:00:00'))).toBe('upper')
    expect(currentWeek(baku('2026-09-20T23:59:00'))).toBe('upper')
  })

  it('alternates every week', () => {
    expect(currentWeek(baku('2026-09-21T09:00:00'))).toBe('lower')
    expect(currentWeek(baku('2026-09-28T09:00:00'))).toBe('upper')
    expect(currentWeek(baku('2026-10-05T09:00:00'))).toBe('lower')
  })

  it('counts a date by the Baku clock, not UTC', () => {
    // 21:30 UTC on Sunday the 13th is already 01:30 on Monday the 14th in Baku.
    expect(currentWeek(new Date('2026-09-13T21:30:00Z'))).toBe('upper')
  })

  it('keeps counting from last year\'s term until this year\'s starts', () => {
    // The 2025 term began on Monday 15 September 2025; 10 September 2026 is 51 whole weeks later.
    expect(currentWeek(baku('2026-09-10T12:00:00'))).toBe('lower')
    expect(currentWeek(baku('2027-01-12T12:00:00'))).toBe('lower')
  })
})

describe('resolveWeek', () => {
  const now = baku('2026-09-21T09:00:00')

  it('maps the filter to a week, or to null for every week', () => {
    expect(resolveWeek('all', now)).toBeNull()
    expect(resolveWeek('upper', now)).toBe('upper')
    expect(resolveWeek('lower', now)).toBe('lower')
    expect(resolveWeek('current', now)).toBe('lower')
  })
})

describe('openingTab', () => {
  const days = [0, 1, 2, 3, 4].map((index) => ({ index, cells: index === 2 ? [[{}]] : [[]] }))

  it('opens today\'s school day', () => {
    expect(openingTab(days, baku('2026-09-16T10:00:00'))).toBe(2) // Wednesday
    expect(openingTab(days, baku('2026-09-14T10:00:00'))).toBe(0) // Monday
  })

  it('opens Friday at the weekend', () => {
    expect(openingTab(days, baku('2026-09-19T10:00:00'))).toBe(4) // Saturday
    expect(openingTab(days, baku('2026-09-20T10:00:00'))).toBe(4) // Sunday
  })

  it('opens the first day with lessons when today is not among the days', () => {
    const middle = [2, 3].map((index) => ({ index, cells: index === 3 ? [[{}]] : [[]] }))
    expect(openingTab(middle, baku('2026-09-14T10:00:00'))).toBe(1)
  })
})

const item = (week: string | undefined, course: string): ScheduleItem => ({ time: '9:00-10:20', week, course })

describe('filtering by week', () => {
  const days: ScheduleDay[] = [{ name: 'monday', index: 0, items: [item('upper', 'U'), item('lower', 'L'), item('both', 'B'), item(undefined, 'N')] }]

  it('keeps the chosen week, every-week lessons and lessons with no week', () => {
    expect(filterDaysWeek(days, 'upper')[0].items.map((i) => i.course)).toEqual(['U', 'B', 'N'])
    expect(filterDaysWeek(days, 'lower')[0].items.map((i) => i.course)).toEqual(['L', 'B', 'N'])
  })

  it('keeps everything when no week is chosen', () => {
    expect(filterDaysWeek(days, null)[0].items).toHaveLength(4)
  })

  it('filters the cells of a grid the same way and does not change the input', () => {
    const grid: ScheduleGrid = { slots: ['9:00-10:20'], days: [{ name: 'monday', index: 0, cells: [[item('upper', 'U'), item('lower', 'L')]] }] }

    expect(filterGridWeek(grid, 'lower').days[0].cells[0].map((i) => i.course)).toEqual(['L'])
    expect(grid.days[0].cells[0]).toHaveLength(2)
  })
})
