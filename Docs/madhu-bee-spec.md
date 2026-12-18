# Madhu-Bee — Website Build Spec (v1)

**Brand:** Madhu-Bee — pure Himalayan beeswax
**Product:** a direct-to-customer online store for beeswax candles (India only, prepaid) with an admin dashboard
**Stack:** MERN monolith — MongoDB Atlas, Express 5, React + Vite, Node.js 26 LTS — JavaScript (ESM)
**Status:** final for v1 · 18 December 2026

---

## Decisions at a glance

| Topic | Decision |
|---|---|
| Architecture | One repo, one deploy. Express serves the API (`/api`) and the built React app. |
| Database | MongoDB Atlas only (no local MongoDB), via Mongoose. |
| Payments | Razorpay (UPI, cards, netbanking, wallets). Prepaid only — **no COD**. |
| Catalog | Products with **variants**: up to 3 options (e.g. Color, Size, Scent or Pack); each variant has its own SKU, price, MRP and stock. |
| Roles | `customer` and a single `admin` role (several people can be admins). |
| Sign-in | Google, or email + password. With email, the address is confirmed **before** the password is set. Server sessions stored in Atlas. |
| Checkout | Browsing and cart work logged out; login is required to check out. |
| Coupons | Yes — percent off, flat amount off, free shipping. |
| Shipping | India only. Flat fee, free above an amount set in admin. Owner ships through a courier and enters the tracking number. |
| GST | A switch in admin settings. When on: 5% on candles (HSN 3406), tax invoice PDFs at shipping, credit notes on refunds. |
| Hosting | Render web service (Singapore, Starter plan) + MongoDB Atlas (AWS Singapore; Flex tier in production). Cloudinary for images, Resend for email. |
| Language / currency | English, INR. |

---

## 0. Instructions for Claude Code

1. Read this entire file before writing code. It is the single source of truth for v1.
2. Build milestone by milestone (§22), in order. A milestone is done when the app runs with `npm run dev`, the tests listed for it pass, and you have written a short summary of what was built and any choices you made. Then continue with the next one.
3. Keep it simple. Do not introduce microservices, Redis, Docker, GraphQL, Redux, Next.js, JWT/refresh tokens, a separate admin app, or packages not listed in §2 unless there is a clear need — and say why in the summary.
4. If the spec is silent, choose the simplest option consistent with it and note it in the summary. If two parts of the spec conflict, stop and ask.
5. Use placeholders marked `[EDIT]` for brand copy, policies, logo and photos until the owner provides them.
6. Non-negotiables:
   - Money is always an integer number of **paise** (₹1 = 100). No floating-point money anywhere.
   - Prices, discounts, shipping, totals and stock checks are computed **only on the server** (§9.3).
   - Every request's body, query and params are validated with Zod.
   - Never send Mongoose documents to the client — map them to DTOs. Never expose `passwordHash`, token hashes or another user's data.
   - Every customer-owned resource (orders, addresses) is scoped to `req.user`.
   - Business dates use the `Asia/Kolkata` timezone (stats, financial year, display).

---

## 1. Scope

**In v1**
- Storefront: home, shop with filters/sort/search, category pages, product pages with variants, cart, checkout, order success, account (profile, addresses, orders with tracking, invoice downloads), content and policy pages.
- Auth: Google sign-in; email sign-up with email confirmation; password login; password reset.
- Payments: Razorpay Checkout, prepaid only.
- Coupons: percent, flat, free shipping.
- GST: settings switch; tax invoices and credit notes as PDFs when on.
- Admin: overview stats, orders and fulfilment, products and variants, categories, coupons, customers, admins, settings.
- Transactional emails.
- SEO basics: page titles, server-injected meta tags + JSON-LD for product and category pages, sitemap, robots.txt.

**Not in v1 — do not build**
COD · product reviews · wishlist · courier/Shiprocket APIs · blog or page CMS · international shipping or multi-currency · partial refunds · customer self-cancellation or a returns workflow · multiple admin permission levels · abandoned-cart or marketing emails · SMS/WhatsApp notifications · analytics · PWA · changing the account email.

---

## 2. Tech stack

| Area | Choice |
|---|---|
| Runtime | Node.js 26 LTS — `"engines": { "node": ">=26" }` and a `.node-version` file containing `26` |
| Server | Express 5, Mongoose, Zod |
| Auth | express-session, connect-mongo, bcrypt, google-auth-library |
| Payments | `razorpay` Node SDK + Razorpay Checkout.js in the browser |
| Images | Cloudinary (`cloudinary` SDK for signing and deleting; the browser uploads directly) |
| Email | Resend (`resend` SDK) |
| PDF | pdfkit + a bundled TTF font that contains the ₹ glyph (Noto Sans or Inter) |
| Security | helmet, express-rate-limit |
| Logging | pino, pino-http (pino-pretty in development) |
| Frontend | React (19+), Vite, React Router (data router), Tailwind CSS via `@tailwindcss/vite`, shadcn/ui, lucide-react, sonner (toasts) |
| Client data | TanStack Query (server data), Zustand with `persist` (cart) |
| Forms | React Hook Form + `@hookform/resolvers` + Zod |
| Charts | Recharts |
| Fonts | `@fontsource/fraunces`, `@fontsource/inter` (self-hosted, no Google Fonts CDN) |
| Tests | Vitest, Supertest |
| Tooling | npm workspaces, concurrently, ESLint (flat config: recommended + react-hooks), Prettier |
| Optional | `@sentry/node`, `@sentry/react` (error tracking) |

Use built-ins instead of extra packages: `node --watch` (no nodemon), `--env-file-if-exists` (no dotenv), `crypto` (tokens, HMAC, UUIDs). React 19 renders `<title>`/`<meta>` from components (no react-helmet). Express 5 forwards errors thrown in async handlers to the error middleware (no asyncHandler wrapper).

---

## 3. Architecture

- One repo, one deploy. Express serves the JSON API under `/api` and the built React app from the same origin — cookies just work and there is no CORS configuration.
- Development: Vite (`:5173`) proxies `/api` to Express (`:4000`). Express does not serve the client in development.
- Production: Express serves `client/dist` with cache headers, and an HTML handler injects SEO tags (§16).

```
madhu-bee/
├─ package.json            npm workspaces ["client","server"] + root scripts (§20)
├─ .node-version           26
├─ .env.example            one env file for server and client (§19)
├─ .gitignore              node_modules, .env, client/dist, coverage
├─ README.md               setup + scripts
├─ loadtest/               k6 or autocannon script (§18)
├─ client/
│  ├─ package.json
│  ├─ index.html           contains <!--app-head--> inside <head>
│  ├─ vite.config.js       proxy /api → http://localhost:4000 · alias @ → src · envDir: '..'
│  ├─ jsconfig.json        "@/*" path alias (needed by shadcn)
│  ├─ components.json      shadcn config
│  ├─ public/              favicon, logo.png, og-default.jpg, images/ (placeholders)
│  └─ src/
│     ├─ main.jsx · App.jsx (routes) · index.css (Tailwind + theme tokens)
│     ├─ lib/              api.js · queryClient.js · money.js · cloudinary.js (cldUrl) · states.js · utils.js
│     ├─ store/cart.js
│     ├─ hooks/            useAuth · useSettings · useCartQuote …
│     ├─ components/
│     │  ├─ ui/            shadcn components
│     │  ├─ layout/        Header · Footer · AnnouncementBar · CartDrawer · MobileNav · WhatsAppButton
│     │  ├─ product/       ProductCard · Gallery · VariantPicker · PriceBlock · ProductInfo
│     │  └─ common/        RequireAuth · RequireAdmin · RouteError · Skeletons …
│     ├─ pages/            storefront pages (§15)
│     └─ admin/            AdminApp (lazy-loaded) · layout · pages · components
└─ server/
   ├─ package.json
   ├─ assets/fonts/        TTF fonts for PDFs
   ├─ scripts/             make-admin.js · seed.js
   ├─ src/
   │  ├─ server.js         connect DB → createApp() → listen → graceful shutdown
   │  ├─ app.js            createApp(): middleware + routes (exported for tests)
   │  ├─ config/           env.js (Zod) · db.js · constants.js (statuses, limits, INDIAN_STATES)
   │  ├─ models/           User · Category · Product · Coupon · Order · Settings · Counter
   │  ├─ middleware/       requireAuth · requireAdmin · validate · originCheck · rateLimits · errorHandler · notFound
   │  ├─ modules/          one folder per area, each with routes.js · controller.js · service.js · schemas.js
   │  │                    auth · account · catalog · cart · orders · webhooks · contact
   │  │                    admin/ (stats · orders · products · categories · coupons · customers · admins · settings · uploads)
   │  ├─ services/
   │  │  ├─ pricing.js       priceCart() — the only place totals are computed
   │  │  ├─ orderService.js  createOrder · markOrderPaid · ship · deliver · cancel · refund
   │  │  ├─ settings.js      getSettings() with a 30-second in-memory cache (cleared on save)
   │  │  ├─ razorpay.js      SDK instance, timeouts, signature helpers
   │  │  ├─ email/           send.js (resend | console) · layout.js · templates/
   │  │  ├─ invoice/         tax.js · numbering.js · pdf.js · words.js
   │  │  ├─ cloudinary.js
   │  │  └─ seo.js           meta injection · JSON-LD · sitemap
   │  └─ utils/            AppError · money · tokens · slugify · logger · dates (IST, financial year)
   └─ tests/
```

**Middleware order in `app.js`:**
`app.set('trust proxy', 1)` → pino-http → helmet → **Razorpay webhook route (raw body)** → `express.json({ limit: '100kb' })` → on `/api`: session → originCheck → general rate limit → routers → `/api` 404 (JSON) → `/sitemap.xml`, `/robots.txt` → static files (`index: false`) → HTML handler `app.get('/{*splat}', …)` → error handler.
In Express 5 the catch-all path must be `'/{*splat}'`; a bare `'*'` throws.

---

## 4. Conventions

- ESM (`"type": "module"`) everywhere.
- **Success responses** return the JSON payload directly. **Errors** always look like:
  ```json
  { "error": { "code": "SNAKE_CASE", "message": "Human-readable message", "details": { "field": "message" } } }
  ```
  `details` is only present for validation errors. Codes are listed in Appendix C.
- **Lists:** `?page=1&limit=24` → `{ items, page, limit, total, totalPages }`; max `limit` 48 (admin 100).
- **Validation:** a `validate({ body, query, params })` middleware parses with Zod and stores the results on `req.valid`. Express 5's `req.query` is read-only — never reassign it.
- **Errors:** throw `new AppError(status, code, message, details?)`. The error handler maps: AppError → as given; ZodError → 400 `VALIDATION_ERROR`; Mongo duplicate key (11000) → 409 `DUPLICATE` (field in details); CastError → 400 `INVALID_ID`; anything else → 500 `INTERNAL_ERROR` with a generic message (full error logged with the request id; stack traces never sent).
- **Money:** paise integers in the database, the API and all calculations. The client formats with `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`, hiding `.00` for whole rupees. Admin price inputs take rupees (up to 2 decimals) and convert with a string-based `rupeesToPaise()` helper.
- **URLs:** products and categories by slug; orders by ObjectId (owner-checked). Human-facing order number: `MB-100001`.
- **Dates:** stored in UTC; business logic and display in `Asia/Kolkata`.
- **Mongoose:** `mongoose.set('strictQuery', true)` and `mongoose.set('sanitizeFilter', true)` (blocks `$`-operator injection). Read paths use `.lean()` and projections. Do not use `express-mongo-sanitize` (it breaks on Express 5).
- **Indexes:** where uniqueness applies only when a field is set, use **partial** indexes (`partialFilterExpression: { field: { $type: 'string' } }`), not `sparse` — sparse indexes still include explicit `null`s and would break uniqueness.
- **Logging:** pino JSON logs with request ids; redact cookies, authorization headers, passwords, tokens, signatures and secrets.

---

## 5. Data model

All schemas use `timestamps: true`. Every money field is integer paise.

### 5.1 User
```
name                    String, required, trim, 2–60
email                   String, required, unique, lowercase, trim
passwordHash            String or null       # null until sign-up is completed, and for Google-only accounts
googleId                String or null       # unique, partial index
avatarUrl               String or null
emailVerified           Boolean, default false
role                    'customer' or 'admin', default 'customer'
isBlocked               Boolean, default false
phone                   String or null       # /^[6-9]\d{9}$/
addresses               [Address], max 5
emailVerifyTokenHash    String or null
emailVerifyExpiresAt    Date or null
passwordResetTokenHash  String or null
passwordResetExpiresAt  Date or null
lastLoginAt             Date or null
deletedAt               Date or null         # set when the user deletes their account
```
**Address** (subdocument with `_id`):
```
fullName    String, required, 2–60
phone       String, required, /^[6-9]\d{9}$/
line1       String, required, ≤ 120
line2       String, ≤ 120
landmark    String, ≤ 80
city        String, required, ≤ 60
state       String, required — one of the names in Appendix A
stateCode   String, required — set by the server from the state (e.g. "27")
pincode     String, required, /^[1-9]\d{5}$/
isDefault   Boolean
```
Indexes: `email` unique; `googleId` unique (partial).
Public user DTO: `{ id, name, email, avatarUrl, role, phone, emailVerified, hasPassword }`.

### 5.2 Category
```
name         String, required, unique, 2–40
slug         String, required, unique
description  String, ≤ 300
image        { url, publicId } or null
sortOrder    Number, default 0
isActive     Boolean, default true
```

### 5.3 Product (with variants)

Every purchasable unit is a **variant**. A product without options has exactly one variant with `optionValues: []`. This keeps cart, stock and order code identical for simple and multi-variant products.

```
name              String, required, 2–120
slug              String, required, unique (auto from name, editable, kebab-case)
category          ObjectId → Category, required
genericName       String, default 'Beeswax candle'          # legal "common or generic name"
shortDescription  String, ≤ 200
description       String, ≤ 5000                             # plain text; blank line = new paragraph; never rendered as HTML
highlights        [String], ≤ 6 items, each ≤ 80             # e.g. "100% pure Himalayan beeswax"
options           [Option], 0–3                              # e.g. Color, Size, Scent, Pack
variants          [Variant], at least 1
images            [Image], up to 12; first = main image
specs             { waxType: String (default '100% pure Himalayan beeswax'), wick: String, scent: String,
                    burnTimeHours: Number, dimensions: String, care: String }   # product-level defaults
tags              [String], ≤ 10
countryOfOrigin   String, default 'India'
hsnCode           String, default '3406'
gstRate           Number (percent), default 5
isActive          Boolean, default false                     # published?
isFeatured        Boolean, default false
sortOrder         Number, default 0
soldCount         Number, default 0                          # + qty when an order is paid
priceMin          Number                                     # denormalised from active variants
priceMax          Number
mrpAtMin          Number                                     # MRP of the cheapest active variant
colorValues       [String]                                   # denormalised: lowercased values of the Color option
seoTitle          String, ≤ 70
seoDescription    String, ≤ 160
updatedBy         ObjectId → User
```
**Option:** `{ name: String ≤ 20, values: [{ value: String ≤ 30, swatch: '#RRGGBB' or null }] }`. Values are unique within an option. The Color option is the one whose name matches `/^colou?r$/i`; its values use `swatch` for colour dots.

**Variant** (subdocument with `_id`):
```
sku            String, required, uppercase, /^[A-Z0-9-]{3,32}$/, unique across the catalog
optionValues   [String]       # same length and order as product.options; each value must exist in that option
price          Number, ≥ 100
mrp            Number, ≥ price
stock          Number, integer ≥ 0
weightGrams    Number, integer > 0     # net quantity, shown on the product page
burnTimeHours  Number or null          # overrides specs.burnTimeHours
dimensions     String or null          # overrides specs.dimensions
isActive       Boolean, default true
```
**Image:** `{ url, publicId, alt: String ≤ 120 (required), optionValue: String or null }`. `optionValue` ties a photo to an option value (e.g. "Amber"); selecting that value shows those photos first.

Rules:
- Server-side validation: `optionValues.length === options.length`; every value exists in its option; each combination appears once per product; SKUs are unique within the product (the unique index covers across products).
- A pre-save hook recomputes `priceMin`, `priceMax`, `mrpAtMin` and `colorValues` from **active** variants.
- Publishing (`isActive: true`) requires at least 1 active variant and 1 image.
- Variant label = `optionValues.join(' / ')` (e.g. "Amber / Large"); empty for the default variant.
- Removing an option value removes the variants that use it — unless a variant appears in an order, in which case it is deactivated instead. Products and variants referenced by orders are never hard-deleted.
- Image URLs must start with `https://res.cloudinary.com/<CLOUDINARY_CLOUD_NAME>/` (local `/images/…` paths are allowed only for development seed data).

Indexes: `slug` unique; `variants.sku` unique; `{ isActive: 1, category: 1 }`; `{ colorValues: 1 }`; one text index on `name` (weight 10), `tags` (5), `shortDescription` (3), `description` (1).

### 5.4 Coupon
```
code            String, required, unique, uppercase, /^[A-Z0-9]{4,20}$/
description     String, ≤ 120         # shown to customers, e.g. "10% off your first order"
type            'percent', 'flat' or 'free_shipping'
value           Number                # percent: integer 1–90 · flat: paise ≥ 100 · free_shipping: 0
maxDiscount     Number or null        # cap for percent coupons
minSubtotal     Number, default 0     # compared with the cart subtotal before discount
startsAt        Date or null
endsAt          Date or null
usageLimit      Number or null        # total paid orders allowed; null = unlimited
usedCount       Number, default 0
perUserLimit    Number, default 1
firstOrderOnly  Boolean, default false
isActive        Boolean, default true
updatedBy       ObjectId → User
```

### 5.5 Order
```
orderNumber      String, unique — "MB-" + (100000 + Counter 'order')  → MB-100001, MB-100002 …
user             ObjectId → User
customer         { name, email, phone }                              # snapshot
items            [OrderItem]                                         # snapshot
shippingAddress  { fullName, phone, line1, line2, landmark, city, state, stateCode, pincode }
giftNote         String or null, ≤ 200                               # optional, printed on the packing slip
coupon           { code, type, value, description } or null          # snapshot
pricing          { subtotal, discount, shippingFee, total }
status           'pending_payment', 'paid', 'shipped', 'delivered', 'cancelled' or 'refunded'
checkoutKey      String (UUID from the client)                        # stops duplicate orders from double clicks
stockDeducted    Boolean, default false   # stock AND coupon usage were applied (they are applied together)
needsAttention   null, 'stock_conflict', 'amount_mismatch' or 'duplicate_payment'
payment          { razorpayOrderId, razorpayPaymentId, method, amountPaid, paidAt }
shipment         { courier, trackingNumber, trackingUrl, shippedAt, deliveredAt }
refund           { razorpayRefundId, amount, status ('pending', 'processed' or 'failed'), createdAt, processedAt } or null
invoice          invoice snapshot (§11) or null
creditNote       { number, date } or null
cancelReason     String or null
statusHistory    [{ status, at, by: ObjectId or null (null = system), note }]
```
**OrderItem:**
```
product, variantId, sku, name, variantLabel, image (url),
unitPrice, unitMrp, qty (1–10),
lineSubtotal  = unitPrice × qty
lineDiscount  = this line's share of the coupon discount
lineTotal     = lineSubtotal − lineDiscount
hsnCode, gstRate, weightGrams
```
Indexes: `orderNumber` unique; `payment.razorpayOrderId` unique (partial); `{ user: 1, checkoutKey: 1 }` unique (partial on `checkoutKey`); `invoice.number` unique (partial); `{ user: 1, createdAt: -1 }`; `{ status: 1, createdAt: -1 }`; `{ 'coupon.code': 1, user: 1 }`; `{ needsAttention: 1 }` (partial).

### 5.6 Settings (one document, `_id: 'store'`)
```
store:       { name: 'Madhu-Bee', tagline: 'pure Himalayan beeswax', legalName, email, phone,
               address: { line1, line2, city, state, stateCode, pincode },
               grievanceOfficer: { name, email, phone } }
shipping:    { flatFee: 9900, freeAbove: 99900,
               dispatchText: 'Ships in 1–2 business days', deliveryText: 'Delivered in 3–7 business days' }
gst:         { enabled: false, gstin: '', legalName: '', defaultRate: 5, defaultHsn: '3406',
               signatureImage: { url, publicId } or null }
storefront:  { announcement: { text, link, isActive }, storeOpen: true,
               closedMessage: 'We are taking a short break. Orders reopen soon.' }
inventory:   { lowStockThreshold: 5 }
social:      { instagram, facebook, whatsapp }     # whatsapp = 10-digit number; shows a chat button if set
updatedBy    ObjectId → User
```
GSTIN format: `/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/`. The seller's GST state code is the first two digits of the GSTIN.
The default shipping values above are placeholders; the owner changes them in admin.

### 5.7 Counter
`{ _id: String, seq: Number }`, incremented with `findOneAndUpdate({ _id }, { $inc: { seq: 1 } }, { upsert: true, new: true })`. Keys: `order`, `invoice-26-27`, `creditnote-26-27` (one pair per financial year).

### 5.8 Sessions
Managed by connect-mongo in the `sessions` collection (TTL index created automatically).

---

## 6. Authentication

### 6.1 Sessions
```js
session({
  name: 'mb.sid',
  secret: env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: { httpOnly: true, secure: isProd, sameSite: 'lax', maxAge: THIRTY_DAYS_MS },
  store: MongoStore.create({
    client: mongoose.connection.getClient(),
    collectionName: 'sessions',
    stringify: false,        // lets us delete one user's sessions with a query
    touchAfter: 24 * 3600,   // don't rewrite the session on every request
    ttl: THIRTY_DAYS_SECONDS,
  }),
})
```
- Mount the session middleware on `/api` only — static files and HTML never touch the session store.
- Session data is only `{ userId: '<id as string>' }`.
- Log in = `req.session.regenerate()`, set `userId`, save. Log out = `req.session.destroy()` + clear the cookie.
- "Sign out everywhere" (password reset, password change, block, account deletion): `sessions.deleteMany({ 'session.userId': id })`.
- `requireAuth` loads the user by `session.userId` (lean, minimal fields). Missing, blocked or deleted → destroy the session → 401 `UNAUTHENTICATED`. Sets `req.user`, so role and block status are always current.
- `requireAdmin` = `requireAuth` + `role === 'admin'`, else 403 `FORBIDDEN`.

### 6.2 Email sign-up (email first, then password)
The password is only ever set by someone who has opened the confirmation email, so nobody can pre-register another person's email with a password they know.

1. `/signup` form: name + email → `POST /api/auth/signup { name, email }`
   - A verified account with this email exists → 409 `EMAIL_TAKEN` ("An account with this email already exists — log in instead"). If that account only uses Google → 409 `USE_GOOGLE`.
   - Otherwise create (or update the name of) an unverified user with no password, issue a token valid for 24 h, and email "Confirm your email" with the link `${APP_URL}/complete-signup?token=…` → 201 `{ message: 'Check your email to finish creating your account' }`.
   - Email failed to send → 502 `EMAIL_SEND_FAILED`.
2. `/complete-signup?token=…` page: "Choose a password" → `POST /api/auth/complete-signup { token, password }` → set `passwordHash`, `emailVerified = true`, clear the token, log in → `{ user }`. Bad or expired token → 400 `TOKEN_INVALID` (the page offers "Send a new link").
3. `POST /api/auth/resend-verification { email }` → always 200 with a generic message; sends a new link only if an unverified account exists.

Tokens: `crypto.randomBytes(32).toString('hex')`; store only `sha256(token)` and the expiry; look tokens up by hash.
Passwords: 8–64 characters (bcrypt only reads 72 bytes); bcrypt cost 12.

### 6.3 Login and password management
- `POST /api/auth/login { email, password }`:
  - unknown email or wrong password → 401 `INVALID_CREDENTIALS` (when the user doesn't exist, still run `bcrypt.compare` against a dummy hash so response time doesn't reveal it);
  - account exists but sign-up isn't finished → 403 `SIGNUP_INCOMPLETE` (UI offers "Resend link");
  - verified account without a password (Google only) → 400 `USE_GOOGLE`;
  - correct password but blocked → 403 `ACCOUNT_BLOCKED`;
  - success → log in, set `lastLoginAt`, return `{ user }`.
- `POST /api/auth/forgot-password { email }` → always 200 (generic). If the account exists and isn't deleted or blocked, email "Reset your password" (`${APP_URL}/reset-password?token=…`, valid 1 h). This also lets Google-only users add a password.
- `POST /api/auth/reset-password { token, password }` → set the hash, clear the token, set `emailVerified = true`, sign out everywhere, log in → `{ user }`.
- `PATCH /api/me/password { currentPassword?, newPassword }` → `currentPassword` is required if the account already has one; signs out all other sessions.

### 6.4 Google sign-in
- The client loads `https://accounts.google.com/gsi/client`, calls `google.accounts.id.initialize({ client_id: VITE_GOOGLE_CLIENT_ID, callback })` and `google.accounts.id.renderButton()` on `/login` and `/signup` ("Continue with Google").
- The callback posts `{ credential }` to `POST /api/auth/google`.
- Server: `new OAuth2Client(GOOGLE_CLIENT_ID).verifyIdToken({ idToken, audience: GOOGLE_CLIENT_ID })`; require `email_verified === true`.
  1. User with this `googleId` → log in.
  2. Else user with this email → if blocked or deleted, 403; otherwise set `googleId`, set `emailVerified = true` (unfinished sign-ups have no password, so nothing needs cleaning up), fill `avatarUrl` if empty → log in.
  3. Else create `{ name, email, googleId, avatarUrl, emailVerified: true }` → log in.
- Only the client ID is needed: no client secret, no redirect URIs, no Passport.
- helmet must send `Cross-Origin-Opener-Policy: same-origin-allow-popups`, or the Google popup breaks.

### 6.5 Other account endpoints
- `GET /api/auth/me` → `{ user }` or `{ user: null }` (never 401).
- `POST /api/auth/logout` → 204.
- `GET /api/me`, `PATCH /api/me { name, phone }`.
- Addresses: `GET /api/me/addresses`, `POST /api/me/addresses`, `PATCH /api/me/addresses/:id`, `DELETE /api/me/addresses/:id`, `POST /api/me/addresses/:id/default`. Max 5; the first address becomes the default.
- `POST /api/me/delete { confirm: 'DELETE', password? }` (`password` required if the account has one) → anonymise: name "Deleted user", email `deleted-<id>@deleted.invalid`, clear password/googleId/avatar/phone/addresses, set `deletedAt` and `isBlocked`, sign out everywhere. Orders are kept (needed for tax records).

### 6.6 First admin
`npm run make-admin -- someone@example.com` sets `role: 'admin'` on an existing, verified user and prints a clear message otherwise. Works locally and from Render's shell.

---

## 7. Security baseline

- `app.set('trust proxy', 1)` — Render terminates TLS; needed for secure cookies and real client IPs.
- helmet, with this Content-Security-Policy in production:
  ```
  default-src 'self';
  script-src  'self' https://checkout.razorpay.com https://*.razorpay.com https://accounts.google.com/gsi/client;
  frame-src   https://api.razorpay.com https://*.razorpay.com https://accounts.google.com/gsi/;
  connect-src 'self' https://*.razorpay.com https://accounts.google.com/gsi/ https://api.cloudinary.com;
  img-src     'self' data: blob: https://res.cloudinary.com https://*.razorpay.com https://*.googleusercontent.com;
  style-src   'self' 'unsafe-inline' https://accounts.google.com/gsi/style;
  font-src    'self' data:;
  object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';
  ```
  Also `crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }` and `crossOriginEmbedderPolicy: false`. During test payments and Google sign-in, check the browser console and add any domain it reports as blocked.
- **CSRF:** SameSite=Lax cookie + `originCheck`: for `/api` requests other than GET/HEAD/OPTIONS, the `Origin` header (or `Referer` when Origin is absent) must match `APP_URL`, else 403 `BAD_ORIGIN`. `/api/webhooks/*` is exempt (verified by signature).
- **Rate limits** (express-rate-limit, in-memory store, keyed by IP unless noted; exceeded → 429 `RATE_LIMITED`):

  | Route(s) | Limit |
  |---|---|
  | signup, complete-signup, login, google, reset-password | 10 per 15 min |
  | resend-verification, forgot-password | 5 per hour per IP **and** 3 per hour per email |
  | `POST /api/cart/quote` | 60 per minute |
  | `POST /api/orders` | 20 per hour per user |
  | `POST /api/contact` | 5 per hour |
  | everything under `/api` (safety net) | 300 per minute |

- Body limits: `express.json({ limit: '100kb' })`; webhook raw body 1 MB.
- User-provided text is never rendered as HTML. The only raw HTML the server writes is the meta/JSON-LD injection (§16), which escapes attribute values and replaces `<` with `\u003c` in JSON-LD.
- Uploads go from the browser straight to Cloudinary using a server signature (§13.3); the server only accepts image URLs from our Cloudinary cloud.
- Atlas: a least-privilege database user (readWrite on one database); production network access limited to Render's outbound IPs.
- Secrets live only in environment variables. The only client-side value is `VITE_GOOGLE_CLIENT_ID` (public by design).

---

## 8. Catalog & storefront behaviour

### 8.1 Product list — `GET /api/products`
Query (all optional):
- `category` (slug), `color` (comma-separated, case-insensitive), `minPrice` / `maxPrice` (whole rupees), `inStock=1`, `q` (2–60 characters, uses the text index), `sort` = `featured` (default) | `newest` | `price_asc` | `price_desc` | `bestselling`, `page`, `limit` (default 24, max 48).
- Only `isActive` products in active categories.
- Price filters apply to `priceMin`. `inStock=1` → `variants: { $elemMatch: { isActive: true, stock: { $gt: 0 } } }`.
- `featured` = `isFeatured desc, sortOrder asc, createdAt desc`; `bestselling` = `soldCount desc`. With `q` and no explicit sort, sort by text score.

Response: `{ items: [ProductCard], page, limit, total, totalPages, facets: { colors: [{ value, swatch }] } }`. `facets.colors` = the distinct Color values among products matching the other filters (aggregation: unwind the Color option's values, group by lowercased value, keep the first swatch).

**ProductCard DTO:** `{ id, slug, name, category: { name, slug }, image: { url, alt }, hoverImage, priceMin, priceMax, mrpAtMin, discountPercent, swatches: [{ value, swatch }] (max 6), inStock, quickAddVariantId }`. `quickAddVariantId` is set only when the product has exactly one active variant, so the card can add it to the cart directly.

### 8.2 Product detail — `GET /api/products/:slug`
Returns the full product with **active variants only**: `variants: [{ id, sku, optionValues, price, mrp, inStock, stockLeft, weightGrams, burnTimeHours, dimensions }]`, plus `related` (4 ProductCards from the same category). `stockLeft` is a number only when `stock ≤ lowStockThreshold`, otherwise `null`. Unpublished product → 404 (admins may pass `?preview=1`).

### 8.3 Product page
- Breadcrumbs: Home / Category / Product.
- Gallery: main image + thumbnails. When a selected option value has tagged images, show those first. Tap to open a simple lightbox.
- Price block: the selected variant's price; if `mrp > price`, the MRP struck through and "−X%". Always show "MRP ₹… (incl. of all taxes)".
- Option pickers: the Color option renders swatch circles (with `aria-label` and the value name shown); other options render as pill buttons. A value that cannot lead to an active, in-stock variant (given the other selections) is shown disabled with a strike-through. Initial selection: `?variant=<id>` if present, else the first in-stock active variant. Changing the selection updates `?variant=` with `history.replaceState`.
- Quantity stepper: 1 to min(10, stock). "Only N left" when `stockLeft` is set. Sold-out variant → disabled "Sold out" button.
- "Add to cart" (opens the cart drawer) and "Buy now" (adds, then goes to `/checkout`).
- Delivery line from settings, e.g. "Free shipping above ₹999 · Ships in 1–2 business days".
- Highlights as bullets.
- Accordion: Description · Details (wax, wick, scent, burn time, dimensions, net weight, country of origin) · Candle care · Shipping & returns (summary + link).
- **Product information** block (legal declarations): generic name, net quantity (selected variant's `weightGrams` in g), MRP incl. of all taxes, country of origin, manufacturer/packer name and address (Settings `store.legalName` or `store.name`, plus `store.address`), consumer care email and phone (Settings).
- Related products row.
- Skeleton loaders while data loads.

### 8.4 Listing pages
- `/shop` (all), `/shop/:categorySlug`, `/search?q=`. Filters live in the URL query string (shareable; back button works).
- Filters: category, colour swatches (from facets), price chips (Under ₹500 · ₹500–1,000 · ₹1,000–2,000 · ₹2,000+), "In stock only". Sort dropdown.
- Grid: 2 columns on mobile, 3–4 on desktop. A "Load more" button (TanStack `useInfiniteQuery`).
- Card: image (second image on hover, desktop), name, price ("From ₹X" when `priceMin < priceMax`), struck MRP and "−X%" badge when discounted, swatches, "Sold out" badge, quick-add button when `quickAddVariantId` is set.

---

## 9. Cart, pricing & coupons

### 9.1 Cart (client)
- Zustand store persisted to localStorage (`mb-cart`): `{ items: [{ productId, variantId, qty }], couponCode: string or null }`. Max 20 lines; qty 1–10 per line; the same variant merges into one line.
- Any page opened with `?coupon=CODE` saves the code into the store (for Instagram/WhatsApp campaigns).
- The cart drawer and `/cart` page call `POST /api/cart/quote` (TanStack Query; the key includes items and coupon) and show **only** the server's numbers.
- After each quote, sync the store: lines flagged `UNAVAILABLE` or `OUT_OF_STOCK` are removed with a toast; `QTY_REDUCED` lines take the server's qty.

### 9.2 `POST /api/cart/quote { items, couponCode? }`
Uses the session user when logged in (for per-user coupon rules). Response:
```
{
  lines: [{ productId, variantId, slug, name, variantLabel, image, unitPrice, unitMrp, qty, maxQty,
            lineSubtotal, lineDiscount, lineTotal,
            issue: null | 'UNAVAILABLE' | 'OUT_OF_STOCK' | 'QTY_REDUCED' }],
  subtotal, discount, shippingFee, total,
  coupon: null
        | { code, description, applied: true }
        | { code, applied: false, error: { code, message } },
  freeShippingRemaining,      // paise still needed for free shipping (0 when reached)
  storeOpen, canCheckout
}
```

### 9.3 `priceCart({ items, couponCode, user })` — `server/src/services/pricing.js`
The **only** place totals are calculated. Used by the quote endpoint and by order creation.
1. Normalise items: merge by `variantId`, clamp qty to 1–10, keep at most 20 lines.
2. Load the products (`isActive`, category active) with their variants (lean).
3. Build lines. Missing or inactive product/variant → `UNAVAILABLE`; stock 0 → `OUT_OF_STOCK`; qty > stock → `QTY_REDUCED` (qty = stock). Lines with `UNAVAILABLE` or `OUT_OF_STOCK` are excluded from totals.
4. `subtotal` = Σ `lineSubtotal`.
5. Coupon (if a code is given; uppercase it). Checks in this order:
   - not found or `isActive: false` → `COUPON_INVALID` ("This code isn't valid")
   - before `startsAt` → `COUPON_NOT_STARTED`; after `endsAt` → `COUPON_EXPIRED`
   - `usedCount ≥ usageLimit` → `COUPON_USED_UP`
   - `subtotal < minSubtotal` → `COUPON_MIN_SUBTOTAL` ("Add ₹X more to use this code")
   - with a user: the user's orders with this code in `paid`, `shipped`, `delivered` or `refunded` ≥ `perUserLimit` → `COUPON_ALREADY_USED`; `firstOrderOnly` and the user has any order in those statuses → `COUPON_FIRST_ORDER_ONLY`
   - without a user these two checks are skipped; they run again at order creation.
6. Discount: `percent` → `floor(subtotal × value / 100)`, capped by `maxDiscount`; `flat` → `min(value, subtotal)`; `free_shipping` → 0. Then cap so `subtotal − discount ≥ 100` (₹1 minimum charge).
7. Allocate the discount across lines in proportion to `lineSubtotal` (floor each share; the remainder goes to the line with the largest subtotal). Σ `lineDiscount` must equal `discount`.
8. Shipping: 0 when there are no lines, when a `free_shipping` coupon applies, or when `subtotal − discount ≥ settings.shipping.freeAbove`; otherwise `settings.shipping.flatFee`.
9. `total = subtotal − discount + shippingFee`.

### 9.4 Coupon usage counting
- `usedCount` goes up by 1 inside the payment transaction (§10.4), together with the stock deduction. If a race pushes it past `usageLimit`, honour the order anyway — the customer has already paid.
- Cancelling an order before shipping releases the use (`usedCount − 1`, never below 0) — only when `stockDeducted` is true. Refunds after delivery do not release it.

---

## 10. Checkout & payments (Razorpay)

### 10.1 Checkout page — `/checkout` (login required)
1. Not logged in → `/login?next=/checkout` (the cart stays in localStorage).
2. **Address:** choose a saved address or add a new one (saved to the account).
3. **Review:** lines, coupon field (apply/remove), optional gift note (≤ 200 characters), subtotal, discount, shipping, total ("incl. of all taxes").
4. **Pay ₹X** button, disabled while working. A `checkoutKey` (UUID) is generated for the current cart + address + coupon + gift note and reused on retries; any change creates a new key.
5. If `storeOpen` is false, show the closed message instead of the Pay button.

### 10.2 `POST /api/orders { items, couponCode?, addressId, giftNote?, checkoutKey }`
1. `requireAuth`, rate limit, Zod validation.
2. An order with the same `(user, checkoutKey)` exists: if `pending_payment`, return its payment payload again; otherwise 409 `ORDER_ALREADY_PLACED`.
3. `storeOpen` false → 409 `STORE_CLOSED`. The address must belong to the user → otherwise 404 `NOT_FOUND`.
4. Run `priceCart` with the user. Any line issue or coupon error → 409 `CART_CHANGED` with the fresh quote in `details` (the client shows what changed). No lines → 400 `CART_EMPTY`.
5. Create the Order: `pending_payment`, all snapshots (items with `hsnCode`/`gstRate`/`weightGrams`, address, coupon, customer), `statusHistory: [{ status: 'pending_payment', by: null }]`.
6. `razorpay.orders.create({ amount: total, currency: 'INR', receipt: orderNumber, notes: { orderId } })` with a 15-second timeout. On failure: mark the order `cancelled` with the note "payment could not start" and return 502 `PAYMENT_PROVIDER_ERROR`.
7. Save `payment.razorpayOrderId` and respond:
   ```
   { orderId, orderNumber,
     razorpay: { keyId, orderId, amount, currency: 'INR', name: 'Madhu-Bee',
                 description: 'Order MB-100001', image: APP_URL + '/logo.png',
                 prefill: { name, email, contact } } }
   ```

### 10.3 Client payment handling
- Load `https://checkout.razorpay.com/v1/checkout.js` once (dynamic script tag).
- `new Razorpay({ key, amount, currency, name, description, image, order_id, prefill, theme: { color: <brand colour> }, handler, modal: { ondismiss } }).open()`.
- `rzp.on('payment.failed', …)` → toast with the reason (Checkout lets the customer retry).
- `ondismiss` → toast "Payment cancelled — your cart is saved."
- `handler(response)` → `POST /api/orders/:id/verify-payment` → on success clear the cart and go to `/order/:id/success`.
- If the verify call fails (network etc.), still go to the success page in "Confirming your payment…" mode: poll `GET /api/orders/:id` every 3 s for up to 60 s. Still pending after that → "We're confirming your payment. You'll get an email shortly — see My orders."
- Never clear the cart or show success based on the Razorpay popup alone; the server decides.

### 10.4 Verification, webhook and `markOrderPaid`
**Verify** — `POST /api/orders/:id/verify-payment { razorpay_order_id, razorpay_payment_id, razorpay_signature }`
1. Owner only. If the order is no longer `pending_payment` → 200 `{ status }` (idempotent).
2. `razorpay_order_id` must equal `order.payment.razorpayOrderId` → else 400 `PAYMENT_MISMATCH`.
3. `expected = HMAC_SHA256(razorpay_order_id + '|' + razorpay_payment_id, RAZORPAY_KEY_SECRET)` as hex; compare with `crypto.timingSafeEqual` (check equal lengths first) → else 400 `SIGNATURE_INVALID`.
4. `markOrderPaid(orderId, { paymentId, amount: order.pricing.total })` → 200 `{ status: 'paid', orderNumber }`.

**Webhook** — `POST /api/webhooks/razorpay`
- Registered with `express.raw({ type: 'application/json', limit: '1mb' })` **before** `express.json()` and before the session and origin middleware. (If JSON is parsed first, the signature check fails every time.)
- Verify the `x-razorpay-signature` header = `HMAC_SHA256(rawBody, RAZORPAY_WEBHOOK_SECRET)` (timing-safe) → else 400.
- Events (subscribe to exactly these in the Razorpay dashboard):
  - `payment.captured` → find the order by `payment.razorpayOrderId = entity.order_id`.
    - Not found → log, 200.
    - `order.payment.razorpayPaymentId === entity.id` → already handled; fill `payment.method` if empty; 200.
    - Order is `pending_payment`: `entity.amount !== pricing.total` → set `needsAttention: 'amount_mismatch'`, email the admin, don't mark paid. Otherwise `markOrderPaid(orderId, { paymentId: entity.id, method: entity.method, amount: entity.amount })`.
    - Order is in any other status with a different payment id → set `needsAttention: 'duplicate_payment'` and email the admin (the admin refunds that extra payment from the Razorpay dashboard).
  - `payment.failed` → log only.
  - `refund.processed` / `refund.failed` → update `refund.status` (and `processedAt`) on the order with that `razorpayRefundId`.
- Respond 200 quickly. Duplicate deliveries are harmless because every step is idempotent.

**`markOrderPaid(orderId, payment)`** — `server/src/services/orderService.js`
```
transaction (session.withTransaction; reset local variables at the top — the callback can be retried):
  order = Order.findOneAndUpdate(
    { _id: orderId, status: 'pending_payment' },
    { $set: { status: 'paid', stockDeducted: true,
              'payment.razorpayPaymentId', 'payment.method', 'payment.amountPaid', 'payment.paidAt': now },
      $push: { statusHistory: { status: 'paid', at: now, by: null } } },
    { new: true, session })
  if no order → someone already processed it → return { transitioned: false }
  for each item:
    r = Product.updateOne(
      { _id: item.product, variants: { $elemMatch: { _id: item.variantId, stock: { $gte: item.qty } } } },
      { $inc: { 'variants.$.stock': -item.qty, soldCount: item.qty } },
      { session })
    if r.modifiedCount !== 1 → throw StockConflict
  if order.coupon → Coupon.updateOne({ code: order.coupon.code }, { $inc: { usedCount: 1 } }, { session })

on StockConflict (the transaction rolled back everything):
  Order.updateOne({ _id: orderId, status: 'pending_payment' },
    { status: 'paid', stockDeducted: false, needsAttention: 'stock_conflict', payment fields, history entry })
  → email the admin

after a successful transition only:
  send "Order confirmed" to the customer and "New order" to the admin (errors are logged, never thrown)
```
`$elemMatch` is required: `{ 'variants._id': id, 'variants.stock': { $gte: n } }` could match two different array elements.

### 10.5 Other payment rules
- Unpaid `pending_payment` orders are hidden from the customer's order list, from admin default views and from stats. No cleanup job is needed, and a late payment still marks them paid.
- Razorpay dashboard: **automatic capture ON**. Webhooks are configured separately for test and live mode (each has its own secret).
- Webhooks can't reach localhost. Test them on the Render deploy with test keys, or through a tunnel.

---

## 11. GST, invoices & credit notes

Applies only while `settings.gst.enabled` is true and a valid GSTIN and legal name are saved. Prices are **GST-inclusive** ("MRP incl. of all taxes"): tax is worked out of the price, never added at checkout.

- Candles: HSN `3406`, GST **5%**. Product-level `hsnCode`/`gstRate` handle exceptions. The owner confirms rates with their CA.
- **The invoice is created when an order is marked shipped** (when goods leave). Orders cancelled before shipping never get one.
- **Invoice number:** `MB/<FY>/<5-digit sequence>`, e.g. `MB/26-27/00001` — 14 characters (the rules allow at most 16: letters, digits, `-` and `/`; consecutive and unique within a financial year). FY = 1 April – 31 March, computed in IST. Counter key `invoice-<FY>`.
- **Credit note** (refund after shipping): `CN/<FY>/<5-digit sequence>` from counter `creditnote-<FY>`; it references the invoice number and date.
- **Place of supply** = the shipping address state. Seller state = first two digits of the GSTIN. Same state → CGST + SGST (half each); different state → IGST.
- **Per line (integer paise):** `taxable = round(lineTotal × 100 / (100 + rate))`, `tax = lineTotal − taxable`. Same state: `cgst = round(tax / 2)`, `sgst = tax − cgst`. Different state: `igst = tax`. Totals are sums of the lines, so they always add up to the order total.
- **Shipping fee** (when charged) is its own line, taxed at the goods' rate (5%) with the default HSN — confirm with the CA.
- Store a snapshot on the order: `invoice = { number, date, supplier: { legalName, gstin, address }, recipient: { name, address, state, stateCode }, placeOfSupply: { state, stateCode }, isInterState, lines: [{ description, hsn, qty, unitPrice, discount, taxable, rate, cgst, sgst, igst, total }], totals: { taxable, cgst, sgst, igst, total }, amountInWords }`.
- **PDF** (pdfkit, A4, the bundled font for ₹), generated on demand from the snapshot: `GET /api/orders/:id/invoice.pdf` and `GET /api/orders/:id/credit-note.pdf` (owner or admin; `Cache-Control: private`). Contents:
  - heading **"Tax Invoice"** (or **"Credit Note"**);
  - seller legal name, address and GSTIN; document number and date; order number;
  - bill-to/ship-to name, address, state and state code; place of supply (state name and code);
  - item table: description (with variant), HSN, qty, unit price, discount, taxable value, tax rate, CGST/SGST or IGST, total;
  - totals and amount in words in the Indian system (e.g. "Rupees One Thousand Two Hundred Ninety-Nine Only");
  - "Tax payable on reverse charge: No";
  - signature image (if uploaded) and "Authorised Signatory"; footer with store contact details.
- The invoice PDF is attached to the "shipped" email; the credit note to the refund email.
- With GST off: no invoices; the customer's order page offers a print-friendly order summary instead.
- Before launch, the owner's CA should review one generated invoice.

---

## 12. Orders & fulfilment

### 12.1 Status transitions

| From | To | Who | Side effects |
|---|---|---|---|
| pending_payment | paid | system (verify or webhook) | stock − qty, soldCount + qty, coupon + 1, emails |
| paid | shipped | admin | courier and tracking saved; invoice (if GST on); "shipped" email (with invoice PDF) |
| shipped | delivered | admin | `deliveredAt` set |
| paid | cancelled | admin | full Razorpay refund; if `stockDeducted`: restock and release the coupon use; email |
| shipped or delivered | refunded | admin | full Razorpay refund; credit note (if an invoice exists); email; no automatic restock |

Any other transition → 409 `INVALID_TRANSITION`. Every change appends to `statusHistory` with `by` = admin id and an optional note.

- **Ship** requires `courier` (Delhivery · Blue Dart · DTDC · India Post · Ekart · Xpressbees · Shiprocket · Other) and `trackingNumber`; `trackingUrl` is optional. Blocked while `needsAttention` is set.
- **Cancel / refund:** first call `razorpay.payments.refund(paymentId, { amount: payment.amountPaid, speed: 'normal', notes: { orderNumber, reason } })`. If Razorpay fails, change nothing and show the error. On success, in one transaction: status, `refund` details, restock and coupon release (cancel only, and only if `stockDeducted`), history entry.
- **needsAttention** shows as a banner on the order and on the dashboard. The admin can cancel (with refund) or "Mark resolved" (clears the flag — e.g. after finding stock, with any stock correction done manually in the product editor).
- **Packing slip:** `/admin/orders/:id/packing-slip`, a print-styled page: store name, order number, ship-to address, items with SKU and qty, gift note; no prices.

### 12.2 Customer order views
- `GET /api/orders` → the user's orders except `pending_payment`, newest first.
- `GET /api/orders/:id` → owner only (includes pending orders, for success-page polling).
- DTO: `{ id, orderNumber, createdAt, status, items, pricing, coupon: { code }, giftNote, shippingAddress, shipment, refund: { amount, status }, hasInvoice, hasCreditNote, timeline: [{ status, at }] }`.
- The order page shows a status timeline, the tracking link, invoice/credit-note download buttons, and "Need help? Contact us" (contact form with the order number pre-filled).

---

## 13. Admin dashboard (`/admin`, role `admin`)

Lazy-loaded route bundle; `noindex`. Every `/api/admin/*` route uses `requireAdmin`. Sidebar: Overview · Orders · Products · Categories · Coupons · Customers · Admins · Settings.

### 13.1 Overview — `GET /api/admin/stats?range=today|7d|30d|90d`
- KPIs: revenue (Σ `pricing.total` of orders in `paid`, `shipped` or `delivered`, by `payment.paidAt`), orders, average order value, new customers, refunds (count and amount).
- Daily revenue and orders chart (missing days filled with 0), grouped with `$dateToString: { format: '%Y-%m-%d', date: '$payment.paidAt', timezone: 'Asia/Kolkata' }` — without the timezone, orders placed between midnight and 5:30 am IST land on the previous day.
- Lists: **To ship** (paid orders, oldest first) · **Needs attention** · **Low stock** variants (`stock ≤ lowStockThreshold`, active products and variants) · **Top products** (units in range) · **Top coupons** (uses and discount in range) · **Recent orders**.

### 13.2 Orders
- Tabs: To ship (`paid`) · Shipped · Delivered · Cancelled & refunded · Needs attention · Unpaid. Search by order number or email; date range; 20 per page.
- Detail: customer and address (copy button), items with SKU and variant, gift note, pricing with coupon, payment (method, Razorpay payment id), timeline, action buttons per §12 with confirmation dialogs, packing slip, invoice/credit-note downloads.

### 13.3 Products
- List: search (name or SKU); filters (category, published/draft, low/out of stock); columns (image, name, category, price range, total stock, status, featured). Actions: edit, duplicate (copied as a draft with a new slug and SKUs suffixed `-COPY`), publish/unpublish, delete (only if no order references it).
- Editor sections:
  1. **Basics:** name, slug (auto, editable), category, generic name, short description, description, highlights.
  2. **Media:** upload (multiple), reorder, alt text (required), tag an image to an option value.
  3. **Options & variants:** up to 3 options (name + values; Color values get a swatch colour picker). "Generate variants" adds missing combinations and keeps existing ones. Variant table: label, SKU (suggested from slug + values, editable), price (₹), MRP (₹), stock, weight (g), burn time, dimensions, active. "Apply to all" for price, MRP, weight and stock.
  4. **Details:** wax type, wick, scent, burn time, dimensions, care, country of origin, HSN, GST rate.
  5. **SEO:** title and description (show the fallbacks that will be used when empty).
  6. **Visibility:** published, featured, sort order; "View on site" link.
- Server validation mirrors §5.3. An SKU clash → 409 `SKU_TAKEN` shown on the field.
- **Uploads:** `GET /api/admin/uploads/signature` → `{ timestamp, signature, apiKey, cloudName, folder: 'madhu-bee/products' }`, where `signature = cloudinary.utils.api_sign_request({ timestamp, folder }, CLOUDINARY_API_SECRET)`. The browser posts the file to `https://api.cloudinary.com/v1_1/<cloud>/image/upload`. The client checks type (jpg, png, webp, avif) and size (≤ 8 MB). Removing an image or deleting a product also deletes the Cloudinary asset (best effort). UI hint: square photos, at least 1600 × 1600 px.

### 13.4 Categories
List with sort order; create/edit (name, slug, description, image); activate/deactivate; delete only when no product uses it (409 `CATEGORY_NOT_EMPTY`).

### 13.5 Coupons
List (code, type and value, used/limit, validity, status); create/edit with all §5.4 fields and a plain-language preview ("10% off, max ₹200, on orders above ₹499, first order only"); activate/deactivate; delete only if never used (otherwise deactivate); link to the orders that used it.

### 13.6 Customers
List (name, email, joined, orders, total spent, status) with search by name, email or phone; detail with addresses and orders. Block/unblock — blocking signs the customer out everywhere. Admins can't block themselves or other admins.

### 13.7 Admins
List admins; add an admin by email (must be an existing, verified user); remove an admin (back to customer). You can't demote yourself (409 `CANNOT_MODIFY_SELF`) or the last admin (409 `LAST_ADMIN`).

### 13.8 Settings
Forms for every §5.6 group: store info and address, grievance officer, shipping (flat fee, free-above amount, texts), GST (switch, GSTIN with format validation, legal name, default rate, default HSN, signature image), storefront (announcement, store open + closed message), low-stock threshold, social links. Turning GST on requires a valid GSTIN and legal name (400 `GST_INCOMPLETE`).

---

## 14. Emails

- `services/email/send.js` with two transports chosen by `EMAIL_TRANSPORT`: `resend` (production) and `console` (development — prints the subject, text and links).
- From `EMAIL_FROM` (e.g. `Madhu-Bee <orders@yourdomain>`), reply-to the store email. HTML (inline CSS, 600 px wide, logo, footer with address and links) plus a plain-text version.
- Send failures are logged with the order number and never break the order flow. Exception: sign-up and reset emails return 502 `EMAIL_SEND_FAILED` so the user can retry.

| Email | Trigger | Contents |
|---|---|---|
| Confirm your email | sign-up / resend | link to finish sign-up (24 h) |
| Reset your password | forgot password | link (1 h) |
| Order confirmed — MB-100001 | order paid | items, totals, address, "we'll email tracking" |
| Your order has shipped | marked shipped | courier, tracking number and link; invoice PDF if GST on |
| Order cancelled & refunded | admin cancel | refund amount; refunds usually reach the account in 5–7 business days |
| Refund processed | admin refund | amount; credit note PDF if any |
| [Admin] New order | order paid | number, total, items, link to the admin page |
| [Admin] Needs attention | stock conflict, amount mismatch, duplicate payment | details and link |
| [Admin] Contact message | contact form | name, email, phone, order number, message (reply-to the customer) |

All "[Admin]" emails, including contact messages, go to `ADMIN_ALERT_EMAIL`.

Resend's free plan allows 100 emails a day. Each order sends about 3 emails, so upgrade before daily orders get close to that limit.

---

## 15. Storefront pages

| Route | Page | Notes |
|---|---|---|
| `/` | Home | hero, featured candles, shop by category, why beeswax, our story teaser, bestsellers, candle-care teaser |
| `/shop`, `/shop/:categorySlug` | Listing | §8.4 |
| `/search?q=` | Search results | same listing component |
| `/products/:slug` | Product | §8.3 |
| `/cart` | Cart | also a slide-in drawer from the header |
| `/checkout` | Checkout | login required |
| `/order/:id/success` | Order success | login required; polling mode §10.3 |
| `/account` | Profile, change password, delete account | login required |
| `/account/orders`, `/account/orders/:id` | Orders | login required |
| `/account/addresses` | Addresses | login required |
| `/login`, `/signup`, `/complete-signup`, `/forgot-password`, `/reset-password` | Auth | `/login` supports `?next=` |
| `/about`, `/candle-care`, `/faq`, `/contact` | Content | contact form + store details + grievance officer |
| `/shipping-policy`, `/refund-policy`, `/privacy-policy`, `/terms` | Policies | placeholder copy marked `[EDIT]` |
| `*` | 404 | |

- **Header:** announcement bar (from settings) · logo · nav (Shop, categories, Our story, Candle care) · search · account menu (My orders, Addresses, Admin if admin, Log out) · cart icon with count. Mobile: menu drawer.
- **Footer:** brand line, shop and help links, policies, contact details, social links, "Secure payments by Razorpay", ©.
- **WhatsApp button:** if `social.whatsapp` is set, a small floating chat button linking to `https://wa.me/91<number>`.
- **Content pages** are React pages with placeholder copy marked `[EDIT]`. Avoid health or medical claims about beeswax.
- **Policy placeholders** (the owner must review and complete them):
  - Shipping: India only, fee and free-shipping threshold, dispatch and delivery times, tracking.
  - Refund & cancellation: cancellation before shipping = full refund; damaged or defective items reported within 48 h with photos → replacement or refund; used candles can't be returned; refund timelines.
  - Privacy: data collected (name, email, phone, addresses, orders); payments handled by Razorpay (card details are never stored by us); Google sign-in; one essential session cookie and no tracking; sharing with courier, payment and email providers; retention; grievance officer; how to request access, correction or deletion.
  - Terms of service.
- **Contact form:** name, email, phone (optional), order number (optional), message (≤ 2000 characters), and a hidden honeypot field `website` (if filled, pretend success and send nothing).

---

## 16. SEO

- Each page sets `<title>` and `<meta name="description">` with React 19 metadata tags.
- **Server-side meta injection** (production HTML handler): `client/index.html` contains `<!--app-head-->` in `<head>`. For `/products/:slug` and `/shop/:categorySlug` the server looks up the record and injects title, description, canonical URL, `og:title`, `og:description`, `og:image` (Cloudinary 1200 × 630 transform), `og:type` and `twitter:card=summary_large_image`. Product pages also get JSON-LD `Product`: name, images, description, brand "Madhu-Bee", sku, and `offers` (`Offer`, or `AggregateOffer` when prices differ) with `priceCurrency: 'INR'`, price(s) in rupees and availability. Other routes get default tags.
- Unknown product or category slug → serve the HTML with status **404**.
- Read `index.html` once at startup; HTML responses use `Cache-Control: no-cache`.
- `GET /sitemap.xml`: home, shop, active categories, active products (with `lastmod`), content pages. `GET /robots.txt`: disallow `/admin`, `/account`, `/checkout`, `/cart`, `/api`; link to the sitemap.

---

## 17. Look & feel

- Mood: warm, natural, premium, handmade. Honey tones with a touch of Himalayan forest green; a subtle honeycomb (hexagon) pattern as light decoration.
- Theme tokens (CSS variables used by Tailwind):
  - `--honey` #C98A1B (accent) · `--honey-soft` #F3DDB0
  - `--cream` #FBF7EF (page background) · `--wax` #F2E8D5 (sections, cards)
  - `--forest` #2F4A3A (primary buttons, links) · `--ink` #2A2420 (text) · `--muted` #74685D
- Contrast must meet WCAG AA: white text only on `--forest` or `--ink`; text on honey backgrounds uses `--ink`.
- Type: Fraunces for headings, Inter for body (via `@fontsource`).
- 12 px rounded corners, soft shadows, generous whitespace. Mobile-first — most shoppers will be on phones.
- Images: a `cldUrl(url, { w, h })` helper inserts `f_auto,q_auto,c_fill,w_…,h_…` after `/upload/`; `srcset` for 1× and 2×; `loading="lazy"` except the first visible image; `fetchpriority="high"` on the hero and the main product image.
- Accessibility: semantic HTML, labelled inputs, visible focus states, keyboard-usable pickers and drawers, alt text required on product images.

---

## 18. Reliability & scale

- **Stateless server.** Sessions live in Atlas; nothing important lives in memory. More traffic → a bigger Render instance, then more instances; Atlas Flex → a dedicated M10. No code changes — except that with 2+ instances the rate-limit counters should move to a shared store (e.g. MongoDB), or be accepted as per-instance limits.
- **Correct under concurrency:** conditional atomic updates for stock (`$elemMatch` + `$inc`); one transaction for payment side effects; idempotent payment handling (verify + webhook); unique indexes (email, slug, SKU, order number, Razorpay order id, invoice number, checkoutKey); counters via `$inc`.
- **Fast reads:** lean queries with projections; the §5 indexes; capped page sizes; small DTOs; settings cached in memory for 30 s; TanStack Query `staleTime` 60 s for catalog data and 5 min for settings; hashed build assets served with `Cache-Control: max-age=31536000, immutable` (HTML `no-cache`); Cloudinary image transforms; admin code split from the storefront.
- **Timeouts:** Razorpay calls wrapped with a 15 s timeout; HTTP server `requestTimeout` 30 s; Mongo `serverSelectionTimeoutMS` 10 s.
- **Graceful shutdown:** on SIGTERM/SIGINT stop accepting connections, let in-flight requests finish (max 10 s), close Mongo, exit. Render sends SIGTERM on every deploy.
- **Crash safety:** `unhandledRejection` / `uncaughtException` → log as fatal → `process.exit(1)` (Render restarts the process).
- **Health:** `GET /api/health` → `{ ok, db }` (Mongo ping with a 2 s timeout); used as Render's health check.
- **Observability:** pino JSON logs with request ids; optional Sentry (`SENTRY_DSN`, `VITE_SENTRY_DSN`) for server and client errors; an external uptime monitor on `/api/health`.
- **Abuse limits:** rate limits (§7), body size limits, max 20 cart lines and 10 per line, max 5 addresses, page-size caps, contact-form honeypot.
- **Data safety:** production runs on Atlas Flex (daily snapshots). Before launch, restore one snapshot to a scratch cluster to prove backups work.
- **Load test before launch:** a k6 (or autocannon) script in `loadtest/` with 50 virtual users for 2 minutes across `GET /api/products`, `GET /api/products/:slug` and `POST /api/cart/quote`. Target on the Starter instance: p95 under 300 ms and no errors. Fix slow queries (usually a missing index) before going live.

---

## 19. Environment variables

One `.env` at the repo root (Vite reads it through `envDir: '..'`; only `VITE_`-prefixed values reach the browser). `.env.example`:
```
# Server
NODE_ENV=development
PORT=4000
APP_URL=http://localhost:5173              # production: https://yourdomain
MONGODB_URI=mongodb+srv://USER:PASS@cluster.xxxxx.mongodb.net/madhubee_dev?retryWrites=true&w=majority
MONGODB_URI_TEST=mongodb+srv://USER:PASS@cluster.xxxxx.mongodb.net/madhubee_test?retryWrites=true&w=majority
SESSION_SECRET=                            # 64+ random characters
GOOGLE_CLIENT_ID=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
EMAIL_TRANSPORT=console                    # console | resend
RESEND_API_KEY=
EMAIL_FROM="Madhu-Bee <orders@yourdomain>"
ADMIN_ALERT_EMAIL=
LOG_LEVEL=info
SENTRY_DSN=                                # optional

# Client (sent to the browser — public values only)
VITE_GOOGLE_CLIENT_ID=                     # same value as GOOGLE_CLIENT_ID
VITE_SENTRY_DSN=                           # optional
```
`config/env.js` validates these with Zod at startup. In production everything except the optional values is required, and `RESEND_API_KEY` is required whenever `EMAIL_TRANSPORT=resend`. Missing or invalid values → print which ones and exit.

---

## 20. Scripts

Root `package.json`:
```json
{
  "private": true,
  "workspaces": ["client", "server"],
  "engines": { "node": ">=26" },
  "scripts": {
    "dev": "concurrently -n server,client \"npm run dev -w server\" \"npm run dev -w client\"",
    "build": "npm run build -w client",
    "start": "npm run start -w server",
    "test": "npm run test -w server",
    "lint": "eslint .",
    "seed": "npm run seed -w server",
    "make-admin": "npm run make-admin -w server --"
  }
}
```
- Server: `dev` = `node --watch --env-file-if-exists=../.env src/server.js` · `start` = `node --env-file-if-exists=../.env src/server.js` · `test` = `vitest run` · `seed` / `make-admin` = `node --env-file-if-exists=../.env scripts/<name>.js`.
- Client: `dev` = `vite` · `build` = `vite build`.

**Seed** (development only; refuses to run when `NODE_ENV=production`): Settings with defaults; categories (Pillar candles, Jar candles, Tealights, Tapers, Gift sets); about 6 products with variants using placeholder images from `client/public/images/` — e.g. a pillar candle with Color (Natural, Ivory) × Size (Small, Medium, Large), tealights with Pack (6, 12, 24), tapers with Color and Pack (Pair, Set of 4); and coupon `WELCOME10` (10% off, max ₹200, first order only).

---

## 21. Deployment & third-party setup

1. **MongoDB Atlas**
   - Development: Free cluster on AWS Singapore; a DB user with readWrite on `madhubee_dev` and `madhubee_test`; network access for your IP.
   - Production: Flex cluster on AWS Singapore (separate project); a DB user with readWrite on `madhubee`; network access limited to Render's outbound IPs (Render dashboard → service → Connect → Outbound).
2. **Render:** Web Service from the GitHub repo · region **Singapore** · runtime Node · build command `npm ci --include=dev && npm run build` · start command `npm start` · instance **Starter** · health check path `/api/health` · all env vars · custom domain (TLS is automatic) · auto-deploy on push to `main`.
3. **Razorpay:** test keys for development; a test-mode webhook to `https://<render-url>/api/webhooks/razorpay` with events `payment.captured`, `payment.failed`, `refund.processed`, `refund.failed`; automatic capture on. To go live: complete KYC and submit the website details — the About, Contact, Pricing, Terms, Privacy, Refund and Shipping policy pages must be live first — then switch to live keys and add a live webhook (new secret).
4. **Google:** Google Cloud project → OAuth consent screen (External; app name Madhu-Bee; scopes openid, email, profile) → OAuth client ID (Web application) with authorised JavaScript origins `http://localhost:5173`, the Render URL and the live domain. **Publish** the app before launch — in Testing mode only listed test users can sign in.
5. **Cloudinary:** cloud name, API key and secret; folder `madhu-bee/`.
6. **Resend:** add and verify the sending domain (SPF and DKIM records; also add a DMARC record), create an API key, set `EMAIL_FROM` on that domain.
7. **Domain/DNS:** point the domain to Render; add the email DNS records for Resend.

---

## 22. Milestones (build in this order)

Each milestone ends with: the app runs (`npm run dev`), its tests pass, and a short summary.

**M1 — Foundation**
Workspaces; server skeleton (env validation, DB connection, pino, helmet, error handler, 404s, health, graceful shutdown); client skeleton (Vite, Tailwind, shadcn init, fonts, theme tokens, router, layout shell with header/footer placeholders, API client, TanStack Query); Settings model + `GET /api/settings/public`; README. Deploy to Render.
✅ `/api/health` returns OK on the Render URL and the shell renders.

**M2 — Auth & accounts**
User model; sessions; origin check; rate limits; sign-up (email first, then password), complete-signup, resend, login, logout, me, forgot/reset password; Google sign-in; account pages (profile, password, addresses, delete account); RequireAuth/RequireAdmin; make-admin script; admin layout placeholder.
✅ Tests: sign-up → complete-signup → logged in; login before completing sign-up → `SIGNUP_INCOMPLETE`; Google sign-in links to an existing email account; password reset signs out other sessions; a non-admin gets 403 on `/api/admin/*`.

**M3 — Catalog**
Category and Product models (with variants); admin category and product screens with Cloudinary upload and the variant editor; public product/category endpoints; Shop, Category, Search and Product pages; seed script.
✅ A product with Color × Size variants created in admin appears on the site with working filters, swatches, variant switching and the product information block.

**M4 — Cart & coupons**
Cart store, drawer and page; `priceCart` and the quote endpoint; Coupon model and admin screens; coupon UI and `?coupon=` links.
✅ Unit tests for `priceCart`: every coupon type, caps, minimum subtotal, discount allocation sums, free-shipping threshold, and unavailable/out-of-stock/reduced lines.

**M5 — Checkout & payments**
Order and Counter models; checkout page; order creation with `checkoutKey`; Razorpay Checkout; verify; webhook; `markOrderPaid`; confirmation and admin emails; success page with polling; My orders pages.
✅ A test-mode payment works end to end; closing the tab right after paying still marks the order paid (webhook). Tests: signature checks; verify + webhook together deduct stock once and count the coupon once; the stock-conflict path flags the order; tampered client prices are ignored.

**M6 — Fulfilment, GST & admin operations**
Admin orders (tabs, detail, ship, deliver, cancel, refund, needs-attention, packing slip); invoices and credit notes (numbering, tax split, PDF); customers; admins; settings screens.
✅ Tests: tax split (same state and other state; line sums equal totals); invoice numbering per financial year; cancelling restocks exactly once; last-admin guard.

**M7 — Dashboard**
Stats endpoint and the overview UI.
✅ Figures match seeded test orders; an order paid at 00:30 IST counts on the correct day.

**M8 — Content & SEO**
Home, About, Candle care, FAQ, Contact (form + email), policy pages with `[EDIT]` placeholders, meta injection, JSON-LD, sitemap, robots.txt, 404 handling.
✅ A product URL shows the right title and image in a link-preview checker; the sitemap lists products.

**M9 — Hardening & launch**
Final CSP check, load test, accessibility pass, Lighthouse (mobile) review of home and product pages, backup restore test, production setup (§21), launch checklist (§23).

---

## 23. Testing & launch checklist

- Vitest + Supertest against `MONGODB_URI_TEST`; drop collections before each test file; run files one at a time (`fileParallelism: false`) because the Atlas free tier is rate-limited.
- Mock `services/razorpay.js` (orders.create, payments.refund) and use the console email transport.
- Focus on money and access paths (listed per milestone). Don't chase coverage numbers.

**Launch checklist**
- [ ] Live test with a ₹1 product: order → pay → confirmation email → ship → invoice → refund → credit note.
- [ ] Live-mode webhook deliveries show 200 in the Razorpay dashboard.
- [ ] Google sign-in works on the live domain; email links point to the live domain.
- [ ] Emails land in the inbox (not spam) for Gmail and Outlook.
- [ ] All policy pages filled in (no `[EDIT]` left); grievance officer named.
- [ ] Product pages show the legal declarations; every image has alt text.
- [ ] GST settings and one sample invoice reviewed with the CA (if registered).
- [ ] Atlas Flex backups on; a restore was tested.
- [ ] Uptime monitor and error tracking receiving data.
- [ ] Load test passed on the production instance size.

---

## Appendix A — Indian states & union territories (GST state codes)

Use for address dropdowns and place of supply. Double-check once against the GST portal's state code list.

| Code | State / UT | Code | State / UT |
|---|---|---|---|
| 01 | Jammu and Kashmir | 20 | Jharkhand |
| 02 | Himachal Pradesh | 21 | Odisha |
| 03 | Punjab | 22 | Chhattisgarh |
| 04 | Chandigarh | 23 | Madhya Pradesh |
| 05 | Uttarakhand | 24 | Gujarat |
| 06 | Haryana | 26 | Dadra and Nagar Haveli and Daman and Diu |
| 07 | Delhi | 27 | Maharashtra |
| 08 | Rajasthan | 29 | Karnataka |
| 09 | Uttar Pradesh | 30 | Goa |
| 10 | Bihar | 31 | Lakshadweep |
| 11 | Sikkim | 32 | Kerala |
| 12 | Arunachal Pradesh | 33 | Tamil Nadu |
| 13 | Nagaland | 34 | Puducherry |
| 14 | Manipur | 35 | Andaman and Nicobar Islands |
| 15 | Mizoram | 36 | Telangana |
| 16 | Tripura | 37 | Andhra Pradesh |
| 17 | Meghalaya | 38 | Ladakh |
| 18 | Assam | | |
| 19 | West Bengal | | |

---

## Appendix B — API reference

Auth column: — = public · user = logged in · owner = the order's customer · admin = admin role.

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | — | health check |
| GET | `/api/settings/public` | — | store info, shipping, announcement, storeOpen, gstEnabled, social |
| GET | `/api/categories` | — | active categories |
| GET | `/api/products` | — | list / filter / search (§8.1) |
| GET | `/api/products/:slug` | — (admin preview) | product detail (§8.2) |
| POST | `/api/cart/quote` | optional | price a cart (§9.2) |
| POST | `/api/contact` | — | contact form |
| POST | `/api/auth/signup` | — | start sign-up (name, email) |
| POST | `/api/auth/complete-signup` | — | token + password → verified and logged in |
| POST | `/api/auth/resend-verification` | — | resend the sign-up link |
| POST | `/api/auth/login` | — | email + password |
| POST | `/api/auth/google` | — | Google ID token |
| POST | `/api/auth/logout` | user | log out |
| GET | `/api/auth/me` | — | current user or null |
| POST | `/api/auth/forgot-password` | — | email a reset link |
| POST | `/api/auth/reset-password` | — | token + new password |
| GET, PATCH | `/api/me` | user | profile |
| PATCH | `/api/me/password` | user | change password |
| POST | `/api/me/delete` | user | delete (anonymise) account |
| GET, POST | `/api/me/addresses` | user | list / add address |
| PATCH, DELETE | `/api/me/addresses/:id` | user | edit / remove address |
| POST | `/api/me/addresses/:id/default` | user | set default address |
| POST | `/api/orders` | user | create order + Razorpay order (§10.2) |
| POST | `/api/orders/:id/verify-payment` | owner | verify Razorpay signature (§10.4) |
| GET | `/api/orders` | user | my orders |
| GET | `/api/orders/:id` | owner | order detail |
| GET | `/api/orders/:id/invoice.pdf` | owner or admin | tax invoice PDF |
| GET | `/api/orders/:id/credit-note.pdf` | owner or admin | credit note PDF |
| POST | `/api/webhooks/razorpay` | signature | Razorpay events |
| GET | `/api/admin/stats?range=` | admin | dashboard figures |
| GET | `/api/admin/orders?status=&q=&from=&to=&page=` | admin | order list |
| GET | `/api/admin/orders/:id` | admin | order detail |
| POST | `/api/admin/orders/:id/ship` | admin | `{ courier, trackingNumber, trackingUrl? }` |
| POST | `/api/admin/orders/:id/deliver` | admin | mark delivered |
| POST | `/api/admin/orders/:id/cancel` | admin | `{ reason }` — refund + restock |
| POST | `/api/admin/orders/:id/refund` | admin | `{ reason }` — refund after shipping |
| POST | `/api/admin/orders/:id/resolve` | admin | clear `needsAttention` |
| GET, POST | `/api/admin/products` | admin | list / create |
| GET, PUT, DELETE | `/api/admin/products/:id` | admin | read / update / delete |
| POST | `/api/admin/products/:id/duplicate` | admin | copy as draft |
| PATCH | `/api/admin/products/:id/publish` | admin | `{ isActive }` |
| GET, POST | `/api/admin/categories` | admin | list / create |
| PUT, DELETE | `/api/admin/categories/:id` | admin | update / delete |
| GET | `/api/admin/uploads/signature` | admin | Cloudinary upload signature |
| GET, POST | `/api/admin/coupons` | admin | list / create |
| PUT, DELETE | `/api/admin/coupons/:id` | admin | update / delete |
| GET | `/api/admin/customers?q=&page=` | admin | customer list |
| GET | `/api/admin/customers/:id` | admin | customer detail |
| PATCH | `/api/admin/customers/:id/block` | admin | `{ isBlocked }` |
| GET, POST | `/api/admin/admins` | admin | list / add admin `{ email }` |
| DELETE | `/api/admin/admins/:id` | admin | remove admin |
| GET, PUT | `/api/admin/settings` | admin | all settings |
| GET | `/sitemap.xml` | — | sitemap |
| GET | `/robots.txt` | — | robots |

---

## Appendix C — Error codes

| Code | HTTP | When |
|---|---|---|
| `VALIDATION_ERROR` | 400 | Zod validation failed (`details` per field) |
| `INVALID_ID` | 400 | malformed ObjectId |
| `TOKEN_INVALID` | 400 | sign-up or reset link invalid/expired |
| `USE_GOOGLE` | 400 / 409 | account uses Google sign-in |
| `CART_EMPTY` | 400 | no purchasable lines |
| `PAYMENT_MISMATCH` | 400 | Razorpay order id doesn't match |
| `SIGNATURE_INVALID` | 400 | payment or webhook signature check failed |
| `GST_INCOMPLETE` | 400 | GST switched on without a valid GSTIN/legal name |
| `UNAUTHENTICATED` | 401 | not logged in |
| `INVALID_CREDENTIALS` | 401 | wrong email or password |
| `FORBIDDEN` | 403 | not an admin / not the owner |
| `BAD_ORIGIN` | 403 | origin check failed |
| `SIGNUP_INCOMPLETE` | 403 | email not confirmed yet |
| `ACCOUNT_BLOCKED` | 403 | account blocked |
| `NOT_FOUND` | 404 | resource missing |
| `EMAIL_TAKEN` | 409 | sign-up with an existing account's email |
| `DUPLICATE` | 409 | unique index violation |
| `SKU_TAKEN` | 409 | SKU already used |
| `CART_CHANGED` | 409 | prices, stock or coupon changed (fresh quote in `details`) |
| `STORE_CLOSED` | 409 | store paused in settings |
| `ORDER_ALREADY_PLACED` | 409 | checkoutKey already used for a placed order |
| `INVALID_TRANSITION` | 409 | order status change not allowed |
| `CATEGORY_NOT_EMPTY` | 409 | deleting a category that has products |
| `IN_USE` | 409 | deleting a product, variant or coupon referenced by orders |
| `LAST_ADMIN` | 409 | removing the last admin |
| `CANNOT_MODIFY_SELF` | 409 | admin demoting or blocking themselves |
| `RATE_LIMITED` | 429 | too many requests |
| `INTERNAL_ERROR` | 500 | unexpected error |
| `EMAIL_SEND_FAILED` | 502 | sign-up/reset email could not be sent |
| `PAYMENT_PROVIDER_ERROR` | 502 | Razorpay order could not be created |

Coupon errors (`COUPON_INVALID`, `COUPON_NOT_STARTED`, `COUPON_EXPIRED`, `COUPON_USED_UP`, `COUPON_MIN_SUBTOTAL`, `COUPON_ALREADY_USED`, `COUPON_FIRST_ORDER_ONLY`) are returned inside the quote's `coupon.error`; at order creation they surface as `CART_CHANGED`.
