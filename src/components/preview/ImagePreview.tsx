import { useEffect, useMemo, useState } from 'react'
import { Box, Stack } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { MessageKey } from '../../i18n/locales/en.ts'
import type { OcrResult } from '../../lib/ocr.ts'
import OcrBar from './OcrBar.tsx'
import type { OcrState } from './ocrState.ts'
import OcrLayer from './OcrLayer.tsx'

const MESSAGES: Record<OcrState, MessageKey> = {
  idle: 'ocr.image',
  running: 'ocr.imageRunning',
  done: 'ocr.imageDone',
  empty: 'ocr.empty',
  // The button shows again, so a failed run (e.g. offline while the language data loads) can be retried.
  failed: 'ocr.failed',
}

/** A picture, often a photo or scan of a page: its text can be recognised and then selected. */
export default function ImagePreview({ blob, name = '' }: { blob: Blob; name?: string }) {
  const { t } = useTranslation()
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  const [ocrState, setOcrState] = useState<OcrState>('idle')
  const [result, setResult] = useState<OcrResult | null>(null)

  useEffect(() => () => URL.revokeObjectURL(url), [url])

  const start = () => {
    setOcrState('running')
    import('../../lib/ocr.ts')
      .then(({ recognize }) => recognize(blob))
      .then((read) => {
        setResult(read)
        setOcrState(read.lines.length ? 'done' : 'empty')
      })
      .catch(() => setOcrState('failed'))
  }

  return (
    <Stack spacing={2}>
      <OcrBar message={t(MESSAGES[ocrState])} started={ocrState === 'running' || ocrState === 'done'} onStart={start} />
      <Box sx={{ position: 'relative', alignSelf: 'center', maxWidth: '100%', lineHeight: 0 }}>
        <Box component="img" src={url} alt={name} sx={{ display: 'block', maxWidth: '100%' }} />
        {result && <OcrLayer result={result} />}
      </Box>
    </Stack>
  )
}
