import { describe, expect, it } from 'vitest'
import { isWinter } from './season.ts'

describe('isWinter', () => {
  it('is true in December, January and February', () => {
    expect(isWinter(new Date(2026, 11, 1))).toBe(true)
    expect(isWinter(new Date(2027, 0, 15))).toBe(true)
    expect(isWinter(new Date(2027, 1, 28))).toBe(true)
  })
  it('is false the rest of the year', () => {
    expect(isWinter(new Date(2027, 2, 1))).toBe(false)
    expect(isWinter(new Date(2026, 10, 30))).toBe(false)
  })
})
