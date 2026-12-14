import { Suspense, useEffect, useState } from 'react'
import {
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material'
import CloseIcon from '@mui/icons-material/Close'
import DownloadIcon from '@mui/icons-material/Download'
import ZoomInIcon from '@mui/icons-material/ZoomIn'
import ZoomOutIcon from '@mui/icons-material/ZoomOut'
import { useTranslation } from 'react-i18next'
import { lazyWithReload } from '@shared/lib/staleBuild.ts'
import { useBackClose } from '@shared/lib/backClose.ts'
import { fetchFile, isAbort, saveBlob, type FetchedFile } from '@shared/api/client.ts'
import type { Attachment } from '@shared/api/types.ts'
import { previewKind, withType } from './lib/filePreview.ts'
import ErrorState from '@shared/components/state/ErrorState.tsx'
import { clampZoom, MAX_ZOOM, MIN_ZOOM, type ZoomAnchor } from './lib/zoom.ts'
import PreviewSpinner from './PreviewSpinner.tsx'
import TextPreview from './TextPreview.tsx'
import ZoomArea from './ZoomArea.tsx'

// The viewers pull in pdf.js, docx-preview or JSZip, so each loads only when a file of its kind is opened.
const PdfPreview = lazyWithReload(() => import('./PdfPreview.tsx'))
const DocxPreview = lazyWithReload(() => import('./DocxPreview.tsx'))
const SlidesPreview = lazyWithReload(() => import('./SlidesPreview.tsx'))
const SheetPreview = lazyWithReload(() => import('./SheetPreview.tsx'))
const ImagePreview = lazyWithReload(() => import('./ImagePreview.tsx'))

/** Shows an attached file inside the app. It is fetched once and the same copy is saved by the download button. */
export default function FilePreviewDialog({ attachment, open, onClose }: { attachment: Attachment; open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const [attempt, setAttempt] = useState(0)
  const [view, setView] = useState<{ zoom: number; anchor?: ZoomAnchor }>({ zoom: 1 })
  const zoomTo = (zoom: number, anchor?: ZoomAnchor) => setView({ zoom: clampZoom(zoom), anchor })
  // The next opening starts at 100% again.
  const close = () => {
    setView({ zoom: 1 })
    onClose()
  }
  useBackClose(open, close)
  // The result is kept with the request it answers, so a retry shows the spinner again and reopening the dialog
  // reuses the file instead of downloading it again.
  const [result, setResult] = useState<{ key: string; file?: FetchedFile; error?: Error } | null>(null)
  const key = `${attachment.download}#${attempt}`
  const current = result?.key === key ? result : null
  const file = current?.file ?? null
  const error = current?.error ?? null
  const loaded = current !== null

  useEffect(() => {
    if (!open || loaded) return
    const controller = new AbortController()
    fetchFile(attachment.download, attachment.name, controller.signal)
      .then((fetched) => setResult({ key, file: { blob: withType(fetched.blob, fetched.name), name: fetched.name } }))
      .catch((caught: unknown) => {
        if (!isAbort(caught)) setResult({ key, error: caught instanceof Error ? caught : new Error(t('error.download')) })
      })
    return () => controller.abort()
  }, [open, loaded, key, attachment.download, attachment.name, t])

  const kind = file ? previewKind(file.name, file.blob.type) : null
  const download = () => file && saveBlob(file.blob, file.name)

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="lg" fullScreen={phone} scroll="paper">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}>
        <Typography variant="h6" component="span" noWrap sx={{ flexGrow: 1, minWidth: 0, fontWeight: 700 }} title={file?.name ?? attachment.name}>
          {file?.name ?? attachment.name}
        </Typography>
        {file && kind !== 'none' && (
          <Stack direction="row" sx={{ alignItems: 'center', flexShrink: 0 }}>
            <IconButton aria-label={t('preview.zoomOut')} onClick={() => zoomTo(view.zoom / 1.25)} disabled={view.zoom <= MIN_ZOOM}>
              <ZoomOutIcon />
            </IconButton>
            <Tooltip title={t('preview.zoomReset')}>
              <Button size="small" color="inherit" onClick={() => zoomTo(1)} sx={{ minWidth: 48, px: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                {Math.round(view.zoom * 100)}%
              </Button>
            </Tooltip>
            <IconButton aria-label={t('preview.zoomIn')} onClick={() => zoomTo(view.zoom * 1.25)} disabled={view.zoom >= MAX_ZOOM}>
              <ZoomInIcon />
            </IconButton>
          </Stack>
        )}
        <Tooltip title={t('preview.download')}>
          <span>
            <IconButton aria-label={t('preview.download')} onClick={download} disabled={!file}>
              <DownloadIcon />
            </IconButton>
          </span>
        </Tooltip>
        <IconButton aria-label={t('common.close')} onClick={close}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      {/* Pinches are the preview's zoom, not the page's (ZoomArea); one-finger panning still scrolls. */}
      <DialogContent dividers sx={{ px: { xs: 1.5, sm: 3 }, minHeight: 240, touchAction: 'pan-x pan-y' }}>
        {error && <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} />}
        {!file && !error && <PreviewSpinner />}
        {file && (
          <Suspense fallback={<PreviewSpinner />}>
            {kind !== 'none' && (
              <ZoomArea zoom={view.zoom} anchor={view.anchor} onZoom={zoomTo}>
                {kind === 'pdf' && <PdfPreview blob={file.blob} zoom={view.zoom} />}
                {/* A Word page is wider than a phone: it opens fitted to the width. */}
                {kind === 'docx' && <DocxPreview blob={file.blob} onFit={(zoom) => zoomTo(zoom)} />}
                {kind === 'pptx' && <SlidesPreview blob={file.blob} />}
                {kind === 'xlsx' && <SheetPreview blob={file.blob} />}
                {kind === 'image' && <ImagePreview blob={file.blob} name={attachment.name} />}
                {kind === 'text' && <TextPreview blob={file.blob} />}
              </ZoomArea>
            )}
            {kind === 'none' && (
              <Stack spacing={2} sx={{ alignItems: 'center', textAlign: 'center', py: 6 }}>
                <Typography sx={{ color: 'text.secondary' }}>{t('preview.unsupported')}</Typography>
                <Button variant="contained" startIcon={<DownloadIcon />} onClick={download}>
                  {t('preview.download')}
                </Button>
              </Stack>
            )}
          </Suspense>
        )}
      </DialogContent>
    </Dialog>
  )
}
