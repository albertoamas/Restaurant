---
name: e2e-test
description: How to write and run this repo's Playwright E2E tests (Node @playwright/test in e2e/, each test with its own shop). Use when adding or fixing an end-to-end test, or when a change to a user flow (login, POS order, cash session, kitchen…) should be checked in a real browser.
paths: e2e/**
---

# E2E tests (Playwright)

Node `@playwright/test`, config in `playwright.config.ts` at the repo root, specs in `e2e/*.spec.ts`
(`auth`, `order-flow`, `cash-session`). Chromium only, in parallel.

## Running

```bash
pnpm test:db:up                       # throwaway postgres on :5434 (in memory)
pnpm test:e2e                         # starts its own backend :3100 and frontend :5273
pnpm exec playwright test e2e/order-flow.spec.ts
pnpm exec playwright test --headed    # watch it
pnpm test:db:down
```

It never touches `pnpm dev` (:3000 / :5173) nor its database. First time:
`pnpm exec playwright install chromium`. The frontend is the Vite **dev** server: no service worker.

## Writing a spec

- Import `test` and `expect` from `./fixtures`, not from `@playwright/test`. The `shop` fixture creates a
  new business per test (owner, cashier, one branch, one product "Silpancho" at Bs 40), so tests do not
  depend on the seed, on the order or on each other.
- `enterAs(page, shop, 'owner' | 'cashier', '/pos')` starts already logged in; only `auth.spec.ts` uses
  the login screen (it is limited to 10 per minute per IP). `shop.api(method, path, body)` prepares data
  or checks what was really saved.
- Never an `if (await x.isVisible())` nor a conditional `test.skip`: the starting state is known, and a
  condition lets the test pass without testing anything.
- Assert the result, not only the screen: the order exists, with its total and payment.
- Locators, in order of preference: `getByRole` / `getByLabel` with the Spanish text, then `data-testid`
  (e.g. `product-card`). Never Tailwind classes.
- Wait on UI conditions (`expect(...).toBeVisible()`, `expect.poll`), not `waitForTimeout`.

## Scope

E2E covers critical money flows (login, order + payment, cash open/close, kitchen). Business rules belong in
unit tests, and SQL, permissions or concurrency in `backend/test/*.int-spec.ts`. CI runs everything.
