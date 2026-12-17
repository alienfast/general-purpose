import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import Paper from '@mui/material/Paper'
import SnackbarContent from '@mui/material/SnackbarContent'
import Stack from '@mui/material/Stack'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { AlertContent, type AlertContentSeverity } from '../AlertContent.tsx'
import { Card, CardActions, CardContent, CardContentError, CardHeader } from '../card/index.tsx'
import { DialogContentError } from '../dialog/DialogContentError.tsx'
import { Container, Item } from '../Layout.tsx'
import { Chromatic } from '../test/Chromatic.ts'
import { B2, Caption, H1, H2 } from '../typo/index.tsx'

/**
 * Designer-facing overview of the alert language in one place: AlertContent across every severity, the form-level
 * submit-error surfaces (CardContentError / DialogContentError) in their real structural context, and the toasts — so a
 * host theme's alert styling can be reviewed and tweaked against a single page.
 */
const meta = {
  component: AlertContent,
  parameters: Chromatic.md,
  title: 'style-guide/Alert',
} satisfies Meta<typeof AlertContent>

export default meta
type Story = StoryObj<typeof meta>

// Same copy on both sides of each row so the component styling is the only variable
const SEVERITIES: {
  severity: AlertContentSeverity
  label: string
  title: string
  body: string
  note?: string
}[] = [
  {
    body: 'The file could not be saved and no changes were kept.',
    label: 'Error',
    severity: 'error',
    title: 'Save failed',
  },
  {
    body: 'Two required items are unresolved and will block submission.',
    label: 'Warning',
    severity: 'warning',
    title: 'Outstanding items',
  },
  {
    body: 'Processing usually completes within a few minutes.',
    label: 'Info',
    severity: 'info',
    title: 'Processing',
  },
  {
    body: 'All changes have been saved and the record is up to date.',
    label: 'Success',
    note: 'Reserve inline success for persistent state worth keeping on screen — routine, ephemeral success feedback stays the neutral toast (below).',
    severity: 'success',
    title: 'Changes saved',
  },
]

const Labeled = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <Stack spacing={0.5}>
    <Caption sx={{ color: 'text.secondary' }}>{label}</Caption>
    {children}
  </Stack>
)

export const All: Story = {
  render: () => (
    <Stack>
      <Stack spacing={1}>
        <H1>Alerts</H1>
        <B2>
          Every severity (error, warning, info, success) shares one visual language: the outlined
          MUI Alert with the severity icon and text. A host theme styles MuiAlert in one place and
          moves every surface on this page together.
        </B2>
        <B2>
          The compact alert (AlertContent) is transient feedback: inline query/mutation failure
          banners, out-of-band messages, and the form-level submit errors that appear above a
          form&apos;s actions.
        </B2>
        <B2>
          Toasts are the other surface: transient snackbars floating over the page. Severity toasts
          use the filled MUI Alert; routine success is deliberately a neutral snackbar so it does
          not shout like an error.
        </B2>
        <B2>
          A call site may swap the severity icon for a custom glyph (e.g. a topic icon on an info
          callout) — the severity still owns the color. Not shown below.
        </B2>
      </Stack>

      <Stack spacing={0.5}>
        <H2>AlertContent</H2>
        <Caption sx={{ color: 'text.secondary' }}>
          Inline alert (@alienfast/ui/AlertContent) — query failure banners, out-of-band messages.
          Outlined, title optional.
        </Caption>
      </Stack>

      {SEVERITIES.map(({ severity, label, title, body, note }) => (
        <Stack key={severity} spacing={1}>
          <Stack spacing={0.5}>
            <H2>{label}</H2>
            {note && <Caption sx={{ color: 'text.secondary' }}>{note}</Caption>}
          </Stack>
          <Container>
            <Item size={{ md: 6, xs: 12 }}>
              <Labeled label="title + body">
                <AlertContent severity={severity} title={title}>
                  {body}
                </AlertContent>
              </Labeled>
            </Item>
            <Item size={{ md: 6, xs: 12 }}>
              <Labeled label="body only">
                <AlertContent severity={severity}>{body}</AlertContent>
              </Labeled>
            </Item>
          </Container>
        </Stack>
      ))}

      <Stack spacing={0.5}>
        <H2>Form-level submit errors</H2>
        <Caption sx={{ color: 'text.secondary' }}>
          Rendered body-only by UnmappedFormErrors as the compact alert, identical on both surfaces:
          CardContentError between CardContent and CardActions, DialogContentError between
          DialogContent and DialogActions.
        </Caption>
      </Stack>
      <Container>
        <Item size={{ md: 6, xs: 12 }}>
          <Labeled label="CardContentError (@alienfast/ui/card)">
            <Card>
              <CardHeader title="Card form" />
              <CardContent>Form fields live here.</CardContent>
              <CardContentError>
                The file could not be saved and no changes were kept.
              </CardContentError>
              <CardActions>
                <Button color="inherit">Cancel</Button>
                <Button variant="contained">Save</Button>
              </CardActions>
            </Card>
          </Labeled>
        </Item>
        <Item size={{ md: 6, xs: 12 }}>
          <Labeled label="DialogContentError (@alienfast/ui/dialog)">
            <Paper>
              <DialogTitle>Dialog form</DialogTitle>
              <DialogContent>Form fields live here.</DialogContent>
              <DialogContentError>
                The file could not be saved and no changes were kept.
              </DialogContentError>
              <DialogActions>
                <Button color="inherit">Cancel</Button>
                <Button variant="contained">Save</Button>
              </DialogActions>
            </Paper>
          </Labeled>
        </Item>
      </Container>

      <Stack spacing={0.5}>
        <H2>Toasts (NotificationCenter)</H2>
        <Caption sx={{ color: 'text.secondary' }}>
          Static replicas of what the NotificationCenter Snackbar renders
          (@alienfast/ui/NotificationCenter). No severity → the neutral Snackbar, the default for
          routine success messages; severity toasts render a filled MUI Alert with a close action
          (error persists 10s vs 3s).
        </Caption>
      </Stack>
      <Stack sx={{ alignItems: 'flex-start' }}>
        <Labeled label="no severity (the routine success default)">
          <SnackbarContent
            action={
              <Button color="secondary" size="small">
                Undo
              </Button>
            }
            message="Changes saved."
          />
        </Labeled>
        {/* no success here — NotificationCenter's severity union excludes it; success toasts are the neutral Snackbar above */}
        {SEVERITIES.filter(({ severity }) => severity !== 'success').map(({ severity, body }) => (
          <Labeled key={severity} label={severity}>
            <Alert onClose={() => undefined} severity={severity} variant="filled">
              {body}
            </Alert>
          </Labeled>
        ))}
      </Stack>
    </Stack>
  ),
}
