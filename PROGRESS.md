# Progress

_Last updated: 19 Dec 2026_

## Milestones

| # | Milestone | Status |
|---|---|---|
| — | Project setup: CLAUDE.md, PROGRESS.md, git | Done |
| M1 | Foundation | Done (19 Dec 2026), verified against a local throwaway MongoDB; re-check `/api/health` once the Atlas strings are in `.env`. Render deploy is the owner's step (README). |
| M2 | Auth & accounts | In progress |
| M3 | Catalog | Not started |
| M4 | Cart & coupons | Not started |
| M5 | Checkout & payments | Not started |
| M6 | Fulfilment, GST & admin operations | Not started |
| M7 | Dashboard | Not started |
| M8 | Content & SEO | Not started |
| M9 | Hardening & launch | Not started |

## Working mode (19 Dec 2026)

The owner asked me to keep building without waiting for answers ("make decisions which will be best for this website"), to continue into M2 after M1, and to match the designs in `design/` exactly. So the decisions below were made by me, not confirmed by the owner. Each one says so. **Owner: please review the "Decided by Claude" items.**

## Decisions (where the spec was silent or overridden)

- The repo root is `d:\Candle brand website` (the spec's `madhu-bee/`). Both spec files live in `Docs/`.
- Git default branch is `main`, because Render auto-deploys from `main`.
- Spec §0.2 says to continue straight to the next milestone. The owner's rule overrides it: one milestone per session, with a plan and go-ahead first. **Exception, 19 Dec 2026:** the owner explicitly asked to continue from M1 into M2 without waiting.
- `.gitignore` blocks every `.env*` file except `.env.example`. It also ignores `Docs/design files/` (the owner's own extracted copy of the designs, byte-identical to `design/`).
- `.gitattributes` forces LF line endings (Windows `core.autocrlf` would otherwise convert to CRLF, which breaks Prettier and differs from Render).
- `Docs/madhu-bee-pages-and-data.md` is the brief for Claude Design. The designs are in `design/` (extracted from `madhu-bee-design.zip`, committed). The designs decide look and copy, and the spec decides behaviour (see CLAUDE.md). `design/spec/pages-and-data.md` is byte-identical to `Docs/madhu-bee-pages-and-data.md`.

### Decided by Claude (owner to review)

**Open questions from the previous session**
1. **Production env vars per milestone** (was open question 1): accepted the proposal. `server/src/config/env.js` has a `PROD_REQUIRED` list that grows by milestone: M1 `APP_URL`, `MONGODB_URI`; M2 `SESSION_SECRET`, `GOOGLE_CLIENT_ID`, `EMAIL_FROM`, `ADMIN_ALERT_EMAIL`; M3 Cloudinary; M5 Razorpay. `RESEND_API_KEY` is required whenever `EMAIL_TRANSPORT=resend`.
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

## Approved packages beyond spec §2

- `react-dom`, `@vitejs/plugin-react`: required to run React with Vite.
- `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`: what `shadcn init` installs.
- `@eslint/js`, `globals`: the "recommended" flat config and the browser/Node globals for ESLint.
- `@fontsource-variable/fraunces` (in place of `@fontsource/fraunces`; see above). _Decided by Claude, owner to review._

## Known issues

- No `.env` yet: the owner will add the Atlas strings later. Until then `npm run dev` and `npm test` exit with a message naming `MONGODB_URI` / `MONGODB_URI_TEST`. M1 was verified against a throwaway in-memory MongoDB in the scratchpad (not part of the repo).
- Not deployed to Render yet (owner's step; README → "Deploy to Render").
- The main JS bundle is ~440 kB (137 kB gzip) before any pages exist. Revisit route-level code splitting in M9.

## M1 — what was built

- **Root:** npm workspaces, the §20 scripts (plus `format`), `.node-version` 26, `engines >=26`, ESLint flat config (recommended + react-hooks; ESLint 10 tracks JSX usage itself), Prettier, `.env.example` (§19, with where to get each value).
- **Server:** Zod env check that names missing values and exits; Atlas connection (`strictQuery`, `sanitizeFilter`, 10 s server selection); pino + pino-http with request ids (`X-Request-Id`) and redaction; helmet (§7 CSP in production, COOP `same-origin-allow-popups`, COEP off); 100 kb JSON limit; `AppError` + error handler (AppError, ZodError, 11000, CastError, bad JSON, generic 500); JSON 404 for `/api`; `validate()` middleware; graceful shutdown (10 s), crash handlers, 30 s request timeout.
- **`GET /api/health`** with a 2 s ping (503 when the DB is down). **Settings** model with the §5.6 defaults, `getSettings()` (30 s cache, creates the document on first read, race-safe), **`GET /api/settings/public`** (public fields only).
- **Production serving:** `client/dist` with `immutable` caching for hashed assets, `no-cache` HTML, default head tags injected at `<!--app-head-->` (noindex on admin/account/checkout/cart/order pages).
- **Client:** Vite 8 + React 19 + Tailwind v4 (`@tailwindcss/vite`), design tokens as the theme, Fraunces (variable, opsz) + Inter self-hosted; data router with every §15 route (placeholders) plus lazy `/admin`; shell built from the designs: announcement bar, desktop and phone headers, phone menu drawer, footer with honeycomb pattern, WhatsApp button; Not found and error pages built to `NotFound`/`M-NotFound`; `lib/api.js` (error shape → `ApiError`), TanStack Query, `useSettings` (5 min), `formatMoney`, `rupeesToPaise`, IST date formatting, states list.
- **Tests (13):** health ok; JSON 404; malformed JSON → `VALIDATION_ERROR`; settings defaults and creation on first read; no private settings fields; error handler mappings (AppError, ZodError with details, 11000, CastError, generic 500 without leaking the message); test-DB guard.
- **Checked:** `npm run dev` (server + client), `/api/health` and `/api/settings/public` through the Vite proxy, the shell and 404 page at 1440 px and 390 px compared with the design screenshots, `npm run build && npm start` (head injection, CSP, cache headers), env validation messages, `npm run lint`, `npm test`.

## Next step

Finish M2 (Auth & accounts) in this session, then stop. The owner, when back:
1. Creates `.env` from `.env.example` with `MONGODB_URI` (`madhubee_dev`) and `MONGODB_URI_TEST` (`madhubee_test`), then runs `npm test` and `npm run dev` and opens http://localhost:5173.
2. Reviews the "Decided by Claude" items above.
3. Optionally deploys to Render (README).
