import DeleteIcon from '@mui/icons-material/Delete'
import DoneIcon from '@mui/icons-material/Done'
import FaceIcon from '@mui/icons-material/Face'
import TagFacesIcon from '@mui/icons-material/TagFaces'
import Avatar from '@mui/material/Avatar'
import Box from '@mui/material/Box'
import Chip, { type ChipProps } from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import { styled } from '@mui/material/styles'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import * as React from 'react'
import { Caption } from '../typo/index.tsx'
import { ChipShowcase } from './ChipShowcase.tsx'

const sizes = ['small', 'medium'] as const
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

// Styled component for Chip array example
const ListItem = styled('li')(({ theme }) => ({ m: theme.spacing(0.5) }))

interface ChipData {
  key: number
  label: string
}

const meta = {
  component: Chip,
  title: 'style-guide/Chip',
} satisfies Meta<typeof Chip>

export default meta
type Story = StoryObj<typeof meta>

export const All: Story = {
  render: () => {
    // State for Chip array example
    const [chipData, setChipData] = React.useState<readonly ChipData[]>([
      { key: 0, label: 'Angular' },
      { key: 1, label: 'jQuery' },
      { key: 2, label: 'Polymer' },
      { key: 3, label: 'React' },
      { key: 4, label: 'Vue.js' },
    ])

    const handleClick = () => {
      console.info('You clicked the Chip.')
    }

    const handleDelete = () => {
      console.info('You clicked the delete icon.')
    }

    const handleChipDelete = (chipToDelete: ChipData) => () => {
      setChipData((chips) => chips.filter((chip) => chip.key !== chipToDelete.key))
    }

    return (
      <div style={{ padding: '20px' }}>
        <h2>Color (small, medium)</h2>
        <Stack spacing={1}>
          {colors.map((color) => (
            <Stack direction="row" spacing={1} key={color} sx={{ alignItems: 'center' }}>
              <Caption>{color}:</Caption>
              {variants.map((variant) =>
                sizes.map((size) => (
                  <Chip
                    key={`${variant}-${size}-${color}`}
                    variant={variant}
                    size={size}
                    color={color}
                    label={size}
                  />
                )),
              )}
            </Stack>
          ))}
        </Stack>
        <h2>Clickable</h2>
        <Stack direction="row" spacing={1}>
          <Chip label="Clickable" onClick={handleClick} />
          <Chip label="Clickable" variant="outlined" onClick={handleClick} />
        </Stack>
        <h2>Deletable</h2>
        <Stack direction="row" spacing={1}>
          <Chip label="Deletable" onDelete={handleDelete} />
          <Chip label="Deletable" variant="outlined" onDelete={handleDelete} />
        </Stack>
        <h2>Clickable and deletable</h2>
        <Stack direction="row" spacing={1}>
          <Chip label="Clickable Deletable" onClick={handleClick} onDelete={handleDelete} />
          <Chip
            label="Clickable Deletable"
            variant="outlined"
            onClick={handleClick}
            onDelete={handleDelete}
          />
        </Stack>
        <h2>Clickable link</h2>
        <Stack direction="row" spacing={1}>
          <Chip label="Clickable Link" component="a" href="#basic-chip" clickable />
          <Chip
            label="Clickable Link"
            component="a"
            href="#basic-chip"
            variant="outlined"
            clickable
          />
        </Stack>
        <h2>Custom delete icon</h2>
        <Stack direction="row" spacing={1}>
          <Chip
            label="Custom delete icon"
            onClick={handleClick}
            onDelete={handleDelete}
            deleteIcon={<DoneIcon fontSize="large" />}
          />
          <Chip
            label="Custom delete icon"
            onClick={handleClick}
            onDelete={handleDelete}
            deleteIcon={<DeleteIcon fontSize="large" />}
            variant="outlined"
          />
        </Stack>
        <h2>Avatar chip</h2>
        <Stack direction="row" spacing={1}>
          <Chip avatar={<Avatar>M</Avatar>} label="Avatar" />
          <Chip
            avatar={<Avatar alt="Natacha" src="/static/images/avatar/1.jpg" />}
            label="Avatar"
            variant="outlined"
          />
        </Stack>
        <h2>Icon chip</h2>
        <Stack direction="row" spacing={1}>
          <Chip icon={<FaceIcon />} label="With Icon" />
          <Chip icon={<FaceIcon />} label="With Icon" variant="outlined" />
        </Stack>
        <h2>Color chip</h2>
        <Stack spacing={1} sx={{ alignItems: 'center' }}>
          <Stack direction="row" spacing={1}>
            <Chip label="primary" color="primary" />
            <Chip label="success" color="success" />
          </Stack>
          <Stack direction="row" spacing={1}>
            <Chip label="primary" color="primary" variant="outlined" />
            <Chip label="success" color="success" variant="outlined" />
          </Stack>
        </Stack>
        <h2>All colors</h2>
        <Stack sx={{ alignItems: 'center' }}>
          {variants.map((variant) => (
            <Stack
              key={variant ?? 'filled'}
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ flexWrap: 'wrap' }}
            >
              {colors.map((color) => (
                <Chip key={color} label={color} color={color} variant={variant} />
              ))}
            </Stack>
          ))}
        </Stack>
        <h2>All colors with badges</h2>
        <ChipShowcase />
        <h2>Sizes chip</h2>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          {sizes.map((size) => (
            <Chip key={size} label={size} size={size} />
          ))}
          {sizes.map((size) => (
            <Chip key={`${size}-outlined`} label={size} size={size} variant="outlined" />
          ))}
        </Stack>
        <h2>Multiline chip</h2>
        <Box sx={{ width: 100 }}>
          <Chip
            sx={{ '& .MuiChip-label': { display: 'block', whiteSpace: 'normal' }, height: 'auto' }}
            label="This is a chip that has multiple lines."
          />
        </Box>
        <h2>Chip array</h2>
        <Paper
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            listStyle: 'none',
            m: 0,
            p: 0.5,
          }}
          component="ul"
        >
          {chipData.map((data) => {
            const icon = data.label === 'React' ? <TagFacesIcon fontSize="large" /> : undefined

            return (
              <ListItem key={data.key}>
                <Chip
                  icon={icon}
                  label={data.label}
                  onDelete={data.label === 'React' ? undefined : handleChipDelete(data)}
                />
              </ListItem>
            )
          })}
        </Paper>
        <h2>Disabled chips</h2>
        <Stack direction="row" spacing={1}>
          <Chip label="Disabled" disabled />
          <Chip label="Disabled" variant="outlined" disabled />
          <Chip label="Disabled Clickable" onClick={handleClick} disabled />
          <Chip label="Disabled Deletable" onDelete={handleDelete} disabled />
        </Stack>
      </div>
    )
  },
}
