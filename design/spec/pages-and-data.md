# Madhu-Bee — Pages & Data (for frontend design)

**Website:** Madhu-Bee — pure Himalayan beeswax. An online store for beeswax candles, selling across India.
**Who uses it:** shoppers (logged out or logged in) and store admins.
**Currency / language:** INR / English.

This file lists every page and shared element of the website, the data each one shows, the inputs it collects, and the states and messages it needs. It contains no visual direction.

**Conventions**
- Text in quotes is wording to show. `[EDIT]` marks placeholder copy the owner will replace.
- Money: Indian rupees with Indian digit grouping — ₹1,299 · ₹1,25,000. Paise only when not zero — ₹149.80.
- Dates: 18 Dec 2026 · with time: 18 Dec 2026, 6:37 pm (India time).
- Every page that loads data also has a loading state and an error state ("Something went wrong. Try again.").
- Provided by other companies, not designed here: the Razorpay payment window and Google's "Continue with Google" button.
- Field limits (e.g. "max 200 characters") are listed so forms can show counters and errors. `*` = required field.

---

## Page count

**39 pages: 26 storefront + 13 admin.**
Shop, Category and Search are the same page type, and the four policy pages are one page type, so there are **34 distinct page types**.

| # | Page | Route | Who can open it |
|---|---|---|---|
| 1 | Home | `/` | everyone |
| 2 | Shop (all products) | `/shop` | everyone |
| 3 | Category | `/shop/:categorySlug` | everyone |
| 4 | Search results | `/search?q=` | everyone |
| 5 | Product | `/products/:slug` | everyone |
| 6 | Cart | `/cart` | everyone |
| 7 | Checkout | `/checkout` | logged-in customers |
| 8 | Order success | `/order/:id/success` | logged-in customers |
| 9 | Account (profile & security) | `/account` | logged-in customers |
| 10 | My orders | `/account/orders` | logged-in customers |
| 11 | Order details | `/account/orders/:id` | logged-in customers (own orders) |
| 12 | Addresses | `/account/addresses` | logged-in customers |
| 13 | Log in | `/login` | everyone |
| 14 | Sign up | `/signup` | everyone |
| 15 | Complete sign-up (choose a password) | `/complete-signup` | anyone with the email link |
| 16 | Forgot password | `/forgot-password` | everyone |
| 17 | Reset password | `/reset-password` | anyone with the email link |
| 18 | About / Our story | `/about` | everyone |
| 19 | Candle care guide | `/candle-care` | everyone |
| 20 | FAQ | `/faq` | everyone |
| 21 | Contact | `/contact` | everyone |
| 22 | Shipping policy | `/shipping-policy` | everyone |
| 23 | Refund & cancellation policy | `/refund-policy` | everyone |
| 24 | Privacy policy | `/privacy-policy` | everyone |
| 25 | Terms of service | `/terms` | everyone |
| 26 | Not found / error | any unknown address | everyone |
| 27 | Admin overview | `/admin` | admins |
| 28 | Orders | `/admin/orders` | admins |
| 29 | Order details (admin) | `/admin/orders/:id` | admins |
| 30 | Packing slip (printable) | `/admin/orders/:id/packing-slip` | admins |
| 31 | Products | `/admin/products` | admins |
| 32 | Product editor | `/admin/products/new`, `/admin/products/:id` | admins |
| 33 | Categories | `/admin/categories` | admins |
| 34 | Coupons | `/admin/coupons` | admins |
| 35 | Coupon editor | `/admin/coupons/new`, `/admin/coupons/:id` | admins |
| 36 | Customers | `/admin/customers` | admins |
| 37 | Customer details | `/admin/customers/:id` | admins |
| 38 | Admins | `/admin/admins` | admins |
| 39 | Settings | `/admin/settings` | admins |

Logged-out visitors who open a "logged-in customers" page are sent to Log in, then back to the page.

---

## Shared storefront elements

### Announcement bar
On every storefront page, only when switched on in Settings.
- Text, e.g. "Free shipping on orders above ₹999"
- Optional link

### Header
On every storefront page.
- Logo / store name "Madhu-Bee" and tagline "pure Himalayan beeswax" (logo not yet supplied)
- Navigation: Shop · each active category (name) · Our story · Candle care
- Search box: "Search candles" → Search results page
- Account:
  - logged out: "Log in"
  - logged in: customer's first name (and Google photo, if they signed in with Google), with links: My orders · Addresses · Account · Admin (admins only) · Log out
- Cart icon with item count (total quantity in the cart)

### Mini cart
Opens from the cart icon, and right after "Add to cart".
- Each line: product image, product name, variant (e.g. "Natural / Medium"), unit price, quantity (changeable, 1 to 10 or the stock left, whichever is lower), line total, remove
- Line notices: "Only 2 left — quantity updated" · "No longer available — removed"
- Free shipping: "Add ₹201 more for free shipping" / "You've unlocked free shipping"
- Subtotal; applied coupon code and discount (if any)
- Buttons: "View cart" · "Checkout"
- Empty: "Your cart is empty" + "Shop candles"

### Footer
On every storefront page.
- Store name and tagline
- Shop: Shop all · each active category
- Help: About · Candle care · FAQ · Contact
- Policies: Shipping · Refund & cancellation · Privacy · Terms
- Contact: email, phone, address
- Social: Instagram, Facebook, WhatsApp (only those that are set)
- "Secure payments by Razorpay"
- "© 2026 Madhu-Bee"

### WhatsApp chat button
On every storefront page, only when a WhatsApp number is set. Opens a WhatsApp chat with the store.

### Product card
Used on Home, Shop, Category, Search and the Product page ("You may also like").
- Main image, plus a second image when the product has one
- Product name; category name
- Price: "₹549", or "From ₹549" when the variants have different prices
- When discounted: also the MRP (e.g. ₹599) and the discount ("−8%")
- Colours available: up to 6 (each: colour value + name), then "+2" for the rest
- "Sold out" when nothing is in stock
- "Add to cart" — only for products with a single variant; other products open the product page
- Opens the product page

### Short confirmation messages after actions
"Added to cart" · "Removed from cart" · "Coupon applied" · "Coupon removed" · "Saved" · "Address saved" · "Logged out" · "Payment cancelled — your cart is saved." · "Some items in your cart changed. Please review."

---

## Storefront pages

### 1. Home — `/`
Sections:
1. Opening banner: headline `[EDIT]`, short line `[EDIT]`, button "Shop candles", image
2. Featured candles: up to 8 product cards
3. Shop by category: each active category — image, name, link
4. Why beeswax: 3–4 points, each a title + short text `[EDIT]`
5. Our story: short text `[EDIT]`, image, link "Read our story"
6. Bestsellers: up to 8 product cards
7. Candle care: short text `[EDIT]`, link "Candle care guide"
8. Instagram link (if set)

### 2–4. Product listing — Shop `/shop`, Category `/shop/:categorySlug`, Search `/search?q=`
One page type, used three ways.
- Heading:
  - Shop: "All candles"
  - Category: category name, description, image
  - Search: "Results for “honey”" with the search box filled in
- Breadcrumbs: Home / Shop / Category name
- Result count: "57 candles"
- Filters:
  - Category: active categories
  - Colour: colours available in the current results (colour value + name)
  - Price: Under ₹500 · ₹500–1,000 · ₹1,000–2,000 · ₹2,000+
  - "In stock only"
  - Active filters listed, each removable, plus "Clear all"
- Sort: Featured · Newest · Price: low to high · Price: high to low · Bestselling
- Product cards: 24 at a time, "Load more", "Showing 24 of 57"
- Empty:
  - after filtering: "No candles match these filters." + "Clear filters"
  - search: "No results for “xyz”." + "Browse all candles"
- Unknown category → Not found page

### 5. Product — `/products/:slug`
- Breadcrumbs: Home / Category / Product name
- Images: up to 12, each with alt text; every image can be opened full size. Some images belong to an option value (e.g. "Ivory") and come first when that value is selected.
- Product name; short description
- Price of the selected variant, e.g. "₹799"; when discounted, also the MRP and "−6%"; always the line "MRP ₹849 (incl. of all taxes)"
- Options (0 to 3), for example:
  - Color: Natural, Ivory (each has a colour value + name)
  - Size: Small, Medium, Large
  - Pack: Pack of 6, Pack of 12, Pack of 24
  - Each value is selected, available, or unavailable (no stock in that combination)
- Stock line: "Only 3 left" (when low) · "Sold out"
- Quantity: 1 to 10 (or the stock left, if lower)
- Buttons: "Add to cart" · "Buy now" (goes straight to checkout) · "Sold out" (disabled) when the selected variant has no stock
- Delivery line: "Free shipping above ₹999 · Ships in 1–2 business days"
- Highlights: up to 6 short points
- Information sections:
  - Description (paragraphs)
  - Details: wax type, wick, scent, burn time (hours), dimensions, net weight (g), country of origin — values follow the selected variant
  - Candle care (text)
  - Shipping & returns (short summary + link to the policies)
- Product information (legally required on the page): generic name ("Beeswax candle"), net quantity ("400 g"), MRP incl. of all taxes, country of origin ("India"), manufactured & packed by (legal name + full address), consumer care (email + phone)
- You may also like: 4 product cards from the same category
- Cases: product with no options (no option choices shown) · every variant sold out · unpublished or unknown product → Not found page
- The selected variant is part of the page address, so a link can open a specific colour or size.

### 6. Cart — `/cart`
- Heading "Your cart" + item count
- Each line: image, product name (links to the product), variant, unit price, MRP when discounted, quantity (1 to the maximum allowed), line subtotal, coupon discount on the line (when a coupon applies), line total, remove
- Line notices: "Only 2 available — quantity updated" · "No longer available — removed" · "Sold out — removed"
- Coupon:
  - "Coupon code" input + "Apply"
  - Applied: code + description (e.g. "WELCOME10 — 10% off your first order") + "Remove"
  - Errors: "This code isn't valid" · "This code isn't active yet" · "This code has expired" · "This code has been fully used" · "Add ₹X more to use this code" · "You've already used this code" · "This code is for first orders only"
- Order summary: Subtotal · Discount (−₹100, with code) · Shipping (₹99 or "Free") · Total · "Prices include all taxes"
- Free shipping: "Add ₹201 more for free shipping" / "You've unlocked free shipping"
- Buttons: "Checkout" (logged-out shoppers are asked to log in first) · "Continue shopping"
- Store paused: the closed message (e.g. "We are taking a short break. Orders reopen soon.") and no checkout
- Empty: "Your cart is empty" + "Shop candles"

### 7. Checkout — `/checkout` (logged in)
- **Delivery address**
  - Saved addresses (up to 5): full name, mobile, address lines, landmark, city, state, pincode, "Default"; one is selected
  - "Add a new address" (Address form, below)
- **Gift note** (optional, max 200 characters): "Add a gift note"
- **Review**
  - Each line: image, name, variant, quantity, line total
  - Coupon (same as on the cart page)
  - Subtotal · Discount · Shipping · Total · "incl. of all taxes"
- **Pay**
  - Button: "Pay ₹1,398"
  - "Secure payment by Razorpay — UPI, cards, netbanking, wallets"
  - Pressing Pay opens Razorpay's own payment window.
- States and messages:
  - Working: "Opening secure payment…"
  - Payment window closed: "Payment cancelled — your cart is saved."
  - Payment failed: the reason from Razorpay + "Try again"
  - Cart changed since it was priced: "Some items changed — please review" + what changed (price changed · quantity reduced · item removed · coupon no longer valid) + updated totals
  - Store paused: the closed message and no Pay button
  - "We couldn't start the payment. Please try again."

**Address form** (used on Checkout and Addresses)
- Full name* (2–60 characters)
- Mobile number* (10 digits, starting with 6–9)
- Address line 1* (max 120) · Address line 2 (max 120) · Landmark (max 80)
- City* (max 60)
- State* (one of India's 36 states and union territories)
- Pincode* (6 digits)
- "Make this my default address"
- Field errors, e.g. "Enter a valid 10-digit mobile number" · "Enter a valid 6-digit pincode"

### 8. Order success — `/order/:id/success` (logged in)
- Confirmed:
  - "Thank you! Your order is confirmed."
  - Order number "MB-100023"; "We've sent a confirmation to ananya@example.com"
  - Items: image, name, variant, quantity
  - Total paid
  - Delivery address
  - "Ships in 1–2 business days · Delivered in 3–7 business days"
  - Buttons: "View order" · "Continue shopping"
- Still confirming (up to a minute): "Confirming your payment…"
- Taking longer: "We're confirming your payment. You'll get an email shortly — see My orders."

### 9. Account — `/account` (logged in)
- Account sections: Profile · My orders · Addresses · Log out
- Profile: name (editable), email (not editable), mobile number (editable, optional), Google photo (if signed in with Google); "Save"
- Password:
  - Account has a password: Current password*, New password* (8–64 characters), Confirm new password* → "Change password"; note "You'll be signed out on your other devices."
  - Google-only account: "Set a password" with New password* and Confirm*
- Delete account:
  - "Deleting your account removes your profile and saved addresses. Your past orders are kept for tax records."
  - Type "DELETE" to confirm, plus password (if the account has one) → "Delete my account"

### 10. My orders — `/account/orders` (logged in)
- Each order: order number, date placed, status (Confirmed · Shipped · Delivered · Cancelled · Refunded), item images, number of items, total, "View"
- Empty: "No orders yet." + "Shop candles"

### 11. Order details — `/account/orders/:id` (logged in, own orders)
- Order number, date placed, status
- Progress: Confirmed (date) → Shipped (date) → Delivered (date); or Cancelled / Refunded (date)
- Tracking (once shipped): courier, tracking number, "Track package"
- Items: image, name, variant, unit price, quantity, line total
- Gift note (if any)
- Summary: subtotal, discount (with code), shipping, total
- Delivery address
- Refund (if any): amount + "Processing" or "Refunded to your original payment method"
- Documents: "Download invoice" (after shipping, when invoices are on) · "Download credit note" (after a refund) · otherwise "Print order summary"
- "Need help with this order? Contact us" (opens Contact with the order number filled in)

### 12. Addresses — `/account/addresses` (logged in)
- Saved addresses (up to 5): full name, mobile, address lines, landmark, city, state, pincode, "Default"; actions "Edit" · "Delete" · "Set as default"
- "Add address" (Address form); with 5 saved: "You can save up to 5 addresses."
- Empty: "No saved addresses yet."

### 13. Log in — `/login`
- "Continue with Google" (Google's button)
- Or: Email*, Password*, "Forgot password?" link, "Log in"
- "New here? Create an account" → Sign up
- When sent here from checkout: "Log in to continue to checkout"
- Messages:
  - "Wrong email or password."
  - "Finish creating your account — we've emailed you a link." + "Resend link"
  - "This account uses Google sign-in."
  - "Your account has been blocked. Please contact us."
  - "Too many attempts. Please try again in a few minutes."

### 14. Sign up — `/signup`
- "Continue with Google"
- Or: Name* (2–60), Email*, "Continue"; note "We'll email you a link to set your password."
- "Already have an account? Log in"
- After submitting: "Check your email" — "We sent a link to ananya@example.com. It expires in 24 hours." + "Resend link" + "Use a different email"
- Messages:
  - "An account with this email already exists — log in instead."
  - "This email uses Google sign-in."
  - "We couldn't send the email. Please try again."

### 15. Complete sign-up — `/complete-signup?token=…` (from the email link)
- "Choose a password": Password* (8–64 characters), Confirm password*, "Create account"
- Link expired or already used: "This link has expired or was already used." + Email* + "Send a new link"
- After success the customer is logged in.

### 16. Forgot password — `/forgot-password`
- Email*, "Send reset link"
- Sent: "If an account exists for ananya@example.com, we've sent a reset link. It expires in 1 hour."

### 17. Reset password — `/reset-password?token=…` (from the email link)
- New password* (8–64 characters), Confirm password*, "Reset password"
- Expired: "This link has expired." + "Request a new link"
- After success the customer is logged in.

### 18. About / Our story — `/about`
- Heading `[EDIT]`; intro paragraph `[EDIT]`
- 3 story sections, each a heading, text and image `[EDIT]` (e.g. the Himalayan beekeepers · how the candles are made · what we stand for)
- "Shop candles"

### 19. Candle care guide — `/candle-care`
- Heading and intro `[EDIT]`
- Care tips, each a title and short text `[EDIT]` — e.g. the first burn · trimming the wick · how long to burn · keeping away from drafts · never leaving a candle unattended · storing candles · the white "bloom" on beeswax
- "Shop candles"

### 20. FAQ — `/faq`
- Question groups, each with questions and answers `[EDIT]`:
  - Orders & shipping (Where do you ship? How long does delivery take? How do I track my order?)
  - Payments (Which payment methods do you accept? Do you offer cash on delivery? — no)
  - Cancellations & refunds
  - About our candles (What is pure beeswax? How long do they burn? Are they scented?)
  - Account (Do I need an account? How do I reset my password?)
- "Still have a question? Contact us"

### 21. Contact — `/contact`
- Store contact: email, phone, address, WhatsApp (if set)
- Grievance officer: name, email, phone
- Form: Name*, Email*, Mobile number (optional), Order number (optional; filled in when coming from an order), Message* (max 2000 characters), "Send message"
- Sent: "Thanks — we'll get back to you soon."
- Failed: "We couldn't send your message. Please email us at {store email}."

### 22–25. Policy pages — Shipping `/shipping-policy`, Refund & cancellation `/refund-policy`, Privacy `/privacy-policy`, Terms `/terms`
One page type, four pages. Each has a title, a "Last updated" date, and sections with headings, paragraphs and lists `[EDIT]`.
- Shipping: where we ship (India only) · shipping charges (₹99; free above ₹999) · dispatch time · delivery time · tracking · damaged in transit
- Refund & cancellation: cancelling before shipping (full refund) · damaged or defective items (report within 48 hours with photos → replacement or refund) · items that can't be returned (used candles) · refund timelines · how to ask for a refund
- Privacy: what we collect · why · payments (handled by Razorpay; we never store card details) · Google sign-in · cookies (one essential session cookie, no tracking) · who we share data with (courier, payment and email providers) · how long we keep data · your rights (access, correction, deletion) · grievance officer
- Terms: using the site · products and prices (incl. of all taxes) · orders and payment · shipping · cancellations and refunds · intellectual property · liability · governing law · contact

### 26. Not found / error — any unknown address
- Not found: "We couldn't find that page." + search box + "Home" + "Shop candles"
- Error (something failed to load): "Something went wrong." + "Try again" + "Home"

---

## Admin

### Shared admin elements
- Navigation: Overview · Orders (with the number of orders to ship) · Products · Categories · Coupons · Customers · Admins · Settings
- "View store" link
- Signed-in admin's name + "Log out"
- Access denied (a non-admin opens an admin page): "You don't have access to this page." + "Go to store"
- Every action that changes data asks for confirmation where noted below, and shows "Saved" or an error afterwards.

### 27. Admin overview — `/admin`
- Period: Today · 7 days · 30 days · 90 days
- Key numbers: Revenue · Orders · Average order value · New customers · Refunds (count and amount)
- Daily chart: revenue and number of orders per day for the period
- To ship: paid orders, oldest first — order number, paid date, customer name, number of items, total, waiting time ("2 days") + "View all"
- Needs attention: order number, reason ("Stock conflict" · "Amount mismatch" · "Duplicate payment"), date
- Low stock: product, variant, SKU, stock left
- Top products: product name, units sold
- Top coupons: code, times used, total discount
- Recent orders: order number, customer, total, status, date
- Empty: "Nothing to ship right now." · "No orders need attention." · "No low-stock items." · "No sales in this period."

### 28. Orders — `/admin/orders`
- Status groups with counts: To ship · Shipped · Delivered · Cancelled & refunded · Needs attention · Unpaid ("payment started but not completed")
- Search: order number or email; date range (from – to)
- Each order: order number, date, customer name + email, number of items, total, status, payment method (UPI · Card · Netbanking · Wallet), needs-attention marker
- 20 per page: "Showing 1–20 of 134"
- Empty: "No orders here."

### 29. Order details (admin) — `/admin/orders/:id`
- Order number, status, placed date, paid date
- Needs-attention notice (when flagged), with reason and explanation:
  - Stock conflict: "Paid, but the stock ran out before it could be reserved. Refund it, or mark it resolved if you can still fulfil it."
  - Amount mismatch: "The amount received doesn't match the order total. Check this payment in Razorpay."
  - Duplicate payment: "A second payment arrived for this order. Refund the extra payment from the Razorpay dashboard."
  - Actions: "Cancel & refund" · "Mark resolved"
- Customer: name, email, mobile, link to the customer's profile
- Shipping address + "Copy address"
- Gift note (if any)
- Items: image, name, variant, SKU, unit price, MRP, quantity, subtotal, discount, line total
- Pricing: subtotal, coupon (code + description), discount, shipping, total
- Payment: method, amount paid, paid at, Razorpay payment ID, Razorpay order ID
- Shipment: courier, tracking number, tracking link, shipped at, delivered at
- Refund: amount, status (Pending · Processed · Failed), Razorpay refund ID, dates
- Documents: invoice number + date + "Download invoice"; credit note number + date + "Download credit note"
- History: every status change — status, date and time, by (System or the admin's name), note
- Actions by status:
  - To ship: "Mark as shipped" · "Cancel & refund" · "Print packing slip"
  - Shipped: "Mark as delivered" · "Refund" · "Print packing slip"
  - Delivered: "Refund"
  - Cancelled, Refunded, Unpaid: no actions
- "Mark as shipped" form: Courier* (Delhivery · Blue Dart · DTDC · India Post · Ekart · Xpressbees · Shiprocket · Other), Tracking number*, Tracking link (optional) → "Mark as shipped" (the customer is emailed)
- "Cancel & refund" form: Reason* → confirmation "Refund ₹1,398 to the customer's original payment method and cancel this order? The items go back into stock. This can't be undone."
- "Refund" form: Reason* → confirmation "Refund ₹1,398 to the customer's original payment method? This can't be undone."
- Error: "Razorpay couldn't process the refund: {reason}. Nothing was changed."

### 30. Packing slip — `/admin/orders/:id/packing-slip`
A printable page.
- Store name
- Order number, order date
- Ship to: full name, mobile, full address
- Items: name, variant, SKU, quantity; total number of items
- Gift note (if any)
- No prices
- "Print"

### 31. Products — `/admin/products`
- Search: name or SKU
- Filters: category · Published / Draft · Low stock / Out of stock
- "Add product"
- Each product: main image, name, category, price range ("₹549 – ₹1,099"), total stock, number of variants, status (Published / Draft), featured (yes/no), last updated
- Actions: Edit · Duplicate · Publish / Unpublish · Delete (only if never ordered; otherwise "This product has orders — unpublish it instead")
- Pagination
- Empty: "No products yet." + "Add your first product"

### 32. Product editor — `/admin/products/new`, `/admin/products/:id`
Top of page: product name (or "New product"), status, "View on site" (preview for drafts), "Save", "Duplicate", "Delete"; a warning for unsaved changes; when editing, units sold and created/updated dates.

1. **Basics**
   - Name* (2–120 characters)
   - Page address (slug)* — filled in from the name, editable; shows `/products/classic-honeycomb-pillar`
   - Category*
   - Generic name (default "Beeswax candle")
   - Short description (max 200)
   - Description (max 5000, paragraphs)
   - Highlights (up to 6, max 80 each; add, remove, reorder)
2. **Photos**
   - Upload, several at a time (JPG, PNG, WebP, AVIF; max 8 MB each; "Square photos, at least 1600 × 1600 px")
   - Each photo: preview, alt text* (max 120), "Show for" option value (none, or e.g. "Ivory"), move up/down, remove; the first photo is the main photo
   - Upload progress and errors
3. **Options & variants**
   - Options (up to 3): name* (e.g. Color, Size, Scent, Pack) and values* (max 30 characters each); Color values also have a colour value (hex)
   - "Generate variants" (adds every missing combination)
   - Variants: variant name ("Natural / Medium", or "Default" when there are no options), SKU*, price (₹)*, MRP (₹)*, stock*, weight (g)*, burn time (h), dimensions, active (on/off)
   - "Apply to all" for price, MRP, weight and stock
   - Errors on a variant: "SKU already used" · "MRP must be at least the price"
   - Note: "Variants that have been ordered are switched off instead of removed."
4. **Details**: wax type (default "100% pure Himalayan beeswax"), wick, scent, burn time (h), dimensions, care instructions, country of origin (default "India"), HSN code (default "3406"), GST rate % (default 5)
5. **Search engines**: SEO title (max 70), SEO description (max 160); shows what will be used when left empty
6. **Visibility**: Published (needs at least 1 active variant and 1 photo — "Add a photo and an active variant to publish"), Featured, Sort order (number)

### 33. Categories — `/admin/categories`
- Each category: image, name, page address (slug), number of products, sort order, status (Active / Inactive)
- Actions: Edit · Activate / Deactivate · Delete (only when it has no products: "Move or delete its products first")
- "Add category"
- Category form (add/edit): Name* (2–40), Page address (slug)*, Description (max 300), Image, Sort order, Active
- Empty: "No categories yet."

### 34. Coupons — `/admin/coupons`
- Search by code; filter by status
- Each coupon: code, offer ("10% off, max ₹200" · "₹100 off" · "Free shipping"), minimum order, used / limit ("12 / 100" or "12 / unlimited"), uses per customer, valid from – to, first order only (yes/no), status (Active · Scheduled · Expired · Used up · Inactive)
- Actions: Edit · Activate / Deactivate · Delete (only if never used) · "View orders"
- "Create coupon"
- Empty: "No coupons yet."

### 35. Coupon editor — `/admin/coupons/new`, `/admin/coupons/:id`
- Code* (4–20 letters and numbers, saved in capitals)
- Description shown to customers (max 120)
- Type*: Percent off · Flat amount off · Free shipping
- Value*: percent (1–90) or amount (₹); not shown for free shipping
- Maximum discount (₹; percent coupons only)
- Minimum order subtotal (₹)
- Starts / Ends (date and time; optional)
- Total uses allowed (blank = unlimited)
- Uses per customer (default 1)
- First order only (on/off)
- Active (on/off)
- Plain-language summary, e.g. "10% off, up to ₹200, on orders above ₹499. First order only. One use per customer. Valid until 31 Jan 2027."
- When editing: "Used 12 times" + "View orders"

### 36. Customers — `/admin/customers`
- Search: name, email or mobile
- Each customer: name, email, mobile, joined date, number of orders, total spent, status (Active / Blocked)
- Pagination
- Empty: "No customers yet."

### 37. Customer details — `/admin/customers/:id`
- Name, email, mobile, joined date, last login, sign-in method (Google · email & password · both), email confirmed (yes/no), status
- Totals: number of orders, total spent
- Saved addresses (up to 5)
- Orders: order number, date, status, total, link
- "Block" / "Unblock" — confirmation "They'll be signed out and won't be able to log in."

### 38. Admins — `/admin/admins`
- Each admin: name, email, last login; "You" next to the signed-in admin
- Add admin: Email* → "Add admin"; error "No confirmed account with this email — ask them to sign up first."
- Remove admin (with confirmation) — not available for yourself or the last admin ("There must be at least one admin.")

### 39. Settings — `/admin/settings`
Groups, each saved separately:
1. **Store**: store name, tagline, legal name, email, phone, address (line 1, line 2, city, state, pincode)
2. **Grievance officer**: name, email, phone
3. **Shipping**: shipping fee (₹), free shipping above (₹), dispatch text ("Ships in 1–2 business days"), delivery text ("Delivered in 3–7 business days")
4. **GST & invoices**: GST on/off, GSTIN (checked for the right format), legal name as registered for GST, default GST rate (%), default HSN code, signature image; "To turn GST on, add a valid GSTIN and legal name."
5. **Storefront**: announcement text, announcement link, announcement on/off, store open on/off, closed message
6. **Inventory**: low-stock alert level
7. **Social**: Instagram link, Facebook link, WhatsApp number (10 digits)
- After saving: "Saved"; "Last updated by Rahul, 18 Dec 2026, 6:37 pm"

---

## Reference

### Order status names
| Status | Customer sees | Admin sees |
|---|---|---|
| Awaiting payment | (not shown) | Unpaid |
| Paid | Confirmed | To ship |
| Shipped | Shipped | Shipped |
| Delivered | Delivered | Delivered |
| Cancelled | Cancelled | Cancelled |
| Refunded | Refunded | Refunded |

### Sample data for mock-ups
All sample values are placeholders.

**Categories:** Pillar candles · Jar candles · Tealights · Tapers · Gift sets

**Products**
| Product | Category | Options | Variants (price / MRP / stock) |
|---|---|---|---|
| Classic Honeycomb Pillar | Pillar candles | Color: Natural (#E3B04B), Ivory (#F3EBDD) · Size: Small, Medium, Large | Small ₹549 / ₹599 / 14 · Medium ₹799 / ₹849 / 8 · Large ₹1,099 / ₹1,199 / 3 (each size in both colours) |
| Pure Beeswax Tealights | Tealights | Pack: Pack of 6, Pack of 12, Pack of 24 | Pack of 6 ₹399 / ₹399 / 40 · Pack of 12 ₹699 / ₹749 / 22 · Pack of 24 ₹1,299 / ₹1,399 / 0 (sold out) |
| Hand-dipped Tapers | Tapers | Color: Natural, Ivory · Pack: Pair, Set of 4 | Pair ₹449 / ₹499 / 10 · Set of 4 ₹849 / ₹899 / 5 |
| Himalayan Glow Jar Candle | Jar candles | Size: 150 g, 300 g | 150 g ₹699 / ₹699 / 12 · 300 g ₹1,199 / ₹1,299 / 7 |
| Gift Set — Pillar & Tealights | Gift sets | none | ₹1,499 / ₹1,699 / 6 |

Classic Honeycomb Pillar, Natural / Medium: burn time 40 h · 7 × 10 cm · net weight 400 g · cotton wick · natural honey scent · highlights: "100% pure Himalayan beeswax", "Cotton wick", "Natural honey aroma", "Hand-poured in small batches" `[EDIT]`.

**Coupons:** WELCOME10 — 10% off your first order (max ₹200) · HELLO100 — ₹100 off orders above ₹999 · FREESHIP — free shipping on orders above ₹499

**Settings:** shipping fee ₹99 · free shipping above ₹999 · "Ships in 1–2 business days" · "Delivered in 3–7 business days" · announcement "Free shipping on orders above ₹999"

**Customer:** Ananya Sharma · ananya@example.com · 9876543210 · Flat 12B, Lotus Residency, Linking Road, Bandra West, near Bandra Station, Mumbai, Maharashtra 400050

**Order MB-100023** · placed 15 Dec 2026, 7:42 pm · Shipped
- Classic Honeycomb Pillar — Natural / Medium × 1 — ₹799
- Pure Beeswax Tealights — Pack of 12 × 1 — ₹699
- Subtotal ₹1,498 · Coupon HELLO100 −₹100 · Shipping Free · Total ₹1,398
- Paid by UPI · Delhivery, tracking number DL1234567890
- Gift note: "Happy birthday, Maa! Love, Ananya"

**Admin overview (30 days):** revenue ₹1,24,560 · 86 orders · average order ₹1,448 · 41 new customers · 2 refunds (₹2,398)
