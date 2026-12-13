import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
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
import { useTranslation } from 'react-i18next'
import { fetchFile, isAbort, saveBlob, type FetchedFile } from '../../api/client.ts'
import type { Attachment } from '../../api/types.ts'
import { previewKind, withType } from '../../lib/filePreview.ts'
import { ErrorState } from '../PageState.tsx'

// The viewers pull in pdf.js, docx-preview or JSZip, so each loads only when a file of its kind is opened.
const PdfPreview = lazy(() => import('./PdfPreview.tsx'))
const DocxPreview = lazy(() => import('./DocxPreview.tsx'))
const SlidesPreview = lazy(() => import('./SlidesPreview.tsx'))
const SheetPreview = lazy(() => import('./SheetPreview.tsx'))

// Past this a plain-text file is cut, so a huge log doesn't freeze the page.
const MAX_TEXT = 1_000_000

function Spinner() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
      <CircularProgress />
    </Box>
  )
}

function TextPreview({ blob }: { blob: Blob }) {
  const { t } = useTranslation()
  const [text, setText] = useState<string | null>(null)
  useEffect(() => {
    let cancelled = false
    blob
      .slice(0, MAX_TEXT)
      .arrayBuffer()
      .then((buffer) => !cancelled && setText(new TextDecoder('utf-8').decode(buffer)))
    return () => {
      cancelled = true
    }
  }, [blob])
  if (text === null) return <Spinner />
  return (
    <Stack spacing={1}>
      {blob.size > MAX_TEXT && <Alert severity="info">{t('preview.textTruncated')}</Alert>}
      <Box
        component="pre"
        sx={{
          m: 0,
          p: 2,
          bgcolor: 'action.hover',
          borderRadius: 1,
          fontFamily: 'monospace',
          fontSize: 13,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        {text || ' '}
      </Box>
    </Stack>
  )
}

function ImagePreview({ blob }: { blob: Blob }) {
  const url = useMemo(() => URL.createObjectURL(blob), [blob])
  useEffect(() => () => URL.revokeObjectURL(url), [url])
  return <Box component="img" src={url} alt="" sx={{ display: 'block', maxWidth: '100%', mx: 'auto' }} />
}

/** Shows an attached file inside the app. It is fetched once and the same copy is saved by the download button. */
export default function FilePreviewDialog({ attachment, open, onClose }: { attachment: Attachment; open: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const theme = useTheme()
  const phone = useMediaQuery(theme.breakpoints.down('sm'))
  const [attempt, setAttempt] = useState(0)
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
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="lg" fullScreen={phone} scroll="paper">
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, pr: 1 }}>
        <Typography variant="h6" component="span" noWrap sx={{ flexGrow: 1, minWidth: 0, fontWeight: 700 }} title={file?.name ?? attachment.name}>
          {file?.name ?? attachment.name}
        </Typography>
        <Tooltip title={t('preview.download')}>
          <span>
            <IconButton aria-label={t('preview.download')} onClick={download} disabled={!file}>
              <DownloadIcon />
            </IconButton>
          </span>
        </Tooltip>
        <IconButton aria-label={t('common.close')} onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent dividers sx={{ px: { xs: 1.5, sm: 3 }, minHeight: 240 }}>
        {error && <ErrorState error={error} onRetry={() => setAttempt((n) => n + 1)} />}
        {!file && !error && <Spinner />}
        {file && (
          <Suspense fallback={<Spinner />}>
            {kind === 'pdf' && <PdfPreview blob={file.blob} />}
            {kind === 'docx' && <DocxPreview blob={file.blob} />}
            {kind === 'pptx' && <SlidesPreview blob={file.blob} />}
            {kind === 'xlsx' && <SheetPreview blob={file.blob} />}
            {kind === 'image' && <ImagePreview blob={file.blob} />}
            {kind === 'text' && <TextPreview blob={file.blob} />}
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
