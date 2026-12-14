/** The message of a caught error, or `fallback` when what was thrown is not an Error. */
export function errorMessage(caught: unknown, fallback: string): string {
  return caught instanceof Error ? caught.message : fallback
}
