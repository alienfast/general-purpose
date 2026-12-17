import {
  Badge,
  Divider,
  type IconButtonProps,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  useControlled,
} from '@mui/material'
import { visuallyHidden } from '@mui/utils'
import {
  type KeyboardEvent,
  type ReactNode,
  type Ref,
  type TouchEvent,
  useEffect,
  useRef,
  useState,
} from 'react'
import { ACTION_ICONS, type ActionType, MoreIconActionButton } from '../icon-action-button/index.ts'
import { Tooltip } from '../tooltip/Tooltip.tsx'
import { Span } from '../typo/index.tsx'

// React's HTMLAttributes declare no `data-*` members, and TypeScript's exemption for hyphenated names covers JSX
// attributes only — not the object literal `slotProps.paper` takes — so `data-tour` there is a TS2353. This is the
// extension point MUI ships for exactly that: an empty interface merged into the paper slot's prop type.
declare module '@mui/material/Menu' {
  interface MenuPaperSlotPropsOverrides {
    'data-tour'?: string
  }
}

/** One entry in an overflow (⋮) menu — a secondary action grouped behind the kebab. */
export interface OverflowMenuItem {
  /** Also this item's React key within `items` — must be unique among the array's other labels. */
  label: string
  onClick: () => void
  /**
   * Preferred over `icon` whenever the item is one of the shared actions: it resolves the glyph from ACTION_ICONS,
   * the same definition the row-action buttons render, so a menu Edit and a row Edit cannot drift apart. Reach for
   * `icon` only for a one-off glyph no action type covers. `icon` wins if both are passed.
   */
  type?: ActionType
  /** A one-off leading glyph (e.g. `<DownloadOutlined fontSize="small" />`) — see `type` first. */
  icon?: ReactNode
  disabled?: boolean
  /** Explanation for a `disabled` item, so a refused-but-visible action can name the capability it needs. Ignored
   *  while the item is enabled — a menu row already reads as its own label. */
  tooltip?: string
  /** Render a divider above this item — separates the destructive group at the end of the menu. Ignored on the
   *  first item, where a leading separator would have nothing above it to separate. */
  divider?: boolean
  /**
   * Shows a dot beside the label. The string is the dot's accessible text (translated by the caller) and becomes part of
   * the item's accessible name; a dot is only ever visible, so it must never be the sole carrier of its meaning.
   */
  dot?: string
}

/**
 * `anchor` and `onAnchorChange` are optional as a PAIR, never individually — half-supplying one leaves the
 * trigger's only write path (`onAnchorChange`) undefined, so the ⋮ opens visually but the menu never mounts.
 * Supply both to drive the menu from outside (a guided walkthrough that must force it closed); omit both to
 * let the component manage its own anchor. `useOverflowMenuControl()`'s return — which also carries `close`
 * and `open` for the caller's own reads — spreads on whole either way.
 */
type OverflowMenuAnchorControl =
  | { anchor: HTMLElement | null; onAnchorChange: (anchor: HTMLElement | null) => void }
  | { anchor?: never; onAnchorChange?: never }

// A `type` intersection, not `interface extends`: TypeScript interfaces can only extend an object type or an
// intersection of object types — extending a union directly is TS2312.
export type OverflowMenuProps = OverflowMenuAnchorControl & {
  /** id for the ⋮ trigger — the e2e selector. */
  id: string
  /** Accessible name + tooltip for the ⋮ trigger (translated by the caller). */
  tooltip: string
  /**
   * Overrides the trigger's accessible name without changing its visible tooltip — for a list of otherwise-identical
   * triggers (one per row) that all render the same `tooltip` text but need a name a screen reader can tell apart,
   * e.g. naming the row it acts on. Defaults to `tooltip` when omitted.
   */
  ariaLabel?: string
  items: OverflowMenuItem[]
  size?: IconButtonProps['size']
  /**
   * Stamps `data-tour="<value>-button"` on the ⋮ trigger and `data-tour="<value>-menu"` on the menu paper.
   * Deliberately NOT required to be unique, unlike `id`: a caller rendering many instances (e.g. one menu per
   * row in a list) may stamp the same value on every instance so a tour step can target "the overflow menu",
   * whichever row it's on. A consumer of the attribute must select the first visible match rather than assume
   * a single element.
   */
  dataTour?: string
  /**
   * Shows a dot on the ⋮ trigger. The string is the dot's accessible text (translated by the caller), exposed as the
   * trigger's description so its name and tooltip stay unchanged.
   */
  dot?: string
  triggerRef?: Ref<HTMLButtonElement>
}

const ItemLabel = ({ dot, label }: { dot?: string; label: string }) =>
  dot === undefined ? (
    label
  ) : (
    <Badge variant="dot" color="primary" sx={{ pr: 1 }}>
      {label}
      <Span sx={visuallyHidden}> {dot}</Span>
    </Badge>
  )

// How far a finger may drift before the touch counts as a scroll rather than a tap, so a finger that jitters during a tap still counts as a tap.
const TOUCH_TAP_SLOP_PX = 10

// The native touchstart of every gesture that travelled past the slop. Keyed by event, so a later touch cannot clear an earlier gesture's mark and a
// focus or mouse open, whose event is never in it, is never refused.
const scrolledTouchStarts = new WeakSet<Event>()

// A disabled row that carries a reason is the only row rendered inside a Tooltip.
const hasDisabledReason = (
  item: OverflowMenuItem,
): item is OverflowMenuItem & { disabled: true; tooltip: string } =>
  item.disabled === true && Boolean(item.tooltip)

/**
 * A three-dot menu: a vertical ⋮ trigger sitting at the top-right of the section it acts on, opening
 * a menu whose right edge aligns to the trigger. Away from a viewport edge this keeps the menu inside the
 * section boundary; MUI's Popover clamps to a 16px viewport margin regardless, so right-edge alignment alone
 * does not guarantee containment near the edge of the screen. One definition so every kebab — ActionButtons'
 * row overflow and standalone section/card kebabs alike — shares orientation, disabled-item semantics, and
 * accessibility wiring; render it as the LAST element of the section's header row rather than positioning it
 * absolutely.
 */
export const OverflowMenu = ({
  anchor: anchorProp,
  ariaLabel,
  dataTour,
  dot,
  id,
  items,
  onAnchorChange,
  size = 'medium',
  tooltip,
  triggerRef,
}: OverflowMenuProps) => {
  // Controlled mode is selected by `anchorProp`'s PRESENCE (not truthiness) and latched for the component's
  // lifetime, exactly the way MUI's own controlled components decide it — a controlled anchor is `null` for as
  // long as the menu is closed, so a truthiness test would hand the component back to its own state on every
  // close and lose the caller's control. `useControlled` also warns in dev if a caller flips modes after mount.
  const [anchor, setAnchorIfUncontrolled] = useControlled({
    controlled: anchorProp,
    default: null,
    name: 'OverflowMenu',
    state: 'anchor',
  })
  const open = anchor != null
  // Keyed by `item.label`. Only one reason shows at a time: a tapped tooltip lingers for `leaveTouchDelay`, and two stacked ones overlap.
  const [openReason, setOpenReason] = useState<string | null>(null)
  // Cleared whenever the key names no live reason row: a tooltip that unmounts fires no `onClose`, whether the menu closed or its row stopped being a
  // reason row, and a remount would read the stale key as open.
  if (
    openReason !== null &&
    (!open || !items.some((item) => hasDisabledReason(item) && item.label === openReason))
  ) {
    setOpenReason(null)
  }
  // Tracked on the list rather than the rows, so a scroll that starts on an enabled row closes a lingering reason too. Touch events bubble from a row's
  // `<li>` to the list in the same dispatch, after Tooltip's own handler, so the origin is recorded before any of Tooltip's timers can fire. Each finger is
  // followed by its identifier, and a touchend leaves the mark: a flick can lift before Tooltip's enter timer fires.
  const touchOrigins = useRef(new Map<number, { start: Event; x: number; y: number }>())
  const handleListTouchStart = (event: TouchEvent<HTMLUListElement>) => {
    for (const { clientX, clientY, identifier } of Array.from(event.changedTouches)) {
      touchOrigins.current.set(identifier, { start: event.nativeEvent, x: clientX, y: clientY })
    }
  }
  const handleListTouchMove = (event: TouchEvent<HTMLUListElement>) => {
    for (const { clientX, clientY, identifier } of Array.from(event.changedTouches)) {
      const origin = touchOrigins.current.get(identifier)
      if (
        origin === undefined ||
        Math.hypot(clientX - origin.x, clientY - origin.y) <= TOUCH_TAP_SLOP_PX
      )
        continue
      scrolledTouchStarts.add(origin.start)
      touchOrigins.current.delete(identifier)
      setOpenReason(null)
    }
  }
  const handleListTouchEnd = (event: TouchEvent<HTMLUListElement>) => {
    for (const { identifier } of Array.from(event.changedTouches))
      touchOrigins.current.delete(identifier)
  }
  const menuId = `${id}-menu`
  const dotId = `${id}-dot`

  const setAnchor = (next: HTMLElement | null) => {
    setAnchorIfUncontrolled(next)
    onAnchorChange?.(next)
  }

  // MUI's ButtonBase clicks a non-native item on every Enter keydown, `repeat` and `defaultPrevented` included, and one hold spans the trigger and the item the
  // menu autofocuses, so a latch shared by both drops the hold's keydowns on either. The latch clears on a keyup anywhere in the document or on the window
  // losing focus: the keyup can land elsewhere (a tour popover taking focus) or nowhere, and a latch left set would swallow a deliberate Enter. An element
  // blur does not clear it, since focus moving from the trigger to the item is the hold itself.
  const enterHeld = useRef(false)
  const releaseEnterHeld = useRef<(() => void) | null>(null)
  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Enter') return
    if (event.repeat || enterHeld.current) {
      event.preventDefault()
      return
    }
    enterHeld.current = true
    const doc = event.currentTarget.ownerDocument
    const win = doc.defaultView
    const release = () => {
      enterHeld.current = false
      doc.removeEventListener('keyup', release, true)
      win?.removeEventListener('blur', release)
      releaseEnterHeld.current = null
    }
    doc.addEventListener('keyup', release, true)
    win?.addEventListener('blur', release)
    releaseEnterHeld.current = release
  }
  useEffect(() => () => releaseEnterHeld.current?.(), [])
  const handleListKeyDownCapture = (event: KeyboardEvent<HTMLUListElement>) => {
    if (event.key !== 'Enter' || !(event.repeat || enterHeld.current)) return
    event.stopPropagation()
  }

  // Keep the menu mounted through its own close, even if a caller clears `items` while it's open — an
  // unconditional return here would unmount mid-open, skipping onClose's cleanup and dropping focus to <body>.
  if (items.length === 0 && !open) return null

  return (
    <>
      {/* Always wrapped, dot or not: a wrapper that appears with the dot would remount the trigger and drop its focus. */}
      <Badge variant="dot" color="primary" overlap="circular" invisible={dot === undefined}>
        <MoreIconActionButton
          ref={triggerRef}
          id={id}
          onClick={(e) => setAnchor(e.currentTarget)}
          onKeyDown={handleTriggerKeyDown}
          size={size}
          tooltip={tooltip}
          aria-label={ariaLabel ?? tooltip}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-describedby={dot === undefined ? undefined : dotId}
          data-tour={dataTour ? `${dataTour}-button` : undefined}
        />
        {dot !== undefined && (
          // `hidden` keeps browse mode from reading the text a second time; aria-describedby still resolves a hidden element it references directly.
          <Span id={dotId} hidden>
            {dot}
          </Span>
        )}
      </Badge>
      <Menu
        anchorEl={anchor}
        // A tour step pointing at this open menu renders its popover outside the menu and focuses that popover's Next, which the menu's focus trap pulls
        // back to the paper (MUI 9.6 arms the trap a Menu used to leave unarmed). Tab closes a Menu and its backdrop takes outside clicks, so the trap
        // guards only against focus moved by script, which here is the tour's.
        disableEnforceFocus={dataTour !== undefined}
        open={open}
        onClose={() => setAnchor(null)}
        onClick={(e) => e.stopPropagation()}
        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
        // `id`/`aria-labelledby` go on `slotProps.list` rather than the top-level `id` prop: Menu forwards its
        // own `id` to the Popover's root (portal container), not to the `<ul role="menu">` that aria-controls
        // and aria-labelledby must actually reference.
        slotProps={{
          list: {
            'aria-labelledby': id,
            disabledItemsFocusable: true,
            id: menuId,
            onKeyDownCapture: handleListKeyDownCapture,
            onTouchCancel: handleListTouchEnd,
            onTouchEnd: handleListTouchEnd,
            onTouchMove: handleListTouchMove,
            onTouchStart: handleListTouchStart,
          },
          paper: dataTour ? { 'data-tour': `${dataTour}-menu` } : undefined,
        }}
      >
        {items.flatMap((item, index) => {
          // `disabledItemsFocusable` above keeps a disabled item in MenuList's roving focus, so keyboard focus opens its reason.
          // ButtonBase's `.Mui-disabled` sets `pointer-events: none`, which the sx below overrides so hover and a tap reach the
          // Tooltip's handlers; the hover fill is suppressed so the row does not read as actionable. `disabled` stays on: it
          // supplies `aria-disabled`, the dimmed style and the `.Mui-disabled` class the sx keys on, and is MUI's second guard
          // (useButtonBase's click and key handlers return early when disabled).
          // `describeChild` is required, not cosmetic: the MenuItem carries no `aria-label` of its own, so without it
          // Tooltip stamps `title` on as one, silently renaming the item from its own label to the refusal explanation.
          const Glyph = item.type === undefined ? undefined : ACTION_ICONS[item.type]
          const icon = item.icon ?? (Glyph === undefined ? undefined : <Glyph fontSize="small" />)
          const menuItem = hasDisabledReason(item) ? (
            // `enterTouchDelay={0}`: MUI's default 700ms is a long press, and a tap is all a menu row gets.
            // `leaveTouchDelay`: a tap is the whole gesture, and the 1500ms default closes a sentence-long reason before it is read;
            // a tooltip that lingers blocks nothing because it is non-interactive.
            // Tooltip has no touchmove handling, and a touchend never cancels its enter timer.
            // `disableInteractive`: a non-interactive popper takes no pointer events, so the open tooltip below the row never
            // swallows the next row's hover or click. The default placement stays because Popper keeps it on screen at any width.
            <Tooltip
              key={item.label}
              title={item.tooltip}
              describeChild
              disableInteractive
              enterTouchDelay={0}
              leaveTouchDelay={5000}
              open={openReason === item.label}
              onOpen={(event) => {
                if (scrolledTouchStarts.has(event.nativeEvent)) return
                setOpenReason(item.label)
              }}
              onClose={() => setOpenReason(null)}
            >
              <MenuItem
                disabled
                sx={{
                  '&:hover': { backgroundColor: 'transparent' },
                  '&.Mui-disabled': { pointerEvents: 'auto' },
                }}
              >
                {icon != null && <ListItemIcon>{icon}</ListItemIcon>}
                <ListItemText>
                  <ItemLabel label={item.label} dot={item.dot} />
                </ListItemText>
              </MenuItem>
            </Tooltip>
          ) : (
            <MenuItem
              key={item.label}
              disabled={item.disabled}
              onClick={() => {
                item.onClick()
                setAnchor(null)
              }}
            >
              {icon != null && <ListItemIcon>{icon}</ListItemIcon>}
              <ListItemText>
                <ItemLabel label={item.label} dot={item.dot} />
              </ListItemText>
            </MenuItem>
          )
          return item.divider && index > 0
            ? [
                // biome-ignore lint/suspicious/noArrayIndexKey: keyed on position, not label, so it can't collide with a sibling's label (label is the item's own key).
                <Divider key={`divider-${index}`} component="li" />,
                menuItem,
              ]
            : [menuItem]
        })}
      </Menu>
    </>
  )
}
