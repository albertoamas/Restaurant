---
name: verify
description: Run this repo's full validation chain in the right order — shared build, typecheck, lint and unit tests for backend and frontend. Use before finishing any change, or when the user asks to verify, check or validate the code.
allowed-tools: Bash(pnpm *)
---

# Verify the workspace

Run in this order — `@pos/shared` **must** build first, because the backend resolves it from
`dist/` and the frontend from `src/`; a stale `dist/` produces phantom type errors.

```bash
pnpm --filter @pos/shared build
pnpm --filter backend typecheck
pnpm --filter frontend typecheck
pnpm --filter backend lint          # zero-warning policy; `any` is an error
pnpm --filter frontend lint
pnpm test:backend                   # jest
pnpm test:frontend                  # vitest
```

Scope it to what changed: shared-types change → everything; frontend-only change → shared build
(if types moved) + frontend typecheck + vitest.

Single files:

```bash
pnpm --filter backend test --testPathPatterns="create-order"
pnpm --filter frontend test:run -- src/store/cart.store.spec.ts
```

Changes to SQL, guards, migrations, money or concurrency also need the real database, and changes to
a user flow need E2E. Both use a throwaway Postgres on :5434, never the dev one:

```bash
pnpm test:db:up
pnpm test:integration
pnpm --filter backend prisma:drift    # with DATABASE_URL pointing at pos_test
pnpm test:e2e
pnpm test:db:down
```

## Reporting

The automated suite is **not** comprehensive — typecheck + lint passing is not proof the feature
works. Say which commands ran, paste real failures rather than summarising them, and name the
screens or flows that still need a manual pass.
