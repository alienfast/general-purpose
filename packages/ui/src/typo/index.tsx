import { styled } from '@mui/material/styles'
import { createTypography } from './createTypography.tsx'

/** Inline span that inherits all text styles from parent, with `sx` prop support */
export const Span = styled(createTypography('Span', 'body1', 'span'))({
  fontFamily: 'inherit',
  fontSize: 'inherit',
  fontWeight: 'inherit',
  letterSpacing: 'inherit',
  lineHeight: 'inherit',
})

/** Inline bold emphasis — inherits size/family from parent. The sanctioned replacement for `<Span sx={{ fontWeight: N }}>`; weight is fixed so emphasis stays uniform. */
export const Strong = styled(createTypography('Strong', 'body1', 'strong'))({
  fontFamily: 'inherit',
  fontSize: 'inherit',
  fontWeight: 600,
  letterSpacing: 'inherit',
  lineHeight: 'inherit',
})

/** Inline italic — read-only values, caveats, placeholders. The sanctioned replacement for `sx={{ fontStyle: 'italic' }}`. */
export const Em = styled(createTypography('Em', 'body1', 'em'))({
  fontFamily: 'inherit',
  fontSize: 'inherit',
  fontStyle: 'italic',
  fontWeight: 'inherit',
  letterSpacing: 'inherit',
  lineHeight: 'inherit',
})

export const Monospace = styled(Span)({
  fontFamily: 'monospace',
})

/**
 * Displays a value with leading asterisks in monospace font.
 * Splits the value at the boundary between asterisks and other characters, inside one inline element: as two
 * siblings, a flex or grid parent would lay the mask and the digits out as separate items on separate lines.
 */
export const MaskedValue = ({ children }: { children: string }) => {
  const match = children.match(/^(\*+)(.*)$/)
  if (!match) return <>{children}</>

  const [, asterisks, remainder] = match
  return (
    <Span>
      <Monospace>{asterisks}</Monospace>
      {remainder}
    </Span>
  )
}

export const H1 = createTypography('H1', 'h1', 'h1') // display4
export const H2 = createTypography('H2', 'h2', 'h2') // display3
export const H3 = createTypography('H3', 'h3', 'h3') // display2
export const H4 = createTypography('H4', 'h4', 'h4') // display1
export const H5 = createTypography('H5', 'h5', 'h5') // headline
export const H6 = createTypography('H6', 'h6', 'h6') // title
export const Subtitle1 = createTypography('Subtitle1', 'subtitle1', 'p') // subheading
export const Subtitle2 = createTypography('Subtitle2', 'subtitle2', 'p') // subheading2
export const B1 = createTypography('Body1', 'body1', 'p')
export const B2 = createTypography('Body2', 'body2', 'p') // default typo
export const Caption = createTypography('Caption', 'caption', 'span')
export const Overline = createTypography('Overline', 'overline', 'span')

export const P = createTypography('P', 'body2', 'p') // provide general Typography with altered body2 as default (instead of body1)

export { createTypography } from './createTypography.tsx'
