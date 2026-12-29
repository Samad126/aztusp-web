import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchFile, isAbort, saveBlob } from '@shared/api/client.ts'
import { errorMessage } from '@shared/lib/errors.ts'

export type DownloadState =
  | { status: 'idle' }
  | { status: 'running'; bytes: number }
  | { status: 'finished' }
  | { status: 'error'; message: string }

/** One materials download at a time, with the size received so far. Leaving the page cancels it. */
export function useMaterialDownload() {
  const { t } = useTranslation()
  const [state, setState] = useState<DownloadState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  const start = async (path: string, fallbackName: string) => {
    if (state.status === 'running') return
    const current = new AbortController()
    controller.current = current
    setState({ status: 'running', bytes: 0 })
    try {
      const file = await fetchFile(path, fallbackName, current.signal, (bytes) => setState({ status: 'running', bytes }))
      saveBlob(file.blob, file.name)
      setState({ status: 'finished' })
    } catch (error) {
      setState(isAbort(error) ? { status: 'idle' } : { status: 'error', message: errorMessage(error, t('error.download')) })
    }
  }

  return {
    state,
    start,
    cancel: () => controller.current?.abort(),
    dismiss: () => setState({ status: 'idle' }),
  }
}
