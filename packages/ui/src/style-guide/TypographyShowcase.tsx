import { Container, Item } from '@alienfast/ui/Layout'
import { B1, Caption, Em, Monospace, P, Strong } from '@alienfast/ui/typo'
import { Stack, Typography, type TypographyProps } from '@mui/material'
import { useEffect, useRef, useState } from 'react'

function mapWeightToLabel(weight: number): string {
  switch (weight) {
    case 300:
      return 'Light'
    case 400:
      return 'Normal'
    case 500:
      return 'Medium'
    case 700:
      return 'Bold'
    default:
      return weight.toString()
  }
}

interface ComputedStyles {
  fontSizeRem: string
  fontSizePx: string
  fontWeight: string
  weightLabel: string
}

function TypographySample({ variant }: { variant: TypographyProps['variant'] }) {
  const [computed, setComputed] = useState<ComputedStyles | null>(null)
  const typographyRef = useRef<HTMLElement>(null)

  useEffect(() => {
    const element = typographyRef.current
    if (!element) {
      setComputed(null)
      return
    }

    const styles = window.getComputedStyle(element)
    const fontSizePx = styles.fontSize
    const pxValue = Number.parseFloat(fontSizePx)
    const rootFontSize = Number.parseFloat(
      window.getComputedStyle(document.documentElement).fontSize,
    )
    const fontSizeRem = `${(pxValue / rootFontSize).toFixed(3)}rem`
    const fontWeight = styles.fontWeight
    const weightLabel = mapWeightToLabel(Number.parseInt(fontWeight, 10))

    setComputed({ fontSizePx, fontSizeRem, fontWeight, weightLabel })
  }, [])

  return (
    <Container direction="row" spacing={0} sx={{ alignItems: 'center', mt: 1 }}>
      <Item size={{ lg: 1, md: 2, xs: 3 }}>
        <code>{variant}</code>
      </Item>
      <Item size={{ lg: 11, md: 10, xs: 9 }}>
        <Stack spacing={0} sx={{ alignItems: 'flex-start' }}>
          <Typography ref={typographyRef} variant={variant}>
            Lorem ipsum
          </Typography>
          <Caption>
            {computed
              ? `${computed.fontSizeRem} (${computed.fontSizePx}) ${computed.fontWeight} ${computed.weightLabel}`
              : 'Computing...'}
          </Caption>
        </Stack>
      </Item>
    </Container>
  )
}

const typographyVariants = [
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'subtitle1',
  'subtitle2',
  'body1',
  'body2',
  'button',
  'caption',
  'overline',
] as const

export function TypographyShowcase() {
  return (
    <div>
      <P>
        References:{' '}
        <a href="https://m2.material.io/design/typography/the-type-system.html#type-scale">Spec</a>,{' '}
        <a href="https://mui.com/material-ui/customization/typography/">MUI Typography</a>
      </P>
      {typographyVariants.map((variant) => (
        <TypographySample key={variant} variant={variant} />
      ))}
      <Container direction="row" spacing={0} sx={{ alignItems: 'center', mt: 1 }}>
        <Item size={{ lg: 1, md: 2, xs: 3 }}>
          <code>inline</code>
        </Item>
        <Item size={{ lg: 11, md: 10, xs: 9 }}>
          <B1>
            Inline emphasis inherits the surrounding size: <Strong>Strong (600)</Strong>,{' '}
            <Em>Em (italic)</Em>, <Monospace>Monospace</Monospace>.
          </B1>
        </Item>
      </Container>
    </div>
  )
}
