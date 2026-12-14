import { Paper, Skeleton, Stack } from '@mui/material'

export default function LoadingBlock({ rows = 5 }: { rows?: number }) {
  return (
    <Paper elevation={0} sx={{ border: 1, borderColor: 'divider', p: 2.5 }} aria-busy="true">
      <Skeleton width="30%" height={28} />
      <Stack spacing={1.25} sx={{ mt: 2 }}>
        {Array.from({ length: rows }, (_, index) => (
          <Skeleton key={index} variant="rounded" height={36} />
        ))}
      </Stack>
    </Paper>
  )
}
