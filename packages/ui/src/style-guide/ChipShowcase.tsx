import Chip, { type ChipProps } from '@mui/material/Chip'
import Stack from '@mui/material/Stack'

const variants = [undefined, 'outlined'] as const
const colors: ChipProps['color'][] = [
  'default',
  'primary',
  'secondary',
  'success',
  'error',
  'info',
  'warning',
]

export function ChipShowcase() {
  return (
    <Stack sx={{ alignItems: 'center' }}>
      {variants.map((variant) => (
        <Stack key={variant ?? 'filled'} direction="row" useFlexGap sx={{ flexWrap: 'wrap' }}>
          {colors.map((color) => (
            <Chip key={color} label={color} color={color} variant={variant} />
          ))}
        </Stack>
      ))}
    </Stack>
  )
}
