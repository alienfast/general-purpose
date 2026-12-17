import { getGridUtilityClass, type SxProps, type Theme } from '@mui/material'
import type { Breakpoint } from '@mui/material/styles'
import { Item } from '../Layout.tsx'
import {
  ACTION_SPACER_CLASS,
  ActionButtons,
  type ActionButtonsProps,
  type SpacerProps,
} from './ActionButtons.tsx'

export type ItemActionButtonsProps = (ActionButtonsProps | SpacerProps) & {
  /**
   * Below the breakpoint, pull the cluster onto the stacked card's first line, top-right, so the actions share the
   * first field's line instead of pushing content down (at/above it the cluster stays a normal trailing grid cell).
   * `true` = `md`; pass a breakpoint to **match the row's reflow breakpoint** (e.g. `"sm"` for a full-width page list,
   * `"md"` for a dialog). The cluster stays in flow and takes its own width, so a long label wraps before it rather
   * than running under it — no call-site padding. A cluster that can't share line 1 with its siblings wraps onto a
   * line of its own, at the line start. Either way it keeps its real height, hanging into the row gap below its line.
   * Requires: every cell after the cluster is full width below the breakpoint; line 1 holds a visible cell (a leading
   * cell hidden below the breakpoint leaves the cluster alone at the top-left, covering whatever's there); and a row
   * whose cluster may wrap has a second full-width cell, so the wrapped cluster has a line below it to hang into.
   * No effect in a browser without CSS `:has()` — the cluster then renders as a plain trailing cell on its own line.
   */
  corner?: boolean | Breakpoint
}

/**
 * `ActionButtons` in its own trailing grid `<Item size="auto">` — the standard way a list row hangs its action
 * cluster. Use it everywhere an `<Item>` would otherwise wrap `<ActionButtons>` (data rows and header spacers
 * alike); it takes no styling knobs beyond `corner` on purpose — an actions cell that needs its own `<Item>`
 * styling (`sx`/`onBlur`) or a bare cluster in a `<Container>`/`<Stack>` is a deliberate deviation and stays a raw
 * `<ActionButtons>`. Conditional actions
 * belong in `buckets` (empty `buckets` renders nothing but keeps the column spacer), not an outer `{cond &&}`.
 *
 * `corner` reaches into its sibling cells from here (see `cornerSx`) — an exception to "the parent positions its
 * children", taken because the cluster's width varies per row and no call site should have to know it.
 */
export const ItemActionButtons = ({ corner, ...props }: ItemActionButtonsProps) => {
  const bp = corner === true ? 'md' : corner || undefined
  return (
    // Action buttons live inside forms; stop their blur (focusout) from bubbling to the form and firing
    // field-validation when the user clicks clear/delete/edit. A no-op outside a form.
    <Item onBlur={(e) => e.stopPropagation()} size="auto" sx={bp ? cornerSx(bp) : undefined}>
      {/* biome-ignore lint/plugin: this IS the Item-wrapped render that prefer-item-action-buttons points every call site to. */}
      <ActionButtons {...props} />
    </Item>
  )
}

const fullWidthCell = `.${getGridUtilityClass('grid-xs-12')}`

/**
 * Below `bp`, line 1 becomes the leading cells plus the cluster: a leading full-width cell turns into a grow cell so it
 * can share the line, and every later full-width cell is ordered below it. The reflow idiom (`xs: 12`) makes every later
 * cell full width; a non-full-width one would stay on line 1 — between the label and the cluster, or past the cluster
 * if it follows it in the DOM. Line 1 must hold a visible cell — a row whose leading cell is itself hidden below `bp`
 * leaves the cluster alone at the top-left.
 *
 * The cluster keeps its real height; `marginBottom` cancels the row gap below its line, so beside shorter content it
 * hangs into that gap instead of pushing the next line down, and a cluster that can't share line 1 wraps onto a line of
 * its own, at the line start. The container's last line has no gap below it, so there the cluster hangs below the
 * container — into the row's bottom padding, and past the row when it outgrows that line plus the padding (by up to the
 * row gap less the padding once wrapped) — which is why a row whose cluster may wrap needs a second full-width cell.
 * `marginLeft` cancels the column gap, so the label's space ends exactly at the cluster's left edge and only a label
 * that would reach the cluster wraps. Empty-bucket spacers (`ACTION_SPACER_CLASS`) are hidden — a stacked card has no
 * columns for them to align — so a cluster with no visible buttons contributes zero width. The whole block requires
 * CSS `:has()`: without it (older Firefox) none of this is emitted and the cluster is a plain trailing cell on its own
 * line — displaced, never overlapping.
 * `:first-of-type` rather than `:first-child` only because Emotion logs an SSR warning for the latter — every Grid cell
 * is a `div`, so the two select the same cell.
 */
const cornerSx =
  (bp: Breakpoint): SxProps<Theme> =>
  (theme) => ({
    [theme.breakpoints.down(bp)]: {
      '@supports selector(:has(*))': {
        alignSelf: 'flex-start',
        marginBottom: 'calc(-1 * var(--Grid-parent-rowSpacing))',
        marginLeft: 'calc(-1 * var(--Grid-parent-columnSpacing))',
        [`& .${ACTION_SPACER_CLASS}`]: { display: 'none' },
        // Keep one selector per key: Emotion leaves `&` unsubstituted in a comma-joined key, so that rule silently never matches.
        [`*:has(> &) > ${fullWidthCell}:first-of-type`]: {
          flexBasis: 0,
          flexGrow: 1,
          overflowWrap: 'anywhere',
        },
        [`*:has(> &) > ${fullWidthCell}:not(:first-of-type)`]: { order: 2 },
      },
    },
  })
