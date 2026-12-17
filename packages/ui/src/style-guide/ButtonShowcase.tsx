import Button, { type ButtonProps } from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import { Caption } from '../typo/index.tsx'

const sizes = ['small', 'medium', 'large'] as const
const variants = ['text', 'contained', 'outlined'] as const
const colors: ButtonProps['color'][] = [
  'inherit',
  'primary',
  'secondary',
  'success',
  'error',
  'info',
  'warning',
]

export function ButtonShowcase() {
  return (
    <Stack spacing={1}>
      {colors.map((color) => (
        <Stack direction="row" spacing={1} key={color} sx={{ alignItems: 'center' }}>
          <Caption>{color}:</Caption>
          {variants.map((variant) =>
            sizes.map((size) => (
              <Button
                key={`${variant}-${size}-${color}`}
                variant={variant}
                size={size}
                color={color}
              >
                {size}
              </Button>
            )),
          )}
        </Stack>
      ))}
    </Stack>
  )
}
