import { Box, Typography, type TypographyProps } from '@mui/material'

/**
 * A file name on one line that never grows wider than its container: a long name is cut with "…" before the
 * extension, so `Very_long_name….docx` still says what kind of file it is.
 */
export default function FileName({ name, ...props }: { name: string } & Omit<TypographyProps, 'children'>) {
  const dot = name.lastIndexOf('.')
  // Only a short tail is an extension; a dot early in the name ("v1.2 final notes") is part of the name.
  const split = dot > 0 && name.length - dot <= 8
  const base = split ? name.slice(0, dot) : name
  const extension = split ? name.slice(dot) : ''
  return (
    <Typography component="span" variant="body2" title={name} {...props} sx={[{ display: 'flex', minWidth: 0, maxWidth: '100%' }, ...(Array.isArray(props.sx) ? props.sx : [props.sx])]}>
      <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 }}>
        {base}
      </Box>
      {extension && (
        <Box component="span" sx={{ flexShrink: 0, whiteSpace: 'nowrap' }}>
          {extension}
        </Box>
      )}
    </Typography>
  )
}
