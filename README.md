# Digital Menu

QR-code restaurant menu. Guests scan the code on their table, browse the menu and place orders from their phone; staff manage the menu and confirm orders from an admin console with real-time updates.

**Stack:** Next.js 15 (App Router) · REST API route handlers · Prisma 7 + MySQL · JWT auth (jose) · Socket.IO · TanStack Query · shadcn/ui + Tailwind CSS v4 · Web Push

## Getting started

```bash
npm install
npx prisma migrate deploy     # or: npx prisma migrate dev
npm run db:seed               # roles, hotel profile, admin and demo data
npm run dev                   # http://localhost:5000
```

### Demo data & demo sign-in

`npm run db:seed` builds a complete demo hotel, **Addis Garden Hotel**: roles and permissions, staff for every role, 12 tables across 4 areas with waiters, 11 categories with ~60 dishes and drinks (with photos), 4 promotions, 3 sample payment accounts, reviews and a week of orders with cash and bank payments (including receipts waiting for verification), so the dashboard shows real numbers.

- It is safe to run again: nothing is duplicated and your own edits are kept (only empty fields and old placeholder items are filled in).
- Photos are downloaded from TheMealDB / TheCocktailDB (free recipe databases) and saved to `filedata/`. Items without a photo (Ethiopian dishes, coffee…) and anything that fails to download get a generated illustration; failed downloads are retried on the next run. Replace the demo photos with your own before going live.
- In development the sign-in page shows **Try a demo account** buttons (Administrator, Manager, Cashier, Waiter) that sign you in with one click. Control it with `DEMO_MODE` (`true`/`false`); it is off in production unless `DEMO_MODE=true`.

| Account | Phone | Password |
| --- | --- | --- |
| Administrator | 0910737199 | `admin@1234` (reset on every seed) |
| Manager | 0900000002 | `demo@1234` |
| Cashier | 0900000003 | `demo@1234` |
| Waiters (Ali, Sara, Dawit, Hana) | 0911000001–04 | `demo@1234` (Ali and Sara keep an existing password) |

### Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Custom server (`server.ts`) with Next.js + Socket.IO in development |
| `npm run build` | Production build |
| `npm start` | Custom server in production (run `build` first) |
| `npm run dev:next` | Plain `next dev` (no Socket.IO, so no real-time updates) |
| `npm run typecheck` / `npm run lint` | Static checks |

### Environment variables (`.env`)

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL connection string |
| `JWT_SECRET` | Secret for signing login tokens, at least 32 characters (`openssl rand -base64 32`). Falls back to `AUTH_SECRET` |
| `JWT_EXPIRES_IN` | Token lifetime in seconds (default `604800`, i.e. 7 days) |
| `DOMAIN_NAME` | Public origin, e.g. `https://scanmenu.website`. Used for table QR links and to validate scanned codes |
| `SERVER_HOST` / `PORT` | Where the custom server listens (default `localhost:5000`). Use `0.0.0.0` to allow other devices on your network |
| `NEXT_PUBLIC_SOCKET_URL` | Optional Socket.IO URL. Leave empty to use the same origin |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Web Push keys (`npx web-push generate-vapid-keys`). Push is disabled if they are missing |
| `VAPID_SUBJECT` | Optional `mailto:` contact for Web Push |

## Architecture

```
app/
  api/                 REST API (route handlers): thin, validate → authorize → call a service
  [lang]/(admin)/      Staff console (dashboard, orders, menu, tables, staff, roles, hotel profile)
  [lang]/(customer)/   Guest menu for a table: /[lang]/[passcode]/[tableId]/home
  [lang]/(guest)/      Landing, scan, sign-in, about
lib/
  services/            Business logic (Prisma). The only place that touches the database
  api/                 HTTP helpers: response envelope, error mapping, guards, uploads
  permissions.ts       RBAC: permission keys, built-in roles, page → permission map
  zodSchema.ts         Validation schemas shared by the API and the forms
  realtime.ts          Emits Socket.IO events from route handlers
components/ui/         shadcn/ui components
server.ts              Custom server: Next.js + Socket.IO (push-only channel)
middleware.ts          Protects staff pages, issues the anonymous guest cookie
```

- **All reads and writes go through the REST API.** Socket.IO is used only to push events to browsers (`order:created` and `order:updated` to staff, `order:updated` to the guest).
- **Staff** are identified on the socket by their JWT (the `access_token` cookie, or `auth: { token }` in the handshake). **Guests** are identified by the `guest_session_id` cookie set in middleware, which ties their orders, push subscription and live updates to one device.
- **Prices are computed on the server** from the database, with discounts applied. The client only sends product ids and quantities.
- **One hotel:** the `organization` table holds the single hotel profile (name, logo, contacts and the table QR passcode). Guests pay by transfer into any active `bankAccount` (banks and mobile money).

## Staff, roles and permissions (RBAC)

Everyone who signs in is a row in `user` with exactly one `role`. A role is a set of `permission`s (`rolePermission`). Permission keys are defined in `lib/permissions.ts` and synced to the database by the seed.

| Role | Can do |
| --- | --- |
| **Administrator** | Everything. Always has every permission, so admins can't lock themselves out |
| **Manager** | Dashboard, all orders, take/confirm orders, payments and receipt checks, menu, tables, staff |
| **Cashier** | Dashboard, all orders, record payments, verify bank receipts |
| **Waiter** | Orders of their own tables, take orders for guests (e.g. without a phone), confirm/reject them, record payments |

- Admins can create extra roles and change permissions on **Roles & permissions**. Changes and deactivations take effect on the next request, because permissions are reloaded from the database every time.
- Tables are assigned to a waiter (a user). Without `orders.view_all`, staff only see and act on orders for their own tables.
- Passwords are always stored as bcrypt hashes (`lib/password.ts`; a Prisma extension hashes any plain-text password written to `user`).

## Payments

- **Cash** recorded by staff → verified immediately.
- **Bank transfer** recorded by staff → a receipt photo is required (take a photo or upload one) → verified immediately.
- **Payment accounts:** add as many bank or mobile-money accounts as you like on *Hotel profile* (logo, instructions, show/hide, display order). Accounts that already received payments can only be hidden, not deleted, so payment history stays intact.
- **Bank transfer by a guest** → on *My orders* the guest picks one of the active accounts, transfers the money, and snaps or uploads the receipt → status *Receipt to verify* → staff with `payments.verify` approve or reject it, and the guest is notified.
- `order.paymentStatus` is `unpaid`, `pending` (a receipt is waiting) or `paid` (verified payments cover the total; partial payments are supported).

## API reference

Every response uses the same envelope: `{ "data": ... }` on success or `{ "error": { "message", "details?" } }` on failure. Status codes: `401` not signed in, `403` missing permission, `404` not found, `409` conflicts (duplicates, records still in use, an order already handled), `422` validation errors.

### Authentication

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ phone, password }` returns `{ token, tokenType: "Bearer", expiresAt, user, homePage }` and sets an `httpOnly` `access_token` cookie. Any active staff member can sign in. 5 attempts per minute per IP and phone number |
| POST | `/api/auth/logout` | Clears the cookie |
| GET | `/api/auth/me` | The signed-in staff member with role and permissions |

Staff endpoints accept the token either as the cookie (browsers) or as `Authorization: Bearer <token>` (mobile apps and scripts). Tokens are signed with HS256.

### Staff endpoints (required permission in brackets)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/admin/dashboard` | [dashboard.view] Stats, 7-day revenue, best sellers, recent orders |
| GET | `/api/admin/orders?page&pageSize&search&status&paymentStatus` | [orders.view or orders.view_all] Scoped to own tables without `orders.view_all` |
| POST | `/api/admin/orders` | [orders.create] `{ tableId, clientName?, phone?, note?, items }`: an order taken by staff |
| GET | `/api/admin/orders/:id` | Order with items and payments |
| POST | `/api/admin/orders/:id/confirm` · `/reject` | [orders.manage] Notifies the guest |
| POST | `/api/admin/orders/:id/payments` | [payments.record] Multipart: `method` (`cash` / `bank_transfer`), `amount?`, `bankAccountId?`, `reference?`, `receipt` (image, required for bank transfer) |
| POST | `/api/admin/payments/:id/verify` | [payments.verify] `{ approve: boolean }` for a guest's receipt |
| GET, POST | `/api/admin/categories` · `/products` · `/promotions` | [menu.manage] Multipart with photos; `/:id` for PATCH and DELETE |
| GET, POST | `/api/admin/tables` | [tables.manage] JSON: `{ name, tNumber, roomNumber?, waiterId? }`; `?options=true` [orders.create] returns tables you may order for |
| PATCH, DELETE | `/api/admin/tables/:id` | [tables.manage] |
| GET | `/api/admin/tables/:id/qrcode` | [tables.manage] `{ url }` encoded in the table's QR code |
| GET, POST | `/api/admin/users` | [staff.manage] JSON: `{ username, phone, roleId, password, isActive }`; `?options=true` returns active staff for the waiter picker |
| PATCH, DELETE | `/api/admin/users/:id` | [staff.manage] Empty password keeps the current one. You can't deactivate or delete yourself or the last admin |
| GET, POST | `/api/admin/roles` | [roles.manage] JSON: `{ label, description?, permissions: string[] }` |
| PATCH, DELETE | `/api/admin/roles/:id` | [roles.manage] Built-in roles and roles in use can't be deleted |
| GET | `/api/admin/permissions` | [roles.manage] |
| GET, PATCH | `/api/admin/organization` | [organization.manage] Multipart profile fields + `logo` / `coverPhoto` |
| GET, POST | `/api/admin/bank-accounts` | [organization.manage] Multipart: `type` (`bank` / `mobile_money`), `bankName`, `accountName`, `accountNumber`, `instructions?`, `isActive`, `logo?`. `?active=true` [payments.record] lists active accounts |
| PATCH, DELETE | `/api/admin/bank-accounts/:id` | [organization.manage] Accounts with payments can't be deleted; switch them off instead |
| POST | `/api/admin/bank-accounts/reorder` | [organization.manage] `{ ids: string[] }` in display order |
| GET, PATCH | `/api/admin/notifications` | Any staff member. PATCH body: `{ ids: [...] }` or `{ all: true }` |

### Public / guest

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/organization` | Public hotel profile (no QR passcode) with `bankAccounts` (active payment accounts) |
| GET | `/api/menu` | Promotions, categories and available products |
| POST | `/api/orders` | `{ passcode, tableId, items: [{ productId, quantity }] }` |
| GET | `/api/orders` | Orders placed from this device (guest cookie), with payments |
| POST | `/api/orders/:id/receipt` | Multipart: `receipt` (image), `bankAccountId` (required when accounts exist), `reference?`: the guest's transfer receipt |
| POST | `/api/scan` | `{ url }` returns `{ redirectUrl }`. Validates the QR code and blocks moving tables while an order is pending |
| GET, PATCH | `/api/tables/:tid/notifications` | Header `x-table-passcode` |
| POST, DELETE | `/api/push/subscribe` | Body: a `PushSubscription` JSON |
| GET | `/api/filedata/:file` | Uploaded images |
