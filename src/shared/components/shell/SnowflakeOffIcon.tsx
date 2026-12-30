import { useId } from 'react'
import { SvgIcon } from '@mui/material'

/** The AcUnit snowflake struck through, with a gap around the line so it stays visible. */
export default function SnowflakeOffIcon() {
  const mask = useId()

  return (
    <SvgIcon>
      <mask id={mask}>
        <rect width="24" height="24" fill="white" />
        <path d="M3 1 23 21" stroke="black" strokeWidth="2.5" />
      </mask>
      <path
        mask={`url(#${mask})`}
        d="M22 11h-4.17l3.24-3.24-1.41-1.42L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.93 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.42L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.42L17.83 13H22z"
      />
      <path d="M2 2 22 22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </SvgIcon>
  )
}
