import AddShoppingCartIcon from '@mui/icons-material/AddShoppingCart'
import AlarmIcon from '@mui/icons-material/Alarm'
import DeleteIcon from '@mui/icons-material/Delete'
import Fingerprint from '@mui/icons-material/Fingerprint'
import SendIcon from '@mui/icons-material/Send'
import Button from '@mui/material/Button'
import IconButton from '@mui/material/IconButton'
import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { ButtonShowcase } from './ButtonShowcase.tsx'

const meta = {
  component: Button,
  title: 'style-guide/Buttons',
} satisfies Meta<typeof Button>

export default meta
type Story = StoryObj<typeof meta>

const sizes = ['small', 'medium', 'large'] as const
const variants = ['text', 'contained', 'outlined'] as const

export const All: Story = {
  render: () => {
    return (
      <div style={{ padding: '20px' }}>
        <h2>Color (small, medium, large)</h2>
        <ButtonShowcase />
        <h2>Text button</h2>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Button>Primary</Button>
          <Button disabled>Disabled</Button>
          <Button href="#text-buttons">Link</Button>
        </Stack>
        <h2>Contained button</h2>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Button variant="contained" size="small">
            Small
          </Button>
          <Button variant="contained">Default</Button>
          <Button variant="contained" size="large">
            Large
          </Button>
          <Button variant="contained" disabled>
            Disabled
          </Button>
          <Button variant="contained" href="#contained-buttons">
            Link
          </Button>
        </Stack>
        <h2>Outlined button</h2>
        <Stack direction="row" sx={{ alignItems: 'center' }}>
          <Button variant="outlined">Primary</Button>
          <Button variant="outlined" disabled>
            Disabled
          </Button>
          <Button variant="outlined" href="#outlined-buttons">
            Link
          </Button>
        </Stack>
        <h2>Buttons with icons and label</h2>
        <Stack>
          {variants
            .filter((name) => name !== 'text')
            .map((variant) => {
              return (
                <Stack direction="row" spacing={1} key={variant} sx={{ alignItems: 'center' }}>
                  {sizes.map((size) => (
                    <>
                      <Button
                        key={`${variant}-${size}-start`}
                        variant={variant}
                        size={size}
                        startIcon={<DeleteIcon />}
                      >
                        {size}
                      </Button>

                      <Button
                        key={`${variant}-${size}-end`}
                        variant={variant}
                        size={size}
                        endIcon={<SendIcon />}
                      >
                        {size}
                      </Button>
                    </>
                  ))}
                </Stack>
              )
            })}
        </Stack>
        <h2>Icon button</h2>
        <Stack direction="row" spacing={1}>
          <IconButton aria-label="delete">
            <DeleteIcon fontSize="large" />
          </IconButton>
          <IconButton aria-label="delete" disabled color="primary">
            <DeleteIcon fontSize="large" />
          </IconButton>
          <IconButton color="secondary" aria-label="add an alarm">
            <AlarmIcon fontSize="large" />
          </IconButton>
          <IconButton color="primary" aria-label="add to shopping cart">
            <AddShoppingCartIcon fontSize="large" />
          </IconButton>
        </Stack>
        <h2>Icon Button Sizes</h2>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <IconButton aria-label="delete" size="small">
            <DeleteIcon fontSize="inherit" />
          </IconButton>
          <IconButton aria-label="delete" size="small">
            <DeleteIcon fontSize="small" />
          </IconButton>
          <IconButton aria-label="delete" size="large">
            <DeleteIcon fontSize="large" />
          </IconButton>
          <IconButton aria-label="delete" size="large">
            <DeleteIcon fontSize="inherit" />
          </IconButton>
        </Stack>
        <h2>Icon Button Colors</h2>
        <Stack direction="row" spacing={1}>
          <IconButton aria-label="fingerprint" color="secondary">
            <Fingerprint fontSize="large" />
          </IconButton>
          <IconButton aria-label="fingerprint" color="success">
            <Fingerprint fontSize="large" />
          </IconButton>
        </Stack>
      </div>
    )
  },
}
