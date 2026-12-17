/**
 * WCAG 2.x contrast for plays that assert a computed color pair clears the 1.4.3 text threshold. Shared so the style guide and the components that draw
 * their own label colors measure with one formula rather than a copy per story file.
 */

// MUI derives `.dark` with color-mix, which computes to a color space (oklch) an rgb() parse cannot read, so a 1x1 canvas converts any CSS color to sRGB.
const channels = (color: string): [number, number, number] => {
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (context == null) throw new Error('expected a 2d canvas context')
  // A canvas ignores a fillStyle it cannot parse and keeps its default black, which would score as a passing contrast.
  if (!CSS.supports('color', color)) throw new Error(`expected a CSS color, got '${color}'`)
  context.fillStyle = color
  context.fillRect(0, 0, 1, 1)
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data
  if (a !== 255) throw new Error(`expected an opaque color, got ${color}`)
  return [r ?? 0, g ?? 0, b ?? 0]
}

const luminance = (color: string): number => {
  const [r, g, b] = channels(color).map((value) => {
    const unit = value / 255
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0)
}

export const contrast = (foreground: string, background: string): number => {
  const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return ((lighter ?? 0) + 0.05) / ((darker ?? 0) + 0.05)
}

export const WCAG_AA_TEXT = 4.5
