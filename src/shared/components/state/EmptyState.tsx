import type { ReactNode } from 'react'
import { Paper, Typography } from '@mui/material'
import InboxOutlinedIcon from '@mui/icons-material/InboxOutlined'

export default function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <Paper
      elevation={0}
      sx={{ border: 1, borderColor: 'divider', py: 7, px: 3, textAlign: 'center', color: 'text.secondary' }}
    >
      <InboxOutlinedIcon sx={{ fontSize: 44, opacity: 0.6 }} />
      <Typography sx={{ mt: 1, fontWeight: 600, color: 'text.primary' }}>{title}</Typography>
      {children && (
        <Typography variant="body2" sx={{ mt: 0.5 }}>
          {children}
        </Typography>
      )}
    </Paper>
  )
}
