/**
 * Scaffolding shared by the style-guide List spec and behavior story files — the sample rows both halves render
 * and the title-less meta base each file spreads under its own literal `title`. The name deliberately misses
 * `main.ts`'s story globs, so nothing here indexes as a story — see .claude/rules/storybook.md § Story taxonomy.
 */
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import VerifiedUserOutlined from '@mui/icons-material/VerifiedUserOutlined'
import Avatar from '@mui/material/Avatar'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CardHeader from '@mui/material/CardHeader'
import Checkbox from '@mui/material/Checkbox'
import List from '@mui/material/List'
import ListItemText from '@mui/material/ListItemText'
import Radio from '@mui/material/Radio'
import Stack from '@mui/material/Stack'
import type { Breakpoint } from '@mui/material/styles'
import type { Meta } from '@storybook/nextjs-vite'
import { Container, Item } from '../Layout.tsx'
import type { BucketConfig } from '../list/ActionButtons.tsx'
import { ItemActionButtons } from '../list/ItemActionButtons.tsx'
import { ListItem } from '../list/ListItem.tsx'
import { Chromatic } from '../test/Chromatic.ts'

export const users = [
  { email: 'alice@example.com', id: 1, name: 'Alice Johnson' },
  { email: 'bob@example.com', id: 2, name: 'Bob Smith' },
  { email: 'carol@example.com', id: 3, name: 'Carol Williams' },
]

export const listMeta = {
  component: List,
  parameters: Chromatic.options('lg', {}),
} satisfies Meta<typeof List>

const noop = () => {}
const oneBucket: BucketConfig[] = [{ actions: [{ onClick: noop, tooltip: 'Edit', type: 'edit' }] }]
const threeBuckets: BucketConfig[] = [
  { actions: [{ onClick: noop, tooltip: 'View', type: 'view' }] },
  { actions: [{ onClick: noop, tooltip: 'Edit', type: 'edit' }] },
  { actions: [{ color: 'error', onClick: noop, tooltip: 'Delete', type: 'delete' }] },
]

/**
 * One row per shape a `corner` cluster meets below its breakpoint, keyed by the ids the behavior play reads. Each
 * `line1` entry is a cell that must share the card's first line with the cluster; `ink` cells are the ones whose inked
 * extent must stop at the cluster's left edge (`box` cells count by element box — the status icons are not text).
 * A `wraps: true` row has no `line1`/`ink` of its own — `cells` instead lists every OTHER cell in the row, which the
 * wrapped cluster must land clear of.
 */
type CornerRow =
  | {
      bp: Breakpoint
      box?: readonly string[]
      id: string
      ink: readonly string[]
      label: string
      line1: readonly string[]
      wraps?: false
    }
  | {
      bp: Breakpoint
      cells: readonly string[]
      id: string
      label: string
      wraps: true
    }

// Declared against the CornerRow union (not `as const satisfies`) so a reader's `if (row.wraps)` narrows on the
// union's own discriminant — `satisfies` keeps each element's inferred literal type, which for the six rows with
// no `wraps` property has no such property at all, and narrowing against a property absent from the type is a
// compile error rather than a live branch.
export const cornerRows: readonly CornerRow[] = [
  {
    bp: 'sm',
    id: 'corner-a-long',
    ink: ['corner-a-long-label'],
    label:
      'Annual Maintenance Agreement for the Northern Regional Operations Center and Its Satellite Offices',
    line1: ['corner-a-long-label'],
  },
  {
    bp: 'md',
    id: 'corner-b',
    ink: ['corner-b-label'],
    label:
      'Example Regional Operations District No. 4 of the Northern Network and Its Satellite Offices',
    line1: ['corner-b-check', 'corner-b-label'],
  },
  {
    box: ['corner-c-status'],
    bp: 'sm',
    id: 'corner-c',
    ink: ['corner-c-name'],
    label: 'Alexandria Montgomery-Whitfield',
    line1: ['corner-c-radio', 'corner-c-name', 'corner-c-status'],
  },
  {
    bp: 'sm',
    id: 'corner-a-short',
    ink: ['corner-a-short-label'],
    label: 'Alice Johnson',
    line1: ['corner-a-short-label'],
  },
  {
    bp: 'sm',
    id: 'corner-unbreakable',
    ink: ['corner-unbreakable-label'],
    label: 'ITEM4821730562891047583920175649283746510982736451029384756102938475610293846XYZ',
    line1: ['corner-unbreakable-label'],
  },
  {
    bp: 'sm',
    id: 'corner-spacer',
    ink: ['corner-spacer-label'],
    label: 'Contact With A Refused Middle Action',
    line1: ['corner-spacer-label'],
  },
  {
    bp: 'sm',
    cells: ['corner-wrap-label', 'corner-wrap-amount', 'corner-wrap-due'],
    id: 'corner-wrap',
    label: 'Wrap Test Widget Series',
    wraps: true,
  },
] as const

const [aLong, b, c, aShort, unbreakable, spacerRow, wrapRow] = cornerRows

const spacerBuckets: BucketConfig[] = [
  { actions: [{ onClick: noop, tooltip: 'Edit', type: 'edit' }] },
  { actions: [] },
  { actions: [{ color: 'error', onClick: noop, tooltip: 'Delete', type: 'delete' }] },
]

// No empty bucket, same two visible actions as `spacerBuckets` — the independent width reference the spacer row's
// cluster must match: comparing a cluster against ITS OWN visible buttons is circular (their positions are derived
// from the same render), so this is a second, separately-rendered cluster with nothing to collapse.
const spacerReferenceBuckets: BucketConfig[] = [
  { actions: [{ onClick: noop, tooltip: 'Edit', type: 'edit' }] },
  { actions: [{ color: 'error', onClick: noop, tooltip: 'Delete', type: 'delete' }] },
]
const spacerReferenceRow = {
  bp: 'sm',
  id: 'corner-spacer-reference',
  label: 'Reference Contact',
} as const

// Shape A: a leading full-width cell alone on line 1.
const ShapeARow = ({
  row,
  buckets,
}: {
  row: { bp: Breakpoint; id: string; label: string }
  buckets: BucketConfig[]
}) => (
  <ListItem id={row.id}>
    <Container sx={{ alignItems: 'center' }}>
      <Item id={`${row.id}-label`} size={{ sm: 5, xs: 12 }}>
        {row.label}
      </Item>
      <Item size={{ sm: 3, xs: 12 }}>$12,500,000.00</Item>
      <Item size={{ sm: 'grow', xs: 12 }}>Oct 14, 2026</Item>
      <ItemActionButtons buckets={buckets} corner={row.bp} name={row.id} />
    </Container>
  </ListItem>
)

// The WRAP row's <li> is deliberately narrower than its own cluster (three 36px buttons), so line 1 can never share
// it — the cluster must wrap onto a line of its own, at the line start, clear of the label/amount/due cells below.
const WrapRow = () => (
  <ListItem id={wrapRow.id} sx={{ maxWidth: 100 }}>
    <Container sx={{ alignItems: 'center' }}>
      <Item id="corner-wrap-label" size={{ sm: 5, xs: 12 }}>
        {wrapRow.label}
      </Item>
      <Item id="corner-wrap-amount" size={{ sm: 3, xs: 12 }}>
        $12,500,000.00
      </Item>
      <Item id="corner-wrap-due" size={{ sm: 'grow', xs: 12 }}>
        Oct 14, 2026
      </Item>
      <ItemActionButtons buckets={threeBuckets} corner={wrapRow.bp} name={wrapRow.id} />
    </Container>
  </ListItem>
)

/**
 * The `corner` shapes below their breakpoint: A (leading full-width cell), B (auto checkbox + grow label, then
 * full-width cells), C (one line, no full-width cell), a short-label A that must not start wrapping, an A whose
 * label is one unbreakable token, an A with an empty (refused) middle bucket, and an A too narrow to share line 1.
 */
export const CornerActionsRows = () => (
  <Card>
    <CardHeader title="Corner actions" />
    <CardContent>
      <List>
        <ShapeARow buckets={threeBuckets} row={aLong} />
        <ListItem id={b.id}>
          <Container
            columnSpacing={{ md: 2.5, xs: 1 }}
            rowSpacing={{ md: 2.5, xs: 1.5 }}
            sx={{ alignItems: 'center' }}
          >
            <Item id="corner-b-check" size="auto">
              <Checkbox slotProps={{ input: { 'aria-label': 'Select' } }} />
            </Item>
            <Item id="corner-b-label">{b.label}</Item>
            <Item size={{ md: 1, xs: 12 }}>3</Item>
            <Item size={{ md: 1.5, xs: 12 }}>$1,200.00</Item>
            <Item size={{ md: 1.5, xs: 12 }}>—</Item>
            <Item size={{ md: 2, xs: 12 }}>2 of 3 verified</Item>
            <Item size={{ md: 2, xs: 12 }}>None</Item>
            <ItemActionButtons buckets={oneBucket} corner name={b.id} />
          </Container>
        </ListItem>
        <ListItem id={c.id}>
          <Container sx={{ alignItems: 'center' }}>
            <Item id="corner-c-radio" size="auto">
              <Radio checked slotProps={{ input: { 'aria-label': 'Primary contact' } }} />
            </Item>
            <Item size="auto" sx={{ display: { sm: 'block', xs: 'none' } }}>
              <Avatar>AM</Avatar>
            </Item>
            <Item id="corner-c-name">
              <ListItemText primary={c.label} secondary="Manager" />
            </Item>
            <Item id="corner-c-status" size="auto">
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <VerifiedUserOutlined color="secondary" titleAccess="Owned" />
                <CheckCircleOutlined color="success" titleAccess="Verified" />
              </Stack>
            </Item>
            <ItemActionButtons buckets={threeBuckets} corner={c.bp} name={c.id} />
          </Container>
        </ListItem>
        <ShapeARow buckets={oneBucket} row={aShort} />
        <ShapeARow buckets={threeBuckets} row={unbreakable} />
        <ShapeARow buckets={spacerBuckets} row={spacerRow} />
        <ShapeARow buckets={spacerReferenceBuckets} row={spacerReferenceRow} />
        <WrapRow />
      </List>
    </CardContent>
  </Card>
)
