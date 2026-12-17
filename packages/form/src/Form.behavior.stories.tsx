/**
 * Assertion tests for a real <Form> — no Chromatic snapshots; Form's visual states live in Form.stories.tsx.
 *
 * The cross-field validation ones cover wiring no unit test can see. A field validator captures `parent` when it is built, and <Form> assigns it from a
 * FormSpy that renders AFTER its children, so `this.parent` would be undefined for the field's whole life and every `.when()` would silently never fire:
 * forms would submit values their schema says are invalid. Only driving a real Form can catch a regression in that wiring, so the mechanism's unit tests
 * in @alienfast/validation are deliberately not the whole story.
 */

import { Dialog } from '@alienfast/ui/dialog/Dialog'
import { Chromatic } from '@alienfast/ui/test/Chromatic'
import { stopWhenDetached } from '@alienfast/ui/test/stopWhenDetached'
import { array, object, string } from '@alienfast/validation/base'
import { Box, DialogActions, DialogContent, DialogTitle } from '@mui/material'
import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { expect, screen, userEvent, waitFor } from 'storybook/test'
import { Form } from './Form.tsx'
import { Submit } from './Submit.tsx'
import { Text } from './text/Text.tsx'

// Untyped against Form's own props: these stories drive a whole form through `render` and take no args, while
// Form's prop surface is react-final-form's, whose onSubmit signature a no-op arg cannot satisfy.
const meta: Meta = {
  component: Form,
  parameters: { ...Chromatic.behavior },
  title: 'form/Form',
}

export default meta
type Story = StoryObj<typeof meta>

const conditionalSchema = object({
  reason: string()
    .nullable()
    .when('status', ([status], s) => (status === 'rejected' ? s.required() : s)),
  status: string().nullable(),
})

const submitted = { count: 0 }

const ConditionalForm = () => (
  <Form
    schema={conditionalSchema}
    model={{}}
    onSubmit={() => {
      submitted.count++
      return undefined
    }}
  >
    <Text name="status" />
    <Text name="reason" />
    <Submit>Save</Submit>
  </Form>
)

const typeInto = async (canvasElement: HTMLElement, name: string, text: string) => {
  const input = canvasElement.querySelector(`input[name="${name}"]`) as HTMLInputElement
  await userEvent.type(input, text, { ...stopWhenDetached(input) })
}

const submit = async (canvasElement: HTMLElement) => {
  const button = canvasElement.querySelector('button[type="submit"]') as HTMLButtonElement
  await userEvent.click(button, { pointerEventsCheck: 0 })
}

/**
 * `reason` is required only while `status` is 'rejected'. Both directions are asserted from one story because a
 * `.when()` that never fires looks exactly like a condition that correctly did not apply, so the accepting arm alone
 * cannot tell a live rule from a dead one.
 */
export const WhenSeesItsSibling: Story = {
  play: async ({ canvasElement }) => {
    submitted.count = 0
    const reason = () => canvasElement.querySelector('input[name="reason"]') as HTMLInputElement

    // Condition not met: reason stays optional and the form submits.
    await typeInto(canvasElement, 'status', 'accepted')
    await submit(canvasElement)
    await waitFor(() => expect(submitted.count).toBe(1))

    // Condition met: the same empty reason must now block the submit. Asserted on the submit itself rather than on
    // the field's error decoration, which is gated on touched state — refusing to submit is the contract.
    const status = canvasElement.querySelector('input[name="status"]') as HTMLInputElement
    await userEvent.clear(status)
    await typeInto(canvasElement, 'status', 'rejected')
    await submit(canvasElement)
    // Wait on the refusal itself, not on the <form> element, which is present at every moment of this play and so
    // resolves on the first tick — leaving the count assertion below running before validation had to settle.
    await waitFor(() => expect(reason()).toBeInvalid())
    expect(submitted.count).toBe(1)
  },
  render: () => <ConditionalForm />,
}

/**
 * The asterisk half of the same defect. `isFieldRequired` reads `describe().optional`, and an UNRESOLVED
 * conditional schema reports `optional: true` whatever its condition — so a `.when()`-required field painted no
 * required marker even once the condition held. Asserted in both directions from one story: a marker that is
 * simply always absent passes the first half, so only watching it appear AND disappear distinguishes a live
 * resolution from a static one.
 */
export const AsteriskTracksTheCondition: Story = {
  play: async ({ canvasElement }) => {
    const reason = () => canvasElement.querySelector('input[name="reason"]') as HTMLInputElement
    const status = canvasElement.querySelector('input[name="status"]') as HTMLInputElement

    await expect(reason()).not.toBeRequired()

    await userEvent.type(status, 'rejected', { ...stopWhenDetached(status) })
    await waitFor(() => expect(reason()).toBeRequired())

    // And back: a condition that stops holding must drop the marker it painted.
    await userEvent.clear(status)
    await userEvent.type(status, 'accepted', { ...stopWhenDetached(status) })
    await waitFor(() => expect(reason()).not.toBeRequired())
  },
  render: () => <ConditionalForm />,
}

const formatSchema = object({
  contactType: string().nullable(),
  email: string()
    .nullable()
    .when('contactType', ([contactType], s) =>
      contactType === 'person' ? s.email().required() : s,
    ),
})

const FormatForm = () => (
  <Form schema={formatSchema} model={{}} onSubmit={() => undefined}>
    <Text name="contactType" />
    <Text name="email" />
    <Submit>Save</Submit>
  </Form>
)

/**
 * A format rule fails on every prefix of a valid value, so a conditionally-required `.email()` would redden at
 * keystroke 1 once its discriminator had been touched — the field is untouched, holds a value, and is wrong, which
 * is exactly what the `siblingTouched` clause exists to surface. `!meta.active` is what distinguishes "mid-entry"
 * from "wrong", and nothing is lost by waiting: blur sets `meta.touched`, which the other disjunct already covers.
 *
 * Both directions from one story — a field that never reddens passes the first assertion, so only watching it stay
 * clean while focused AND redden on blur separates the gate from an error that simply never displays.
 */
export const AFocusedFieldIsNotReddenedMidEntry: Story = {
  play: async ({ canvasElement }) => {
    const email = () => canvasElement.querySelector('input[name="email"]') as HTMLInputElement
    const contactType = canvasElement.querySelector('input[name="contactType"]') as HTMLInputElement

    // Touch the discriminator, which is what arms `siblingTouched` for every field reading it.
    await userEvent.type(contactType, 'person', { ...stopWhenDetached(contactType) })
    await userEvent.tab()

    const emailInput = email()
    await userEvent.type(emailInput, 'j', { ...stopWhenDetached(emailInput) })
    await waitFor(() => expect(email()).toHaveValue('j'))
    await expect(email()).toHaveAttribute('aria-invalid', 'false')

    await userEvent.tab()
    await waitFor(() => expect(email()).toHaveAttribute('aria-invalid', 'true'))
  },
  render: () => <FormatForm />,
}

const nestedSchema = object({
  rows: array()
    .of(
      object({
        reason: string()
          .nullable()
          .when('status', ([status], s) => (status === 'rejected' ? s.required() : s)),
        status: string().nullable(),
      }),
    )
    .required(),
})

const nestedSubmitted = { count: 0 }

/**
 * The same rule one level down, inside `array().of(object())`. A row's siblings live beside it in the row schema,
 * not at the form root, so resolving dependents from the root object alone found none and every cross-field rule
 * in an array row stayed inert even after the root-level ones worked.
 *
 * Registered as `rows.0.x`, deliberately — that is the notation forms register array rows under, and
 * final-form keys its fields by the literal registered name. property-expr normalizes it to `rows[0]`, so a
 * dependent re-qualified in the normalized form is never found and this rule silently does not re-run. A `rows[0].x`
 * fixture passes either way and would have hidden that.
 */
export const WhenSeesItsSiblingInsideAnArrayRow: Story = {
  play: async ({ canvasElement }) => {
    nestedSubmitted.count = 0
    const status = canvasElement.querySelector('input[name="rows.0.status"]') as HTMLInputElement
    const reason = canvasElement.querySelector('input[name="rows.0.reason"]') as HTMLInputElement

    await userEvent.type(status, 'accepted', { ...stopWhenDetached(status) })
    await submit(canvasElement)
    await waitFor(() => expect(nestedSubmitted.count).toBe(1))

    await userEvent.clear(status)
    await userEvent.type(status, 'rejected', { ...stopWhenDetached(status) })
    await waitFor(() => expect(reason).toBeRequired())
    await submit(canvasElement)
    await waitFor(() => expect(reason).toBeInvalid())
    expect(nestedSubmitted.count).toBe(1)
  },
  render: () => (
    <Form
      schema={nestedSchema}
      model={{ rows: [{ reason: '', status: '' }] }}
      onSubmit={() => {
        nestedSubmitted.count++
        return undefined
      }}
    >
      <Text name="rows.0.status" />
      <Text name="rows.0.reason" />
      <Submit>Save</Submit>
    </Form>
  ),
}

/**
 * A dialog whose form is taller than the window scrolls its content between a title and actions that stay in view, as it does with no `<form>` around them.
 */
export const TallFormKeepsTheDialogsTitleAndActionsInView: Story = {
  play: async () => {
    const paper = await screen.findByRole('dialog')
    const part = (name: string) => {
      const el = paper.querySelector(`.MuiDialog${name}-root`)
      if (el == null) throw new Error(`dialog has no ${name}`)
      return el
    }
    const content = part('Content')
    expect(content.scrollHeight).toBeGreaterThan(content.clientHeight)
    expect(paper.scrollHeight).toBe(paper.clientHeight)

    content.scrollTop = content.scrollHeight
    await waitFor(() => expect(content.scrollTop).toBeGreaterThan(0))
    const frame = paper.getBoundingClientRect()
    expect(part('Title').getBoundingClientRect().top).toBeGreaterThanOrEqual(frame.top)
    expect(part('Actions').getBoundingClientRect().bottom).toBeLessThanOrEqual(frame.bottom)
  },
  render: () => (
    <Dialog open>
      <Form onSubmit={() => undefined}>
        <DialogTitle>Tall form</DialogTitle>
        <DialogContent>
          <Box sx={{ height: 3000 }}>Taller than any window</Box>
        </DialogContent>
        <DialogActions>
          <Submit />
        </DialogActions>
      </Form>
    </Dialog>
  ),
}
