import { describe, expect, it } from 'vitest'
import { failureMessageKey } from './apiErrors.ts'

describe('failureMessageKey', () => {
  it('tells a portal timeout from other portal failures', () => {
    expect(failureMessageKey(504, 'portal_timeout')).toBe('error.portalTimeout')
    expect(failureMessageKey(504)).toBe('error.portalTimeout')
    expect(failureMessageKey(502, 'portal_unreachable')).toBe('error.portalUnreachable')
    expect(failureMessageKey(502, 'portal_error')).toBe('error.portal')
    expect(failureMessageKey(502)).toBe('error.portal')
  })

  it('says what to do when an upload was not confirmed, and when only the timetable is down', () => {
    expect(failureMessageKey(502, 'submission_unconfirmed')).toBe('error.submissionUnconfirmed')
    expect(failureMessageKey(503, 'timetable_unavailable')).toBe('error.timetableUnavailable')
  })

  it('words other server failures without showing the raw text', () => {
    expect(failureMessageKey(503)).toBe('error.unavailable')
    expect(failureMessageKey(500)).toBe('error.server')
    expect(failureMessageKey(520)).toBe('error.server')
  })

  it('keeps the server text for client errors', () => {
    expect(failureMessageKey(404)).toBeNull()
    expect(failureMessageKey(409)).toBeNull()
    expect(failureMessageKey(422)).toBeNull()
  })
})
