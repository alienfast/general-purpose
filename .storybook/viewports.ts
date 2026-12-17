import { INITIAL_VIEWPORTS, type Viewport, type ViewportMap } from 'storybook/viewport'

// addon-vitest reads an entry's dimensions only when both are set, and otherwise falls back to its own default, so every custom entry names a height.
const desktop = (name: string, width: number): Viewport => ({
  name: `${name} (${width})`,
  styles: { height: '900px', width: `${width}px` },
  type: 'desktop',
})

/** One entry per MUI breakpoint, plus the 320px reflow width of WCAG 1.4.10 and the narrowest width `md` applies at. */
/* biome-ignore assist/source/useSortedKeys: narrow to wide is the order the viewport menu shows */
export const viewports: ViewportMap = {
  reflow: { name: 'reflow (320)', styles: { height: '568px', width: '320px' }, type: 'mobile' },
  xs: { ...INITIAL_VIEWPORTS.iphonexsmax, name: 'xs (iPhone XS Max)' },
  sm: { ...INITIAL_VIEWPORTS.ipad, name: 'sm (iPad)' },
  md: { ...INITIAL_VIEWPORTS.ipad12p, name: 'md (iPad Pro 12.9)' },
  mdLow: desktop('md low', 900),
  // A dialog's paper, clamped to the viewport less its two 32px gutters, is exactly 900px here.
  mdFloor: desktop('md floor', 964),
  lg: desktop('lg', 1440),
  xl: desktop('xl', 1920),
}
