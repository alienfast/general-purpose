import { InputAdornment } from '@mui/material'

import { Num, type NumProps } from './Num.tsx'

const inputSlotProps = { startAdornment: <InputAdornment position="start">$</InputAdornment> }

export interface MoneyProps extends NumProps {
  adorned?: boolean
}

export const Money = (props: MoneyProps) => {
  const { adorned, ...rest } = props
  // Default to two fixed decimal places so amounts always read as currency (0.5 -> 0.50).
  // Listed before the spread so callers can still override decimalScale/fixedDecimalScale.
  if (adorned) {
    return (
      <Num
        decimalScale={2}
        fixedDecimalScale
        {...rest}
        thousandSeparator=","
        slotProps={{ input: inputSlotProps }}
      />
    )
  } else {
    return <Num decimalScale={2} fixedDecimalScale {...props} thousandSeparator="," prefix="$" />
  }
}
