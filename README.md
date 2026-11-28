# Digital Menu

QR-code restaurant menu. Guests scan the code on their table, browse the menu and place orders from their phone; staff manage the menu and confirm orders from an admin console with real-time updates.

**Stack:** Next.js 15 (App Router) · REST API route handlers · Prisma 7 + MySQL · JWT auth (jose) · Socket.IO · TanStack Query · shadcn/ui + Tailwind CSS v4 · Web Push

## Getting started

```bash
npm install
npx prisma migrate deploy     # or: npx prisma migrate dev
npm run db:seed               # optional demo data
npm run dev                   # http://localhost:5000
```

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
  [lang]/(admin)/      Admin console (dashboard, orders, products, categories, promotions, tables, waiters)
  [lang]/(customer)/   Guest menu for a table: /[lang]/[passcode]/[tableId]/home
  [lang]/(guest)/      Landing, scan, sign-in, about
lib/
  services/            Business logic (Prisma). The only place that touches the database
  api/                 HTTP helpers: response envelope, error mapping, guards, uploads
  zodSchema.ts         Validation schemas shared by the API and the forms
  realtime.ts          Emits Socket.IO events from route handlers
components/ui/         shadcn/ui components
server.ts              Custom server: Next.js + Socket.IO (push-only channel)
middleware.ts          Protects admin pages, issues the anonymous guest cookie
```

- **All reads and writes go through the REST API.** Socket.IO is used only to push events to browsers (`order:created` to admins, `order:updated` to the guest and admins).
- **Admins** are identified on the socket by their JWT (the `access_token` cookie, or `auth: { token }` in the handshake). **Guests** are identified by the `guest_session_id` cookie set in middleware, which ties their orders, push subscription and live updates to one device.
- **Prices are computed on the server** from the database, with discounts applied. The client only sends product ids and quantities.

## API reference

Every response uses the same envelope: `{ "data": ... }` on success or `{ "error": { "message", "details?" } }` on failure. Status codes: `401`/`403` for auth problems, `404` when a record is missing, `409` for conflicts (duplicates, records still in use, an order already handled), `422` for validation errors.

### Authentication

| Method | Path | Notes |
| --- | --- | --- |
| POST | `/api/auth/login` | `{ phone, password }` returns `{ token, tokenType: "Bearer", expiresAt, user }` and sets an `httpOnly` `access_token` cookie. 5 attempts per minute per IP and phone number |
| POST | `/api/auth/logout` | Clears the cookie |
| GET | `/api/auth/me` | The signed-in admin |

Admin endpoints accept the token either as the cookie (browsers) or as `Authorization: Bearer <token>` (mobile apps and scripts). Tokens are signed with HS256. Every admin request also checks the database, so a deactivated account loses access immediately.

### Admin (requires an admin token)

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/admin/dashboard` | Stats, 7-day revenue, best sellers, recent orders |
| GET | `/api/admin/orders?page&pageSize&search&status` | `status` = `pending` / `confirmed` / `rejected` |
| GET | `/api/admin/orders/:id` | Order with items |
| POST | `/api/admin/orders/:id/confirm` · `/reject` | Notifies the guest (socket, push and in-app) |
| GET, POST | `/api/admin/categories` | `?options=true` returns an id/name list. POST is multipart: `cname`, `photo?` |
| PATCH, DELETE | `/api/admin/categories/:id` | Multipart. The existing photo is kept unless a new one is sent |
| GET, POST | `/api/admin/products` | Multipart: `name, description?, price, discount, quantity, isAvailable, isFeatured, categoryId, photo` |
| GET, PATCH, DELETE | `/api/admin/products/:id` | |
| GET, POST | `/api/admin/promotions` | Multipart: `title, description?, photo, notify?` |
| PATCH, DELETE | `/api/admin/promotions/:id` | |
| GET, POST | `/api/admin/tables` | JSON: `{ name, tNumber, roomNumber?, waiterId? }` |
| PATCH, DELETE | `/api/admin/tables/:id` | |
| GET | `/api/admin/tables/:id/qrcode` | `{ url }` encoded in the table's QR code |
| GET, POST | `/api/admin/waiters` | `?options=true` returns an id/name list. JSON: `{ name, phone }` |
| PATCH, DELETE | `/api/admin/waiters/:id` | Deleting a waiter unassigns their tables |
| GET, PATCH | `/api/admin/notifications` | PATCH body: `{ ids: [...] }` or `{ all: true }` |

### Public / guest

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/menu` | Promotions, categories and available products |
| POST | `/api/orders` | `{ passcode, tableId, items: [{ productId, quantity }] }` |
| GET | `/api/orders` | Orders placed from this device (guest cookie) |
| POST | `/api/scan` | `{ url }` returns `{ redirectUrl }`. Validates the QR code and blocks moving tables while an order is pending |
| GET, PATCH | `/api/tables/:tid/notifications` | Header `x-table-passcode` |
| POST, DELETE | `/api/push/subscribe` | Body: a `PushSubscription` JSON |
| GET | `/api/filedata/:file` | Uploaded images |
