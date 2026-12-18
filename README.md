# Madhu-Bee

Online store for pure Himalayan beeswax candles (India only, prepaid via Razorpay) with an admin dashboard.
One repo, one deploy: Express 5 serves the JSON API under `/api` and the built React app.

- Build spec: [`Docs/madhu-bee-spec.md`](Docs/madhu-bee-spec.md)
- Page brief: [`Docs/madhu-bee-pages-and-data.md`](Docs/madhu-bee-pages-and-data.md)
- Designs: [`design/`](design/README.md) (look, layout and copy)
- Status and decisions: [`PROGRESS.md`](PROGRESS.md)

## Requirements

- **Node.js 26** (`node --version` → v26.x). Windows: `winget install OpenJS.NodeJS.LTS`.
- A **MongoDB Atlas** cluster (there is no local database). See "Atlas setup" below.

## Setup

```bash
npm install
cp .env.example .env      # then fill in the values (see below)
npm run dev               # API on :4000, site on http://localhost:5173
```

### The `.env` file

One `.env` at the repo root is shared by the server and the client. It is never committed.
Only `VITE_`-prefixed values reach the browser.

| Variable                                    | Needed from     | Where to get it                                                                                                                       |
| ------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                               | M1              | Atlas → Database → Connect → Drivers. Database name `madhubee_dev`.                                                                   |
| `MONGODB_URI_TEST`                          | M1 (tests)      | Same string with the database name `madhubee_test`. Tests refuse to run if it matches `MONGODB_URI`.                                  |
| `SESSION_SECRET`                            | M2              | Any 64+ random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Optional in development. |
| `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` | M2              | Google Cloud → APIs & Services → Credentials (see "Google sign-in"). Same value in both. Without it the Google button is hidden.      |
| `EMAIL_TRANSPORT`                           | M2              | `console` in development (emails and links are printed in the server terminal). `resend` in production.                               |
| `RESEND_API_KEY`, `EMAIL_FROM`              | M2 (production) | Resend dashboard → API keys; `EMAIL_FROM` must use your verified domain.                                                              |
| `ADMIN_ALERT_EMAIL`                         | M2 (production) | Where [Admin] emails go.                                                                                                              |
| `CLOUDINARY_*`                              | M3              | Cloudinary console → Dashboard.                                                                                                       |
| `RAZORPAY_*`                                | M5              | Razorpay dashboard → API keys and Webhooks (test mode first).                                                                         |

The server checks these at start-up and names anything missing or invalid. In production each value is
required from the milestone that first uses it.

### Atlas setup (development)

1. Create a free cluster on **AWS / Singapore**.
2. Database Access → add a user with **readWrite** on `madhubee_dev` and `madhubee_test`.
3. Network Access → add your current IP address.
4. Copy the connection string into `MONGODB_URI` (database `madhubee_dev`) and `MONGODB_URI_TEST` (database `madhubee_test`).

## Scripts (run from the repo root)

| Command                                 | What it does                                                                |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `npm install`                           | install all workspaces                                                      |
| `npm run dev`                           | server on :4000 (`node --watch`) and client on :5173 (Vite, proxies `/api`) |
| `npm run build`                         | build the client into `client/dist`                                         |
| `npm start`                             | production server: the API plus the built client                            |
| `npm test`                              | server tests (Vitest + Supertest against `MONGODB_URI_TEST`)                |
| `npm run lint`                          | ESLint over the whole repo                                                  |
| `npm run format`                        | Prettier                                                                    |
| `npm run seed`                          | development seed data; refuses to run in production (M3)                    |
| `npm run make-admin -- you@example.com` | make a verified user an admin                                               |

### First admin

Sign up on the site (or sign in with Google), confirm the email, then:

```bash
npm run make-admin -- you@example.com
```

On Render, run the same command from the service's **Shell** tab.

## Deploy to Render

1. Push the repo to GitHub (default branch `main`).
2. Render → **New → Web Service** → connect the repo.
   - Region **Singapore** · Runtime **Node** · Instance **Starter**
   - Build command: `npm ci --include=dev && npm run build`
   - Start command: `npm start`
   - Health check path: `/api/health`
   - Auto-deploy: on push to `main`
3. **Environment**: add every variable from `.env.example` with production values:
   `NODE_ENV=production`, `APP_URL=https://<your-render-url or domain>`, `MONGODB_URI`, `SESSION_SECRET`,
   `GOOGLE_CLIENT_ID` and `VITE_GOOGLE_CLIENT_ID`, `EMAIL_TRANSPORT=resend`, `RESEND_API_KEY`, `EMAIL_FROM`,
   `ADMIN_ALERT_EMAIL`, and later the Cloudinary and Razorpay values. (`VITE_` values are read at build time,
   so redeploy after changing them.)
4. **Atlas network access**: Render → your service → **Connect → Outbound** lists its outbound IPs; add each one
   in Atlas → Network Access. Until launch the deploy uses the development cluster with its own `madhubee`
   database (PROGRESS.md); at launch move to a Flex cluster in a separate Atlas project.
5. Deploy, then open `https://<render-url>/api/health` → `{"ok":true,"db":"up"}`.
6. Custom domain: Render → Settings → Custom Domains (TLS is automatic). Update `APP_URL` and the Google origins.

### Google sign-in

Google Cloud console → new project → **OAuth consent screen** (External; app name Madhu-Bee; scopes `openid`,
`email`, `profile`) → **Credentials → Create OAuth client ID** (Web application) with authorised JavaScript
origins `http://localhost:5173`, the Render URL and the live domain. No client secret or redirect URI is needed.
**Publish** the app before launch: in Testing mode only listed test users can sign in.

## Project layout

```
client/   React 19 + Vite + Tailwind v4 (theme from design/design-tokens)
server/   Express 5 + Mongoose; src/modules/<area>/{routes,controller,service,schemas}.js
design/   Claude Design hand-off (reference only — nothing in it is installed or run)
Docs/     build spec and page brief
```
