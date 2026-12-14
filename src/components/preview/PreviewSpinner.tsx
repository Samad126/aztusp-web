import { Box, CircularProgress } from '@mui/material'

/** The centred spinner every preview shows while its file is loading. */
export default function PreviewSpinner() {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
      <CircularProgress />
    </Box>
  )
}
