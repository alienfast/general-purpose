# CLAUDE.md

Commands, hard rules and gotchas for this repository. The rule files in `.claude/rules/*.md` inject by their own `paths:` frontmatter when a matching file is
read or edited.

## Packages

A pnpm-workspaces + turborepo TypeScript monorepo, ESM throughout. All packages are private and UNLICENSED.

- `@alienfast/common` (`packages/common`): isomorphic helpers (fetch, host, i18n options and Apollo helpers).
- `@alienfast/common-node` (`packages/common-node`): Node helpers and bins.
- `@alienfast/validation` (`packages/validation`): yup validators ([validation.md](.claude/rules/validation.md)).
- `@alienfast/form` (`packages/form`): final-form + yup + MUI form controls ([form.md](.claude/rules/form.md)).
- `@alienfast/ui` (`packages/ui`): React, MUI, Apollo and Next components, and the story test helpers under `src/test`.

**No barrels: exports are explicit subpaths.** A package has no root `index.ts`. A new module is not importable until its subpath is added by hand to the
package's `exports`; the symptom (`Cannot find module '@alienfast/ui/...'`, TS 2307) reads like a path typo. Each `exports` entry carries a custom
`@alienfast/source` condition pointing at `./src`, so type checking, Vitest and Storybook resolve source without a build; `types` and `default` point at
`dist/`. `scripts/checks/check-exports.mjs` verifies the map.

Builds are unbundled `tsdown` runs per package into `dist/`.

## Commands

Run every `pnpm` command from the repository root.

```bash
pnpm check                 # the whole gate, parallel lanes (below)
pnpm check-types           # turbo check-types per package, plus the root tsconfig
pnpm check-biome           # biome check --write (fixes in place)
pnpm build                 # turbo build, then check-exports --dist
pnpm test                  # vitest per package through turbo
pnpm test-storybook        # every story as a browser test (headless Chromium)
pnpm storybook             # Storybook on port 8006
```

`pnpm check` runs in parallel: check-types, check-biome, check-circular (madge), check-clones (jscpd), check-exports, check-graph-unity,
check-story-export-repeats, check-markdown then check-anchors, and test. It does not build and does not run `test-storybook`.

- One-time setup for the story gate: `pnpm exec playwright install chromium`.
- `check-biome` and `check-markdown` use `--write` / `--fix`: they modify files in place, so re-read a file before editing it after a check.
- A turbo-cached test misses a change to a file outside its package unless that file is an input in `turbo.json`.

## The checks in `scripts/checks`

Plain `node scripts/checks/<name>.mjs` from the root; each takes `--self-test` where it has one.

- `check-clones.mjs`: the jscpd clone gate. A new clone of 10+ lines fails unless its content fingerprint is in `.jscpd-baseline.json`; `--update` records a
  deliberate, reviewed copy. The base it compares against is the default branch locally, the pull request target or previous push revision in GitHub
  Actions.
- `check-story-export-repeats.mjs`: behavior-story export names repeated across files, against a recorded allow-list
  ([storybook.md](.claude/rules/storybook.md#a-shared-mechanism-is-pinned-once-at-its-own-stories)).
- `check-graph-unity.mjs`: one lockfile snapshot key per hub package ([dependencies.md](.claude/rules/dependencies.md)).
- `check-anchors.mjs`: markdown link anchors resolve.
- `check-exports.mjs`: package `exports` match the files.

## Conventions

- **Biome** is the only linter and formatter. `biome-plugins/*.grit` are GritQL lint rules registered in `biome.jsonc`; their messages point at the rule files.
  A plugin matches by element name (it is not type-aware), so an aliased import slips past it; `noRestrictedImports` is alias-safe and bans Apollo's
  raw `useQuery`, `Grid` and `Typography` outside their wrapper boundaries.
- Use the library's own wrappers: `@alienfast/ui/apollo/useQuery` ([apollo.md](.claude/rules/apollo.md)), `Container`/`Item` from
  `@alienfast/ui/Layout`, `@alienfast/ui/typo`, `@alienfast/form` for every input.
- No `any`, `@ts-ignore` or non-null `!` without a justification; no default exports except the declared exceptions in `biome.jsonc`.
- Theme constants are in `packages/ui/src/themeTokens.ts`.
- Comments: default to none, add one only for a non-obvious WHY, wrap at about 160 characters ([comments.md](.claude/rules/comments.md)).
- Stories and tests live beside the code. A story is spec (snapshots on) or behavior (snapshots off) ([storybook.md](.claude/rules/storybook.md)).
- Dependencies follow the cooldown and pin policy in [dependencies.md](.claude/rules/dependencies.md); a deprecated API is fixed when its file is touched
  ([deprecation.md](.claude/rules/deprecation.md)).

## Rule files

[apollo](.claude/rules/apollo.md), [form](.claude/rules/form.md), [validation](.claude/rules/validation.md), [i18n](.claude/rules/i18n.md),
[storybook](.claude/rules/storybook.md), [react](.claude/rules/react.md), [file-organization](.claude/rules/file-organization.md),
[comments](.claude/rules/comments.md), [dependencies](.claude/rules/dependencies.md), [deprecation](.claude/rules/deprecation.md), and the MUI set:
[mui-layout](.claude/rules/mui-layout.md), [mui-typo](.claude/rules/mui-typo.md), [mui-sx](.claude/rules/mui-sx.md), [mui-icon](.claude/rules/mui-icon.md),
[mui-list](.claude/rules/mui-list.md), [mui-dialog](.claude/rules/mui-dialog.md), [mui-card](.claude/rules/mui-card.md),
[mui-chip](.claude/rules/mui-chip.md), [mui-error](.claude/rules/mui-error.md),
[mui-theming](.claude/rules/mui-theming.md).
