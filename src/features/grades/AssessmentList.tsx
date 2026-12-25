import { Chip, Stack } from '@mui/material'
import type { Assessment } from '@shared/api/types.ts'

/** A course's assessments as chips: the teacher's title and the score, a dash until graded. */
export default function AssessmentList({ assessments }: { assessments: Assessment[] }) {
  if (assessments.length === 0) return '—'
  return (
    <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap', minWidth: 220 }}>
      {assessments.map(({ id, name, score }) => (
        <Chip
          key={id}
          size="small"
          variant="outlined"
          title={name}
          label={
            <>
              {name}: <strong>{score ?? '—'}</strong>
            </>
          }
          // A long title wraps instead of hiding the score behind an ellipsis.
          sx={{ height: 'auto', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } }}
        />
      ))}
    </Stack>
  )
}
