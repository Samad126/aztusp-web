import type { ReactNode } from 'react'
import ErrorState from './ErrorState.tsx'
import LoadingBlock from './LoadingBlock.tsx'

/** Shows the right placeholder for a request that has no data yet, otherwise the children. */
export default function Async({
  loading,
  error,
  onRetry,
  rows,
  children,
}: {
  loading: boolean
  error?: Error
  onRetry?: () => void
  rows?: number
  children: ReactNode
}) {
  if (loading) return <LoadingBlock rows={rows} />
  if (error) return <ErrorState error={error} onRetry={onRetry} />
  return <>{children}</>
}
