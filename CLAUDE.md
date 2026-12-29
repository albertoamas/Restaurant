# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**YankoPOS** — SaaS POS for small food businesses. Live in production.

## Stack

pnpm workspaces monorepo:
- `backend/` — NestJS 11 + Prisma 6 + PostgreSQL
- `frontend/` — React 19 + Vite 6 + Tailwind CSS 4, React Router 7, Zustand 5, TanStack Query 5
- `packages/shared/` — `@pos/shared`: enums, DTO types and `SOCKET_EVENTS` shared by both sides

Socket.IO 4 for real time; JWT via `@nestjs/jwt` + `passport-jwt`.

## Commands

```bash
# First time
pnpm install && cp backend/.env.example backend/.env && docker-compose up -d
pnpm --filter backend prisma:migrate && pnpm --filter backend prisma:generate
pnpm --filter backend seed          # demo data — NEVER in production (well-known credentials)

pnpm dev                            # builds shared, then backend :3000 + frontend :5173
pnpm dev:backend | pnpm dev:frontend

pnpm --filter @pos/shared build     # MUST run first after editing shared types (backend reads dist/)
pnpm --filter backend typecheck
pnpm --filter frontend typecheck
pnpm --filter backend lint          # zero-warning policy; same for `--filter frontend lint`

pnpm test:backend                   # Jest
pnpm test:frontend                  # Vitest
pnpm test:db:up                     # throwaway Postgres on :5434, needed by the next two
pnpm test:integration               # whole API against real Postgres (backend/test/)
pnpm test:e2e                       # Playwright, own ports and DB (3100 / 5273)
pnpm --filter backend test --testPathPatterns="create-order"   # Jest 30: plural flag
pnpm --filter frontend test:run -- src/store/cart.store.spec.ts
pnpm test:e2e -- e2e/order-flow.spec.ts

pnpm --filter backend prisma:migrate:status | prisma:migrate:deploy | prisma:studio
pnpm build                          # shared, backend and frontend
```

Demo login (after seed): `owner@demo.com` / `cajero@demo.com`, password `demo123` — tenant "Restaurante Demo" (PRO).
Postgres (docker-compose): `localhost:5433`, db `pos_db`, user `pos_user`, password `pos_password`.
Vite proxies `/api`, `/uploads`, `/socket.io` to `:3000`.

## Conventions

- Keep changes small and scoped to the requested module — no unsolicited global refactors.
- `any` is an ESLint error; `_` prefix silences unused params.
- Use-case error messages are in **Spanish** — they reach the UI verbatim via `HttpExceptionFilter`.
- User-visible text (UI, toasts, error messages, prints, Excel) never uses em/en dashes, arrows
  (→ ← ↑ ↓) or middle dots (·) as separators: use a period, colon, comma or "de"; "-" for no data.
- The automated suite is not comprehensive: typecheck + manual test of affected screens.
- Anything that depends on SQL, guards, tenant isolation or two requests at once is tested in
  `backend/test/*.int-spec.ts` (each test creates its own shop with `api.createShop()`), never with mocks.
- After `pnpm add`, check `onlyBuiltDependencies` in `pnpm-workspace.yaml` (Prisma, esbuild and
  Sharp need their build scripts).
- Prisma on Windows (migrate lock timeout, generate EPERM, `TEXT` ids in hand-written SQL, the
  AI consent gate on `migrate reset`): see the `prisma-change` skill before touching migrations.

## Backend

Hexagonal modules under `backend/src/modules/<name>/` (`domain/` → `application/` →
`infrastructure/`); repositories injected through a string port token
(`@Inject('OrderRepositoryPort')`), never the concrete class.
Details and test patterns: `nest-module` skill. Reference module: `raffles`.

Global config: prefix `/api/v1` (`GET /health` outside it); `ValidationPipe` with
`whitelist + forbidNonWhitelisted + transform` (an unknown field is a 400); errors normalized to
`{ statusCode, message, error, timestamp }` (an unexpected error is a generic 500 and goes to the log);
both live in `src/app.setup.ts`, shared with the integration tests. class-validator messages are translated in
`common/validation/validation-messages.ts`: a new DTO field that users fill in gets its label there; `ThrottlerModule` 300 req/min per client IP, stricter on login
(nginx resolves that IP from `CF-Connecting-IP`, trusted only from Cloudflare's ranges);
CORS open in dev, `FRONTEND_URL` required in prod.

### Multi-tenancy

Shared schema: every table except `Plan` has `tenant_id`, and every repository filters by it.
JWT payload `{ sub, tenantId, branchId, role }`; controllers use `@CurrentTenant()` /
`@CurrentUser()` (`common/decorators/tenant.decorator.ts`).

### Multi-sucursal

El OWNER tiene `branchId: null` y manda la sucursal en body/query, así que **todo caso de uso que
escriba datos de sucursal la valida primero** con `BranchAccessService`
(`modules/branch/application/services/`):

- `assertUsable(branchId, tenantId)` — existe, es del tenant y está activa. Crear pedido, crear
  gasto, abrir caja, asignar cajero.
- `assertBelongsToTenant(branchId, tenantId)` — sin exigir activa. Cerrar caja: debe poder
  hacerse en una sucursal que se está desactivando (`ToggleBranchUseCase` exige caja cerrada y
  ningún cajero activo asignado antes de desactivar).

Un `branchId` sin validar deja pedidos o gastos huérfanos que no aparecen en ningún reporte.

En los controllers, la sucursal de la petición sale de `scopedBranchId(user, pedida)` y el acceso
a un registro se valida con `assertBranchAccess` (`common/utils/branch-scope.ts`): el dueño elige,
el cajero usa **solo** la suya y sin sucursal recibe 403. Nunca `user.branchId ?? dto.branchId`:
le dejaba a un cajero sin sucursal operar en cualquiera.

`JwtStrategy` (vía `ActiveSessionService`) resuelve el `branchId` **desde la BD** (caché 60 s), no del token: reasignar un
cajero surte efecto sin re-login. `ToggleBranchUseCase` lee lo que necesita por `BranchUsagePort`,
propio de `BranchModule` — inyectar los puertos de usuarios o caja crearía una dependencia
circular.

En el frontend, `currentBranchId === null` es la **vista consolidada**: solo válida en pantallas de
lectura (reportes, pedidos, gastos, clientes). POS, caja y cocina exigen una sucursal concreta.
Vender la pregunta al entrar (`SellingBranch`); Caja y Cocina, en la pantalla (`PickBranch`).
`useBranchSelector` solo suelta la elegida si la lista **cargó** y ya no está (nunca por un error de
red), y pide confirmar si hay un pedido a medias, porque cambiar de sucursal vacía el carrito.

### Authorization (`common/guards/`)

- `JwtAuthGuard` — almost every endpoint.
- `RolesGuard` + `@Roles(UserRole.OWNER)`.
- `ModuleGuard` + `@RequiresModule('<flag>')` — 403 when the tenant's module is off.
- `ReportHistoryGuard` — rejects a `from`/`date` older than `plan.reportHistoryDays`.
- `AdminGuard` — `x-admin-key` vs `ADMIN_SECRET`, no JWT, only `/admin/*` (401 if the secret is unset).

`CommonModule` re-exports `TenantModule` and `PlansModule` because Nest instantiates a guard
referenced by class **inside the controller's module**: if its ports aren't visible there, the
app doesn't boot.

### Real time

Use cases emit through `EventsService`, picking the method by **who may see the data**:
`emitToTenant` (catalog, customers, modules: everyone), `emitToBranch(tenantId, branchId, …)`
(orders, cash: owners + that branch's cashiers), `emitToOwners` (expenses, raffles). A cashier
never receives another branch's orders or owner-only data. Event names only from `SOCKET_EVENTS`
in `@pos/shared` — never string literals. Recipe: `realtime-event` skill.

The socket validates the session in a connection middleware with the same `ActiveSessionService`
as `JwtStrategy` (tenant and user active, branch from the DB). `ToggleUserUseCase`,
`UpdateUserBranchUseCase` and `ToggleTenantActiveUseCase` clear that cache and cut or move the
open sockets, so they take effect at once. The gateway lives in `EventsGatewayModule`, apart from
`EventsModule`, to avoid an `AuthModule` cycle.

`@Throttle({ global: … })`: the key must be the `AppModule` throttler name (`'global'`), otherwise
the override is silently ignored (`common/throttle-keys.spec.ts` guards it).

### Module notes (non-obvious rules only — endpoints are in each controller)

- **orders** — price/name snapshot in `OrderItem`; split payments (see below);
  `POST /orders/:id/payments` registers a deferred payment.
  `Tenant.orderFlow` (`OrderFlow`, Configuración, owner only): `KITCHEN` is the usual flow;
  `COUNTER` ("al momento", counters) creates orders `DELIVERED`, lets an unpaid delivered order take
  items, turns Cocina off in the frontend even if the plan has it, and switching to it delivers
  today's open orders. Switching back touches nothing.
  `POST /orders` accepts the header `Idempotency-Key` (`orders.request_key`, unique per tenant): the
  same key returns the order already created. The frontend builds it in `utils/sale-key.ts`; it is a
  header, not a body field, so a client and server of different versions still understand each other.
  Every write to an existing order is conditional on what was read (`updateStatus`, `addItems`,
  `registerPayments` return null when another device changed it): never add a blind `update`.
  Cancelling stores who, when and why; `reason` is optional on the server only because an installed
  app that has not updated yet does not send it.
- **cash** — a session adds the cash **collected** during it (`order_payments.created_at`), not the
  orders created during it: a deferred order paid in the next shift belongs to that shift.
- **reports** — raw SQL, OWNER only, whole controller behind `ReportHistoryGuard`. Six endpoints
  (`top-products`, `top-customers`, `by-cashier`, `top-categories`, `by-hour`, `cash-sessions`)
  require `advancedReportsEnabled`; the ones behind Resumen, Ventas and the branch comparison stay
  open. `by-branch` / `by-branch-daily` feed the **Sucursales** tab (shown with >1 branch): no
  `branchId` param, always all branches, same filters as `daily-series` so the totals add up.
  In that tab a branch's color is assigned over the name-sorted full list
  (`utils/branch-series.ts`), never by ranking — changing the period repaints nobody.
- **upload** — multer in memory, 10 MB raw, JPG/PNG/WEBP/GIF → WEBP, stored in
  `uploads/<tenantId>/`. `StorageQuotaService` charges `plan.maxStorageMb` on the **compressed**
  size. Old flat `/uploads/<file>` URLs still served. Files are public — no sensitive uploads.
- **expenses** — OWNER only; `cashSessionId` nullable (an expense can exist without an open
  session); per-tenant `ExpenseCategory` and `ExpenseConcept` models; optional `items[]`.
- **raffles** — requires `rafflesEnabled`; ACTIVE→CLOSED→DRAWING→DRAWN. Ticket modes:
  `CATEGORY_MATCH` (one ticket per unit bought of any product in the raffle's categories,
  `raffle_categories`) and `SPENDING_THRESHOLD` (every N Bs spent). `PRODUCT_MATCH` is legacy:
  existing raffles keep working, new ones can no longer be created (`Raffle.ticketsForItems` is the
  single place that decides what an order earns). Deleting a category used by a raffle, or holding
  a product of one, is refused (409).
  Rules that are easy to break:
  - `RaffleAutoTicketService.syncOrder(tenantId, snapshot)` is the **only** way tickets follow an
    order. It reconciles (revokes what no longer applies, tops up what is missing) and is called
    after every change that matters: create (fire-and-forget), add items, change/clear customer,
    cancel, CORTESIA payment. Build the snapshot with `toRaffleTicketSnapshot(order)`
    (`orders/application`). It never throws (a raffle failure must not stop a sale) and is
    idempotent, so the next call heals a failed one. An order created before the raffle does not
    participate; a closed raffle stops adding but still revokes. Changing the customer retires the
    old customer's tickets and awards new ones.
  - Every write that touches tickets, winners or status runs in one transaction that starts with
    `lockRaffle` (`SELECT … FOR UPDATE` on the raffle row) and re-checks the status under the lock.
    That includes closing/reopening (`changeStatus`, which fails with 409 if the state moved) and
    editing prizes (the "position already has a winner" rule is checked inside that transaction).
  - `SPENDING_THRESHOLD`: `RaffleOrderSpending` is the per-order ledger (unique per raffle+order,
    so retries are idempotent); `CustomerRaffleSpending` is the running total. Adding items adds
    only the increase to the entry; cancelling reverts exactly the ledger entry, never
    `order.total`: an order that never contributed (CORTESIA, created before the raffle) reverts
    nothing. Orders from before that ledger existed have no entry.
  - The draw happens in a physical urn: the system prints one slip per ticket and a per-customer
    summary, and the owner types the ticket number that came out (`POST /raffles/:id/winners`).
    Positions are registered last to first, and there is no random draw in the system. It needs
    the raffle CLOSED (or already DRAWING); each customer wins one prize per raffle.
  - Voiding a winner requires a reason and records who and when; the prize of a position that
    already has an active winner is not editable (the winner keeps the text it was drawn with).
  - Revoking never touches DRAWING/DRAWN raffles; tickets already printed (in the urn) are retired
    last and reported through `RAFFLE_TICKETS_REVOKED` so the owner pulls the slip out.
  - Customers and products are hard-deleted, and their raffle rows cascade or go null: deleting a
    customer with tickets in an unfinished raffle (or any winner row), or a product used by any
    raffle, is refused (409). Deactivate the product instead.
  - `RaffleTicket.printedAt` (null = pending) is the only state; "Imprimir pendientes"
    prints just the pending ones. Changing it emits `RAFFLE_PRINT_CHANGED` and the screen
    refetches, it keeps no local copy. `delivered`/`delivered_at` are legacy columns, unused, to be
    dropped in a later migration (expand/contract).
  - A raffle can be deleted unless it is ACTIVE (close it first); deletion is permanent.
- **admin** — `POST /admin/tenants` creates tenant + owner + first branch in one transaction;
  `/admin/tenants/:id/health` is the onboarding checklist (`docs/onboarding-cliente.md`).
  **Cobros** (YankoSoft's monthly fee): `tenant_billing` (one row per tenant: contact, WhatsApp
  as digits with country code, custom amount or null = plan price, due day, first billed month)
  and `tenant_payments` (unique per tenant + month). Debt is computed, never stored:
  `billingStanding()` (`admin/domain/billing-calendar.ts`) counts every month from the start
  with no payment; a month is overdue the day after its due date, clamped to the month's last
  day. Messages go out as `api.whatsapp.com/send` links built in
  `frontend/src/utils/billing-messages.ts` (the only copy of the four templates). Not `wa.me`:
  its redirect turns 4-byte emojis into "?" in WhatsApp Desktop. Nothing is sent by the server and nothing suspends on
  its own: "Suspender y avisar" and reactivating on payment reuse `ToggleTenantActiveUseCase`.
  Monthly cycle (paid at month end for that month): reminder 9 days before the due date, notice
  on the due date, suspend the day after; `utils/billing-timeline.ts` derives each tenant's ficha
  from that. `tenant_billing_messages` logs a message when the admin opens it in WhatsApp or
  copies it (not proof it was sent). The suspension message charges only overdue months.
  **Reset / delete a shop** (`TenantDataRepository`, tab Datos of its ficha): `POST /admin/tenants/:id/reset`
  erases what working produces (orders, cash, expenses, raffles, sequences, customers if asked) and keeps
  the rest; `/delete` erases everything and needs the shop suspended. Both ask for the shop's name, run in
  one transaction that locks the tenant row, and refuse (409) if a row of another shop points to this one.
  Paid monthly fees survive in `deleted_tenant_payments` (no `tenant_id`, no personal data). Photos go
  last, after the commit. A new table that stores daily work must be added to `deleteOperation` and to
  `backend/test/tenant-data.int-spec.ts`, which fails for any table it does not fill.
- **auth** — `PATCH /auth/me/password` (Mi cuenta) needs only the JWT and the current password; throttled to 5/min.
  `PATCH /auth/me/email` is the same but owner only; the admin edits an owner (name, email, WhatsApp of
  Cobros) with `PATCH /admin/users/:id`, and the owner changes a cashier's in Equipo. Login looks an email up
  across all tenants, so it is unique in the whole system, ignoring case: every write goes through
  `NormalizeEmail` + `assertEmailFree` (`auth/application/services/email.ts`).
  Token lifetime is decided in one place, `signSessionToken()` (`auth/application/services/session-token.ts`).
  The login screen links to `/admin`: the installed PWA has no address bar.
- **product options** (flavors, sauces) — `option_groups` + `option_items`, and `product_option_groups`
  says what is picked when selling that product: `required` = exactly `choose`, repeats allowed; optional = up
  to `choose` (null = no limit), no repeats. `option_items.extra_price` adds to the line's `unitPrice`, always
  computed by the server. `OrderItem.options` is a snapshot of the names. The rules live in `orders/application/item-options.ts`, shared by create and add
  items: `optionIds` must follow those rules; without the field nothing is
  required (an installed app that has not updated), and a turned-off option is still accepted. A line, in the
  cart and in the order, is product + options (+ unit price in the order): never merge or key lines by `productId` alone.
- **catalog** — pagination via `X-Total-Count` header. Products and orders return at most 200 rows
  per request without an error: a screen that needs the whole list uses `fetchAll`
  (`frontend/src/lib/fetch-all.ts`).

## Frontend

Layered, not hexagonal: `api/` (Axios, no state) → `hooks/` (TanStack Query + socket
invalidation) → `pages/` / `components/`. Stores in `store/`, auth and socket in `context/`.
Data-layer rules: `frontend-data` skill. Visual design: `frontend-design` skill. Theme tokens
(light/dark via `data-theme`) live in `styles/index.css`; reusable components in `components/ui/`.
Brand "Comanda" (vermilion, paper, ink; Barlow + Barlow Condensed): status colors only through
`components/ui/tone.ts`, never raw Tailwind palette classes or hex in screens; text over a
`bg-primary-600` fill is `text-on-primary` (dark mode inverts it). Tokens that alias a usage
variable live in `@theme inline`, so a `data-theme="light"` block inside dark mode
gets light values; in inline styles use the usage variable (`var(--surface-card)`),
never `var(--color-…)`. Chart colors are `--chart-1` to `--chart-8` (validated for color
blindness, fixed order) and `chartColors.ts` only maps roles (sales, expenses, profit) to them.
Screen-by-screen migration
plan: `docs/migracion-marca.md` (local).

- `QueryClient` (`lib/query-client.ts`): `staleTime` 30 s, `refetchOnWindowFocus: false`,
  `retry: 1`. The socket is the freshness mechanism; real-time views poll only while it is
  disconnected and invalidate on reconnect. Query keys only from `lib/query-keys.ts`.
- Long lists go by numbered pages, never "cargar más": `usePagedQuery` (server) or `useLocalPages`
  (in memory) + `<Paged>` (`components/ui/Paged.tsx`). A changed filter goes back to page 1 through
  `listKey`; the server order must end in `id` so rows do not repeat between pages.
  Pedidos, Operación asks for two lists (`GET /orders?state=open|closed`): open orders always
  complete, only the closed ones paged, so an old unpaid order is never hidden.
- The socket reconnects indefinitely (1 s → 5 s backoff).
- JWT in `localStorage['pos_token']` with "Recordar sesión" (30-day token), otherwise in
  `sessionStorage` (`JWT_EXPIRATION`, gone when the app closes). The lifetime is the token's own
  `exp`, never a local timer; `auth.context` renews it via `POST /auth/refresh` once it is 12 h old
  (on load, hourly, and on returning to the foreground), so a remembered session only ends after
  30 days unused. A 401 clears it and redirects to `/login`. Selected branch in
  `localStorage['pos_branch']`; an OWNER starts with `null` (auto-selected if there is one branch).
  Logging out keeps each owner's last one in `pos_branch_last:<userId>`, restored on login.
- Server-controlled flags (`kitchenEnabled`, module flags, `orderNumberResetPeriod`, `orderFlow`) are **not**
  persisted in `settings.store` — `applyModules()` in `auth.context.tsx` sets them on every login/me.
- Every `catch` uses `handleApiError()` (`utils/api-error.ts`).
- Routes: `/` landing, `/login`, `/admin` (x-admin-key), `/kitchen` (fullscreen, no sidebar), and
  inside `AppLayout` the POS/orders/cash screens (CASHIER + OWNER) and the owner-only ones
  (`OwnerRoute`). `/orders`, `/cash`, `/kitchen`, `/team`, `/branches`, `/raffles` are also behind the
  inline `ModuleRoute` in `App.tsx`: a disabled module redirects to `/pos`. Unknown routes → `/`.
  `/pos` is the default landing. `useSellsHere()` (local setting "Vendo en este dispositivo", owner
  only, on by default) turns it into `/home` (Inicio) and hides Vender and Cocina (`SellRoute`).
  Inicio takes Vender's place in the menu only then (an owner who sells never sees it); the rest of
  the menu order never changes.
  No public sign-up. Menu entries come from one list, `components/layout/nav.ts`, shared by the
  desktop Sidebar and the full menu (`NavParts.tsx`). Phones get a fixed bottom bar and tablets a
  narrow rail (`QuickNav.tsx`, items from `useQuickNav`); "Más" opens the full menu. Anything fixed
  to the bottom of the screen offsets by `var(--bottom-nav)`, and leaves `var(--home-indicator)`
  free for the iPhone home bar (`env(safe-area-inset-bottom)` is 0 in our installed app).

### PWA (installable, no offline mode)

`vite-plugin-pwa` (config in `frontend/vite.config.ts`). The service worker precaches only the app
shell; `/api`, `/uploads`, `/socket.io` and `/health` always go to the network and are in
`navigateFallbackDenylist`. There is no offline mode — `OfflineBanner` just explains it.

- **Updates never reload on their own** (`registerType: 'prompt'`): `PwaUpdatePrompt` asks, and
  blocks "Actualizar" while the cart has items — `cart.store` is **in memory only**, a reload
  empties it. `usePwaUpdate` also checks for a new version every hour.
- `usePwaUpdate` is the only importer of `virtual:pwa-register/react` (a no-op stub in `pnpm dev`);
  tests mock that hook, never the virtual module. `beforeinstallprompt` is captured in
  `utils/pwa-install.ts` before the first render (`initPwaInstall()` in `main.tsx`).
- On iOS 26+ the installed app blurs what is under the clock unless a fixed, opaque, full-width
  element sits at the top: `StatusBarFill`, one per top-level screen, with its top color.
- Icons are generated from `public/favicon.svg`: `pnpm --filter frontend pwa:assets`.
- All printing goes through `printDocument()` in `utils/print.ts` (hidden iframe). Never
  `window.open` (breaks in the installed app) nor a `<script>` inside the printed document
  (the CSP blocks it).
  Printed documents load the brand fonts from `utils/print-fonts.ts` (app files, never Google
  Fonts) and wait for them with `printFontsReady()` before printing.
- Brand/background colors for non-CSS consumers (manifest, icons, `theme-color`) live in
  `src/theme-colors.ts`.
- **nginx** (`frontend/nginx.conf`): `sw.js`, `index.html` and the manifest are `no-cache`,
  `/assets/` is immutable. Security headers live in `frontend/security-headers.conf` and must be
  `include`d in every `location` that has its own `add_header` (nginx doesn't inherit them).
- The CSP allows the inline theme script in `index.html` by **sha256**: editing that script
  requires updating the hash — `src/index-html.spec.ts` fails and prints the new one.
- **SEO**: `pnpm --filter frontend build` ends with `scripts/prerender.mjs`, which renders
  `/`, `/terminos` and `/privacidad` (`src/seo-pages.ts`) into `dist/pre/`; nginx serves them
  so Google and link previews read the text without JS. The browser still uses `createRoot`.
  App routes get the empty shell with `X-Robots-Tag: noindex`; anything else is a 404. A new
  app route goes into the nginx route regex (`src/seo.spec.ts` fails otherwise). Meta, Open
  Graph and JSON-LD live in `index.html`; `public/robots.txt`, `sitemap.xml`, `og-image.png`.
- **Kill switch**: if a broken service worker ships, set `PWA_KILL_SWITCH = true` in
  `vite.config.ts` and deploy — every client unregisters it and reloads as a plain web app.

## Data model

Schema: `backend/prisma/schema.prisma` (30 models). `Plan` is global; everything else hangs off
`Tenant`: users, branches, `BranchOrderSequence`, catalog, orders (+ items, payments), cash
sessions, expenses (+ items, categories, concepts), customers and raffles (+ prizes, tickets,
winners, categories, per-customer and per-order spending). Enums are stored as plain strings.

### Split payments

`Order.paymentMethod` keeps the **dominant** method (for display/back-compat); `order_payments`
has one row per partial payment, and `SUM(amount)` must equal `order.total` (±0.01). Reports and
cash-session totals aggregate from `order_payments`, never from `orders.payment_method`.

### Order numbers

`Tenant.orderNumberResetPeriod` (DAILY | WEEKLY | BIWEEKLY | MONTHLY | NEVER) resets `order_number`;
sequences are allocated atomically in `BranchOrderSequence`, keyed by `orderSequencePeriod()`
(`orders/domain`). Never change an existing key format: it restarts every tenant's numbering.

### Planes y módulos

`Tenant.plan` → `Plan` (`BASICO` | `PRO` | `NEGOCIO`): límites (`maxBranches`, `maxCashiers`,
`maxProducts`) y módulos (`kitchenEnabled`, `rafflesEnabled`, `advancedReports`,
`reportHistoryDays`, `maxStorageMb`).

- **`-1 = sin límite`** en todos los numéricos: usá `isUnlimited()` de `@pos/shared`, nunca
  compares contra 999. `UpdatePlanLimitsUseCase` rechaza el 0, y la validación de coherencia
  rechaza un plan intermedio ilimitado cuando el superior tiene tope. Los planes sembrados usan
  topes reales; el único `-1` es el historial de reportes de NEGOCIO.
- Todo lo que el plan vende se aplica en el servidor:

  | Campo | Lo aplica |
  |---|---|
  | `maxBranches` / `maxCashiers` / `maxProducts` | `PlanLimitService` (cuenta **solo filas activas**) |
  | `kitchenEnabled` / `rafflesEnabled` | `ModuleGuard` + `@RequiresModule` |
  | `advancedReports` | `ModuleGuard` en 6 endpoints de `reports` |
  | `reportHistoryDays` | `ReportHistoryGuard` |
  | `maxStorageMb` | `StorageQuotaService` |

  La pestaña **Gastos** de reportes no es avanzada: usa `/expenses/summary`, que está abierto.
- **El plan es la fuente de verdad de los módulos.** `PlanModulesService`
  (`modules/plans/application/`): `efectivo = baseModules(plan) + moduleOverrides`.
  `ordersEnabled`/`cashEnabled` siempre true; `branchesEnabled` = `maxBranches !== 1`;
  `teamEnabled` = `maxCashiers !== 0` (la columna `plans.team_enabled` ya no se lee; se elimina en
  una migración posterior). `Tenant.moduleOverrides` (JSONB) guarda **solo** las excepciones que el
  admin fijó a mano; volver al valor del plan borra la excepción.
- Las 6 columnas booleanas de `tenants` son el **valor efectivo** que leen `ModuleGuard` y
  `GET /auth/me`. Quien cambie plan o módulos recalcula y persiste ambas cosas con
  `applyModules()` — si no, una cortesía concedida a mano se pierde en silencio.
- Bajar de plan no destruye nada: `PATCH /admin/tenants/:id/plan` devuelve `excess[]` y
  `PlanLimitService` bloquea crear más.

### Zona horaria

Todo cálculo de fechas usa `America/La_Paz` (UTC-4) vía `toBoliviaDateString()`
(`backend/src/common/utils/timezone.util.ts`), incluido el reinicio del número de pedido.

**Todo campo `DateTime` lleva `@db.Timestamptz(3)`** (lo verifica
`src/common/schema-timezone.spec.ts`). Con columnas sin zona, el SQL crudo de los reportes
agrupaba por día UTC y comparaba con 4 h de corrimiento — el bug de marzo a septiembre de 2026
(`docs/analisis-zona-horaria.md`).

## Shared package

`packages/shared/src/` exports enums, DTO types and `SOCKET_EVENTS`; new contracts must be
exported from its `index.ts`. The backend compiles against `dist/`, the frontend against `src/`.
Raffle types (`RaffleStatus`, `RaffleTicketMode`) are string-literal unions, not enums. The
`ExpenseCategory` enum is legacy (kept for the `Expense.category` string); real categories are the
DB model.

## Environment & deploy

- Templates: `backend/.env.example` (dev) and `.env.production.example` (VPS). Required in prod:
  `JWT_SECRET`, `ADMIN_SECRET`, `FRONTEND_URL`, `DATABASE_URL`. `TZ=America/La_Paz` is set on the
  containers.
- `validate.yml` is the single list of checks (lint, types, unit, build, dependency audit, migrations on
  an empty database, schema drift, integration, E2E); CI (`ci.yml`, PRs and non-main branches) and
  CD both call it. Audit exceptions live in `pnpm-workspace.yaml` (`auditConfig`), each with its reason.
- `scripts/deploy.sh` (tested by `scripts/deploy.test.sh`) backs up the database, migrates with the new
  image while the old version keeps serving, switches, and goes back to the previous version if the new
  one does not answer. Going back does not undo migrations, so **every migration must work with the
  previous version** (add first, drop in a later deploy).
- `prisma:drift` fails when `schema.prisma` and the migrations disagree.
- CD (`cd.yml`, push to `main`): validate → build images to `ghcr.io/albertoamas/restaurant` →
  SSH deploy to the VPS with `docker-compose.prod.yml`. Migrations run on backend container start
  (`prisma migrate deploy`), so every migration must be safe to run unattended.
- Production: `postgres`, `backend`, `frontend` (nginx: serves the SPA and proxies `/api/`,
  `/uploads/`, `/socket.io/`), `prometheus`, `postgres-exporter`. Metrics go to Grafana Cloud
  (credentials are GitHub secrets injected into `prometheus/prometheus.yml`). TLS by Cloudflare
  proxy ("Full"); its Browser Cache TTL must stay on "Respect Existing Headers" or it can
  override the `no-cache` on `sw.js`. Uploads live in the `uploads_data` volume; backups via `scripts/backup-db.sh`.

## Reference docs

`docs/` is gitignored (local only, not in clones or CI); check a file exists before relying on it.

- `docs/onboarding-cliente.md` — onboarding a new tenant
- `docs/analisis-zona-horaria.md` — timezone bug diagnosis
- `docs/plan-calidad.md` — QA plan from the 2026-10-02 audit

## Skills

Project skills (`.claude/skills/`, source of truth): `nest-module`, `prisma-change`,
`realtime-event`, `frontend-data`, `e2e-test`, `verify`. `.agents/skills/` mirrors
them for Codex / Gemini CLI / Copilot — after editing one, copy only that skill
(`cp -r .claude/skills/<name> .agents/skills/`); copying the whole folder also drags in the
third-party skills, which do not belong in the mirror.

Third-party skills are installed with the official CLI and pinned in `skills-lock.json`; never
edit their files: `npx skills update -p`, `npx skills add <owner/repo> --skill <name> -a claude-code`,
`npx skills remove <name>`. The project is on Prisma 6 — skip Prisma skills for v7/v8 (`prisma-cli`).
