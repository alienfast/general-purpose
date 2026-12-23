# v13.0.0 (Wed Dec 23 2026)

### Release Notes

#### feat(ui)!: take the current path from the host instead of next/navigation ([#4](https://github.com/alienfast/general-purpose/pull/4))

`@alienfast/ui` no longer imports from Next.js and no longer lists `next` as a peer. Breaking for a host that provides `TenantNavigationContext`: the value must add `pathname`, the router's current path, which active links and `PathCollapse` match against. It has to update on navigation, or active links go stale. In a Next host:

```tsx
const pathname = usePathname()
// ...
<TenantNavigationContext value={{ pathname, push, pushTo, tenantName }}>
```

TypeScript reports a provider that lacks it. A `to` link rendered with no provider still has its `href`, but is never marked active; before, it matched against Next's own path. Clicking one already threw. The README's "Links and the router" section has a complete provider for a Next host.

#### feat(ui): publish the style guide's stories ([#5](https://github.com/alienfast/general-purpose/pull/5))

`@alienfast/ui` ships the style guide's spec stories (`dist/style-guide/*.stories.js`), so a host's Storybook can show them under its own theme. Adding them takes a `stories` glob through `node_modules` and a `viteFinal` that moves `build.outDir` off `dist`; the README has both.

#### fix(form): stop Form importing the optional Storybook addon ([#3](https://github.com/alienfast/general-purpose/pull/3))

`Form` no longer imports the optional `@alienfast/storybook-addon-form`, so an app without the addon builds. Apps need no change. A Storybook that uses the addon's panel now provides the spy through `@alienfast/form/FormDebugSpyContext`; the README shows the decorator.

#### Add Attachments and AttachmentsField file upload controls ([#2](https://github.com/alienfast/general-purpose/pull/2))

New file upload controls in `@alienfast/form`. `Attachments` uploads and deletes as soon as the user acts, through `onUpload` and `onDelete`. `AttachmentsField` stages files in a form until it is submitted; the form's schema validates it and its text comes from the field name. Both take many files, or one with `multiple={false}`, where a drop replaces the file. Their English text is the new `Attachments` namespace (`locales/en/Attachments.yml`): a host that supplies its own locale files adds it.

#### Take the default spacing and corner radius from the host theme ([#1](https://github.com/alienfast/general-purpose/pull/1))

`Container`'s default gap now follows the theme's `components.MuiGrid.defaultProps.spacing` (2.5 when unset), and the corners of `ListHeader`, `NavButton` and the `Suspense` error detail follow `shape.borderRadius`. A theme that sets neither renders as before. Breaking:

- `BORDER_RADIUS` is removed from `@alienfast/ui/themeTokens`, because nothing in the package reads it any more. Use `shape.borderRadius` instead.
- A host that already sets `MuiGrid.defaultProps.spacing` will see `Container` follow it.

---

#### 💥 Breaking Change

- `@alienfast/ui`
  - feat(ui)!: take the current path from the host instead of next/navigation [#4](https://github.com/alienfast/general-purpose/pull/4) ([@rosskevin](https://github.com/rosskevin))

#### 🐛 Bug Fix

- `@alienfast/common`
  - fix(common): import dayjs plugins by file name [#6](https://github.com/alienfast/general-purpose/pull/6) ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/ui`
  - feat(ui): publish the style guide's stories [#5](https://github.com/alienfast/general-purpose/pull/5) ([@rosskevin](https://github.com/rosskevin))
  - Take the default spacing and corner radius from the host theme [#1](https://github.com/alienfast/general-purpose/pull/1) ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/form`
  - fix(form): stop Form importing the optional Storybook addon [#3](https://github.com/alienfast/general-purpose/pull/3) ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/biome-plugins`, `@alienfast/form`
  - Add Attachments and AttachmentsField file upload controls [#2](https://github.com/alienfast/general-purpose/pull/2) ([@rosskevin](https://github.com/rosskevin))

#### Authors: 1

- Kevin Ross ([@rosskevin](https://github.com/rosskevin))

---

# v12.0.0 (Wed Dec 23 2026)

:tada: This release contains work from a new contributor! :tada:

Thank you, Kevin Ross ([@rosskevin](https://github.com/rosskevin)), for all your work!

#### ⚠️ Pushed to `main`

- `@alienfast/validation`
  - fix(validation): replace yup's url() with a linear-time check ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/biome-plugins`, `@alienfast/common-node`, `@alienfast/common`, `@alienfast/form`, `@alienfast/ui`, `@alienfast/validation`
  - feat: MIT license, npm publishing and a consumable Biome plugin package ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/common`, `@alienfast/form`, `@alienfast/ui`
  - refactor: remove Apollo, GraphQL and Sentry ([@rosskevin](https://github.com/rosskevin))
- `@alienfast/common-node`, `@alienfast/common`, `@alienfast/form`, `@alienfast/ui`, `@alienfast/validation`
  - feat: general-purpose TypeScript packages ([@rosskevin](https://github.com/rosskevin))

#### Authors: 1

- Kevin Ross ([@rosskevin](https://github.com/rosskevin))
