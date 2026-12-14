import { useCallback, useEffect, useRef, useState } from 'react'
import { Alert, Box, Stack, Typography } from '@mui/material'
import { useTranslation } from 'react-i18next'
import type { PDFDocumentLoadingTask, PDFDocumentProxy } from 'pdfjs-dist'
import OcrBar from './OcrBar.tsx'
import { openPdf } from './pdfjs.ts'
import PreviewSpinner from './PreviewSpinner.tsx'
import PdfPage from './PdfPage.tsx'

export default function PdfPreview({ blob, zoom = 1 }: { blob: Blob; zoom?: number }) {
  const { t } = useTranslation()
  const containerRef = useRef<HTMLDivElement>(null)
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null)
  const [failed, setFailed] = useState(false)
  const [width, setWidth] = useState(0)
  const [scanned, setScanned] = useState(false)
  const [ocr, setOcr] = useState(false)
  const markScanned = useCallback(() => setScanned(true), [])

  useEffect(() => {
    let task: PDFDocumentLoadingTask | null = null
    let cancelled = false
    blob
      .arrayBuffer()
      .then(openPdf)
      .then((opened) => {
        task = opened
        if (cancelled) void opened.destroy()
        return opened.promise
      })
      .then((loaded) => !cancelled && setPdf(loaded))
      .catch(() => !cancelled && setFailed(true))
    return () => {
      cancelled = true
      void task?.destroy()
    }
  }, [blob])

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.min(Math.floor(entry.contentRect.width), 1000)))
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <Box ref={containerRef} sx={{ width: '100%' }}>
      {failed && <Alert severity="warning">{t('preview.failed')}</Alert>}
      {!pdf && !failed && <PreviewSpinner />}
      {pdf && (
        <Stack spacing={2} sx={{ alignItems: 'center' }}>
          {scanned && <OcrBar message={t(ocr ? 'ocr.pdfRunning' : 'ocr.pdfScanned')} started={ocr} onStart={() => setOcr(true)} />}
          {Array.from({ length: pdf.numPages }, (_, index) => (
            <Stack key={index} spacing={0.5} sx={{ alignItems: 'center', width: '100%' }}>
              <PdfPage pdf={pdf} number={index + 1} width={width} zoom={zoom} ocr={ocr} onScanned={markScanned} />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {t('preview.page', { n: index + 1, total: pdf.numPages })}
              </Typography>
            </Stack>
          ))}
        </Stack>
      )}
    </Box>
  )
}
