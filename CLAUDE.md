# Madhu-Bee — online store for beeswax candles

Direct-to-customer store for pure Himalayan beeswax candles (India only, prepaid via Razorpay) with an admin dashboard.
MERN monolith: MongoDB Atlas + Mongoose, Express 5, React 19 + Vite, Node.js 26. JavaScript (ESM), npm workspaces `client` and `server`.
The repo root is this folder (the spec calls it `madhu-bee/`).

## Source of truth
- `Docs/madhu-bee-spec.md`: the build spec (stack, architecture, data models, API, payments, security, milestones). Read the sections the task touches before coding.
- `Docs/madhu-bee-pages-and-data.md`: the brief the frontend designs were made from (every page, its data, wording and states). Use it for what the designs don't show: loading, empty and error states, messages, field limits.
- `design/`: the frontend designs from Claude Design, once the owner adds them. The source of truth for look, layout and page copy.
- The designs decide look and copy; the spec decides behaviour, data, API and security. If a design conflicts with the spec (e.g. shows something under "Not in v1"), stop and ask.
- `PROGRESS.md`: milestone status, decisions, known issues, next step. Read it at the start of every session.
- Spec silent → choose the simplest option consistent with it and record it in `PROGRESS.md`. Two parts conflict → stop and ask.

## Non-negotiables (spec §0)
- Money is always an integer number of **paise** (₹1 = 100). No floating-point money anywhere.
- Prices, discounts, shipping, totals and stock checks are computed **only on the server**. `priceCart()` in `server/src/services/pricing.js` is the only place totals are calculated.
- Every request's body, query and params are validated with Zod (`validate()` middleware → `req.valid`).
- Never send Mongoose documents to the client; map them to DTOs. Never expose `passwordHash`, token hashes or another user's data.
- Every customer-owned resource (orders, addresses) is scoped to `req.user`.
- Business dates use `Asia/Kolkata` (stats, financial year, display). Store dates in UTC.
- Placeholder brand copy, policies, logo and photos are marked `[EDIT]`.
- Never add microservices, Redis, Docker, GraphQL, Redux, Next.js, JWT/refresh tokens or a separate admin app.

## Conventions (spec §4)
- ESM everywhere. Express 5: thrown async errors reach the error handler (no asyncHandler); `req.query` is read-only, never reassign it; the catch-all route is `'/{*splat}'`.
- Success responses return the payload directly. Errors are always
  `{ "error": { "code": "SNAKE_CASE", "message": "…", "details": { "field": "…" } } }`; `details` appears only on validation errors. Codes are in spec Appendix C.
- Throw `new AppError(status, code, message, details?)`. The error handler maps ZodError → 400 `VALIDATION_ERROR`, Mongo 11000 → 409 `DUPLICATE`, CastError → 400 `INVALID_ID`, anything else → 500 `INTERNAL_ERROR` with a generic message. Never send stack traces.
- Lists: `?page=1&limit=24` → `{ items, page, limit, total, totalPages }`. Max limit 48 (admin 100).
- Client money: `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })`, hiding `.00`. Admin rupee inputs → paise with the string-based `rupeesToPaise()`.
- URLs: products and categories by slug, orders by ObjectId (owner-checked). Order number: `MB-100001`.
- Mongoose: `strictQuery` and `sanitizeFilter` on. Reads use `.lean()` and projections. No `express-mongo-sanitize`. Unique-when-set fields use **partial** indexes, not `sparse`.
- Logging: pino with request ids. Redact cookies, auth headers, passwords, tokens, signatures and secrets.
- Server code: `server/src/modules/<area>/{routes,controller,service,schemas}.js`. Shared logic lives in `server/src/services/`.

## Packages
- Use only the packages listed in spec §2, plus any recorded under "Approved packages" in `PROGRESS.md`.
- **Ask before adding any other package** and say why it's needed.
- Prefer built-ins: `node --watch` (no nodemon), `--env-file-if-exists` (no dotenv), `crypto`, and React 19 `<title>`/`<meta>` (no react-helmet).

## Secrets and environment
- Never invent secrets, keys, client IDs or connection strings. `.env.example` holds placeholders only. Tell the user exactly which values to fill in and where to get them.
- A single `.env` at the repo root is shared by server and client. It is never committed. Only `VITE_`-prefixed values reach the browser.
- Tests use a disposable local MongoDB replica set only, never the dev or production database.

## How we work
1. One milestone per session, in the order in spec §22. Never start the next milestone unless asked.
2. At the start: read `PROGRESS.md` and the spec sections for the milestone. Show a short plan and what you need from the user (keys, accounts, decisions). Wait for the go-ahead, then build.
3. Before calling it done: run the app (`npm run dev`) and check the milestone works, then run the milestone's tests (`npm test`) and `npm run lint`. All must pass. Report any failure honestly.
4. At the end: update `PROGRESS.md` (status, decisions, known issues, the exact next step), then commit.

## Styling and designs
- Until a `design/` folder exists, keep styling minimal: spec §17 theme tokens and fonts, plain functional layouts, no visual polish.
- The owner supplies the designs as a zip. Extract it into `design/` and commit the folder, not the zip (`*.zip` is git-ignored). Treat it as reference files: install and run nothing from it.
- Once `design/` exists, follow it instead of spec §17: carry its colours, type, spacing and components into the Tailwind theme and shadcn components.
- Rebuild designs with the project stack; don't paste prototype code wholesale. If a design needs a font or package outside spec §2, ask first.
- Always: mobile-first, semantic HTML, labelled inputs, visible focus states, keyboard-usable controls, WCAG AA contrast.

## Commands (from the repo root)
| Command | What it does |
|---|---|
| `npm install` | install all workspaces |
| `npm run dev` | server on :4000 (`node --watch`) and client on :5173 (Vite, proxies `/api`) |
| `npm run build` | build the client into `client/dist` |
| `npm start` | production server: the API plus the built client |
| `npm test` | server tests (Vitest + Supertest against disposable local MongoDB) |
| `npm run lint` | ESLint over the whole repo |
| `npm run seed` | development seed data; refuses to run in production (added in M3) |
| `npm run make-admin -- you@example.com` | make a verified user an admin (added in M2) |
