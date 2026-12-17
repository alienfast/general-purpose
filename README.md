# General purpose

A pnpm and Turborepo workspace of TypeScript packages owned by AlienFast, LLC.

| Package | What it holds |
| --- | --- |
| [`@alienfast/common`](packages/common) | Isomorphic helpers: dates, currency and phone formatting, URL host parsing, a small fetch wrapper, i18next defaults, and Apollo Client error classification |
| [`@alienfast/common-node`](packages/common-node) | Node helpers: shell, git, npm and file utilities, environment loading, i18n resource loading, and commands that tag and prune container images |
| [`@alienfast/validation`](packages/validation) | [Yup](https://github.com/jquense/yup) with extra string validators and the glue that runs a schema as a field validator |
| [`@alienfast/form`](packages/form) | React form components and hooks on [Final Form](https://final-form.org) and [MUI](https://mui.com) |
| [`@alienfast/ui`](packages/ui) | React components and hooks on MUI, Apollo Client and Next.js: dialogs, lists, menus, tooltips, notifications, error pages, and test helpers |

Each package depends only on the ones above it in this order: `common`, `ui`, `validation`, `form`. `common-node` stands alone.

## Getting started

Needs Node 26 and pnpm (the version is pinned in `package.json`, so `corepack enable` is enough).

```bash
pnpm install
pnpm check            # types, lint, circular imports, clones, exports, docs and unit tests, in parallel
pnpm build            # builds every package into its dist/
pnpm storybook        # Storybook on port 8006
pnpm test-storybook   # runs every story's play function in headless Chromium
```

`pnpm test-storybook` needs a browser once: `pnpm exec playwright install chromium`.

## Using a package

There are no barrel files. Every public module has its own subpath:

```ts
import { formatPhone } from '@alienfast/common/util/formatPhone'
import { Dialog } from '@alienfast/ui/dialog/Dialog'
```

The packages are ESM only. React, MUI, Emotion, Apollo Client, i18next and the other shared libraries are peer dependencies, so a host application holds one copy of each.

`ui`, `form` and `validation` read their text through i18next. Default English strings are in each package's `locales/en`, one file per namespace.

The components are styled through the host's MUI theme. Two things differ from stock MUI: each palette color's `.light` should be a pale surface tint that text stays
readable on (which also means giving an outlined `Alert` its own border color), and `Stack` should have a default `spacing`. [`.storybook/theme.ts`](.storybook/theme.ts) is a working example.

## License

Copyright (c) AlienFast, LLC. All rights reserved. See [LICENSE](LICENSE).
