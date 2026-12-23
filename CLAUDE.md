# CLAUDE.md

Commands, hard rules and gotchas for this repository. The rule files in `.claude/rules/*.md` inject by their own `paths:` frontmatter when a matching file is
read or edited.

## Packages

A pnpm-workspaces + turborepo TypeScript monorepo, ESM throughout. Every package is MIT licensed and published to npmjs.org; the workspace root is private.

- `@alienfast/common` (`packages/common`): isomorphic helpers (fetch, host and i18n options).
- `@alienfast/common-node` (`packages/common-node`): Node helpers and bins.
- `@alienfast/validation` (`packages/validation`): yup validators ([validation.md](.claude/rules/validation.md)).
- `@alienfast/form` (`packages/form`): final-form + yup + MUI form controls ([form.md](.claude/rules/form.md)).
- `@alienfast/ui` (`packages/ui`): React and MUI components, and the story test helpers under `src/test`.
- `@alienfast/biome-plugins` (`packages/biome-plugins`): the GritQL lint rules, shipped for consumers through `biome-manifest.jsonc`. No build.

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
pnpm build                 # turbo build, then check-exports --dist and check-dist-imports
pnpm check-pack            # packs every published package and verifies the tarballs (needs a build)
pnpm test                  # vitest per package through turbo
pnpm test-storybook        # every story as a browser test (headless Chromium)
pnpm storybook             # Storybook on port 8006
```

`pnpm check` runs in parallel: check-types, check-biome, check-circular (madge), check-clones (jscpd), check-exports, check-graph-unity,
check-story-export-repeats, check-markdown then check-anchors, and test. It does not build and does not run `test-storybook`.

- One-time setup for the story gate: `pnpm exec playwright install chromium`.
- `check-biome` and `check-markdown` use `--write` / `--fix`: they modify files in place, so re-read a file before editing it after a check.
- A turbo-cached test misses a change to a file outside its package unless that file is an input in `turbo.json`.

## Releases

A push to `main` runs `.github/workflows/release.yml`: the Check workflow, then `auto shipit`. `auto` picks the bump from pull request labels (patch when
there is none), and `lerna` versions every package together (`lerna.json` holds the version) and publishes them by OIDC trusted publishing, with no stored
token. Never edit a package `version` by hand.

- Each package's `prepack` and `postpack` run `scripts/pack.mjs`, which copies the root `LICENSE` in and strips the `@alienfast/source` condition from the
  packed manifest, then restores both. A `package.json.packing` file left in a package is the original manifest of a pack that died midway.
- A new package needs `publishConfig.access`, `repository` with its `directory`, both pack scripts, and a trusted publisher on npmjs.com naming
  `release.yml`. npm only accepts one for a package that already exists, so the first version is published by hand, and a new trusted publisher expires
  unless a publish uses it within 2 days.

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
- `check-dist-imports.mjs`: every import in every shipped `dist` module resolves under Node's own ESM resolver, every bare one is a dependency or
  peer, and only the modules in its `OPT_IN` list reach an optional peer. It needs `dist`, so `pnpm build` runs it rather than `pnpm check`.
- `check-pack.mjs`: every published tarball carries its license and ships each target its manifest names. Not part of `pnpm check`, since it needs `dist`.

## Conventions

- **Biome** is the only linter and formatter. `packages/biome-plugins/rules/*.grit` are GritQL lint rules; their messages point at the rule files.
  `biome.jsonc` loads each one by its package name (`@alienfast/biome-plugins/<rule>`), the way a consumer does, so a new rule is added to
  `biome-manifest.jsonc` (its `rules` map, the `all` preset and one subject preset) before `biome.jsonc` can name it.
  A plugin matches by element name (it is not type-aware), so an aliased import slips past it; `noRestrictedImports` is alias-safe and bans `Grid` and
  `Typography` outside their wrapper boundaries.
- Use the library's own wrappers: `Container`/`Item` from `@alienfast/ui/Layout`, `@alienfast/ui/typo`, `@alienfast/form` for every input.
- No `any`, `@ts-ignore` or non-null `!` without a justification; no default exports except the declared exceptions in `biome.jsonc`.
- Theme constants are in `packages/ui/src/themeTokens.ts`.
- Comments: default to none, add one only for a non-obvious WHY, wrap at about 160 characters ([comments.md](.claude/rules/comments.md)).
- Stories and tests live beside the code. A story is spec (snapshots on) or behavior (snapshots off) ([storybook.md](.claude/rules/storybook.md)).
- Dependencies follow the cooldown and pin policy in [dependencies.md](.claude/rules/dependencies.md); a deprecated API is fixed when its file is touched
  ([deprecation.md](.claude/rules/deprecation.md)).

## Rule files

[form](.claude/rules/form.md), [validation](.claude/rules/validation.md), [i18n](.claude/rules/i18n.md),
[storybook](.claude/rules/storybook.md), [react](.claude/rules/react.md), [file-organization](.claude/rules/file-organization.md),
[comments](.claude/rules/comments.md), [dependencies](.claude/rules/dependencies.md), [deprecation](.claude/rules/deprecation.md), and the MUI set:
[mui-layout](.claude/rules/mui-layout.md), [mui-typo](.claude/rules/mui-typo.md), [mui-sx](.claude/rules/mui-sx.md), [mui-icon](.claude/rules/mui-icon.md),
[mui-list](.claude/rules/mui-list.md), [mui-dialog](.claude/rules/mui-dialog.md), [mui-card](.claude/rules/mui-card.md),
[mui-chip](.claude/rules/mui-chip.md), [mui-error](.claude/rules/mui-error.md),
[mui-theming](.claude/rules/mui-theming.md).
