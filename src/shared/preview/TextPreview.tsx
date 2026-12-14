import { useEffect, useState } from 'react'
import { Alert, Box, Stack } from '@mui/material'
import { useTranslation } from 'react-i18next'
import PreviewSpinner from './PreviewSpinner.tsx'

// Past this a plain-text file is cut, so a huge log doesn't freeze the page.
const MAX_TEXT = 1_000_000

export default function TextPreview({ blob }: { blob: Blob }) {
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
  if (text === null) return <PreviewSpinner />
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
