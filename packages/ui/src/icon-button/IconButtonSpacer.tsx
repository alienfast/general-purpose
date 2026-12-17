import { Box } from '@mui/material'

/**
 * Occupy the space of a single icon button without presenting anything
 */
export const IconButtonSpacer = () => {
  return (
    // biome-ignore lint/plugin: structural inline spacer occupying one icon button's footprint — not text, so the Typo Span (inline text) doesn't apply
    <Box component="span" sx={{ flex: '0 0 auto', height: 6, p: 0, width: 6 }}>
      &nbsp;
    </Box>
  )
}
