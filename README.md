# General purpose

A pnpm and Turborepo workspace of TypeScript packages from AlienFast, LLC, published to npm under the `@alienfast` scope and MIT licensed.

| Package | What it holds |
| --- | --- |
| [`@alienfast/common`](packages/common) | Isomorphic helpers: dates, currency and phone formatting, URL host parsing, a small fetch wrapper, and i18next defaults |
| [`@alienfast/common-node`](packages/common-node) | Node helpers: shell, git, npm and file utilities, environment loading, i18n resource loading, and commands that tag and prune container images |
| [`@alienfast/validation`](packages/validation) | [Yup](https://github.com/jquense/yup) with extra string validators and the glue that runs a schema as a field validator |
| [`@alienfast/form`](packages/form) | React form components and hooks on [Final Form](https://final-form.org) and [MUI](https://mui.com) |
| [`@alienfast/ui`](packages/ui) | React components and hooks on MUI: dialogs, lists, menus, tooltips, notifications, error pages, and test helpers |
| [`@alienfast/biome-plugins`](packages/biome-plugins) | [Biome](https://biomejs.dev) lint rules for code that uses `ui` and `form` |

Each package depends only on the ones above it in this order: `common`, `ui`, `validation`, `form`. `common-node` and `biome-plugins` stand alone.

## Getting started

Needs Node 26 and pnpm (the version is pinned in `package.json`, so `corepack enable` is enough).

```bash
pnpm install
pnpm check            # types, lint, circular imports, clones, exports, docs and unit tests, in parallel
pnpm build            # builds every package into its dist/
pnpm check-pack       # packs every package and verifies the tarballs; run it after a build
pnpm storybook        # Storybook on port 8006
pnpm test-storybook   # runs every story's play function in headless Chromium
```

`pnpm test-storybook` needs a browser once: `pnpm exec playwright install chromium`.

## Using a package

```bash
pnpm add @alienfast/ui @alienfast/form
```

There are no barrel files. Every public module has its own subpath:

```ts
import { formatPhone } from '@alienfast/common/util/formatPhone'
import { Dialog } from '@alienfast/ui/dialog/Dialog'
```

`@alienfast/ui` also ships its style guide as stories, so a host's own Storybook can show buttons, chips, cards, lists and the palette under the host's theme.
Add them to `stories` in `.storybook/main.ts` as a glob through `node_modules`; Storybook also lists them from the path that
`import.meta.resolve` gives inside pnpm's store, but `@storybook/addon-vitest` then runs none of them:

```ts
stories: ['../src/**/*.stories.tsx', '../node_modules/@alienfast/ui/dist/style-guide/*.stories.js'],
viteFinal: (config) => ({ ...config, build: { outDir: 'storybook-static', ...config.build } }),
```

`viteFinal` is needed because Vite's dependency scan skips every directory named like `build.outDir`, which defaults to `dist`, where these stories live.
Without it `@storybook/addon-vitest` fails to import them ("does not provide an export named 'default'"). After adding it, delete
`node_modules/.cache/storybook` once.
A host story with the same title as one of these (`style-guide/List`) is a duplicate id, so leave that file out of the glob.

The packages are ESM only. React, MUI, Emotion, i18next and the other shared libraries are peer dependencies, so a host application holds one copy of each.
All packages are released together at one version, and each depends on its siblings at exactly that version, so install them at the same version.

`ui`, `form` and `validation` read their text through i18next. Default English strings are in each package's `locales/en`, one file per namespace.

`Container` is spaced by the theme's `components.MuiGrid.defaultProps.spacing`, or 2.5 when it is unset, and rounded corners follow `shape.borderRadius`.

The components are styled through the host's MUI theme. Two things differ from stock MUI: each palette color's `.light` should be a pale surface tint that text stays
readable on (which also means giving an outlined `Alert` its own border color), and `Stack` should have a default `spacing`. [`.storybook/theme.ts`](.storybook/theme.ts) is a working example.

To see a form's values and errors in Storybook, install `@alienfast/storybook-addon-form`, list it in the `addons` of `.storybook/main.ts`, and provide the spy
in a decorator of `.storybook/preview.tsx`. An app that does not use the addon needs none of this.

```tsx
import { FormDebugSpyContext } from '@alienfast/form/FormDebugSpyContext'
import StorybookFormSpy from '@alienfast/form/StorybookFormSpy'
import type { Preview } from '@storybook/react-vite' // your Storybook framework's package

const preview: Preview = {
  decorators: [
    (Story) => (
      <FormDebugSpyContext value={StorybookFormSpy}>
        <Story />
      </FormDebugSpyContext>
    ),
  ],
}

export default preview
```

## Lint rules

`@alienfast/biome-plugins` ships the [GritQL](https://biomejs.dev/linter/plugins/) rules this repository lints itself with: use the `ui` and `form` wrappers
over raw MUI, keep layout, typography and `sx` on the theme, and avoid a few APIs that break in a Next.js host. It needs Biome 2.6 or later.

```bash
pnpm add -D @alienfast/biome-plugins
```

Name a preset, or a single rule, in the `plugins` of your `biome.json`:

```jsonc
{
  "plugins": [
    "@alienfast/biome-plugins/presets/ui",
    "@alienfast/biome-plugins/presets/form",
    "@alienfast/biome-plugins/presets/i18n",
    // An object entry limits where a preset or rule runs.
    { "path": "@alienfast/biome-plugins/presets/next", "includes": ["**", "!**/*.test.tsx", "!**/*.stories.tsx"] },
    "@alienfast/biome-plugins/no-storybook-test-bypass"
  ]
}
```

| Preset | Covers |
| --- | --- |
| `ui` | Layout, typography, `sx`, icons, lists, dialogs and error display with `@alienfast/ui` |
| `form` | `@alienfast/form` fields and form-level errors |
| `i18n` | `useTranslation` namespaces and `t()` calls |
| `storybook` | Play functions: interaction APIs come from `storybook/test`, and per-key typing is guarded |
| `next` | `import.meta.env` and `Promise.withResolvers`, which fail in a Next.js host or the browsers it serves |
| `all` | Every rule |

The rules are listed in [`biome-manifest.jsonc`](packages/biome-plugins/biome-manifest.jsonc), and each one's header comment says what it flags and why. A
diagnostic names a file under `.claude/rules/`; those are [in this repository](.claude/rules). Do not list a rule twice (in a preset and again by name), or it
reports twice.

The rules match by element name, so an aliased import slips past them. The bans on importing `Grid` and `Typography` from MUI are Biome's own
`noRestrictedImports`, which is alias-safe: copy that block from [`biome.jsonc`](biome.jsonc).

## Links and the router

`ui` imports no router. A component that takes a `to` (`Link`, `Button`, `ListItemButton`, `MenuItem`, `PathCollapse`, ...) reads the current path and navigates
through the `TenantNavigationContext` the host provides. An application that never passes `to` needs no provider. In a Next.js host:

```tsx
'use client'

import { type AppLocationDescriptor, resolveHref } from '@alienfast/ui/navigation'
import { TenantNavigationContext } from '@alienfast/ui/TenantNavigation'
import { usePathname, useRouter } from 'next/navigation'
import { type ReactNode, useMemo } from 'react'

export function NavigationProvider({ children, tenantName }: { children: ReactNode; tenantName: string }) {
  const pathname = usePathname()
  const router = useRouter()
  const navigation = useMemo(() => {
    const pushTo = (name: string, to: AppLocationDescriptor) =>
      router.push(name === 'public' ? resolveHref(to) : `/${name}${resolveHref(to)}`)
    return { pathname, push: (to: AppLocationDescriptor) => pushTo(tenantName, to), pushTo, tenantName }
  }, [pathname, router, tenantName])

  return <TenantNavigationContext value={navigation}>{children}</TenantNavigationContext>
}
```

## Releasing

A push to `main` runs the checks and then [`auto shipit`](https://intuit.github.io/auto/). It reads the labels of the pull requests merged since the last
release (`major`, `minor`, `patch`; a push with no label is a patch), bumps every package to the same new version, publishes them to npm through OIDC
trusted publishing, and writes the changelog and the GitHub release. `skip-release` on a pull request, or `[skip ci]` in a commit message, holds a release back.

## License

[MIT](LICENSE). Copyright (c) AlienFast, LLC.
