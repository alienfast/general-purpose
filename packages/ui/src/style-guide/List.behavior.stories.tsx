/**
 * Assertion tests for the style-guide List — no Chromatic snapshots; visual states live in List.stories.tsx.
 */
import { ListItemButton as MuiListItemButton } from '@mui/material'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Chip from '@mui/material/Chip'
import List from '@mui/material/List'
import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import type React from 'react'
import { useState } from 'react'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { createTheme } from '../createTheme.ts'
import { EditIconButton } from '../icon-button/index.ts'
import { Container, Item } from '../Layout.tsx'
import { ItemActionButtons } from '../list/ItemActionButtons.tsx'
import { ListItem } from '../list/ListItem.tsx'
import { Chromatic } from '../test/Chromatic.ts'
import { requireElement } from '../test/requireElement.ts'
import { stopWhenDetached } from '../test/stopWhenDetached.ts'
import { CornerActionsRows, cornerRows, listMeta, users } from './List.stories.shared.tsx'

const meta = {
  ...listMeta,
  parameters: { ...listMeta.parameters, ...Chromatic.behavior },
  title: 'style-guide/List',
} satisfies Meta<typeof List>

export default meta
type Story = StoryObj<typeof meta>

function ListItemClickTest() {
  const [clicked, setClicked] = useState<string | null>(null)
  return (
    <Card>
      <CardHeader
        title="Click ActionButton in ListItem (stopPropagation test)"
        action={clicked && <Chip label={clicked} color="success" />}
      />
      <CardContent>
        <List>
          {users.map((user) => (
            <ListItem
              key={user.id}
              id={`listitem-click-${user.id}`}
              onClick={() => setClicked(`ListItem: ${user.name}`)}
              sx={{ cursor: 'pointer' }}
            >
              <Container sx={{ alignItems: 'center' }}>
                <Item size={3}>{user.name}</Item>
                <Item>{user.email}</Item>
                <ItemActionButtons
                  buckets={[
                    {
                      actions: [
                        {
                          onClick: () => setClicked(`IconButton: ${user.name}`),
                          tooltip: 'Edit user',
                          type: 'edit',
                        },
                      ],
                    },
                  ]}
                  name={`li-click-${user.id}`}
                />
              </Container>
            </ListItem>
          ))}
        </List>
      </CardContent>
    </Card>
  )
}

/**
 * Clicking an IconButton inside a ListItem fires only the icon handler, not the row handler — this button sits behind both the `.actions` container
 * guard and the per-button guard, so it pins them only jointly; `PerButtonGuardStopsRowClickFromBareIconButton` below isolates the per-button one.
 */
export const IconButtonClickDoesNotPropagateToListItem: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Click the edit icon button for Alice
    const editButton = canvasElement.querySelector('#edit-li-click-1') as HTMLElement
    await userEvent.click(editButton, { pointerEventsCheck: 0 })

    // The IconButton handler should have fired
    await waitFor(() => {
      expect(canvas.getByText('IconButton: Alice Johnson')).toBeInTheDocument()
    })

    // The ListItem handler should NOT have fired (stopPropagation)
    expect(canvas.queryByText('ListItem: Alice Johnson')).not.toBeInTheDocument()
  },
  render: () => <ListItemClickTest />,
}

function ListItemButtonClickTest() {
  const [events, setEvents] = useState<string[]>([])
  return (
    <Card>
      <CardHeader
        title="Click ActionButton in ListItemButton with href (preventDefault test)"
        action={<ClickEventLog events={events} />}
      />
      <CardContent>
        <List>
          {users.map((user) => (
            <MuiListItemButton
              component="a"
              key={user.id}
              id={`libtn-click-${user.id}`}
              href="https://example.com"
              onClick={(e: React.MouseEvent) => {
                e.preventDefault()
                setEvents((prev) => [...prev, `ListItemButton: ${user.name}`])
              }}
            >
              <Container sx={{ alignItems: 'center' }}>
                <Item size={3}>{user.name}</Item>
                <Item>{user.email}</Item>
                <ItemActionButtons
                  buckets={[
                    {
                      actions: [
                        {
                          onClick: () => setEvents((prev) => [...prev, `IconButton: ${user.name}`]),
                          tooltip: 'Edit user',
                          type: 'edit',
                        },
                      ],
                    },
                  ]}
                  name={`lib-click-${user.id}`}
                />
              </Container>
            </MuiListItemButton>
          ))}
        </List>
      </CardContent>
    </Card>
  )
}

/**
 * Clicking an IconButton inside a ListItemButton fires only the icon handler and prevents navigation — like the ListItem story above, it pins the
 * container and per-button guards only jointly.
 */
export const IconButtonClickDoesNotPropagateToListItemButton: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Wait for the component to render and verify the row renders as an <a> with href
    await waitFor(() => {
      const anchor = canvasElement.querySelector('#libtn-click-1') as HTMLAnchorElement
      expect(anchor).not.toBeNull()
      expect(anchor.tagName).toBe('A')
      expect(anchor.getAttribute('href')).toBe('https://example.com')
    })

    // Wait for the edit button to be available then click it
    await waitFor(() => {
      expect(canvasElement.querySelector('#edit-lib-click-1')).not.toBeNull()
    })
    const editButton = canvasElement.querySelector('#edit-lib-click-1') as HTMLElement
    await userEvent.click(editButton, { pointerEventsCheck: 0 })

    // The IconButton handler should have fired
    await waitFor(() => {
      expect(canvas.getByText('IconButton: Alice Johnson')).toBeInTheDocument()
    })

    // The ListItemButton handler should NOT have fired (stopPropagation works)
    expect(canvas.queryByText('ListItemButton: Alice Johnson')).not.toBeInTheDocument()

    // Now click the row body itself (not the action button) - should fire the row handler
    const nameCell = canvas.getByText('Bob Smith')
    await userEvent.click(nameCell, { pointerEventsCheck: 0 })

    await waitFor(() => {
      expect(canvas.getByText('ListItemButton: Bob Smith')).toBeInTheDocument()
    })
  },
  render: () => <ListItemButtonClickTest />,
}

const ROW_EVENT = 'ListItem'
const BUTTON_EVENT = 'IconButton'

function ClickEventLog({ events }: { events: string[] }) {
  return (
    <Stack direction="row" spacing={1}>
      {events.map((event, i) => (
        <Chip
          // biome-ignore lint/suspicious/noArrayIndexKey: display-only event log
          key={i}
          label={event}
          color="success"
        />
      ))}
    </Stack>
  )
}

function PerButtonGuardRow() {
  const [events, setEvents] = useState<string[]>([])
  const record = (event: string) => setEvents((prev) => [...prev, event])
  return (
    <Card>
      <CardHeader
        title="Icon button in a plain row cell (per-button guard)"
        action={<ClickEventLog events={events} />}
      />
      <CardContent>
        <List>
          <ListItem onClick={() => record(ROW_EVENT)} sx={{ cursor: 'pointer' }}>
            <Container sx={{ alignItems: 'center' }}>
              <Item size={3}>{users[1].name}</Item>
              <Item>{users[1].email}</Item>
              <Item size="auto">
                <EditIconButton
                  id="edit-per-button-guard"
                  onClick={() => record(BUTTON_EVENT)}
                  tooltip="Edit user"
                />
              </Item>
            </Container>
          </ListItem>
        </List>
      </CardContent>
    </Card>
  )
}

/**
 * Isolates the per-button guard: a `createIconButton` button rendered straight into a row cell has no `.actions` container around it, so its own
 * stopPropagation is the only thing keeping its click off the row.
 */
export const PerButtonGuardStopsRowClickFromBareIconButton: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const editButton = await waitFor(() =>
      requireElement(
        canvasElement.querySelector<HTMLElement>('#edit-per-button-guard'),
        'the bare edit icon button',
      ),
    )
    expect(editButton.closest('.actions')).toBeNull()

    await userEvent.click(editButton, { pointerEventsCheck: 0 })
    await waitFor(() => expect(canvas.getByText(BUTTON_EVENT)).toBeInTheDocument())
    expect(canvas.queryByText(ROW_EVENT)).not.toBeInTheDocument()

    // Positive control: the row handler is wired, so the absence above is not vacuous — and the log then holds this click alone.
    await userEvent.click(canvas.getByText(users[1].name), { pointerEventsCheck: 0 })
    await waitFor(() => expect(canvas.getByText(ROW_EVENT)).toBeInTheDocument())
    expect(canvas.getAllByText(ROW_EVENT)).toHaveLength(1)
    expect(canvas.getAllByText(BUTTON_EVENT)).toHaveLength(1)
  },
  render: () => <PerButtonGuardRow />,
}

function ActivationCountRow() {
  const [count, setCount] = useState(0)
  return (
    <Card>
      <CardHeader
        title="Action activations"
        subheader={<output id="activations">{count}</output>}
        action={<Button id="activation-neighbour">Neighbour</Button>}
      />
      <CardContent>
        <List>
          <ListItem>
            <Container sx={{ alignItems: 'center' }}>
              <Item size={3}>{users[0].name}</Item>
              <Item>{users[0].email}</Item>
              <ItemActionButtons
                buckets={[
                  {
                    actions: [
                      { onClick: () => setCount((n) => n + 1), tooltip: 'Edit user', type: 'edit' },
                    ],
                  },
                ]}
                name="activation"
              />
            </Container>
          </ListItem>
        </List>
      </CardContent>
    </Card>
  )
}

const activations = () => Number(byId('activations').textContent)

const focusActivationButton = async (canvasElement: HTMLElement) => {
  const button = await waitFor(() =>
    requireElement(
      canvasElement.querySelector<HTMLElement>('#edit-activation'),
      'the activation action button',
    ),
  )
  button.focus()
  expect(document.activeElement).toBe(button)
  return button
}

/**
 * Holding Enter on a focused row action activates it once and a fresh press activates it again, with focus kept on the control. Storybook's keyboard
 * never sets `repeat`, so this pins the held-key check; `ActionDropsRepeatFlaggedEnter` pins `event.repeat`.
 */
export const ActionIgnoresHeldEnterRepeat: Story = {
  play: async ({ canvasElement, step }) => {
    const button = await focusActivationButton(canvasElement)

    await step('a held Enter activates once', async () => {
      await userEvent.keyboard('{Enter>3/}', stopWhenDetached(canvasElement))
      expect(activations()).toBe(1)
      expect(document.activeElement).toBe(button)
    })

    await step('the next press activates again', async () => {
      await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
      expect(activations()).toBe(2)
      expect(document.activeElement).toBe(button)
    })
  },
  render: () => <ActivationCountRow />,
}

/** A keydown the browser flags as an auto-repeat is default-prevented, which stops the click it would bring; a first press is left alone. */
export const ActionDropsRepeatFlaggedEnter: Story = {
  play: async ({ canvasElement, step }) => {
    const button = await focusActivationButton(canvasElement)
    const keydown = (repeat: boolean) =>
      button.dispatchEvent(
        new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Enter', repeat }),
      )

    await step('a repeat-flagged Enter keydown is prevented', async () => {
      expect(keydown(true)).toBe(false)
    })

    await step('a fresh Enter keydown is not', async () => {
      expect(keydown(false)).toBe(true)
    })
  },
  render: () => <ActivationCountRow />,
}

/** Only Enter arms the held-key guard: a held Space activates once, an Enter after it still activates, and Shift+Tab still leaves the button. */
export const ActionHeldSpaceActivatesOnce: Story = {
  play: async ({ canvasElement, step }) => {
    const button = await focusActivationButton(canvasElement)

    await step('a held Space activates once', async () => {
      await userEvent.keyboard('{ >3/}', stopWhenDetached(canvasElement))
      expect(activations()).toBe(1)
      expect(document.activeElement).toBe(button)
    })

    await step('an Enter after it activates again', async () => {
      await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
      expect(activations()).toBe(2)
    })

    await step('Shift+Tab moves focus off the button', async () => {
      await userEvent.keyboard('{Shift>}{Tab}{/Shift}', stopWhenDetached(canvasElement))
      expect(document.activeElement).toBe(byId('activation-neighbour'))
    })
  },
  render: () => <ActivationCountRow />,
}

/** A keyup of another key between two Enter presses clears the held state, so a press whose own keyup never reached the button cannot swallow the next one. */
export const ActionEnterAfterLostKeyupActivates: Story = {
  play: async ({ canvasElement }) => {
    await focusActivationButton(canvasElement)

    await userEvent.keyboard('{Enter>}', stopWhenDetached(canvasElement))
    expect(activations()).toBe(1)

    await userEvent.keyboard('{Meta}', stopWhenDetached(canvasElement))
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
    expect(activations()).toBe(2)
  },
  render: () => <ActivationCountRow />,
}

/** An Enter released while focus is elsewhere leaves nothing stale on the action: focus returning to it, the next Enter activates. */
export const ActionEnterReleasedElsewhereActivatesOnReturn: Story = {
  play: async ({ canvasElement }) => {
    const button = await focusActivationButton(canvasElement)

    await userEvent.keyboard('{Enter>}', stopWhenDetached(canvasElement))
    expect(activations()).toBe(1)

    byId('activation-neighbour').focus()
    await userEvent.keyboard('{/Enter}', stopWhenDetached(canvasElement))
    button.focus()
    await userEvent.keyboard('{Enter}', stopWhenDetached(canvasElement))
    expect(activations()).toBe(2)
  },
  render: () => <ActivationCountRow />,
}

const SpacerWidthRow = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <ListItem id={id}>
    <Container sx={{ alignItems: 'center' }}>
      <Item>{id}</Item>
      {children}
    </Container>
  </ListItem>
)

function SpacerWidthRows() {
  return (
    <Card>
      <CardHeader title="Spacer footprints against a real cluster" />
      <CardContent>
        <List>
          <SpacerWidthRow id="spacer-real-1-2">
            <ItemActionButtons
              buckets={[
                { actions: [{ onClick: () => {}, tooltip: 'View', type: 'view' }] },
                {
                  actions: [
                    { onClick: () => {}, tooltip: 'Edit', type: 'edit' },
                    { color: 'error', onClick: () => {}, tooltip: 'Delete', type: 'delete' },
                  ],
                },
              ]}
              name="spacer-real-1-2"
            />
          </SpacerWidthRow>
          <SpacerWidthRow id="spacer-array-1-2">
            <ItemActionButtons buckets={[1, 2]} />
          </SpacerWidthRow>
          <SpacerWidthRow id="spacer-number-3">
            <ItemActionButtons buckets={3} />
          </SpacerWidthRow>
          <SpacerWidthRow id="spacer-array-1-1-1">
            <ItemActionButtons buckets={[1, 1, 1]} />
          </SpacerWidthRow>
        </List>
      </CardContent>
    </Card>
  )
}

function clusterCellRect(rowId: string): DOMRect {
  return requireElement(
    byId(rowId).querySelector<HTMLElement>('.actions')?.parentElement ?? null,
    `${rowId}'s cluster cell`,
  ).getBoundingClientRect()
}

const clusterCellWidth = (rowId: string): number => clusterCellRect(rowId).width

/**
 * An array spacer holds each bucket's buttons side by side, so it is exactly as wide as a real cluster with the same
 * per-bucket counts, and as tall; and the numeric form stays N one-slot buckets, identical to the all-ones array.
 */
export const SpacerMatchesClusterFootprint: Story = {
  play: async ({ canvasElement, step }) => {
    await waitFor(() =>
      expect(canvasElement.querySelector('#delete-spacer-real-1-2')).not.toBeNull(),
    )

    // The gap and slot widths are the desktop cluster's; the comparison is only asserted at the gate's width.
    expect(window.innerWidth).toBe(1440)

    await step(
      'an array spacer matches a real cluster with the same per-bucket counts',
      async () => {
        await waitFor(() =>
          expect(clusterCellWidth('spacer-array-1-2')).toBeCloseTo(
            clusterCellWidth('spacer-real-1-2'),
            0,
          ),
        )
        await waitFor(() =>
          expect(clusterCellRect('spacer-array-1-2').height).toBeCloseTo(
            clusterCellRect('spacer-real-1-2').height,
            0,
          ),
        )
      },
    )

    await step('the numeric form is N one-slot buckets', async () => {
      await waitFor(() =>
        expect(clusterCellWidth('spacer-number-3')).toBeCloseTo(
          clusterCellWidth('spacer-array-1-1-1'),
          0,
        ),
      )
    })
  },
  render: () => <SpacerWidthRows />,
}

function byId(id: string): HTMLElement {
  return requireElement(document.getElementById(id), `#${id}`)
}

/** Client rects of an element's rendered text — its ink, not its box: a block child fills its cell whatever it holds. */
function textRects(el: HTMLElement): DOMRect[] {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const rects: DOMRect[] = []
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    if (!node.textContent?.trim()) continue
    const range = document.createRange()
    range.selectNodeContents(node)
    rects.push(...Array.from(range.getClientRects()).filter((rect) => rect.width > 0))
  }
  if (rects.length === 0) throw new Error(`expected ${el.id} to render text`)
  return rects
}

/**
 * Below its breakpoint a `corner` cluster shares the card's first line without covering it: the inked label (and, in
 * the one-line shape, the status icons beside it) stops at the cluster's left edge, the cluster's top is line 1's top,
 * and a short label that never reached the cluster does not start wrapping. A cluster that can't share line 1 (too
 * narrow a row, an unbreakable label token, or an all-refused bucket) is covered separately below. Each row's cluster
 * has its own breakpoint via `cornerRows`; the spec capture is `CornerActions`.
 */
export const CornerActionsDoNotOverlapRowContent: Story = {
  globals: { viewport: { value: 'xs' } },
  play: async ({ canvasElement }) => {
    const { breakpoints } = createTheme({})
    await within(canvasElement).findByText(cornerRows[0].label)

    // Every assertion below is about the stacked-card layout, so a render at table width would pass them vacuously.
    for (const row of cornerRows) {
      expect(window.innerWidth, `${row.id} renders below ${row.bp}`).toBeLessThan(
        breakpoints.values[row.bp],
      )
    }

    const overlaps: string[] = []
    for (const row of cornerRows) {
      const cluster = requireElement(
        byId(row.id).querySelector<HTMLElement>('.actions')?.parentElement ?? null,
        `${row.id}'s cluster cell`,
      )
      const clusterBox = cluster.getBoundingClientRect()

      // A row whose cluster wraps onto its own line has no line 1 to share and no ink to stay clear of — it must
      // instead land clear of every OTHER cell in the row, and never reach past its own <li>'s bottom edge — which,
      // since the <li>s abut, is also the next row's top. Measured off `.actions`, where the buttons paint.
      if (row.wraps) {
        const actionsBox = requireElement(
          byId(row.id).querySelector<HTMLElement>('.actions'),
          `${row.id}'s .actions element`,
        ).getBoundingClientRect()
        const liBox = byId(row.id).getBoundingClientRect()
        expect(actionsBox.bottom, `${row.id} cluster bottom vs li bottom`).toBeLessThanOrEqual(
          liBox.bottom + 0.5,
        )
        for (const cellId of row.cells) {
          const cellBox = byId(cellId).getBoundingClientRect()
          const intersects =
            actionsBox.left < cellBox.right &&
            actionsBox.right > cellBox.left &&
            actionsBox.top < cellBox.bottom &&
            actionsBox.bottom > cellBox.top
          expect(intersects, `${row.id} cluster vs ${cellId}`).toBe(false)
        }
        continue
      }

      const contentRight = Math.max(
        ...row.ink.flatMap((id) => textRects(byId(id)).map((rect) => rect.right)),
        ...(row.box?.map((id) => byId(id).getBoundingClientRect().right) ?? []),
      )
      if (contentRight > clusterBox.left + 0.5) {
        overlaps.push(
          `${row.id}: content ends at ${contentRight}, cluster starts at ${clusterBox.left}`,
        )
      }

      // Line 1's top is its tallest cell's: the B and C rows centre their cells, so the first cell alone may sit lower.
      const line1Top = Math.min(...row.line1.map((id) => byId(id).getBoundingClientRect().top))
      expect(
        Math.abs(clusterBox.top - line1Top),
        `${row.id} cluster top vs line 1`,
      ).toBeLessThanOrEqual(1)

      // No column gap before the cluster: the neighbouring cell's space runs right up to it, so a label only wraps
      // where it would otherwise have met the cluster.
      const neighbourRight = byId(row.line1[row.line1.length - 1]).getBoundingClientRect().right
      expect(
        Math.abs(clusterBox.left - neighbourRight),
        `${row.id} gap before cluster`,
      ).toBeLessThanOrEqual(1)
    }
    expect(overlaps).toEqual([])

    // The cluster's width comes from its VISIBLE buttons only — the refused middle bucket's spacer collapses below
    // the breakpoint, so it must not reserve width nothing renders into. Checked against an independently-rendered
    // reference cluster carrying the same two visible actions and no empty bucket at all: comparing the spacer row's
    // cluster to ITS OWN edit/delete buttons is circular, since their positions are derived from that same render —
    // a spacer that fails to collapse pushes them over by exactly its own width, and the "visible span" would grow
    // to match, proving nothing.
    const spacerClusterWidth = requireElement(
      byId('corner-spacer').querySelector<HTMLElement>('.actions')?.parentElement ?? null,
      "the spacer row's cluster cell",
    ).getBoundingClientRect().width
    const referenceClusterWidth = requireElement(
      byId('corner-spacer-reference').querySelector<HTMLElement>('.actions')?.parentElement ?? null,
      "the spacer reference row's cluster cell",
    ).getBoundingClientRect().width
    expect(
      spacerClusterWidth,
      'spacer row cluster width vs the no-empty-bucket reference cluster',
    ).toBeCloseTo(referenceClusterWidth, 0)

    const shortLabel = cornerRows[3]
    if (!('ink' in shortLabel)) throw new Error(`${shortLabel.id} row carries no ink cells`)
    const lineTops = new Set(textRects(byId(shortLabel.ink[0])).map((rect) => Math.round(rect.top)))
    expect(lineTops.size, `${shortLabel.id} label line count`).toBe(1)
  },
  render: () => <CornerActionsRows />,
}
