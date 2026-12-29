import { describe, expect, it } from 'vitest'
import { safeName, zipEntries } from './zipPaths.ts'

const file = (name: string) => ({ name, content: name })
const paths = (materials: Parameters<typeof zipEntries<string>>[0]) => zipEntries(materials).map((entry) => entry.path)

describe('safeName', () => {
  it('replaces characters a file system refuses', () => {
    expect(safeName('Lecture 1: a/b?.pdf', 'file')).toBe('Lecture 1_ a_b_.pdf')
  })
  it('keeps Azerbaijani letters', () => {
    expect(safeName('Mövzu 3. Şəbəkə', 'file')).toBe('Mövzu 3. Şəbəkə')
  })
  it('falls back when nothing is left, so no entry points outside the zip', () => {
    expect(safeName('..', 'file')).toBe('file')
  })
  it('cuts a long name but keeps the extension', () => {
    const name = safeName(`${'a'.repeat(200)}.docx`, 'file')
    expect(name).toHaveLength(100)
    expect(name.endsWith('.docx')).toBe(true)
  })
})

describe('zipEntries', () => {
  it('puts a single file at the top and several in the material folder', () => {
    expect(paths([
      { subject: 'Week 1', files: [file('a.pdf')] },
      { subject: 'Week 2', files: [file('b.pdf'), file('c.pdf')] },
      { subject: 'Text only', files: [] },
    ])).toEqual(['a.pdf', 'Week 2/b.pdf', 'Week 2/c.pdf'])
  })
  it('numbers repeated names instead of overwriting', () => {
    expect(paths([
      { subject: 'x', files: [file('Slides.pdf')] },
      { subject: 'y', files: [file('slides.pdf')] },
      { subject: 'Lab', files: [file('a.txt'), file('a.txt')] },
      { subject: 'Lab', files: [file('a.txt'), file('b.txt')] },
    ])).toEqual(['Slides.pdf', 'slides (2).pdf', 'Lab/a.txt', 'Lab/a (2).txt', 'Lab (2)/a.txt', 'Lab (2)/b.txt'])
  })
})
