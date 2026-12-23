/**
 * Assertion tests for what the layout and row components take from a host theme, no Chromatic snapshots: each value has a stock default that a spec story
 * already renders, so only the computed style tells a themed one apart.
 */
import { List, ThemeProvider } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, within } from 'storybook/test'
import { createTheme } from './createTheme.ts'
import { Container, Item } from './Layout.tsx'
import { ListHeader } from './list/ListHeader.tsx'
import { NavButton } from './nav/NavButton.tsx'
import { Chromatic } from './test/Chromatic.ts'

const stock = createTheme({})
const host = createTheme(
  {},
  { components: { MuiGrid: { defaultProps: { spacing: 2 } } }, shape: { borderRadius: 8 } },
)

const meta = {
  component: Container,
  parameters: { ...Chromatic.behavior },
  title: 'ui/Layout',
} satisfies Meta<typeof Container>

export default meta
type Story = StoryObj<typeof meta>

/** Container's gap: the theme's `MuiGrid` default when it has one, 2.5 units when it has none, and the caller's own `spacing`, zero included, over both. */
export const ContainerSpacingFollowsTheme: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const gapOf = (testId: string) => getComputedStyle(canvas.getByTestId(testId)).columnGap
    expect(gapOf('stock')).toBe('20px')
    expect(gapOf('host')).toBe('16px')
    expect(gapOf('host-explicit')).toBe('8px')
    expect(gapOf('host-zero')).toBe('0px')
  },
  render: () => (
    <>
      <ThemeProvider theme={stock}>
        <Container data-testid="stock">
          <Item>stock</Item>
        </Container>
      </ThemeProvider>
      <ThemeProvider theme={host}>
        <Container data-testid="host">
          <Item>host</Item>
        </Container>
        <Container data-testid="host-explicit" spacing={1}>
          <Item>explicit</Item>
        </Container>
        <Container data-testid="host-zero" spacing={0}>
          <Item>zero</Item>
        </Container>
      </ThemeProvider>
    </>
  ),
}

/** Corners follow `shape.borderRadius`; ListHeader rounds its top corners only, so its square bottom has to survive the shorthand. */
export const CornersFollowThemeShape: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const radiusOf = (testId: string) => getComputedStyle(canvas.getByTestId(testId)).borderRadius
    expect(radiusOf('stock-header')).toBe('4px 4px 0px 0px')
    expect(radiusOf('host-header')).toBe('8px 8px 0px 0px')
    expect(radiusOf('stock-nav')).toBe('4px')
    expect(radiusOf('host-nav')).toBe('8px')
  },
  render: () => (
    <>
      {Object.entries({ host, stock }).map(([name, theme]) => (
        <ThemeProvider key={name} theme={theme}>
          <List>
            <ListHeader data-testid={`${name}-header`}>{name}</ListHeader>
          </List>
          <NavButton data-testid={`${name}-nav`}>{name}</NavButton>
        </ThemeProvider>
      ))}
    </>
  ),
}
