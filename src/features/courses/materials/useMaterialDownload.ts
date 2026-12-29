import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isAbort } from '@shared/api/client.ts'
import { errorMessage } from '@shared/lib/errors.ts'
import { downloadMaterials, type DownloadResult, type MaterialRef } from './downloadMaterials.ts'

export type DownloadState =
  | { status: 'idle' }
  | { status: 'running'; done: number; total: number }
  | ({ status: 'finished' } & DownloadResult)
  | { status: 'error'; message: string }

/** One materials download at a time, with its progress. Leaving the page cancels it. */
export function useMaterialDownload() {
  const { t } = useTranslation()
  const [state, setState] = useState<DownloadState>({ status: 'idle' })
  const controller = useRef<AbortController | null>(null)
  useEffect(() => () => controller.current?.abort(), [])

  const start = async (materials: MaterialRef[], zipName: string) => {
    if (state.status === 'running') return
    const current = new AbortController()
    controller.current = current
    const total = materials.length
    setState({ status: 'running', done: 0, total })
    try {
      const result = await downloadMaterials(materials, zipName, {
        signal: current.signal,
        onProgress: (done) => setState({ status: 'running', done, total }),
      })
      setState({ status: 'finished', ...result })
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
