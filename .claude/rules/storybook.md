---
paths:
  - "**/*.stories.tsx"
  - "**/*.stories.shared.tsx"
  - ".storybook/**"
  - "packages/ui/src/test/**"
  - "packages/form/src/test/**"
---

# Storybook

Rules for creating or editing stories and the helpers they run on. Every story runs as a Vitest test in headless Chromium through
`@storybook/addon-vitest` (`pnpm test-storybook`); a story with no `play` is a render smoke test, and a throwing play is an ordinary failure. Chromatic
snapshots the spec stories.

## What a story owns

A story renders a component against mocked data and owns what the component does with it. Put each claim at the layer that owns it:

- A component's own branches and handlers: a behavior story.
- A pure mapper's per-case matrix: a unit test (`<module>.test.ts` beside the module); the story keeps one wiring export.
- What only a real server decides (persistence, server-minted ids, redirects): not a story.
- A shared mechanism's outcome matrix: its own stories ([A shared mechanism is pinned once](#a-shared-mechanism-is-pinned-once-at-its-own-stories)).

A new arm for an existing component goes in the existing story file the rubric below names, never in a new file named for the scenario.

## File placement and format

- Stories sit beside their component, never in a `__tests__` directory: `Foo.tsx`, `Foo.stories.tsx` (spec), `Foo.behavior.stories.tsx` (behavior),
  `Foo.stories.shared.tsx` (scaffolding for the pair).
- CSF 3 with `satisfies Meta<typeof Foo>` and `StoryObj<typeof meta>`. No function stories, no `ComponentStory` / `ComponentMeta`. Decorators go on the meta,
  not per story. Await every async call.
- Mock helpers are named by kind: lowercase `mock` prefix for functions (`mockForbidden.ts`), uppercase `Mock` for components.
- Every meta declares a literal `title:`. The CSF indexer is static: a spread title-less base falls back to an autotitle, silently minting new story ids and
  orphaning Chromatic baselines. Titles are `<package>/<source directory>/<Component>`, lowercase directories (`form/date/DatePicker`).
- The spec and behavior files of a pair share one `title` verbatim so they merge into one sidebar node; export names stay unique across the pair.
- Never import one story file from another; put shared pieces in `Foo.stories.shared.tsx`, whose name deliberately does not match the story globs. Module-level
  mutable state moves as a unit with the closure that writes it and the plays that read it.
- Annotate a helper's canvas parameter as `Canvas` (`@alienfast/ui/test/Canvas`), never `ReturnType<typeof within>`, and hoist a meta base's decorator to a
  named `const withThing: Decorator`; both avoid unnameable inferred types (TS2883/TS4023) across the module boundary.
- A story that needs `useParams()` supplies `parameters.nextjs.navigation.segments` (an array of `[key, value]` tuples); `params` does not populate it.

## Spec vs behavior

Every story is classified individually; a `play` does not make a story a behavior story.

- **Spec stories**: one per visually distinct state, snapshots on, in `Foo.stories.tsx`.
- **Behavior stories**: one play per concern, snapshots off, in `Foo.behavior.stories.tsx` whose meta spreads `...Chromatic.behavior`
  (`@alienfast/ui/test/Chromatic`).

The split changes nothing about the Vitest gate; it only keeps Chromatic's capture count proportional to the visual surface.

Classification, first match wins:

1. Story-level `disableSnapshot: true` is behavior; `false` is spec.
2. No `play` is spec.
3. A docstring that declares the intent is followed.
4. A play that asserts side effects (mock calls, mutation variables, a close handler) is behavior.
5. A play that only navigates to a distinct, named end state is spec.
6. An assert-only play proving a distinct branch rendered, with no sibling spec covering it, is spec.
7. An assert-only play on a state identical to a sibling spec story is behavior. Ambiguous is behavior.

When a behavior story earns a snapshot, promote its end state to its own spec story; never re-enable the snapshot on the assertion story. A component's visual
baseline must never go uncaptured: before a file classifies all-behavior, another spec story must render the component.

### One play per concern, not per assertion

A play may group assertions that share one setup, each phase in `await step('label', ...)`. A merged play fails as one unit, so merge only what shares a setup.

### A matrix over one mount is one play, not one export per case

Stories that differ only by a fixture value (one enum member, role or failure mode per export, each mounting the same surface) are one play: a
`StatesMatrix` rendered once with `step(caseName)` per case, or a unit test over the mapper plus one wiring export.

### A shared mechanism is pinned once, at its own stories

A mechanism several surfaces mount (a gated dialog, a reason-field validation, a notice, a hook) gets its outcome matrix at its own stories. Each consumer
keeps the fewest wiring arms that reach its own lines and never repeats the matrix. The tell is a `*.stories.shared.tsx` factory whose whole matrix each host
re-exports. `scripts/checks/check-story-export-repeats.mjs` lists behavior exports repeated across files; a repeat is either a legitimate per-component wiring
arm (recorded in its allow-list with the count) or a candidate to consolidate.

### Branch-heavy components: one all-states story

A component that picks one of N mutually exclusive renders gets one story that renders every branch, never one export per state: a per-state fixture cannot
reveal that it missed the branch it names. A single enum maps over the enum in one story; a combination of inputs uses `StatesMatrix`
(`@alienfast/ui/test/StatesMatrix`) with the expected output declared per row, including the branches that render nothing.

### A form story proves a validation rule by the field's message

Assert the field's own message with `expectFieldMessage` / `expectFieldAccepted` (`@alienfast/form/test/expectFieldMessage`), never that Submit is
disabled: the button's state is `<Submit>`'s policy and moves with it.

- Visit the field first: an unvisited field shows no message, and `fireEvent.change` is not a visit.
- An accept arm follows a refused arm on the same field and looks again after the validators settle; validators are async, so a bare
  `not.toHaveAccessibleDescription` passes in the gap.
- A refused value that follows another refused value needs an accepted one between them (`expectValueRefused`), or the first message satisfies the second.

## Viewports

A story's Chromatic viewports are derived, not chosen: `Chromatic.options('xs' | 'sm' | 'md' | 'lg' | 'multi' | 'all', {...})`.

- A surface that owns responsive layout (pages, dashboards, layout chrome, or any component with breakpoint-keyed layout in its source) takes `multi`
  (`[402, 1440]`, straddling every MUI breakpoint). Dialogs, forms, leaf widgets, fields and popovers usually take the single `lg` leg.
- A pair earns its place only when its two widths straddle a breakpoint the component keys on; `all` needs evidence of at least three distinct breakpoint
  behaviors. Every extra viewport doubles that story's screenshots.
- Each capture width sits clear of its MUI breakpoint on the wide side (600 to 820, 900 to 1080, 1200 to 1440), so a capture renders the breakpoint's layout
  rather than the boundary. The Vitest gate runs every story at the `lg` width regardless of the declared options.
- `delay` and `cropToViewport` belong inside `chromatic`: pass them through `Chromatic.options`, not at the top level of `parameters`.
- A story whose full-page capture exceeds Chromatic's pixel limit is not captured at all; `cropToViewport` is the remedy for a very long list.
- A play asserting an MUI icon's `data-testid` is snapshot-off: MUI sets the attribute only outside production builds, so it exists in the Vitest gate and not
  in Chromatic's.

## Render-only stories

A spec story with no `play`, in a file with no `play`, may carry `tags: ['render-only']` only when a play elsewhere in the check mounts the same args and
fixture as each tagged export. It saves that story's mount and nothing else, and it skips every story in the file: remove the tag before adding a `play` to
the file.

## `MockedApollo` takes exactly one child

Apollo v4's `MockedProvider` renders `null` when `children` is not a single valid element, so a second child (a stub, a probe, a debug readout) blanks the
story silently. Hoist the sibling out and share a fragment one level up. Do not wrap the siblings in a fragment inside `MockedApollo`: Biome removes it as
redundant and recreates the bug.

## Play functions

Take every interaction and query from `storybook/test`; scope queries to the story with `within(canvasElement)`.

```ts
play: async ({ canvasElement }) => {
  const canvas = within(canvasElement)
  const button = await canvas.findByRole('button', { name: /submit/i })
  await waitFor(() => expect(button).toBeVisible())
  await userEvent.click(button, { pointerEventsCheck: 0 })
}
```

### `findBy*` then a bare `toBeVisible()` is a race

`findBy*` resolves the moment the node enters the DOM, and an MUI `Dialog` enters behind a fade: the `toBeVisible` assertion lands inside it and fails
intermittently. Wrap it in `waitFor`; the same holds for a handle captured earlier in the play. The Vitest gate and Chromatic disable MUI transitions, so only a
real browser shows the race.

### `canvas` vs `screen`

`canvas` is scoped to the story; `screen` is the whole document. Dialog content and Select options portal to `document.body`, so use `screen` for them (and
`{ pointerEventsCheck: 0 }` on the clicks). `findByLabelText` on a required field's label must tolerate MUI's asterisk (use a regex).

### Per-key typing passes `stopWhenDetached`

Vitest timing a story out does not stop its play: user-event waits on a page timer before every key, then sends the key to whichever element has focus, so an
unfinished call types into the next story. Every `userEvent.type` / `userEvent.keyboard` call carries `stopWhenDetached(el)`
(`@alienfast/ui/test/stopWhenDetached`), which rejects the call before its next key once `el` has left the document.

```ts
await userEvent.type(input, text, { delay: 50, ...stopWhenDetached(canvasElement) })
await userEvent.keyboard('{Escape}', stopWhenDetached(canvasElement))
const user = userEvent.setup(stopWhenDetached(canvasElement))
```

- The guard element is rooted at the play's own story: `canvasElement`, or an element found through `canvas` / `within(canvasElement)`. Never from `screen` or
  `document`: after a timeout the orphan's next global query finds the next story's element, the guard passes, and the keys go through.
- A portaled target, or a key that removes or remounts its focused element (an `{Enter}` that submits and closes), guards on `canvasElement`: user-event waits
  once more after the last key, so a guard on an element the key removes rejects a passing play. Never guard on the element a story asserts survives.
- The `no-unguarded-per-key-typing` lint rule is syntactic. It does not see an aliased `userEvent`, a `userEvent.setup()` instance's methods, a later
  `advanceTimers` overriding the guard, or a guard element held in a variable. A helper that takes a `Canvas` is only as story-rooted as its caller's
  argument: pass the play's `canvas`, never `screen`.

### A timed-out play parks at its next `storybook/test` await

`orphanedPlayGuard` (`@alienfast/ui/test/orphanedPlayGuard`, installed by `.storybook/vitest.setup.ts`) patches the `storybook/test` objects so a play whose
story has ended is stopped: a key or pointer action in flight rejects, and a settling `find*`, `waitFor` or user-event call parks forever. The orphan never
reaches its next `screen` query. It lives in the Vitest lane only. What it asks of an author:

- Import `userEvent`, `screen`, `within`, `waitFor` and `fireEvent` from `storybook/test`, never `@testing-library/user-event`, `@testing-library/dom` or
  `uninstrumentedUserEvent`; the guard patches only what `storybook/test` exports (`no-storybook-test-bypass` enforces it outside tests).
- Create a `userEvent.setup()` instance inside the play, never at module scope: an instance belongs to the story that set it up.
- A `waitFor` callback only asserts and never acts; an already-running `waitFor` keeps re-running its callback against the next story's DOM.
- Never call `configure({ asyncWrapper })` in a story, loader or `beforeEach`; it replaces the guard's wrapper.
- Keep a long wait on `waitFor` or `find*`, never a raw sleep.
- The residual: a play parked in an await outside `storybook/test` (a raw timer, `fetch`, a hand-rolled promise) resumes unguarded.

### A play never asserts while a response waits on a finite `delay`

An assertion about an in-flight window (a disabled button, a pending label) bounded only by a mock's `delay` is a wall-clock race. Make the window the play's
own:

```tsx
import { createResponseHold } from '@alienfast/ui/test/responseHold'

const saveHold = createResponseHold('SaveThing')
// <MockedApollo holds={[saveHold]} mocks={mocks}> ... then, after the assertions: saveHold.release()
```

- When the play never needs the response, park the mock for good with `delay: Number.POSITIVE_INFINITY` and a `variables: () => true` matcher (a mock with no
  `variables` matches only a request carrying the document's defaults).
- `release()` throws when the hold held nothing, which is how a misspelled operation name surfaces. Count sends at the hold's selector, not in a mock's `delay`.
- `MockedApollo` builds a `MicrotaskMockLink`, which answers a mock inside the request's own task unless its `delay` is a whole wait of 1ms or more. Give a
  mock no `delay` unless the delay does work; where it orders two responses, hold the later one.
- Reset a send counter in `beforeEach`, not at the top of the play: the mount fetch's response lands during mount.

### Filling form fields

Drive `@alienfast/form` values with `fireEvent.change`, then `waitFor` Submit to enable before clicking. A rapid synthetic `userEvent.type` loop updates the
DOM input but does not reliably propagate into final-form, so the form stays pristine and Submit stays disabled. A single change replaces the whole value, so
no `userEvent.clear()` first. On an edit form, Submit enables only once a value differs from the model.

Enter a date with `enterDate(scope, 'YYYY-MM-DD')` (`@alienfast/form/test/enterDate`), never a `keyboard()` digit run: under load a digit run on a field with
an async validator resets mid-entry and lands the rest in Year.

### File upload

react-dropzone reads files from the event's real `DataTransfer`; a hand-built `{ dataTransfer: {...} }` object is silently ignored. Accepted path:
`userEvent.upload(input, file)` on the hidden `input[type="file"]`. Reject path (too many files, wrong type): dispatch a `DragEvent('drop')` carrying a real
`new DataTransfer()` at the dropzone.

### Computed colors

A Chip's `sx` all lands on `.MuiChip-root`, but `getByText(label)` returns the label span: `color` is inherited and reads right, `backgroundColor` reads
transparent, and `borderColor` reads the text color, a plausible wrong value. Walk up with `.closest('.MuiChip-root')` for fill or border claims. When every
filled chip shares one `contrastText`, a `color` comparison between two of them is tautological: assert the background.

## Gate facts

- The Vitest gate renders in the tester page, not Storybook's iframe: a real navigation (clicking an `<a href>` whose default is not prevented) ends the run.
  A page crash skips the rest of that file's stories, so read the summary rather than assuming red means the assertion caught something.
- A story file that stops matching the `stories` globs silently drops out of the total and the run stays green; compare file and test counts when a change
  should not have altered coverage.
- A rendered story is not a passing play: run `pnpm test-storybook` rather than inferring from the DOM in a live Storybook.
- One-time setup: `pnpm exec playwright install chromium`; without it the gate fails with `Executable doesn't exist`.

## Anti-patterns

- A function-based story, or one export per state of a small branch-heavy component.
- One behavior export per fixture value over the same mount; a shared mechanism's matrix repeated in every consumer.
- Unscoped DOM queries; `canvas` for portaled content; `userEvent.type` into form fields; a hand-built `DataTransfer` object.
- A bare `toBeVisible()` off a `findBy*`; an assertion while a finite-delay mock is pending.
- Snapshotting an assertion story; two children under `MockedApollo`.
