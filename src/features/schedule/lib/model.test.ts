import { describe, expect, it } from 'vitest'
import { buildGrid, buildList, LESSON_TIMES } from './model.ts'

describe('buildList with API session rows', () => {
  const rows = [
    { day: 'tuesday', time: '10:30-11:50', week: 'lower', course: 'Physics' },
    { day: 'monday', time: '12:00-13:20', week: 'upper', course: 'Math' },
    { day: 'monday', time: '9:00-10:20', week: 'lower', course: 'Chem' },
    { day: 'monday', time: '9:00-10:20', week: 'upper', course: 'Bio' },
  ]

  it('always has Monday to Friday, in order, even with no lessons', () => {
    expect(buildList(rows).map((day) => day.name)).toEqual(['monday', 'tuesday', 'wednesday', 'thursday', 'friday'])
    expect(buildList([]).map((day) => day.index)).toEqual([0, 1, 2, 3, 4])
  })

  it('orders lessons by start time, then upper week before lower', () => {
    const monday = buildList(rows)[0].items.map((item) => item.course)

    expect(monday).toEqual(['Bio', 'Chem', 'Math'])
  })

  it('keeps an identical lesson once', () => {
    const twice = [rows[1], { ...rows[1] }]

    expect(buildList(twice)[0].items).toHaveLength(1)
  })

  it('puts a day that is not one of the five after Friday, without a weekday index', () => {
    const days = buildList([{ day: 'saturday', time: '9:00-10:20', course: 'Lab' }])

    expect(days.at(-1)).toMatchObject({ name: 'saturday', items: [{ course: 'Lab' }] })
    expect(days.at(-1)?.index).toBeUndefined()
  })

  it('recognises the university\'s Azerbaijani day names', () => {
    const days = buildList([{ day: 'Cümə axşamı', time: '9:00-10:20', course: 'X' }])

    expect(days[3].items).toHaveLength(1)
  })
})

describe('buildList with the university\'s grid rows', () => {
  it('splits a cell into one lesson per card and keeps a repeated card once', () => {
    const rows = [{ slot: '1', Bazar_ertəsi: 'Math / Physics / Math', 'Cümə': '' }]
    const days = buildList(rows)

    expect(days.find((d) => d.name === 'Bazar_ertəsi')?.items.map((i) => i.text)).toEqual(['Math', 'Physics'])
  })

  it('does not treat the row id or link as a day', () => {
    const days = buildList([{ slot: '1', monday: 'Math', id: '77', link: 'https://x.test' }])

    expect(days.map((d) => d.name)).not.toContain('id')
    expect(days.map((d) => d.name)).not.toContain('link')
  })
})

describe('buildGrid', () => {
  it('has a column for every usual lesson time and a row for every day', () => {
    const grid = buildGrid(buildList([]))

    expect(grid.slots).toEqual(LESSON_TIMES)
    expect(grid.days).toHaveLength(5)
    expect(grid.days[0].cells).toHaveLength(LESSON_TIMES.length)
  })

  it('turns a lesson number into its time and places the lesson in that column', () => {
    const grid = buildGrid(buildList([{ slot: '2', monday: 'Math' }]))
    const column = grid.slots.indexOf('10:30-11:50')

    expect(grid.days[0].cells[column].map((i) => i.text)).toEqual(['Math'])
  })

  it('adds a column for an unusual time and keeps the columns in time order', () => {
    const grid = buildGrid(buildList([{ day: 'monday', time: '8:00-9:20', course: 'Early' }]))

    expect(grid.slots[0]).toBe('8:00-9:20')
    expect(grid.slots).toHaveLength(LESSON_TIMES.length + 1)
  })
})
