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

---

#### 💥 Breaking Change

- feat(ui)!: take the current path from the host instead of next/navigation [#4](https://github.com/alienfast/general-purpose/pull/4) ([@rosskevin](https://github.com/rosskevin))

#### 🐛 Bug Fix

- fix(common): import dayjs plugins by file name [#6](https://github.com/alienfast/general-purpose/pull/6) ([@rosskevin](https://github.com/rosskevin))
- fix(common): import dayjs plugins by file name ([@rosskevin](https://github.com/rosskevin))

#### Authors: 1

- Kevin Ross ([@rosskevin](https://github.com/rosskevin))

---

# v12.0.0 (Wed Dec 23 2026)

:tada: This release contains work from a new contributor! :tada:

Thank you, Kevin Ross ([@rosskevin](https://github.com/rosskevin)), for all your work!

#### ⚠️ Pushed to `main`

- feat: MIT license, npm publishing and a consumable Biome plugin package ([@rosskevin](https://github.com/rosskevin))
- refactor: remove Apollo, GraphQL and Sentry ([@rosskevin](https://github.com/rosskevin))
- feat: general-purpose TypeScript packages ([@rosskevin](https://github.com/rosskevin))

#### Authors: 1

- Kevin Ross ([@rosskevin](https://github.com/rosskevin))
