import type { TypographyProps } from '@mui/material'

import { sxxRest } from '../ExtendMui.ts'
import { H1 } from '../typo/index.tsx'

export const SinglePurposeTitle = (props: TypographyProps<'h1', { component?: 'h1' }>) => {
  return <H1 {...sxxRest({}, props)} />
}
