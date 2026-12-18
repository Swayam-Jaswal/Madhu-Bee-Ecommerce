# Progress

_Last updated: 18 Dec 2026_

## Milestones

| # | Milestone | Status |
|---|---|---|
| — | Project setup: CLAUDE.md, PROGRESS.md, git | Done |
| M1 | Foundation | Planned; waiting for go-ahead, Node 26 and the Atlas connection strings |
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

## Next step

The owner upgrades Node to 26 and adds the Atlas connection strings to `.env`. They approve the M1 plan and the proposed packages, and answer open questions 1 and 2. Then build M1.
