# Progress

_Last updated: 28 Dec 2026_

## Milestones

| # | Milestone | Status |
|---|---|---|
| — | Project setup: CLAUDE.md, PROGRESS.md, git | Done |
| M1 | Foundation | Implemented. Atlas reachable on latest check. |
| M2 | Auth & accounts | Google sign-in confirmed locally. Live domain setup and testing pending. |
| M3 | Catalog | Implemented with seed artwork. Sharp processing tested. Live ImageKit uploads, CDN delivery and deletion verified. |
| M4 | Cart & coupons | Implemented and tested locally. |
| M5 | Checkout & payments | Implemented with mocked gateway tests. Razorpay test transaction pending. |
| M6 | Fulfilment, GST & admin operations | Implemented and tested locally. Live refunds and invoice review pending. |
| M7 | Dashboard | Implemented and tested locally. |
| M8 | Content & SEO | Implemented. Owner copy and external preview review pending. |
| M9 | Hardening & launch | Local checks passed. Production setup and live verification pending. |

## Customer support inbox

- New website enquiries are saved before email delivery. Customers receive a reference, with an acknowledgement and an alert to the shop configured through Resend. The history starts with new submissions. Direct email and customer email follow-ups continue to the business Gmail inbox via Cloudflare.
- Full administrators can use /admin/support to search the shared inbox, check the related order, reply from support@bymadhubee.com and manage status. See the [shop guide](Docs/store-owner-guide.md#answer-customer-enquiries).
- Local checks passed for lint, production build, all 90 automated tests and desktop and mobile support workflows with synthetic data. Mocked failures and retries were tested. Verify a live contact submission, receipt, admin alert, reply delivery and Gmail forwarding with a controlled address before launch.

## Store owner workflows, 28 Dec 2026

- Added the [store owner guide](Docs/store-owner-guide.md), single-candle entry with pack size, price and stock, inline category creation, automatic MRP and stock code suggestions, photo descriptions, a checklist, and a listing preview. Multiple options are still supported.
- Added version-checked publishing for nine pages under Website pages. Only full administrators can publish. Page text, photos, store settings and policy drafts need owner review before launch.
- Imported the studio collection into the configured development database. Two sample listings (₹699 and ₹349, eight example packs each) allow cart previews and block checkout. The glass candle is coming soon. No actual weights or availability were supplied. AI-edited photos use the owner's photos and video frames as references. Confirm each against the real item and pack before selling.
- Dashboard sales use paid, shipped and delivered orders by India payment date. Refunds use processing date. Order counts share an aggregation. Stock alerts exclude previews. Automatic dashboard refresh runs every minute while visible.
- Confirmed rolling 30-day server sessions and configured a stable development secret outside Git. Set a separate stable secret on the host.
- Passed lint, production build, 84 automated tests, and Chromium checks for paid-order simulation through delivery and refund, dashboard management, page publishing with a cover upload and single/multiple option listings. The visual run rendered 209 states with no automated flags. These checks do not guarantee pixel parity or cover physical devices. Tested widths from 320 to 1440 px.
- No deployment, live payment, live refund or email send during this pass. Verify Razorpay test checkout and webhooks, real business details, policies, final images and listings before opening sales.

## Render preview preparation

- Set `STOREFRONT_PREVIEW=true` on the preview service only and omit Razorpay credentials. Production validation still requires the other services. Checkout stays closed regardless of the saved store switch. The preview is public and requests no indexing.
- Verified preview product pages, cart drawer and cart at 390 and 1440 px with temporary data. The API rejects checkout. All 80 tests, lint and the production build passed.
- Next step is to configure the Render web service with the preview environment in README.md. No deployment or live settings changes were made.

## Transactional email logo

- The owner confirmed signup and reset delivery to one Gmail inbox locally. The header image depended on a localhost URL. All templates now include the storefront PNG inline and keep invoice attachments.
- Offline checks passed for both authentication emails with local and production links, the serialized Resend payloads, and the invoice attachment. Browser previews used the embedded PNG. No live messages were sent during the fix. Check a newly delivered message after deployment.

## Account and admin review, 26 Dec 2026

- The owner confirmed real Google login locally before this change. Ordinary email and Google sign-ins now go to `/shop`. Email signup completion also opens the shop. Explicit internal destinations such as checkout and admin are preserved when switching between the login and signup forms. Password recovery still returns to the account.
- [x] The profile form now puts the optional mobile hint in the label. Name and phone fields align side by side, including when validation errors appear. On phones they stack. Password fields for changing, creating and confirming passwords and for authorizing account deletion have independent Show and Hide controls.
- On small screens the admin sidebar becomes an expandable menu. Wide tables show labelled records with the actions in view. The category editor receives focus when adding or editing a category, and the chart supports tapping a day and reading the 90-day view.
- Checked 35 admin views per device class across all 13 admin screens, plus four profile views. The captures use synthetic data. The browser suite checks admin navigation, reporting, orders and print, product duplication and deletion, category and coupon edits, customer blocking and unblocking, staff access and all seven settings panels at 1440 and 390 px. An additional mobile catalog editor flow covers uploads, variant creation, drafts and publishing.
- Browser checks use a local disposable replica set. They simulate the Google callback when the button is configured, payment processing and image storage. Live checkout remains pending.

## ImageKit change, 26 Dec 2026

- The owner chose ImageKit's free plan for product and category photos. This supersedes the earlier R2 setup and the original Cloudinary spec. Sharp generates both sizes. The shop redirects its existing product image links to the ImageKit CDN. Draft product photos are public to anyone with the URL.
- The server keeps the private key outside the React bundle. With ImageKit configured, MongoDB holds deletion IDs and the small private invoice signatures, which are never uploaded to ImageKit. For local development the existing file fallback is unchanged.
- Lint, production build, all 73 server tests and six-width Chromium checks passed. The browser used disposable storage for the mobile photo and publishing workflow. The real ImageKit SDK used simulated HTTP responses for upload, delivery verification and deletion tests.
- Live verification passed using an isolated local database and the real ImageKit account. The catalog editor upload API returned 201. Both WebP originals were readable, and the CDN delivered the 960 × 720 image and 480 × 360 thumbnail with HTTP 200. Both temporary files were deleted and confirmed absent from the library.
- No local uploads required migration. The read-only launch check reached Atlas and ImageKit. It flagged 18 remaining items in the development environment. Configure the production host separately.

## Repository, search and security review, 22 Dec 2026

- Classified the 250 HTML design exports as documentation for GitHub Linguist. The deployed storefront and admin remain React applications backed by Express, Node.js and MongoDB.
- Express and React share titles, descriptions, canonical links and structured data. Multiple variants use Google's ProductGroup format with individual offers in place of the aggregate offer in §16. Public product images are crawlable and listed in the sitemap. Private pages are excluded from indexing.
- Added checks for canonical redirects, metadata after React starts, staff session changes, Google identity linking, recovery responses and access log redaction. Request logs exclude query strings. Staff must sign in again after a role change.
- Local build, lint, Chromium checks and 70 server tests passed. Both npm audits reported zero known vulnerabilities. The read-only launch check reached Atlas and flagged 24 items in the development configuration. Production integrations, real inventory and launch checks remain open.

## Visual and launch review, 22 Dec 2026

**Keep real checkout closed.** The read-only Atlas check succeeded after the owner changed network access. It found sample products in stock, no verified active admin, and incomplete store, shipping and grievance details. Restrict the broad access list to the expected development and deployment IPs before launch. No accounts or permissions were changed on Atlas.

- Replaced the previous image service with Sharp and a private Cloudflare R2 bucket. The local development fallback writes only to `server/.media/`. See the README for credentials and `npm run media:migrate`. Live bucket access and upload verification are pending.
- Owners can grant the catalog editor role at `/admin/admins`. Editors can upload photos and manage listings and categories, including price, stock, publishing and deletion. Only full administrators can manage the rest of the store.
- Chromium exercised the permissions and listing workflow with a disposable database. The editor uploaded two PNGs on a phone viewport, reordered the cover photo, saved a draft and published four variants. The public page displayed the uploaded image. The test used temporary storage and the server tests exercised R2 commands with a simulated SDK client.

- `npm run preview:local` serves a temporary loopback shop with a separate database, sample products, console mail and payments disabled. The application needs only one MongoDB URI. Test and preview databases never reuse that URI.
- `npm run test:design` produces the local HTML comparison. It covers all 174 page and state references, including 22 desktop storefront pages and their phone layouts, 13 desktop admin pages, and 117 alternate states. The run also includes 13 extra phone views of admin and 133 checks at other widths. The eight brand component crops are compared separately. The brand board is a reference only.
- No overflow, broken images, missing expected dialogs or browser execution errors were flagged in the 187 captures. Pixel differences remain, particularly where data, copy, vertical spacing, signed-in controls and provider UI differ. Each shop screenshot uses synthetic examples where the handoff shows products that would be excluded by its selected filters. The separate browser suite exercises actual local filtering.
- The browser suite exercised a purchase, a signed payment response from a simulated gateway, cart clearing, tracking, A4 printing, delivery and a refund. The API suite also covers duplicate events, stock, amount checks and refund failures. Reopening an old confirmation no longer empties a new cart. A paused store blocks checkout. Admins must reconcile uncertain refunds before clearing alerts.
- Finish the provider, catalog, policy and operational checks in the README and spec §23. Validate a real low-value payment and refund through Razorpay, including webhook delivery, settlement, email, invoice and credit note. Local checks cannot establish production capacity or delivery by outside services.

## Working mode

The owner requested continuous work across milestones, independent decisions, frequent GitHub commits and use of the supplied designs. Earlier milestones and decisions are recorded below for context.

## Decisions (where the spec was silent or overridden)

- The repo root is `d:\Candle brand website` (the spec's `madhu-bee/`). Both spec files live in `Docs/`.
- Git default branch is `main`, because Render auto-deploys from `main`.
- `.gitignore` blocks every `.env*` file except `.env.example`. It also ignores `Docs/design files/` (the owner's own extracted copy of the designs, byte-identical to `design/`).
- `.gitattributes` forces LF line endings (Windows `core.autocrlf` would otherwise convert to CRLF, which breaks Prettier and differs from Render).
- `Docs/madhu-bee-pages-and-data.md` is the brief for Claude Design. The designs are in `design/` (extracted from `madhu-bee-design.zip`, committed). The designs decide look and copy, and the spec decides behaviour (see CLAUDE.md). `design/spec/pages-and-data.md` is byte-identical to `Docs/madhu-bee-pages-and-data.md`.

### Decided by Claude (owner to review)

**Open questions from the previous session**
1. **Production env vars per milestone** (was open question 1): accepted the proposal. `server/src/config/env.js` has a `PROD_REQUIRED` list that grows by milestone: M1 `APP_URL`, `MONGODB_URI`; M2 `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL`; M3 ImageKit; M5 Razorpay. `RESEND_API_KEY` is required whenever `EMAIL_TRANSPORT=resend`.
2. **Database for early Render deploys** (was open question 2): accepted the proposal. Until M9, Render uses the free development cluster with its own `madhubee` database, and Atlas network access also allows Render's outbound IPs. Move to Flex at launch.
3. **Swatches "+N"**: add `swatchCount` to the ProductCard DTO (M3).
4. **Google sign-in and blocked users**: a blocked or deleted user found by `googleId` also gets 403 `ACCOUNT_BLOCKED`, the same as password login (M2).
5. **"Free shipping above ₹999" vs `≥`**: keep the spec's `≥ freeAbove` rule and the designs' wording "above ₹999". At exactly ₹999 the customer gets free shipping, which is more generous than the copy promises, so it misleads no one. The announcement text is editable in admin anyway.
6. **"Only 2 left" vs "Only 2 available"**: use "Only 2 left — quantity updated" in both the mini cart and the cart page.
7. **Admin order counts**: add `counts` per status tab to `GET /api/admin/orders` (M6).
8. **Sentry and the CSP**: still M9.
9. **Logo**: resolved by the designs. `design/assets/logo/` has the mark, favicon and lockups; the site builds the lockup from the mark plus live text (as the design README says). `client/public/logo.png` (used by Razorpay Checkout and emails) is `logo-horizontal.png`; `og-default.png` is the stacked lockup, an `[EDIT]` placeholder until a proper 1200 × 630 social image exists.

**M1 build choices**
- **Packages approved** (the ones proposed last session): `react-dom`, `@vitejs/plugin-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`, `@eslint/js`, `globals`. Radix is **not** installed: drawers and dialogs use the native `<dialog>` element (focus trap, Escape, inert page for free), so no extra dependency was needed.
- **Fonts: `@fontsource-variable/fraunces` instead of `@fontsource/fraunces`.** The designs say "keep optical sizing on" and use Fraunces at weight 300 for big headings. Only the variable build has the `opsz` axis; the static package would render headings visibly differently. Same vendor, self-hosted, no CDN. Inter stays `@fontsource/inter` (400/500/600). The designs suggest the Google Fonts CDN; the spec's self-hosting wins (CSP `font-src 'self'`).
- **shadcn/ui**: `components.json` and `cn()` are set up the way `shadcn init` would, but components are written by hand to the design (pill buttons, inset rings), because shadcn's default styles would all need overriding. Its theme CSS variables are not used; the theme comes from `design/design-tokens/`.
- **Theme**: the designs replace spec §17 (CLAUDE.md). Colours are Ivory/Wax/Sand/Surface/Honey/Amber/Propolis…; there is no forest green in the designs. Tokens live in `client/src/index.css` under `@theme`.
- **Breakpoints**: phone layout below 768 px (`md`), desktop layout from 768 px; the header nav wraps between 768 and 1024 px (design README §2 allows this).
- **Health response**: `{ ok: true, db: 'up' }` or 503 `{ ok: false, db: 'down' }`.
- **Settings defaults**: store email, phone, address, legal name and grievance officer start empty (`[EDIT]`). The storefront shows the designs' bracketed placeholders (`[Store email]`, `[Phone number]`, …) while they are empty. The announcement starts switched on with "Free shipping on orders above ₹999" and link `/shop`.
- **Announcement link label**: settings have only `text` and `link`. On desktop the link reads "Shop candles" when it points to `/` or `/shop…`, otherwise "Find out more". On phones the text itself is the link (the phone design shows no separate link).
- **Social icons** in the footer show only for the networks that are set (pages doc), so with empty settings the footer has none, unlike the design mock-up.
- **Server-injected head tags** carry `data-server-head`; `main.jsx` removes them on start-up so React 19's `<title>`/`<meta>` are not shadowed. Crawlers that don't run JS still see the server tags.
- **Express serves `client/dist` whenever it exists** (not only when `NODE_ENV=production`), so `npm run build && npm start` works locally even with `NODE_ENV=development` in `.env`. In development you still browse Vite on :5173. CSP and secure cookies follow `NODE_ENV=production`.
- **CSP**: exactly spec §7. helmet's default `upgrade-insecure-requests` is removed, because it isn't in the spec and it breaks `npm start` over plain-http localhost.
- **Tests clear collections with `deleteMany`** instead of dropping them, so unique indexes survive between files (the spec says "drop collections"; dropping also removes the indexes, and readWrite can't `dropDatabase`). The test-DB guard also requires the test database name to contain "test".
- **`SESSION_SECRET` in development** may be left empty: the server generates a random one per process and warns (logins reset on restart).
- **Prettier ignores Markdown** so it never rewrites CLAUDE.md, PROGRESS.md or the docs.
- **npm 11 install-script policy** blocks bcrypt's install script; bcrypt 6 ships prebuilt binaries (win32-x64, linux-x64 for Render), so nothing needs approving.

**M2 build choices**
- **Rate limits are per route.** Each route gets its own counter (10 logins per 15 min, 10 sign-ups per 15 min, …), not one shared counter across all the auth routes, so a customer who signs up, confirms and logs in isn't locked out. The email-link routes (resend-verification, forgot-password) have 5/hour per IP **and** 3/hour per email each. `/api/health` sits before the session middleware and the rate limit (Render polls it).
- **New endpoint `POST /api/auth/token-info { token, purpose: 'signup' | 'reset' }` → `{ email }`** (400 `TOKEN_INVALID` when expired or used). Not in the spec: the designs show "For ananya@example.com" on the Choose-a-password and Reset pages and the "link expired" state on load. Only the holder of the link learns the email. Limited to 30 per 15 min per IP.
- **Email send failures** — Sign-up reports a delivery failure. Resend and forgot-password return a generic response to avoid revealing account existence during a provider outage. Background delivery failures require monitoring.
- **Google sign-in errors**: an invalid or unverified Google token → 400 `TOKEN_INVALID` ("Google sign-in failed. Please try again."); `GOOGLE_CLIENT_ID` not set → 503 `GOOGLE_NOT_CONFIGURED` (new code). When `VITE_GOOGLE_CLIENT_ID` is empty the button and the "or" divider are hidden, so email sign-in works without Google.
- **Google button**: Google renders its own button (outline, pill, "Continue with Google", up to 400 px wide). The pages doc says it is provided by Google and not designed, so it can't be restyled to the mock-up's 52 px white pill.
- **Google name**: a new Google account takes the Google profile name; when an email account already exists its name is kept and only `googleId`, `emailVerified` and an empty `avatarUrl` are filled.
- **Wrong current password** (change password, delete account) → 400 `VALIDATION_ERROR` with the field in `details`, not 401 `INVALID_CREDENTIALS` (a 401 would look like "logged out" to the client).
- **Sixth address** → 400 `VALIDATION_ERROR` "You can save up to 5 addresses." (no new error code). Bad ids in route params → 400 `INVALID_ID`.
- **Logout** answers 204 even without a session (idempotent).
- **Phone numbers** are accepted as "98765 43210", "+91 98765-43210" or "09876543210" and stored as 10 digits.
- **Blocked user who signs up again** → 403 `ACCOUNT_BLOCKED`.
- **Account deletion** frees the email (it becomes `deleted-<id>@deleted.invalid`), so the person can sign up again later.
- **Logged-in visitors** on `/login` or `/signup` follow a safe internal `?next=` destination or open `/shop`.
- **Address deletion** is confirmed inline ("Delete this address? Yes, delete / Keep it") rather than with a browser dialog. The address form is the shared `components/account/AddressForm.jsx` (checkout reuses it in M5).
- **Toasts** are not drawn in the designs: a light Surface card with the Line ring and the float shadow, bottom centre, so they stay readable over the dark footer.
- **Code splitting**: auth and account pages are their own chunks (`lazy` routes); the main bundle is ~450 kB (140 kB gzip).
- **Admin shell**: the AdminNav design, with placeholder screens saying which milestone builds them; non-admins see "You don't have access to this page." + "Go to store".

## Approved packages beyond spec §2

- `@imagekit/nodejs` for server-side product uploads and deletion. Removed the AWS S3 client.

- `react-dom`, `@vitejs/plugin-react`: required to run React with Vite.
- `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`: what `shadcn init` installs.
- `@eslint/js`, `globals`: the "recommended" flat config and the browser/Node globals for ESLint.
- `@fontsource-variable/fraunces` (in place of `@fontsource/fraunces`; see above). _Decided by Claude, owner to review._

## Outstanding launch checks

Provider credentials and a deployed environment are still needed for Google, ImageKit, Resend, Razorpay, production load, monitoring and a backup restore drill. Replace sample products and [EDIT] placeholders, confirm business details and review tax settings and PDFs before launch.

## M1 — what was built

- **Root:** npm workspaces, the §20 scripts (plus `format`), `.node-version` 26, `engines >=26`, ESLint flat config (recommended + react-hooks; ESLint 10 tracks JSX usage itself), Prettier, `.env.example` (§19, with where to get each value).
- **Server:** Zod env check that names missing values and exits; Atlas connection (`strictQuery`, `sanitizeFilter`, 10 s server selection); pino + pino-http with request ids (`X-Request-Id`) and redaction; helmet (§7 CSP in production, COOP `same-origin-allow-popups`, COEP off); 100 kb JSON limit; `AppError` + error handler (AppError, ZodError, 11000, CastError, bad JSON, generic 500); JSON 404 for `/api`; `validate()` middleware; graceful shutdown (10 s), crash handlers, 30 s request timeout.
- **`GET /api/health`** with a 2 s ping (503 when the DB is down). **Settings** model with the §5.6 defaults, `getSettings()` (30 s cache, creates the document on first read, race-safe), **`GET /api/settings/public`** (public fields only).
- **Production serving:** `client/dist` with `immutable` caching for hashed assets, `no-cache` HTML, default head tags injected at `<!--app-head-->` (noindex on admin/account/checkout/cart/order pages).
- **Client:** Vite 8 + React 19 + Tailwind v4 (`@tailwindcss/vite`), design tokens as the theme, Fraunces (variable, opsz) + Inter self-hosted; data router with every §15 route (placeholders) plus lazy `/admin`; shell built from the designs: announcement bar, desktop and phone headers, phone menu drawer, footer with honeycomb pattern, WhatsApp button; Not found and error pages built to `NotFound`/`M-NotFound`; `lib/api.js` (error shape → `ApiError`), TanStack Query, `useSettings` (5 min), `formatMoney`, `rupeesToPaise`, IST date formatting, states list.
- **Tests (13):** health ok; JSON 404; malformed JSON → `VALIDATION_ERROR`; settings defaults and creation on first read; no private settings fields; error handler mappings (AppError, ZodError with details, 11000, CastError, generic 500 without leaking the message); test-DB guard.
- **Checked:** `npm run dev` (server + client), `/api/health` and `/api/settings/public` through the Vite proxy, the shell and 404 page at 1440 px and 390 px compared with the design screenshots, `npm run build && npm start` (head injection, CSP, cache headers), env validation messages, `npm run lint`, `npm test`.

## M2 — what was built

- **Server:** User model (§5.1, partial unique index on `googleId`); sessions in Atlas via connect-mongo (`mb.sid`, httpOnly, SameSite=Lax, secure in production, 30 days rolling, `/api` only); `logIn` (regenerate), `logOut`, sign out everywhere; origin check (403 `BAD_ORIGIN`; webhooks exempt); rate limits; `requireAuth` (loads the user every request, ends the session of blocked/deleted users) and `requireAdmin`; email layer (`console` transport with a test outbox, `resend` transport, HTML layout in the design colours, "Confirm your email" and "Reset your password" templates).
- **Endpoints:** `POST /api/auth/signup | complete-signup | resend-verification | login | google | logout | forgot-password | reset-password | token-info`, `GET /api/auth/me`; `GET/PATCH /api/me`, `PATCH /api/me/password`, `POST /api/me/delete`, `GET/POST /api/me/addresses`, `PATCH/DELETE /api/me/addresses/:id`, `POST /api/me/addresses/:id/default`; `/api/admin/*` behind `requireAdmin`.
- **`npm run make-admin -- email`** with clear messages for unknown, unconfirmed, blocked and already-admin accounts.
- **Client (built to the designs):** Log in (all five messages, "Resend link", "Log in to continue to checkout"), Sign up (+ "Check your email", account exists, uses Google, email failed), Choose a password (+ link expired → send a new link), Forgot password (+ link sent), Reset password (+ expired), Account (profile, password or "Set a password" for Google-only accounts, delete account), Addresses (list, default, edit, delete, set default, max 5, empty state); header account menu (avatar or initial, first name, My orders · Addresses · Account · Admin · Log out); `RequireAuth` (→ `/login?next=`); admin shell with the AdminNav design.
- **Tests (26 new, 39 total):** the five from spec §22 (sign-up → complete-signup → logged in; `SIGNUP_INCOMPLETE`; Google links to an existing email account; password reset signs out other sessions; non-admin 403 on `/api/admin/*`), plus: duplicate and Google-only sign-ups, expired and reused links, token-info, resend/forgot give the same answer either way, wrong password and unknown email look the same, blocked users (login, Google, existing session), new Google accounts, origin check, login rate limit, profile update ignores email/role, phone validation, change password keeps this session and ends others, Google-only users set a password, account deletion (anonymised, signed out everywhere, email reusable), addresses (default rules, partial edit keeps other fields, max 5, validation, another user's address → 404).
- **Checked in a browser** (headless Chrome against `npm run dev`): wrong-password message, sign-up → email link from the console transport → choose password → logged in on /account, add an address (pincode error, then saved), header menu, phone layouts of Log in and Account, admin "no access" and the admin shell after `make-admin`.

## M3 through M9

- **M3** adds catalog and category management, server-side ImageKit uploads, variant combinations, shop, search, filters, gallery and sample data. The browser test creates four Color × Size variants in admin, publishes from the product editor with uploaded photos, and checks selection and filtering.
- **M4** adds a persistent cart, mini cart, server pricing, coupon links, coupon management and stock adjustments. Prices use integer paise.
- **M5** adds checkout, Razorpay order creation, signature verification and raw webhooks, transactional payment processing, stock and coupon updates, confirmation mail and order history. Without credentials the cart remains available and checkout stops before taking payment.
- **M6** adds fulfilment and refund actions, order history, packing slips, invoices, credit notes, store settings, customer controls and admin safeguards. Verify any unclear refund result in Razorpay before retrying.
- **M7** adds overview statistics and charts with Indian calendar dates. Tests cover midnight and financial year boundaries.
- **M8** adds content and policy routes, contact mail, metadata, product structured data, robots rules and sitemap. Product HTML, image metadata and sitemap entries were checked locally.
- **M9** adds compression, preloads, layout fixes, browser checks under production CSP and a loopback load test. Playwright drives Chromium and mongodb-memory-server-core supplies disposable replica sets. The stored design files remain references. Actual cart counts, badges, product data and provider UI can vary from the screenshots.

## Verification and launch

- Node 26, lint, production build and 73 passing server tests. Chromium checked the built site at 360, 390, 768, 1024, 1280 and 1440 pixels. See the visual and launch review above.
- The repeat two-minute local load check with 50 simulated shoppers recorded 2,944 requests, zero errors and a 68 ms 95th percentile.
- Local mobile Lighthouse performance scores were 81 for home and 83 for product, with accessibility and SEO at 100 for both. Local results depend on the machine and network.
- The owner supplied one Atlas URI. The server accepts server/.env or the root .env. The development database was seeded with five categories, six products and three coupons. Tests use their own loopback databases regardless of developer settings.
- Follow README for the first verified admin and integrations. Complete the launch checklist in Docs/madhu-bee-spec.md §23 before opening payments.
