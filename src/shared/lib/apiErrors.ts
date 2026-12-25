/**
 * The i18n key of the message to show for a failed API answer, or null when the server's own text should be shown
 * (a 404, 409 or 422 carries a specific, already useful message). `code` is the API's machine-readable reason, if any.
 */
export type FailureKey =
  | 'error.submissionUnconfirmed'
  | 'error.timetableUnavailable'
  | 'error.portalTimeout' | 'error.portalUnreachable' | 'error.portal' | 'error.unavailable' | 'error.server'

export function failureMessageKey(status: number, code?: string | null): FailureKey | null {
  if (code === 'submission_unconfirmed') return 'error.submissionUnconfirmed'
  if (code === 'timetable_unavailable') return 'error.timetableUnavailable'
  if (code === 'portal_timeout' || status === 504) return 'error.portalTimeout'
  if (code === 'portal_unreachable') return 'error.portalUnreachable'
  if (code === 'portal_error' || status === 502) return 'error.portal'
  if (status === 503) return 'error.unavailable'
  if (status >= 500) return 'error.server'
  return null
}
