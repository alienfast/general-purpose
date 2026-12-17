import { IconButton, type IconButtonProps, SvgIcon, type SxProps, type Theme } from '@mui/material'
import { type KeyboardEvent, memo, type SyntheticEvent } from 'react'
import {
  type ActionType,
  AddIconActionButton,
  ArchiveIconActionButton,
  ArticleIconActionButton,
  AttachIconActionButton,
  CancelIconActionButton,
  CheckIconActionButton,
  ClearIconActionButton,
  CopyIconActionButton,
  DeleteIconActionButton,
  DoneIconActionButton,
  EditIconActionButton,
  ExpireIconActionButton,
  HistoryIconActionButton,
  ManageAccessIconActionButton,
  MergeIconActionButton,
  MoveDownIconActionButton,
  MoveUpIconActionButton,
  NoteAddIconActionButton,
  RestartIconActionButton,
  RestoreIconActionButton,
  RevokeIconActionButton,
  SendIconActionButton,
  SwapIconActionButton,
  UnlinkIconActionButton,
  UploadIconActionButton,
  ViewIconActionButton,
} from '../icon-action-button/index.ts'
import { Container, Item } from '../Layout.tsx'
import { OverflowMenu, type OverflowMenuItem } from '../menu/OverflowMenu.tsx'

export type { ActionType }

export interface ActionConfig {
  type: ActionType
  hoverOnly?: boolean
  onClick: NonNullable<IconButtonProps['onClick']>
  tooltip?: string
  color?: IconButtonProps['color']
  disabled?: boolean
}

export interface BucketConfig {
  actions: ActionConfig[]
}

/** The overflow (⋮) menu appended after the visible action buckets. Groups secondary actions behind a kebab. */
export interface OverflowConfig {
  /** Accessible name + tooltip for the ⋮ trigger (translated by the caller). */
  tooltip: string
  /** See `OverflowMenuProps.ariaLabel` — overrides the trigger's accessible name without changing its tooltip. */
  ariaLabel?: string
  items: OverflowMenuItem[]
}

export interface ActionButtonsProps {
  name: string
  buckets: BucketConfig[]
  /** Secondary actions grouped behind a trailing ⋮ menu (rendered inside the same `.actions` cluster). */
  overflow?: OverflowConfig
  size?: IconButtonProps['size']
  sx?: SxProps<Theme>
}

export interface SpacerProps {
  size?: IconButtonProps['size']
  /**
   * The footprint to hold open — normally a header's, over rows whose clusters it must line up with. A number reserves that
   * many one-button buckets, which matches rows whose buckets each hold a single action (the common case). An array reserves
   * one bucket per entry, holding that many button slots side by side: use it when a header sits over rows whose buckets hold
   * more than one button, since buttons within a bucket abut while buckets are separated by the cluster's gap, so the
   * per-bucket button counts decide the width, not the total. Array entries must be positive integers — a row's empty bucket
   * still renders one slot, so there is no zero-width bucket to mirror — and anything else throws.
   */
  buckets: number | readonly number[]
  /** `name` is what selects action mode, so a spacer must not carry one. */
  name?: never
}

/** Typed against ACTION_ICONS' keys, so a new action type cannot ship without the button that renders it. */
export const ACTION_BUTTON_MAP = {
  add: AddIconActionButton,
  archive: ArchiveIconActionButton,
  article: ArticleIconActionButton,
  attach: AttachIconActionButton,
  cancel: CancelIconActionButton,
  check: CheckIconActionButton,
  clear: ClearIconActionButton,
  copy: CopyIconActionButton,
  delete: DeleteIconActionButton,
  done: DoneIconActionButton,
  edit: EditIconActionButton,
  expire: ExpireIconActionButton,
  history: HistoryIconActionButton,
  manageAccess: ManageAccessIconActionButton,
  merge: MergeIconActionButton,
  moveDown: MoveDownIconActionButton,
  moveUp: MoveUpIconActionButton,
  note: NoteAddIconActionButton,
  restart: RestartIconActionButton,
  restore: RestoreIconActionButton,
  revoke: RevokeIconActionButton,
  send: SendIconActionButton,
  swap: SwapIconActionButton,
  unlink: UnlinkIconActionButton,
  upload: UploadIconActionButton,
  view: ViewIconActionButton,
} as const satisfies Record<ActionType, typeof ViewIconActionButton>

/** Marker on a spacer `<Item>` (an empty bucket's, or any spacer-mode bucket), hidden by `ItemActionButtons`' `cornerSx` below its breakpoint — a
 * stacked card has no columns for a spacer to hold open, so a `corner` cluster with no visible buttons collapses. */
export const ACTION_SPACER_CLASS = 'UiActionSpacer-root' as const

/**
 * Invisible placeholder occupying exactly the width a real IconActionButton renders at this size, so a
 * header's spacer column lines up with the action buttons in the rows below. It renders the same MUI
 * IconButton + icon geometry rather than a hardcoded dimension, so it can never drift out of sync when the
 * icon sizes change.
 */
const ButtonSpacer = ({ size }: { size?: IconButtonProps['size'] }) => (
  <IconButton aria-hidden size={size} sx={{ visibility: 'hidden' }}>
    <SvgIcon fontSize={size} />
  </IconButton>
)

// `position: relative` and `zIndex: 1` keep the cluster's own area (inter-bucket gaps, padding) above a row-wide link overlay. They live here rather than
// in a theme rule on `.actions` because such a rule is a descendant selector of the row, whose specificity would beat a caller's `sx` and pin every cluster
// in flow (a caller may position its cluster absolutely).
const clusterSx = {
  alignItems: 'center',
  justifyContent: 'flex-end',
  position: 'relative',
  zIndex: 1,
} as const

// Each Enter keydown produces a keypress that activates a native button, repeats included; preventDefault on the keydown stops that keypress and its click.
// Real browsers flag repeats with `event.repeat`; the held-key clause also covers keyboards that never set it. Any keyup, a blur or a focus clears the held
// state, so a lost Enter keyup is recovered by the next keyup, blur or focus on the button.
const enterDown = new WeakSet<Element>()

const handleActionKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
  if (event.key !== 'Enter') return
  if (event.repeat || enterDown.has(event.currentTarget)) {
    event.preventDefault()
    return
  }
  enterDown.add(event.currentTarget)
}

const handleActionKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
  enterDown.delete(event.currentTarget)
}

const handleActionFocusChange = (event: SyntheticEvent<HTMLButtonElement>) => {
  enterDown.delete(event.currentTarget)
}

/** A spacer's buckets as per-bucket slot counts — the numeric form is that many one-slot buckets. */
const spacerSlots = (buckets: SpacerProps['buckets']): readonly number[] => {
  if (typeof buckets === 'number') return Array.from({ length: buckets }, () => 1)
  for (const slots of buckets) {
    if (!Number.isInteger(slots) || slots < 1) {
      throw new Error(
        `ActionButtons spacer bucket must hold a positive integer slot count, got ${slots}`,
      )
    }
  }
  return buckets
}

interface ActionControlProps {
  action: ActionConfig
  name: string
  size: IconButtonProps['size']
}

// Keyed by `action.type` at the call site, so a disabled flip keeps the control mounted and a type flip remounts it.
const ActionControl = ({ action, name, size }: ActionControlProps) => {
  const ButtonComponent = ACTION_BUTTON_MAP[action.type]
  // A disabled action can't be hovered, so hoverOnly (reveal-on-hover-only) would leave it permanently
  // invisible — suppress it for disabled actions rather than letting the two combine into a dead control.
  const hoverOnly = action.disabled === true ? false : action.hoverOnly

  return (
    <ButtonComponent
      color={action.color}
      disabled={action.disabled}
      hoverOnly={hoverOnly}
      id={`${action.type}-${name}`}
      onBlur={handleActionFocusChange}
      onClick={action.onClick}
      onFocus={handleActionFocusChange}
      onKeyDown={handleActionKeyDown}
      onKeyUp={handleActionKeyUp}
      size={size}
      tooltip={action.tooltip}
    />
  )
}

interface ActionOverflowProps {
  name: string
  overflow: OverflowConfig
  size: IconButtonProps['size']
}

const ActionOverflow = ({ name, overflow, size }: ActionOverflowProps) => (
  <OverflowMenu
    id={`overflow-${name}`}
    tooltip={overflow.tooltip}
    ariaLabel={overflow.ariaLabel}
    items={overflow.items}
    size={size}
  />
)

export const ActionButtons = memo((props: ActionButtonsProps | SpacerProps) => {
  const { size = 'medium' } = props

  // Keyed on `name` rather than on the shape of `buckets`: an action-mode call may pass an empty buckets array (an
  // overflow-only cluster), which an array test alone would misread as a spacer.
  if (props.name === undefined) {
    return (
      <Container className="actions" spacing={1} wrap="nowrap" sx={clusterSx}>
        {spacerSlots(props.buckets).map((slots, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: spacer slots are positional by design
          <Item key={index} size="auto" className={ACTION_SPACER_CLASS}>
            {Array.from({ length: slots }, (_, slot) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: spacer slots are positional by design
              <ButtonSpacer key={slot} size={size} />
            ))}
          </Item>
        ))}
      </Container>
    )
  }

  const { buckets, name, overflow, sx } = props

  const hasOverflow = overflow != null && overflow.items.length > 0

  // Never short-circuit to null for an all-empty buckets array — each empty bucket renders a ButtonSpacer
  // below, so the cluster holds its fixed column width and the action column (plus anything laid out beside
  // it: status badges, status text) stays aligned across rows where some have actions and some don't — except
  // a `corner` cluster below its breakpoint, which collapses empty-bucket spacers to zero width instead
  // (ItemActionButtons.tsx's `cornerSx`, since a stacked card has no columns left to align).
  // Callers render <ItemActionButtons>/<ActionButtons> unconditionally and gate individual actions inside `buckets`.
  return (
    <Container
      className="actions"
      onClick={(e) => e.stopPropagation()}
      spacing={1}
      wrap="nowrap"
      sx={[clusterSx, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {buckets.map((bucket, index) => {
        // Empty bucket: render spacer to maintain slot position
        if (bucket.actions.length === 0) {
          return (
            // biome-ignore lint/suspicious/noArrayIndexKey: bucket slots are positional by design
            <Item key={`spacer-${index}`} size="auto" className={ACTION_SPACER_CLASS}>
              <ButtonSpacer size={size} />
            </Item>
          )
        }

        // Non-empty bucket: render buttons
        const bucketKey = bucket.actions.map((a) => a.type).join('-')
        return (
          <Item key={bucketKey} size="auto">
            {bucket.actions.map((action) => (
              <ActionControl key={action.type} action={action} name={name} size={size} />
            ))}
          </Item>
        )
      })}
      {hasOverflow && (
        <Item size="auto">
          <ActionOverflow name={name} overflow={overflow} size={size} />
        </Item>
      )}
    </Container>
  )
})
