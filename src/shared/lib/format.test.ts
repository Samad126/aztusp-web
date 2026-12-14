import { describe, expect, it } from 'vitest'
import { formatDate, humanize, initials, isSafeLink, isUrl, percentTone, studentName, toNumber } from './format.ts'

describe('toNumber', () => {
  it('reads plain numbers, decimal commas and percentages', () => {
    expect(toNumber('12')).toBe(12)
    expect(toNumber('7,5')).toBe(7.5)
    expect(toNumber(' 85.25% ')).toBe(85.25)
  })

  it('is null for blanks, missing values and text', () => {
    expect(toNumber('')).toBeNull()
    expect(toNumber('   ')).toBeNull()
    expect(toNumber(null)).toBeNull()
    expect(toNumber(undefined)).toBeNull()
    expect(toNumber('n/a')).toBeNull()
  })
})

describe('humanize', () => {
  it('turns snake_case, kebab-case and camelCase keys into a sentence', () => {
    expect(humanize('start_date')).toBe('Start date')
    expect(humanize('startDate')).toBe('Start date')
    expect(humanize('first-name')).toBe('First name')
  })
})

describe('initials', () => {
  it('uses the first letters of the first two words', () => {
    expect(initials('aysel məmmədova')).toBe('AM')
    expect(initials('  Rəşad  ')).toBe('R')
    expect(initials('A B C')).toBe('AB')
  })

  it('falls back to a question mark', () => {
    expect(initials('')).toBe('?')
    expect(initials('   ')).toBe('?')
  })
})

describe('studentName', () => {
  it('joins the parts the portal has, in its order', () => {
    expect(studentName({ last_name: 'Aliyev', first_name: 'Murad', father_name: 'Rafiq' })).toBe('Aliyev Murad Rafiq')
    expect(studentName({ last_name: 'Aliyev', first_name: 'Murad', father_name: '' })).toBe('Aliyev Murad')
  })
})

describe('links', () => {
  it('isUrl accepts only http and https', () => {
    expect(isUrl('https://aztu.edu.az')).toBe(true)
    expect(isUrl('HTTP://example.com')).toBe(true)
    expect(isUrl('ftp://example.com')).toBe(false)
    expect(isUrl('javascript:alert(1)')).toBe(false)
  })

  it('isSafeLink also accepts mail links, and never a script', () => {
    expect(isSafeLink('mailto:teacher@aztu.edu.az')).toBe(true)
    expect(isSafeLink('  https://example.com ')).toBe(true)
    expect(isSafeLink('javascript:alert(1)')).toBe(false)
    expect(isSafeLink('JaVaScRiPt:alert(1)')).toBe(false)
    expect(isSafeLink('data:text/html,<script>')).toBe(false)
    expect(isSafeLink('/relative/path')).toBe(false)
  })
})

describe('percentTone', () => {
  it('turns from green to amber to red as the percentage falls', () => {
    expect(percentTone(100)).toBe('success')
    expect(percentTone(70)).toBe('success')
    expect(percentTone(69.9)).toBe('warning')
    expect(percentTone(50)).toBe('warning')
    expect(percentTone(49.9)).toBe('error')
    expect(percentTone(null)).toBe('default')
  })
})

describe('formatDate', () => {
  it('formats compact and dashed dates in English', () => {
    expect(formatDate('20261026', 'en')).toBe('26 October 2026')
    expect(formatDate('2026-10-26', 'en')).toBe('26 October 2026')
  })

  it('formats in the other language too', () => {
    expect(formatDate('2026-10-26', 'az')).toContain('2026')
    expect(formatDate('2026-10-26', 'az')).not.toBe(formatDate('2026-10-26', 'en'))
  })

  it('returns anything that is not a real date as it came', () => {
    expect(formatDate('2026-02-30', 'en')).toBe('2026-02-30')
    expect(formatDate('soon', 'en')).toBe('soon')
    expect(formatDate('', 'en')).toBe('')
    expect(formatDate(null, 'en')).toBe('')
  })
})
