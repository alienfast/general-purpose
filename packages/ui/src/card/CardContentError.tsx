import { CardContent, type CardContentProps } from '@mui/material'

import { UnmappedFormErrors } from '../error/UnmappedFormErrors.tsx'

export const CardContentError = (props: CardContentProps) => {
  return <UnmappedFormErrors component={CardContent as any} {...props} />
}
