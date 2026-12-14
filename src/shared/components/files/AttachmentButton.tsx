import { Suspense, useState } from 'react'
import { Box, Button, CircularProgress, ListItemIcon, ListItemText, Menu, MenuItem, Typography } from '@mui/material'
import AttachFileIcon from '@mui/icons-material/AttachFile'
import DownloadIcon from '@mui/icons-material/Download'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined'
import { useTranslation } from 'react-i18next'
import { lazyWithReload } from '@shared/lib/staleBuild.ts'
import { downloadFile } from '@shared/api/client.ts'
import type { Attachment } from '@shared/api/types.ts'
import { useBackClose } from '@shared/lib/backClose.ts'
import { mayPreview } from '@shared/preview/lib/filePreview.ts'
import FileName from './FileName.tsx'
import { errorMessage } from '@shared/lib/errors.ts'

const FilePreviewDialog = lazyWithReload(() => import('@shared/preview/FilePreviewDialog.tsx'))

/**
 * An attached file of a notice, material or task. It opens a menu below it to preview the file in the app or download
 * it; both go through the API, since the file needs the sign-in token.
 */
export default function AttachmentButton({ attachment }: { attachment: Attachment }) {
  const { t } = useTranslation()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [previewing, setPreviewing] = useState(false)
  // Mounted on first use and kept, so closing the preview plays its exit animation.
  const [previewUsed, setPreviewUsed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const canPreview = mayPreview(attachment.name)
  useBackClose(anchor !== null, () => setAnchor(null))

  const handleDownload = async () => {
    setAnchor(null)
    setBusy(true)
    setError(null)
    try {
      await downloadFile(attachment.download, attachment.name)
    } catch (caught) {
      setError(errorMessage(caught, t('error.download')))
    } finally {
      setBusy(false)
    }
  }

  const handlePreview = () => {
    setAnchor(null)
    setError(null)
    setPreviewUsed(true)
    setPreviewing(true)
  }

  return (
    // minWidth 0: in a row (the handed-in files, beside Delete) it may shrink, so a long name is cut instead of
    // widening the dialog.
    <Box sx={{ minWidth: 0, maxWidth: '100%' }}>
      <Button
        variant="outlined"
        size="small"
        disabled={busy || !attachment.download}
        onClick={(event) => setAnchor(event.currentTarget)}
        startIcon={busy ? <CircularProgress size={16} /> : <AttachFileIcon />}
        endIcon={<ExpandMoreIcon />}
        aria-haspopup="menu"
        aria-expanded={anchor ? 'true' : undefined}
        sx={{ maxWidth: '100%', justifyContent: 'flex-start' }}
      >
        <FileName name={attachment.name} />
      </Button>
      <Menu
        anchorEl={anchor}
        open={anchor !== null}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { sx: { mt: 0.5, minWidth: 180 } } }}
      >
        <MenuItem onClick={handlePreview} disabled={!canPreview}>
          <ListItemIcon>
            <VisibilityIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t('preview.open')} secondary={canPreview ? undefined : t('preview.notAvailable')} />
        </MenuItem>
        <MenuItem onClick={handleDownload}>
          <ListItemIcon>
            <DownloadIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText primary={t('preview.download')} />
        </MenuItem>
      </Menu>
      {error && (
        <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.5 }}>
          {error}
        </Typography>
      )}
      {previewUsed && (
        <Suspense fallback={null}>
          <FilePreviewDialog attachment={attachment} open={previewing} onClose={() => setPreviewing(false)} />
        </Suspense>
      )}
    </Box>
  )
}
