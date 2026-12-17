---
paths:
  - "packages/ui/**/*.tsx"
  - "packages/form/**/*.tsx"
---

# Showing errors

## Rules

- An inline alert is `AlertContent` from `@alienfast/ui/AlertContent`; its `title` prop carries the heading. A raw `AlertTitle` (`no-raw-alert-title`) or a raw
  `Alert` carrying an error (`no-raw-error-alert`) is rejected.
- A form-level error ([form.md](form.md)) renders in `DialogContentError` (between the content and the actions) or `CardContentError`.
- Never signal an error with red typography (`no-error-color-typography`); the alert carries the semantics (role, icon, contrast).
- A transport or permission failure is not shown by the component: `useQuery` handles 401/403 and the host's error page renders them
  ([apollo.md](apollo.md)).
