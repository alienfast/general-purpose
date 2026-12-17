import { InputAdornment } from '@mui/material'

import { Num, type NumProps } from './Num.tsx'

const inputSlotProps = { endAdornment: <InputAdornment position="end">%</InputAdornment> }

export interface PercentageProps extends NumProps {
  adorned?: boolean
}

export const Percentage = (props: PercentageProps) => {
  const { adorned } = props
  if (adorned) {
    return <Num {...props} allowNegative={false} slotProps={{ input: inputSlotProps }} />
  } else {
    return <Num {...props} allowNegative={false} suffix=" %" />
  }
}
