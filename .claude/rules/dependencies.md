---
paths:
  - "**/package.json"
  - "**/pnpm-lock.yaml"
  - "**/pnpm-workspace.yaml"
---

# Dependency and supply-chain policy

## The layers

1. **Lockfile.** `pnpm-lock.yaml` is committed and is the pin. CI installs with `--frozen-lockfile`, so a `package.json` edited without its lock fails the
   install instead of re-resolving.
2. **Cooldown.** `minimumReleaseAge: 10080` (7 days) in `pnpm-workspace.yaml`: never resolve a version published within the last week, since a compromised
   release is usually pulled within hours to days. `minimumReleaseAgeExclude` carries `@alienfast/*` (first-party) and `typescript`; a new exemption names its
   reason in a comment.
3. **Build scripts.** `allowBuilds` is an allow-list: only packages mapped to `true` may run install scripts. `blockExoticSubdeps: true` rejects transitive
   dependencies fetched from git or tarball URLs. `verifyStoreIntegrity: true`.

## Pins

Caret is the default. Exact pins exist only to coordinate churn-prone packages that must move together: the `@mui/*` set, `next`, `@types/node`. Move the
whole set in one change.

Those pins are for this workspace's own install (`devDependencies`). A `peerDependencies` range is what a consumer must satisfy, so it is never exact:
caret from the version the workspace builds and tests against, raised when the dev pin moves.

## Holds

A version hold (a ceiling in the update tool's config) is for a version that something outside this repository has to take first: an upstream peer range, a
runtime rolled out as its own project. Its description names what must move before it lifts. It is not the answer to a bump that is red because this
repository's own code no longer passes against the new version: adapt the code in the same change, since a hold there is a version-pin workaround for a
root cause that is ours.

## Registry

Every dependency, `@alienfast/*` included, resolves from the default public registry: no committed `.npmrc` scope map and no token in install or CI. If a
genuinely private dependency is ever added, inject its token at install time rather than committing environment-variable auth.

## Peer-resolution unity

`debug` declares `supports-color` an optional peer, and pnpm bakes the bound version into `debug`'s resolution key and every ancestor's (`@babel/traverse`,
`@emotion/babel-plugin`, `@emotion/react`, `@mui/*`). A resolve that binds different versions to different importers forks the render graph into two
physical copies: two Emotion caches and two MUI `ThemeProvider` contexts, so `useTheme()` inside a library component returns the default theme, invisibly to
the type check. `pnpm-workspace.yaml` declares `supports-color` an `optionalDependencies` entry on `debug` through `packageExtensions`; `styled-jsx` gets the
same treatment for `@babel/core`. `scripts/checks/check-graph-unity.mjs` (part of `pnpm check`) asserts the lockfile carries no `(supports-color@...)`
coordinate and exactly one snapshot key for each hub package. A new hub package (one many others peer on) is added to its `HUB_PACKAGES` list.
