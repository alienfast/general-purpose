import { Box, Stack, useTheme } from '@mui/material'
import { Caption, H6, Subtitle2 } from '../typo/index.tsx'

interface ColorBoxProps {
  label: string
  color: string
  showBorder?: boolean
}

function ColorBox({ label, color, showBorder = false }: ColorBoxProps) {
  const theme = useTheme()

  // Calculate contrast text - handle rgba colors by compositing over white
  let textColor: string
  try {
    // For rgba colors, composite over white to get effective color
    const rgbaMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/)
    if (rgbaMatch) {
      const [, r, g, b, a = '1'] = rgbaMatch
      const alpha = Number.parseFloat(a)
      // Composite over white (255, 255, 255)
      const effectiveR = Math.round(Number(r) * alpha + 255 * (1 - alpha))
      const effectiveG = Math.round(Number(g) * alpha + 255 * (1 - alpha))
      const effectiveB = Math.round(Number(b) * alpha + 255 * (1 - alpha))
      const effectiveHex = `#${effectiveR.toString(16).padStart(2, '0')}${effectiveG.toString(16).padStart(2, '0')}${effectiveB.toString(16).padStart(2, '0')}`
      textColor = theme.palette.getContrastText(effectiveHex)
    } else {
      textColor = theme.palette.getContrastText(color)
    }
  } catch {
    textColor = theme.palette.text.primary
  }

  return (
    <Stack
      spacing={0}
      sx={{
        bgcolor: color,
        border: showBorder ? '1px solid rgba(0, 0, 0, 0.12)' : 'none',
        borderRadius: 1,
        height: 70,
        justifyContent: 'flex-end',
        p: 1,
        width: 90,
      }}
    >
      {/* biome-ignore lint/plugin: style-guide swatch micro-label — sub-caption sizing to fit the fixed swatch chip */}
      <Caption
        sx={{
          color: textColor,
          fontSize: '0.65rem',
          lineHeight: 1.2,
        }}
      >
        {label}
      </Caption>
      {/* biome-ignore lint/plugin: style-guide swatch hex readout — sub-caption monospace to fit the fixed swatch chip */}
      <Caption
        sx={{
          color: textColor,
          fontFamily: 'monospace',
          fontSize: '0.6rem',
          lineHeight: 1.2,
          opacity: 0.7,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {color}
      </Caption>
    </Stack>
  )
}

const mainColors = [
  { color: 'primary', name: 'Primary' },
  { color: 'secondary', name: 'Secondary' },
  { color: 'error', name: 'Error' },
  { color: 'warning', name: 'Warning' },
  { color: 'info', name: 'Info' },
  { color: 'success', name: 'Success' },
] as const

const greyNumeric = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900] as const
const greyAccent = ['A100', 'A200', 'A400', 'A700'] as const

export function PaletteShowcase() {
  const theme = useTheme()

  return (
    <Stack direction="row" spacing={4}>
      {/* Left Column - Main Colors & Others */}
      <Stack spacing={0}>
        {/* Main Colors */}
        <H6 sx={{ mb: 2 }}>Main Colors</H6>
        <Stack>
          {mainColors.map(({ name, color }) => {
            const paletteColor = theme.palette[color]
            return (
              <Box key={color}>
                <Subtitle2 sx={{ mb: 1 }}>{name}</Subtitle2>
                <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
                  <ColorBox label="light" color={paletteColor.light} showBorder />
                  <ColorBox label="main" color={paletteColor.main} />
                  <ColorBox label="dark" color={paletteColor.dark} />
                  <ColorBox label="contrastText" color={paletteColor.contrastText} showBorder />
                </Stack>
              </Box>
            )
          })}
        </Stack>

        {/* Background */}
        <H6 sx={{ mb: 2, mt: 4 }}>Background</H6>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <ColorBox label="default" color={theme.palette.background.default} showBorder />
          <ColorBox label="paper" color={theme.palette.background.paper} showBorder />
        </Stack>

        {/* Text */}
        <H6 sx={{ mb: 2, mt: 4 }}>Text</H6>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <ColorBox label="primary" color={theme.palette.text.primary} showBorder />
          <ColorBox label="secondary" color={theme.palette.text.secondary} showBorder />
          <ColorBox label="disabled" color={theme.palette.text.disabled} showBorder />
        </Stack>

        {/* Action */}
        <H6 sx={{ mb: 2, mt: 4 }}>Action</H6>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <ColorBox label="active" color={theme.palette.action.active} showBorder />
          <ColorBox label="hover" color={theme.palette.action.hover} showBorder />
          <ColorBox label="selected" color={theme.palette.action.selected} showBorder />
          <ColorBox label="disabled" color={theme.palette.action.disabled} showBorder />
          <ColorBox label="disabledBg" color={theme.palette.action.disabledBackground} showBorder />
          <ColorBox label="focus" color={theme.palette.action.focus} showBorder />
        </Stack>

        {/* Divider */}
        <H6 sx={{ mb: 2, mt: 4 }}>Divider</H6>
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <ColorBox label="divider" color={theme.palette.divider} showBorder />
        </Stack>
      </Stack>

      {/* Right Column - Grey Palette */}
      <Stack spacing={0}>
        <H6 sx={{ mb: 2 }}>Grey</H6>
        <Stack direction="row" spacing={1}>
          <Stack spacing={1}>
            {greyNumeric.map((key) => {
              const color = theme.palette.grey[key]
              const isLight = key <= 400
              return <ColorBox key={key} label={String(key)} color={color} showBorder={isLight} />
            })}
          </Stack>
          <Stack spacing={1}>
            {greyAccent.map((key) => {
              const color = theme.palette.grey[key]
              return <ColorBox key={key} label={key} color={color} showBorder />
            })}
          </Stack>
        </Stack>
      </Stack>
    </Stack>
  )
}
