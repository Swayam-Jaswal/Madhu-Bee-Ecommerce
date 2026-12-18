# Progress

_Last updated: 19 Dec 2026_

## Milestones

| # | Milestone | Status |
|---|---|---|
| — | Project setup: CLAUDE.md, PROGRESS.md, git | Done |
| M1 | Foundation | Planned (see "M1 plan"); waiting for Node 26, the Atlas strings in `.env`, the owner's answers and go-ahead |
| M2 | Auth & accounts | Not started |
| M3 | Catalog | Not started |
| M4 | Cart & coupons | Not started |
| M5 | Checkout & payments | Not started |
| M6 | Fulfilment, GST & admin operations | Not started |
| M7 | Dashboard | Not started |
| M8 | Content & SEO | Not started |
| M9 | Hardening & launch | Not started |

## Decisions (where the spec was silent or overridden)

- The repo root is `d:\Candle brand website` (the spec's `madhu-bee/`). Both spec files live in `Docs/`.
- Git default branch is `main`, because Render auto-deploys from `main`.
- Spec §0.2 says to continue straight to the next milestone. The owner's rule overrides it: one milestone per session, with a plan and go-ahead first.
- `.gitignore` blocks every `.env*` file except `.env.example`.
- `.gitattributes` forces LF line endings (Windows `core.autocrlf` would otherwise convert to CRLF, which breaks Prettier and differs from Render).
- `Docs/madhu-bee-pages-and-data.md` is the brief for Claude Design. The owner will add the frontend designs as a zip, to be extracted into `design/`. The designs then decide look and copy, and the spec decides behaviour (see CLAUDE.md). `*.zip` is git-ignored.

## Approved packages beyond spec §2

None yet. Proposed for M1 (awaiting approval):
- `react-dom`, `@vitejs/plugin-react`: required to run React with Vite.
- `clsx`, `tailwind-merge`, `class-variance-authority`, `tw-animate-css`: installed by `shadcn init`. Radix primitives come with individual shadcn components later.
- `@eslint/js`, `globals`: the "recommended" flat config and the browser/Node globals for ESLint.

## Known issues

- Local Node is v24.14.1, but the spec requires Node 26 (`engines >=26`, `.node-version` 26). Upgrade before building M1.

## Open questions about the spec

1. **M1 deploy vs production env validation (§19, §22).** In production every non-optional env var is required, so an M1 deploy would exit at startup without the Razorpay, Cloudinary, Resend, Google and session values. Proposal: each variable becomes required in production from the milestone that first uses it.
2. **Database for the early Render deploys (§21).** Production is meant to be a paid Atlas Flex cluster in a separate project. Proposal: until M9, Render uses the free development cluster with its own `madhubee` database, and its network access also allows Render's outbound IPs. Move to Flex at launch.
3. **Colour swatches "+N" (pages doc, Product card).** The pages doc shows up to 6 colours and then "+2", but the ProductCard DTO (§8.1) caps `swatches` at 6 with no total. Proposal: add `swatchCount` to the DTO (M3).
4. **Google sign-in skips the block check (§6.4 step 1).** A blocked user found by `googleId` would get a session. Proposal: return 403 `ACCOUNT_BLOCKED` there as well, the same as password login (M2).
5. **"Free shipping above ₹999" vs `≥ freeAbove` (§9.3 step 8).** The code rule gives free shipping at exactly ₹999, but the copy says "above". Proposal: keep `≥` and word it "on orders of ₹999 or more". Owner to decide.
6. **Wording mismatch (pages doc).** The mini cart says "Only 2 left — quantity updated" and the cart page says "Only 2 available — quantity updated". Proposal: use "Only 2 left" in both.
7. **Admin order counts (pages doc #28 and admin nav).** The pages doc shows counts per status tab and a to-ship count in the nav, but `GET /api/admin/orders` doesn't return counts. Proposal: add `counts` to that response (M6).
8. **Sentry and the CSP (§7, §18).** If `SENTRY_DSN` is set, the CSP `connect-src` needs Sentry's ingest host. Handle in M9.
9. **Logo.** Is `Downloads/Madhu-Bee Himalayan candle emblem.png` the logo to use? Until it's confirmed, the logo stays an `[EDIT]` placeholder.

## M1 plan (awaiting go-ahead)

- **Root:** workspaces, the §20 scripts, `.node-version` set to 26, `engines`, ESLint flat config, Prettier, `.env.example` from §19.
- **Server:**
  - Zod env check that names any missing values and exits.
  - Atlas connection with `strictQuery`, `sanitizeFilter` and a 10 s server-selection timeout.
  - pino with redaction, helmet with the §7 CSP in production, and a 100 kb JSON limit.
  - `AppError` plus the error handler, and JSON 404s for `/api`.
  - Graceful shutdown, crash handlers and a 30 s request timeout.
- **`GET /api/health`** returns `{ ok, db }`, using a 2 s Mongo ping. It returns 503 when the DB is down.
- **Settings:** the model with the §5.6 defaults. `getSettings()` has a 30 s cache and creates the document with defaults on first read. `GET /api/settings/public` returns only the public fields: store info (including the grievance officer), shipping, announcement, store open and closed message, `gstEnabled`, social. It never returns GSTIN details, inventory thresholds or `updatedBy`.
- **Production serving:** Express serves `client/dist`, with hashed assets cached as `immutable` and HTML as `no-cache`. Default meta tags are injected at `<!--app-head-->`.
- **Client:**
  - Vite with React 19, `@tailwindcss/vite`, shadcn init, Fraunces and Inter.
  - Theme tokens come from `design/` if it exists, otherwise from §17.
  - Data router with every §15 route as a placeholder, plus 404 and error pages.
  - Shell: announcement bar, header and footer, filled from `/api/settings/public`.
  - `lib/api.js` (parses the error shape), TanStack Query, `useSettings` (5 min staleTime) and a money formatter.
- **Tests (Vitest + Supertest):**
  - Health reports OK with the DB up.
  - Public settings return the defaults and no private fields.
  - An unknown `/api` route returns a JSON 404.
  - The error handler maps errors correctly (AppError, ZodError, generic 500).
  - A guard refuses to run unless `MONGODB_URI_TEST` names a different database from `MONGODB_URI`.
- **README:** setup steps, and step-by-step Render deployment (§21). The owner does the Render and Atlas dashboard steps.
- **Done when:**
  - `npm run dev` starts the server and the client together.
  - `GET /api/health` reports ok with the owner's Atlas database up.
  - The client shell loads (routes, header and footer) and shows data from `GET /api/settings/public`.
  - `npm run lint` and `npm test` pass.
  - README.md has the setup and Render steps.
  - `npm run build && npm start` serves the shell.
- **At the end:** update PROGRESS.md and commit. Summarise for the owner: what was built, how to run it, what they need to do next, and any spec issues. Don't start M2.

## Next step

Before the next session, the owner:
1. Upgrades Node: `winget install OpenJS.NodeJS.LTS` (26.15.1), then restarts VS Code.
2. Creates an Atlas free cluster on AWS Singapore. Adds a DB user with readWrite on `madhubee_dev` and `madhubee_test`, and adds their IP under Network Access.
3. Creates `.env` at the repo root with `MONGODB_URI` (database `madhubee_dev`) and `MONGODB_URI_TEST` (database `madhubee_test`).
4. Optionally puts the designs zip in the repo root.

In the next session: check the setup, extract the designs if the zip is there, go through the approvals and open questions with the owner (1 and 2 first), update the M1 plan, wait for the go-ahead, then build M1.
