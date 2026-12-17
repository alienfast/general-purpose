---
paths:
  - "packages/ui/src/apollo/**"
  - "packages/ui/**/*.tsx"
  - "packages/form/src/Form.tsx"
  - "packages/common/src/apollo/**"
  - "**/*.graphql"
---

# Apollo GraphQL

## Always the wrapper, never the raw hook

Queries use `useQuery` from `@alienfast/ui/apollo/useQuery`. Biome's `noRestrictedImports` bans `useQuery` from `@apollo/client/react` (and `/compiled`) at
error severity; the sources under `packages/ui/src/apollo/**` are the only exempt files. The wrapper exists for the error handling every call site would
otherwise repeat.

`useQuery`:

- Throws a genuine error to the nearest error boundary unless told otherwise. `throwError: false` returns the error to the caller;
  `throwError: 'access'` throws only a denial or an unhandled 401, for a card whose siblings must survive its failed read.
- `keepDataOnError: true` keeps earlier data on screen when a later read (a poll, a re-read after a write) fails. Pair it with `useRefreshFailed` to turn the
  kept error into a visible "could not refresh" flag.
- Suppresses navigation-abort noise and pauses polling in inactive tabs. Render code that wants to treat a navigation abort as loading reads the result's
  `navigationTransient`; it never calls the classifiers itself, because the hook subscribes to the store-reset window and a component's own call does not.
- Captures genuine failures to Sentry regardless of `throwError`; only the throw is gated on it.

## Status codes are outcomes, not crashes

- **401**: the session is gone. When a handler is registered through `UnauthenticatedHandlerContext` it owns recovery and nothing is captured; otherwise the
  failure is captured.
- **403**: a denial from the server's authorization gate (`isForbiddenError`). Nothing was applied. Show page-owned copy rather than the transport text, and
  re-read whatever the page shows; `router.refresh()` alone never re-fires a client `useQuery`.
- A document or variable the server's schema rejects is deployment skew, not a validation failure: `resolveApolloErrorMessage` substitutes an actionable
  message. Update the classifier by hand if the server's error shape moves; nothing tests it.

## Pass `variables` as an explicit literal, never a spread of form state

`variables: { ...values }` ships every key the form's values carry, not the ones the operation declares. With a `model` and no `schema`, final-form's values
are the whole model object. TypeScript cannot catch it: excess-property checking applies only to properties written literally, so a spread of any type goes
unchecked. Write the declared variables out. Spreading an object you built yourself is fine; what bounds it is the construction. Enforced by
`no-form-value-spread-variables` (a regression guard keyed on the spread's name; the compiler is the mechanism once the literal is written).

## Refresh after a write through the sanctioned channels

With query deduplication on, a refresh whose query and variables match one in flight joins it and receives its pre-write answer. After a write, refresh
through `refetchAfterWrite`, `refetchWatcherAfterWrite` or a mutation's `refetchQueries` (all in `supersedeRefetch.ts`), never `client.refetchQueries` or
a watcher's `refetch()`: they supersede every matching watcher instead of joining it. A re-read that fails with no page watching its query marks the query
stale (`staleCache.ts`), so the next mount reads past the cache.

## Testing

- Parameterize `MockedResponse` with its operation (`MockedResponse<Data, Variables>`): an untyped mock cannot catch drift in the generated types.
- Test documents are invented neutral ones; a story or test never imports a real schema type it does not need.
- A manual `writeQuery` is mutation-tested by narrowing a field that is present: omitting a field is a no-op and proves nothing.
- Storybook and story mocking details: [storybook.md](storybook.md).
