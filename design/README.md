# Madhu-Bee — website design hand-off

Pure Himalayan beeswax candles, sold across India (INR, English).
This folder has **every design** for the Madhu-Bee website: 66 artboards and 117 extra states, 183 screenshots in all.
It is meant for a coding agent (Claude Code, Codex) or a developer who will build the site so it looks **exactly** like these designs.

- Storefront: 22 page designs, each drawn for **desktop (1440 px wide)** and **phone (390 px wide)**.
- Admin: 13 page designs, **desktop only** (1440 px wide). The packing slip is a printable A4 page.
- Brand: logo, colours, type, candle drawings and the shared parts (header, footer, product card, admin menu).

The full list of pages, routes, data, states and messages is in `spec/pages-and-data.md`. These designs follow that spec.

---

## 1. What is in this folder

| Folder / file | What it is | Use it for |
|---|---|---|
| `screenshots/` | PNG of every artboard at its full height, plus every alternative state in `states/` | **The look to match.** Compare your build against these. |
| `preview-html/` | Each artboard as a plain, standalone HTML page (inline CSS, no JavaScript). Open `preview-html/index.html` | **Exact values.** Open a page in a browser and use the inspector for sizes, spacing, colours, font sizes and copy. Links between pages work. |
| `source-dc/` | The original design files (`.dc.html`) and `canvas.json` | Sample data and state logic (each file's `<script>` holds the data the page shows and how states switch). |
| `design-tokens/` | `tokens.css` (CSS variables), `tokens.json`, `base-styles.css` (the shared button, input, chip and table classes the designs use) | Start your theme from these. |
| `assets/logo/` | `mark.svg`, `mark-on-dark.svg`, `favicon.svg`, app icons (dark and honey), logo lockups as transparent PNG (3×) | Logo, favicon, PWA/app icons, social images |
| `assets/candles/` | The candle drawings as SVG: pillar, jar, tealight, taper, gift set × natural/ivory × lit/unlit | Placeholders until real product photos exist, empty states, 404 page |
| `pages.json` | Machine-readable list of every artboard: title, route, size, screenshot, preview, source and states | Let the agent loop over pages |
| `spec/pages-and-data.md` | The original page and data spec | Behaviour, validation rules, data fields, messages |

**Order of truth:** screenshot (how it should look) → preview HTML (exact numbers) → source file (data and state logic) → spec (behaviour).
If a screenshot and the spec disagree on behaviour, follow the spec. If they disagree on looks, follow the screenshot.

### Screenshot scale
- Desktop storefront and admin: **1×** (1440 px wide image = 1440 CSS px).
- Phone storefront and brand components: **2×** (780 px wide image = 390 CSS px).

### File names
- `Home.png` = desktop Home, `M-Home.png` = phone Home, `A-Overview.png` = admin Overview.
- States: `Cart--state-empty.png` means the Cart page with its `state` set to `empty`. `Orders--empty-on.png` means the `empty` switch turned on.
- Each `preview-html/<name>.html` matches `screenshots/**/<name>.png`.

---

## 2. Design system

### Colour
| Token | Hex | Use |
|---|---|---|
| Ivory | `#FBF7EF` | Page background |
| Wax | `#F3EBDD` | Panels, admin sidebar, order summary, hover fill of outline buttons |
| Sand | `#EEE2CB` | Backdrop behind product images |
| Surface | `#FFFDF8` | Cards, inputs |
| Honey | `#E3B04B` | Accent: "Buy now", badges, cart count, progress bars |
| Honey deep | `#D19A33` | Logo outline and wings, honey button hover |
| Amber | `#8A5A0E` | Links, small uppercase labels, discounts, link hover |
| Amber mid | `#A66F14` | Revenue chart bars, big amber numbers |
| Propolis | `#2B2016` | Text, primary buttons, dark sections, footer |
| Propolis hover | `#4A3A28` | Primary button hover |
| Muted | `#6E5F4E` | Secondary text |
| Line | `#E4D9C6` | Card outlines, dividers |
| Line soft | `#EFE6D6` | Table row dividers |
| Input border | `#9C8B70` | Inputs, selects, outline chips |
| Error | `#A3361F` | Errors and destructive buttons |
| On dark | `#F3EBDD` / `#C9B89D` | Text / secondary text on Propolis |
| WhatsApp | `#1FA855` | Floating chat button |

Status chips (background / text): Confirmed, To ship `#F6E6C2 / #6B4510` · Shipped `#DCE6F0 / #35587A` · Delivered, Active, Published `#E1E9D5 / #4E6B2E` · Cancelled, Blocked, Expired `#F3DDD6 / #A3361F` · Refunded `#E9E2EE / #5E4A72` · Unpaid, Draft, Inactive `#EDE7DC / #5A4D40`. Every chip has a small dot before its label.

### Type
- **Fraunces** (display serif) for headings, product names, prices in big places and the logo. Google Fonts: `Fraunces:ital,opsz,wght@0,9..144,300..600;1,9..144,300..600`. Letter spacing `-0.015em`. Big headings use weight 300, titles 400, small titles 500. Keep optical sizing on (the browser default).
- **Inter** for everything else: body, buttons, labels, prices in lists, tables. Google Fonts: `Inter:wght@400;500;600`. Inter carries the ₹ sign.
- Small uppercase labels ("eyebrows"): Inter 12 px, weight 600, letter spacing `0.12em`–`0.14em`, Amber.
- Rough scale (desktop / phone): hero 72–80 / 42–46 px · page title 48–52 / 34–38 px · section title 40–44 / 30–36 px · card and panel titles 24–32 / 22–24 px · body 15–17 px · small 13–14 px. Admin: page title 36 px, panel title 22 px, KPI numbers 32 px. Read exact sizes from `preview-html/`.

### Shape and depth
- Buttons and chips are **pills** (`border-radius: 999px`). Inputs `10px`. Cards `16px`. Admin panels `14px`. Images `8px`.
- Borders are drawn as inset rings, e.g. `box-shadow: inset 0 0 0 1px #E4D9C6` for cards and `inset 0 0 0 1.5px #2B2016` for outline buttons.
- One shadow, for floating things (WhatsApp button, drawers, dialogs): `0 8px 24px rgba(43, 32, 22, 0.28)`.
- Product images: 4:5 frame on Sand, image centred.

### Layout
- Desktop: content up to 1280 px wide, centred, 40 px side padding.
- Phone: 20 px side padding. Chip rows and tabs scroll sideways with the scrollbar hidden.
- Admin: 248 px left menu on Wax, main area with `32px 40px 64px` padding.
- Storefront buttons and inputs are 52 px tall; admin inputs 44 px, admin buttons 40 px. Tap targets at least 44 px.
- Each page fills the window height; the footer sits at the bottom on short pages.

### Breakpoints
The designs are drawn at 1440 and 390. Suggested: use the **phone layout below 768 px** and the **desktop layout from 1024 px**; between them use the desktop layout with narrower columns (2-column product grid, header nav may wrap or move into the menu). Check the build at 1440, 1280, 1024, 768, 390 and 360.

---

## 3. Shared parts

| Part | Where to look | Notes |
|---|---|---|
| Announcement bar | top of every storefront screenshot | Propolis bar, short message ("Free shipping on orders above ₹999"). |
| Header (desktop) | `01-brand/Header.png` | Search left, logo centred, account and cart right, 8-item nav row below. Active nav item underlined in Honey. Cart shows a Honey count badge. |
| Header (phone) | `01-brand/HeaderM.png` | Menu, search, logo, account, cart. |
| Footer | `01-brand/Footer.png`, `01-brand/FooterM.png` | Propolis with a faint honeycomb pattern; Shop / Help / Policies / Contact columns; "Secure payments by Razorpay". |
| WhatsApp button | bottom-right of every storefront page | Fixed to the window, 56 px green circle. |
| Product card | `01-brand/ProductCard.png` | 4:5 image on Sand, badge (e.g. "Sold out", "−8%"), category eyebrow, Fraunces name, price "From ₹549" with MRP struck through and discount in Amber, colour dots. |
| Mini cart | `MiniCart.png`, `M-MiniCart.png` | Right drawer on desktop, bottom sheet on phone, opened after "Add to cart". Free-shipping progress bar. |
| Admin menu | `01-brand/AdminNav.png` | Logo + "ADMIN" tag, icon + label items, active item on a light fill, order count badge, "View store", signed-in admin at the bottom. |
| Logo | `01-brand/Logo.png`, `assets/logo/` | See section 6. |
| Candle drawings | `01-brand/Candle.png`, `assets/candles/` | Stand-ins for product photos. |

Icons are simple line icons (1.6–1.8 px stroke, round caps), drawn inline in the designs. Any matching line icon set (for example Lucide) is fine; copy the inline SVG from `preview-html/` where an exact match matters.

---

## 4. Page list

Routes come from the spec. "States" are other versions of the same page; their screenshots are in the `states/` folder next to the page's screenshot.

### Storefront · desktop (`screenshots/02-storefront-desktop/`)
| Page | Route | Screenshot | States (in `states/`) |
|---|---|---|---|
| Home | `/` | `Home.png` | — |
| Shop · Category · Search | `/shop · /shop/:categorySlug · /search?q=` | `Shop.png` | mode: category, mode: search, mode: no-match, mode: no-results |
| Product | `/products/:slug` | `Product.png` | state: low stock, state: sold out, colour: Ivory |
| Mini cart | `drawer on every storefront page` | `MiniCart.png` | empty: on |
| Cart | `/cart` | `Cart.png` | state: empty, state: store paused, coupon: none, coupon: error |
| Checkout | `/checkout` | `Checkout.png` | state: opening payment, state: payment cancelled, state: payment failed, state: cart changed, state: could not start, state: store paused |
| Order success | `/order/:id/success` | `OrderSuccess.png` | state: still confirming, state: taking longer |
| Account | `/account` | `Account.png` | signIn: Google only |
| My orders | `/account/orders` | `Orders.png` | empty: on |
| Order details | `/account/orders/:id` | `OrderDetails.png` | status: Confirmed, status: Delivered, status: Cancelled, status: Refunded |
| Addresses | `/account/addresses` | `Addresses.png` | state: empty, state: 5 saved |
| Log in | `/login` | `Login.png` | message: wrong email or password, message: unfinished sign-up, message: uses Google, message: blocked, message: too many attempts, fromCheckout: off |
| Sign up | `/signup` | `Signup.png` | state: check your email, state: account exists, state: uses Google, state: email failed |
| Complete sign-up | `/complete-signup?token=…` | `CompleteSignup.png` | state: link expired |
| Forgot password | `/forgot-password` | `ForgotPassword.png` | state: link sent |
| Reset password | `/reset-password?token=…` | `ResetPassword.png` | state: link expired |
| Our story | `/about` | `About.png` | — |
| Candle care guide | `/candle-care` | `CandleCare.png` | — |
| FAQ | `/faq` | `FAQ.png` | — |
| Contact | `/contact` | `Contact.png` | state: sent, state: failed |
| Policy pages | `/shipping-policy · /refund-policy · /privacy-policy · /terms` | `Policy.png` | policy: Refund & cancellation policy, policy: Privacy policy, policy: Terms of service |
| Not found / error | `any unknown address, and errors` | `NotFound.png` | state: error |

### Storefront · phone (`screenshots/03-storefront-mobile/`)
| Page | Route | Screenshot | States (in `states/`) |
|---|---|---|---|
| Home · mobile | `/` | `M-Home.png` | — |
| Shop · Category · Search · mobile | `/shop · /shop/:categorySlug · /search?q=` | `M-Shop.png` | mode: category, mode: search, mode: no-match, mode: no-results, mode: filters open |
| Product · mobile | `/products/:slug` | `M-Product.png` | state: low stock, state: sold out, colour: Ivory |
| Mini cart · mobile | `drawer on every storefront page` | `M-MiniCart.png` | empty: on |
| Cart · mobile | `/cart` | `M-Cart.png` | state: empty, state: store paused, coupon: none, coupon: error |
| Checkout · mobile | `/checkout` | `M-Checkout.png` | state: opening payment, state: payment cancelled, state: payment failed, state: cart changed, state: could not start, state: store paused |
| Order success · mobile | `/order/:id/success` | `M-OrderSuccess.png` | state: still confirming, state: taking longer |
| Account · mobile | `/account` | `M-Account.png` | signIn: Google only |
| My orders · mobile | `/account/orders` | `M-Orders.png` | empty: on |
| Order details · mobile | `/account/orders/:id` | `M-OrderDetails.png` | status: Confirmed, status: Delivered, status: Cancelled, status: Refunded |
| Addresses · mobile | `/account/addresses` | `M-Addresses.png` | state: empty, state: 5 saved |
| Log in · mobile | `/login` | `M-Login.png` | message: wrong email or password, message: unfinished sign-up, message: uses Google, message: blocked, message: too many attempts, fromCheckout: off |
| Sign up · mobile | `/signup` | `M-Signup.png` | state: check your email, state: account exists, state: uses Google, state: email failed |
| Complete sign-up · mobile | `/complete-signup?token=…` | `M-CompleteSignup.png` | state: link expired |
| Forgot password · mobile | `/forgot-password` | `M-ForgotPassword.png` | state: link sent |
| Reset password · mobile | `/reset-password?token=…` | `M-ResetPassword.png` | state: link expired |
| Our story · mobile | `/about` | `M-About.png` | — |
| Candle care guide · mobile | `/candle-care` | `M-CandleCare.png` | — |
| FAQ · mobile | `/faq` | `M-FAQ.png` | — |
| Contact · mobile | `/contact` | `M-Contact.png` | state: sent, state: failed |
| Policy pages · mobile | `/shipping-policy · /refund-policy · /privacy-policy · /terms` | `M-Policy.png` | policy: Refund & cancellation policy, policy: Privacy policy, policy: Terms of service |
| Not found / error · mobile | `any unknown address, and errors` | `M-NotFound.png` | state: error |

### Admin · desktop (`screenshots/04-admin/`)
| Page | Route | Screenshot | States (in `states/`) |
|---|---|---|---|
| Overview | `/admin` | `A-Overview.png` | — |
| Orders | `/admin/orders` | `A-Orders.png` | empty: on |
| Order details | `/admin/orders/:id` | `A-OrderDetails.png` | status: To ship, status: Delivered, status: Cancelled, status: Refunded, status: Unpaid, flag: Stock conflict, flag: Amount mismatch, flag: Duplicate payment, dialog: mark as shipped, dialog: cancel & refund, dialog: refund, dialog: refund error |
| Packing slip (print) | `/admin/orders/:id/packing-slip` | `A-PackingSlip.png` | — |
| Products | `/admin/products` | `A-Products.png` | empty: on, showMenu: on |
| Product editor | `/admin/products/new · /admin/products/:id` | `A-ProductEditor.png` | unsaved: off |
| Categories | `/admin/categories` | `A-Categories.png` | empty: on |
| Coupons | `/admin/coupons` | `A-Coupons.png` | empty: on |
| Coupon editor | `/admin/coupons/new · /admin/coupons/:id` | `A-CouponEditor.png` | — |
| Customers | `/admin/customers` | `A-Customers.png` | empty: on |
| Customer details | `/admin/customers/:id` | `A-CustomerDetails.png` | status: Blocked, confirmBlock: on |
| Admins | `/admin/admins` | `A-Admins.png` | confirmRemove: on |
| Settings | `/admin/settings` | `A-Settings.png` | — |

### Brand and shared components (`screenshots/01-brand/`)
| Page | Route | Screenshot | States (in `states/`) |
|---|---|---|---|
| Brand board & logo | — | `Main.png` | — |
| Logo | — | `Logo.png` | — |
| Candle illustration | — | `Candle.png` | — |
| Product card | — | `ProductCard.png` | — |
| Header · mobile | — | `HeaderM.png` | — |
| Footer · mobile | — | `FooterM.png` | — |
| Admin menu | — | `AdminNav.png` | — |
| Header · desktop | — | `Header.png` | — |
| Footer · desktop | — | `Footer.png` | — |

---

## 5. Behaviour the screenshots can't show

- **Hover:** links turn Amber (`#8A5A0E`); primary buttons go to `#4A3A28`; outline buttons fill with Wax; Honey buttons go to `#D19A33`. See `design-tokens/base-styles.css`.
- **Focus:** not drawn in the designs. Use a visible ring, e.g. `outline: 2px solid #8A5A0E; outline-offset: 2px`, on every focusable element.
- **Overlays:** the mini cart drawer, phone filter sheet (`M-Shop--mode-filters-open`), admin dialogs (`A-OrderDetails--dialog-…`, `A-CustomerDetails--confirmBlock-on`, `A-Admins--confirmRemove-on`) and the WhatsApp button are fixed to the window. In full-height screenshots they appear at the top or bottom of the image; in the real site they sit in the visible window over a dimmed page.
- **Admin chart:** hovering a bar shows that day's value above the chart; "Show as table" swaps the chart for a table. One measure per chart (revenue and orders are separate charts).
- **Messages:** after actions, a short confirmation appears (see spec, "Short confirmation messages after actions"). Form errors show under the field in Error red with the field outlined in red.
- **Packing slip:** print stylesheet for A4 portrait, white paper, no app chrome.

## 6. Logo

- The mark is a honeycomb hexagon holding a candle flame. Two cuts across the flame and two wings make it a bee.
- The wordmark is "Madhu•Bee" in Fraunces 500, letter spacing `-0.015em`. The dot between the words is a small Honey hexagon (an inline SVG). The tagline "PURE HIMALAYAN BEESWAX" is Inter 600, uppercase, letter spacing `0.17em`, Muted.
- For HTML, build the lockup from `mark.svg` + live text, exactly as in `preview-html/Logo.html` (horizontal) or the brand board. Use the PNG lockups for emails and social images.
- On dark backgrounds use `mark-on-dark.svg` and On dark text.
- `favicon.svg` and the app icons are the mark on a rounded square.

## 7. Content and formatting

- Money: Indian grouping with the ₹ sign and no decimals for whole rupees: `₹1,24,560` (`new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`). Prices include taxes.
- Dates: `18 Dec 2026`; with time: `15 Dec 2026, 7:42 pm`. Date pickers should show the same format, never `12/01/2026`.
- Order numbers: `MB-100023`. Phone numbers: `98765 43210`. Pincodes: 6 digits.
- Text in **square brackets** is a placeholder for a detail the owner will supply: `[Store email]`, `[Phone number]`, `[Store address, city, state, pincode]`, `[Legal business name]`, `[Grievance officer]`, `[your-domain]`, `[RAZORPAY_ID]`. Keep them as configurable values, not hard-coded text.
- Policy text marked **[EDIT]** is draft wording the owner must check.
- All product names, prices, customers and orders are sample data (also in the spec). Load real data from the backend.
- The candle drawings stand in for product photos. Build image slots for real photos (4:5, on Sand) and use the SVGs only as fallbacks.

## 8. Reading the source files (`source-dc/`)

Each `.dc.html` is one artboard. Inside `<x-dc>` is an HTML template with inline styles:
- `{{name}}` fills in a value computed by `renderVals()` in the file's `<script>`.
- `<sc-if value="{{x}}">…</sc-if>` shows its content only when `x` is true; `<sc-for list="{{items}}" as="it">…</sc-for>` repeats it for each item.
- `<dc-import name="Header" cart="{{count}}">` places another file (here `Header.dc.html`) with those values.
- `data-props` on the script lists the page's states (for example `state: items | empty | store paused`). Each state's screenshot is in `screenshots/**/states/`.
- `canvas.json` is the board layout of the design canvas; you don't need it to build the site.

You don't need to run these files: `preview-html/` already has every one of them rendered to plain HTML.

## 9. Suggested prompt for your coding agent

> Build the Madhu-Bee storefront and admin from the design hand-off in `madhu-bee-design/`. Read `README.md` first, then `spec/pages-and-data.md`.
> Match the screenshots in `screenshots/` pixel for pixel at 1440 px (desktop) and 390 px (phone), using exact values from `preview-html/` (open them and inspect) and the tokens in `design-tokens/`.
> Build shared components first (header, footer, product card, buttons, inputs, chips, status chips, admin menu, tables), then pages one by one, then every state listed in `pages.json`.
> After each page, take a screenshot of your build at the same width and compare it with the design; fix differences in spacing, type size, colour and alignment before moving on.
> Use Fraunces and Inter from Google Fonts, the SVGs in `assets/`, and keep every `[placeholder]` as a configurable value.
