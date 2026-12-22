# Madhu-Bee

Online store for pure Himalayan beeswax candles (India only, prepaid via Razorpay) with an admin dashboard.
One repo, one deploy: Express 5 serves the JSON API under `/api` and the built React app.

- Build spec: [`Docs/madhu-bee-spec.md`](Docs/madhu-bee-spec.md)
- Page brief: [`Docs/madhu-bee-pages-and-data.md`](Docs/madhu-bee-pages-and-data.md)
- Designs: [`design/`](design/README.md) (look, layout and copy)
- Status and decisions: [`PROGRESS.md`](PROGRESS.md)

## How the app works

Madhu-Bee uses the MERN stack. The React storefront and admin dashboard live in `client/`. Node.js runs the Express API in `server/`, with Mongoose connecting to MongoDB. The HTML exports under `design/` are reference material and are marked as documentation for GitHub Linguist.

Express includes page metadata in the initial HTML. React renders the page body and uses the same rules in `shared/seo.js` when shoppers navigate. Public products include prices and availability for each variant.

## Requirements

- **Node.js 26** (`node --version` → v26.x). Windows: `winget install OpenJS.NodeJS.LTS`.
- A **MongoDB Atlas** cluster for the application. See "Atlas setup" below.

## Setup

```bash
npm install
cp .env.example .env      # fresh setup only, fill in MONGODB_URI
npm run seed              # optional development catalog
npm run dev               # API on :4000, site on http://localhost:5173
```

### The `.env` file

The server reads `server/.env` and then the root `.env`. The root file wins for duplicate keys. Host environment variables take precedence. If you already have a URI in `server/.env`, skip the copy step. Vite reads the root file. Keep both files private.
Only `VITE_`-prefixed values reach the browser.

| Variable                                    | Needed from     | Where to get it                                                                                                                       |
| ------------------------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                               | M1              | Atlas → Database → Connect → Drivers. Database name `madhubee_dev`.                                                                   |
| `SESSION_SECRET`                            | M2              | Any 64+ random characters: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`. Optional in development. |
| `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID` | M2              | Google Cloud → APIs & Services → Credentials (see "Google sign-in"). Same value in both. Without it the Google button is hidden.      |
| `EMAIL_TRANSPORT`                           | M2              | `console` in development (emails and links are printed in the server terminal). `resend` in production.                               |
| `RESEND_API_KEY`, `EMAIL_FROM`              | M2 (production) | Resend dashboard → API keys; `EMAIL_FROM` must use your verified domain.                                                              |
| `ADMIN_ALERT_EMAIL`                         | M2 (production) | Where [Admin] emails go.                                                                                                              |
| `R2_*` | M3 | Private Cloudflare R2 bucket and server credentials. See storage setup below. |
| `RAZORPAY_*`                                | M5              | Razorpay dashboard → API keys and Webhooks (test mode first).                                                                         |

The server checks these at start-up and names anything missing or invalid. In production each value is
required from the milestone that first uses it.

### Atlas setup (development)

1. Create a free cluster on **AWS / Singapore**.
2. Database Access → add a user with **readWrite** on `madhubee_dev` only.
3. Network Access → add your current IP address.
4. Set `MONGODB_URI`. If the URI omits a database name, development uses `madhubee_dev` and production uses `madhubee`. Use a separate production cluster and credentials.

## Scripts (run from the repo root)

| Command                                 | What it does                                                                |
| --------------------------------------- | --------------------------------------------------------------------------- |
| `npm install`                           | install all workspaces                                                      |
| `npm run dev`                           | server on :4000 (`node --watch`) and client on :5173 (Vite, proxies `/api`) |
| `npm run build`                         | build the client into `client/dist`                                         |
| `npm start`                             | production server: the API plus the built client                            |
| `npm test`                              | server tests (Vitest + Supertest with a disposable local replica set)                |
| `npm run lint`                          | ESLint over the whole repo                                                  |
| `npm run format`                        | Prettier                                                                    |
| `npm run seed`                          | development seed data; refuses to run in production (M3)                    |
| `npm run make-admin -- you@example.com` | make a verified user an admin                                               |

### Local verification

Run `npm test` for the API suite. The first run downloads MongoDB 8.2.6 to the user cache. The API, browser, design and load suites each start a private local database. No test URI is required.

- Run `npx playwright install chromium --only-shell` once, then `npm run test:browser`. Alternatively set `MB_BROWSER` to an installed Chromium executable. The suite checks the built site with production CSP at six widths and saves screenshots in the OS temporary folder.
- Run `npm run test:load` for the two-minute loopback load check. Production capacity needs a separate check on the intended hosting plan.

### Preview and compare the designs

- Run `npm run preview:local` for a temporary sample shop at http://127.0.0.1:4173. It builds the client and starts a disposable MongoDB replica set. It ignores the shop database URI, disables payments and prints mail to the local console. Enter sample data only. Closing the process discards its records.
- Run `npm run test:design` after installing Chromium as above. The script renders the storefront at 1440 and 390 pixels, admin at desktop and phone sizes, and the printable A4 slip. It also checks additional viewport widths. Payment, identity, shop and order examples are synthetic. The handoff shows some items that would fail its selected price and inventory filters, so those sample lists are confined to visual comparisons. Actual category filtering is checked separately in the browser suite. The local HTML report shows each design beside the rendered page. The console prints the report path. Set `MB_DIR` to choose a different output directory outside the repo.
- The handoff has one visual brand board, eight component references and 174 page and state images. A changed-pixel count highlights areas to review. Product availability, addresses, data, installed integrations, scrolling and font rendering affect the values. A passing run checks technical issues such as horizontal overflow, missing images and missing dialogs. It does not certify pixel identity.
- The separate `npm run test:browser` suite submits real requests to the local Express app, verifies signed checkout responses with a simulated external gateway and exercises the shipping, print, delivery and refund screens.

### Before opening the shop

- Set `APP_URL` to the public HTTPS origin without a path. Check a published product with [Google's Rich Results Test](https://search.google.com/test/rich-results) and submit `/sitemap.xml` in Search Console. Verify Google can fetch the page and its images on the live domain.
- Restrict the [Atlas network access list](https://www.mongodb.com/docs/atlas/security/ip-access-list/) to trusted development and hosting addresses. Test a backup restore in an isolated database and set up alerts for API failures, failed emails and outstanding refunds.
- Sign in again after a staff role change. Give listing staff the catalog editor role. For first-time Google account linking, use a verified Gmail or managed Workspace address. Other addresses can use email sign-up and login. Existing Google links still work by Google ID.
- Password reset and verification resend requests give a generic response even if delivery fails. Monitor provider failures and retry affected requests. These sends run in the background without a durable queue. Treat local email console output as private because it includes sign-in links.

Run `npm run check:launch` against the intended environment. This read-only command checks configuration, store details, active inventory, administrator access and remaining policy placeholders. It exits with a nonzero status if items need attention. A successful R2 bucket check does not verify write permissions. It cannot confirm the contents of a policy, mail delivery, payment settlement or production capacity. With a failed Atlas connection it skips database-dependent checks.

If an admin sees **Refund unconfirmed**, check the corresponding payment in Razorpay first. The app blocks retries until an admin clears the flag. If the provider already issued a refund, reconcile the records before doing anything else. A failed refund webhook raises a separate alert. Follow the business launch checklist in section 23 of the spec.

### Payments and uploads

Use Razorpay test credentials first. Configure automatic capture and an HTTPS webhook at `/api/webhooks/razorpay` for `payment.captured`, `payment.failed`, `refund.processed` and `refund.failed`. Set the matching webhook secret independently of the API secret. Verify a payment with the checkout tab closed and reconcile refunds in the dashboard before retrying a timed-out request. Without keys, development stops before creating a payment.

The seed uses the supplied candle illustrations. Replace all examples and policy markers, review tax and shipping settings and complete the launch checks in spec §23 before accepting orders.

### Product listings and staff access

1. Start `npm run dev`. Use the shop at http://localhost:5173. The separate `preview:local` demo discards all work. Check the target database before entering real inventory.
2. The owner and editor each sign up at `/signup` and confirm their own email. With the console transport, confirmation links appear in the server terminal. Treat each one as private. Create the first full administrator using the instructions below.
3. As the owner, open **Admin → Admins → Add staff** at `/admin/admins`. Enter the editor’s verified email and keep **Catalog editor** selected. The editor can manage photos, products, prices, categories, stock, publishing and deletion. They cannot open orders, customer data, refunds, coupons, financial settings, staff accounts or invoice signatures. Remove staff access on the same page. To change roles, remove access first and grant the intended role.
4. The editor can open **Your account → Manage products** on a phone, or **Admin → Products** on a computer. Direct links are `/admin/products`, `/admin/products/new` and `/admin/categories`. Use a visible category. Give each listing a unique page address, descriptive text and an accurate stock count. Confirm the suggested SKU, MRP, price and weight. For options such as colour and size, generate variants and check each combination.
5. Add up to 12 photos, each at most 8 MB and 50 megapixels. Choose still JPEG, PNG, WebP or AVIF. Export HEIC as JPEG first. Describe each photo in the alt text. Move the cover to the first position and optionally associate photos with variants. Save with **Published** off to review the draft, then turn it on and save again. Check the listing in a signed-out window. **Featured** controls home page placement. Photos have public, unguessable URLs from upload time, even on draft listings. Never upload private material as product photos.

### Cloudflare R2 and Sharp

- Create a **private** standard R2 bucket. Disable public bucket access. The server also stores private invoice signatures in this bucket. In [Cloudflare’s R2 token settings](https://developers.cloudflare.com/r2/api/tokens/), generate **Object Read & Write** credentials limited to this bucket. Choose a separate production bucket for production inventory.
- Put `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` in the server environment. Use the S3 access key and secret. Keep them out of Git and the browser. The SDK uses the default Cloudflare account endpoint. Run `npm run check:launch` to check bucket access. Also test uploading a product, opening its full-size image and thumbnail and removing it in a test catalog.
- Leaving all four values blank in development stores files in the ignored `server/.media/` folder. Back it up. To switch, pause editing, set the R2 credentials and run `npm run media:migrate` from the computer holding those files. The script copies all managed photos, thumbnails and signatures in that folder to the specified private bucket, verifies bytes, skips identical copies and stops at conflicts. Local copies are retained. Restart the server and check the photos. Switching databases also requires transferring the listings separately.
- Sharp applies orientation and strips metadata. Photo uploads produce a WebP up to 1600 px and a smaller WebP for cards. The application serves immutable images through `/api/media/` with no bucket credentials in the client. R2 stores the files and the app serves cache misses. Signed-in full admins upload signatures separately as private PNGs. Earlier signatures are kept for historical invoices. Discarding an unsaved edit can leave an unreferenced file.
- Razorpay keys can stay blank during local catalog work. Production startup requires R2 and Razorpay credentials. Configure and verify Razorpay before accepting orders.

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
   `ADMIN_ALERT_EMAIL`, and the R2 and Razorpay values. (`VITE_` values are read at build time,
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
