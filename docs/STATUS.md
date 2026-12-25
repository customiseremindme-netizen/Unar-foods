# Project status

Status as of the website upgrade (1 November 2026). "Tested" means it
was run for real — in a browser against a local MySQL/MariaDB database, or
by the automated tests in `tests/` — not just written. The live Hostinger
site itself could not be opened or tested from the development session.

## New on 25 December 2026 (tested locally)

- **Photos appear at once.** Before, each photo size was made on the spot for every visitor (up to 2.5 s on the live server) and thrown away with each deploy. Now every size is made once and kept in the database (new table `photo_sizes`, additive; deleted together with its photo). Uploads are prepared right after they are saved; anything missing is prepared in the background when the server starts. Sizes have plain addresses (`/photo/<width>/…webp`) that browsers and Hostinger's CDN keep. Phones get the 828 px product photos (40% less data than before) and a 15 KB logo. Code: `src/lib/photos`, `src/app/photo`, `src/components/ui/photo.tsx` (used everywhere instead of `next/image`).
- **Product gallery and full-screen viewer rebuilt.** Swiping is the browser's own scrolling, so photos follow the finger even before the scripts have loaded. A small copy shows until the sharp photo arrives and the neighbouring photos are fetched ahead, so there is no empty box. Pinch, double tap, mouse wheel and the +/− buttons zoom up to 4×; the largest size is only fetched when zooming in. Arrow keys work on the page too.
- **Pages open faster.** The product, shop and menu pages a visitor is likely to open next are fetched ahead (the whole page, once); other links only when a mouse points at them, and never for cart, checkout, account, orders or admin. A thin line at the top shows when a page needs longer.
- **Nothing is hidden while scripts load.** Scroll effects are CSS now (`src/components/motion`, "Scroll effects" in `globals.css`); the `motion` package is gone. Browsers without scroll animations, and visitors who prefer less motion, simply see the content.
- **Refused files are asked for again.** Hostinger's CDN answers a small share of requests with its own "Checking your browser" page (403) instead of the file (seen on 1–5% of requests from a data centre; how often customers get it is unknown). One missing script left a page dead and one missing photo stayed blank. A small script at the top of every page now asks again after 0.4, 1.5 and 4 seconds, reloads the page at most once a minute if a needed script never comes, and fetches missing photos when the signal is back. Requests the site itself makes (cart, forms, orders, next page) are repeated the same way, but only when the CDN refused them, so nothing can happen twice. Code: `src/lib/second-try.ts`.
- **A lost connection no longer empties the cart or the checkout form.** The cart says it couldn't be loaded (with "Try again") instead of "Your cart is empty", and checkout, payment, address and mobile sign-in keep what was typed and show a message instead of an error page. Order tracking, the PIN check and the address form also keep what was typed after a mistake. Code: `src/lib/ask.ts`, `src/lib/use-form.ts`. The contact, wholesale, newsletter, review, profile and email sign-in forms still show the error page if the connection drops while sending.
- **The 200 g pack is covered everywhere.** The homepage "Shop the Goodness" line, the "Mindful daily snacking" text, the product description and the pack-size FAQ mention both packs (only sentences still in the original wording are changed, and only while the 200 g pack is on sale). The quick view on product cards offers every size; before, it could only sell the first one. Searching for "200g", "200gm" or "100g" finds the pack; before, only "200 g" with a space worked. "200 g" stays on one line on phones. The size name "200g" became "200 g", and the back photo of the 200 g pack has its own description.

## New on 24 December 2026 (tested locally)

- **Speed and security check:** home page product-card photos no longer load as "urgent", so only the main hero photo and logo are fetched first (the hero was competing with two other large photos). Next.js updated 16.5.0 → 16.5.3 and mysql2 3.26.4 → 3.27.0 (patch releases); npm audit shows 0 known vulnerabilities. Live security headers, private files and the closed setup page checked.
- **No Cash on Delivery:** COD is switched off (checkout setting and every zone), and the Terms, Shipping, Refund and Cancellation policies now say every order is paid online (only sentences still in the original wording are changed). It can be switched back on in Admin → Settings → Checkout, but the policy wording would then need updating too.
- **Delivery times:** Tamil Nadu & Puducherry 2–3 working days, South India 3–5, North / Rest of India 5–7, shown with the delivery charge in the cart and at checkout, in llms.txt, and in the Shipping Policy's "How long delivery takes" section (only replaced if that paragraph was still the original wording). Editable per zone in Admin → Shipping. The product page "Check delivery" box now works out the state from the PIN code, so it shows the zone's charge, free-delivery amount and delivery time instead of "enter your full address at checkout".

## New on 23 December 2026 (tested locally)

- **Photo descriptions (alt text):** each uploaded product and Instagram photo now has its own description of what it shows, applied once on the next start (only where the description was empty, the product name, or "banana purchase"). Saving a description in Admin → Content → Media library also fills it in on the products, banners, Instagram tiles and pages using that image, unless their text was written by hand.
- **Media library:** each upload shows where it's used ("Used in: Product photo: …"). Filters for "Not used" and "Missing description", a "Remove N unused" button (asks first; images on products, homepage sections and drafts, pages, banners, settings and past orders are never counted as unused), and Delete only appears on unused images.
- **Photos per pack size:** in the product editor each photo has "Show for" (All sizes / 100 g only / 200 g only…). The product page shows shared photos plus the chosen size's own photos; shop cards use a shared photo. New column `product_images.variant_id` (additive, empty = all sizes).
- **Colour palette:** forest green #104334, warm cream #FAEBDC, banana gold #F9D086, brick red #8D3826, logo green #2F6130, leaf green #637C36, olive grey #777862, charcoal #231F20, across the site, emails and the payment page. Small grey text uses a darker olive grey (#5C5D4A) so it stays readable. The stored theme setting is switched once on start, only for colours still on the old originals.
- **New back labels:** both products' nutrition tables now match the December 2026 labels exactly (per 100 g, per 25 g serving and %RDA, including fibre, saturated fat, trans fat and sodium). The product page shows the per-serving and %RDA columns when filled in; the product editor has fields for them. The 200 g pack's note says 8 servings. Ingredients and allergen advice were already identical.
- **SEO / AI search:** product titles no longer repeat "UNAR" or say "(100 g)"; fuller search descriptions for the About, Privacy, Cancellation, Journal and Banana Chewy pages; the pack-size FAQ and llms.txt list both pack sizes. Each text is only replaced if it still matches what the site shipped with.

## New on 22 December 2026 (tested locally)
- **Product pages fixed on the live site:** real browsers got "Something went
  wrong" on product pages because the host couldn't find script files whose
  names contain brackets/parentheses (e.g. `app/(store)/products/[slug]/page`)
  when the path arrived URL-encoded. Browser script names now use plain
  characters only (`next.config.ts`, webpack `output.filename`). This also
  covers order, invoice and admin edit pages.
- **Faster first load:**
  - Fonts are self-hosted, trimmed copies (Latin + ₹), about 70 KB in total
    instead of ~330 KB. The heading font is fixed at the style the site always
    used. The unused script font (Great Vibes) was removed. Licences are in
    `src/app/fonts/`.
  - The homepage no longer downloads the hero photo twice.
  - Product cards skip the hover photo on phones.
  - The product gallery loads the photo on show first, then its neighbours,
    instead of all five at once.
  - Photos are cached for 30 days instead of 4 hours.
  - Added `favicon.ico`, so those requests no longer make the server build a
    "not found" page.
- **Security check:** nothing exposed (.env, .git, config files). Admin pages
  and every admin action check staff permission. Webhooks and the cron job
  check signatures or secrets in constant time. Logins are rate-limited.
  Passwords are hashed with scrypt. Cookies are httpOnly and secure. The CSP
  uses a per-request nonce. No secrets are in browser code. Setup is closed.
  `npm audit` reports 0 issues (one build-only helper was updated).

## New on 17 December 2026 (tested locally)
- **Delivery zones set to the owner's rates** (one-time update on the next
  deploy; edit them later in Admin → Shipping):
  - Tamil Nadu & Puducherry: ₹60, free from ₹600.
  - South India (Kerala, Karnataka, Andhra Pradesh, Telangana): ₹70, free
    from ₹900.
  - North / Rest of India (every other state and union territory): ₹210,
    free from ₹1,499.
  The zones in use before are switched off (not deleted), and Cash on
  Delivery stays on or off as it was. Every Indian state and UT is in
  exactly one zone.

## New on 12 December 2026 (all tested locally)
- **Pack sizes on the website:** products with more than one size (e.g.
  100 g and 200 g) now show a "Choose size" picker; each size has its own
  price, MRP, stock and SKU, and the cart gets the size chosen. Shop cards
  say "+ 1 more size". The page opens on the first size that is in stock.
- **Prices set (one-time update on the next deploy):** Dry Fruits & Seeds
  100 g ₹169 (MRP ₹199), 200 g ₹309 (MRP ₹399); Fresh Raw Banana 100 g ₹129
  (MRP ₹169). Those sizes are switched on. **Stock for a new size starts at
  0 — add stock to the 200 g size in Admin → Inventory.**
- **Phone / WhatsApp number** changed to **90805 33719** in Settings and on
  every policy page (one-time update on the next deploy).
- **Guest orders join the account:** orders placed without signing in now
  appear under My Account → Orders once the customer signs in with the same
  **confirmed** email (or a mobile number verified by code). Orders that
  already belong to another account are never moved.
- **In-site confirm popups:** every "Are you sure?" (cancel order, refund,
  delete, remove address…) now uses the site's own popup instead of the
  browser's grey box.
- **WhatsApp templates:** "Message on WhatsApp" on each admin order opens
  ready-written messages (order confirmed, confirm COD, payment reminder,
  payment received, packed, shipped + tracking, out for delivery, delayed,
  delivered, confirm address, cancelled, refund issued). Staff can edit the
  text, then WhatsApp opens with it filled in. Also on Messages, Wholesale
  enquiries and customer pages; customers get a "WhatsApp us" button on
  their order page.
- **Cancelled orders in red** on the customer's order and tracking pages.
- **Checkout +/-:** quantities can be changed or items removed on the
  checkout page; prices, stock and totals are re-checked on the server.
- **Invoice on phones:** unit price / HSN / GST move under each item so
  columns no longer overlap; the PDF and printed layout are unchanged.
- **Contact form:** mobile number is now required (10-digit Indian mobile).
- **WhatsApp in every box** of the admin order page (Fulfilment, each
  shipment with its own tracking number, Customer, Payment, Refund, Cancel,
  Timeline), each opening the message for that step.
- **PIN codes checked:** a PIN code must exist in India and belong to the
  chosen state (e.g. 555555 or a Karnataka PIN with Tamil Nadu is refused)
  at checkout, saved addresses, the cart shipping estimate and the product
  page delivery check. Checkout fills in the state from the PIN code.

## New on 3 December 2026 (all tested locally)
- **Domain:** the shop runs on **unarfoods.com** (checked live: database,
  email and Google sign-in OK). Visits to www.unarfoods.com or the old
  temporary *.hostingersite.com address are now sent to unarfoods.com, so
  Google sees one site.
- **Security updates:** Next.js 16.5.0, React 19.3.1, sharp, motion and
  others. On 9 December 2026 the database driver mysql2 went to 3.26.4
  (fixes SQL-injection, forged-login and parser advisories), nodemailer to
  10.6.5, and the build tools' flatted and js-yaml to fixed versions.
  mysql2 3.26 refuses to fetch MySQL 8's login key over an unencrypted
  network connection; the site now allows that only for a database on the
  same machine (`DB_HOST=localhost`, as on Hostinger). For a remote
  database set `DB_SSL=true` (and `DB_SSL_CA` if it uses a private CA).
- **Courier partners:** Shipping → Courier partners with India Post, DTDC,
  Blue Dart, ST Courier and The Professional Couriers (add your own), each
  with a tracking link; picked from a list on every order, customers get the
  link automatically. The starting links open each courier's own tracking
  page — check them with **Try link** and add `{awb}` where a courier
  supports direct links.
- **Wholesale & bulk (B2B) enquiries:** a /wholesale page (retailers,
  distributors, cafés, gyms, corporate gifting, events, export) with an
  enquiry form (business, contact, GSTIN optional, location, products,
  quantity), spam protection, an email to you, and a dashboard inbox with
  status, notes and CSV export. Linked from the footer.
- **Terms & Conditions** rewritten for UNAR (your address, FSSAI licence,
  payment options, food-safety, reviews, wholesale, grievance officer with
  the 48-hour / one-month timelines from the Consumer Protection (E-Commerce)
  Rules 2020, Tiruppur jurisdiction). Replaces the template automatically
  unless you had already edited it. Not reviewed by a lawyer.
- **Faster pages:** product, content, review and public-settings reads are
  kept for up to a minute on the server and cleared the moment you save
  anything in the dashboard or an order changes stock.

## New in the November 2026 upgrade (all tested)
- Both products appear as soon as the database is connected (published,
  shown as *Sold out* until stock is entered), with the full names
  "UNAR Dehydrated Banana Chewy — With Dry Fruits & Seeds" (₹149) and
  "— Fresh Raw Banana" (₹120). Databases set up earlier are repaired
  automatically without touching your own edits.
- Accounts work without email (active at once); with email set up the
  confirmation link is used. Account-takeover fix, current password needed
  to change it, forms keep what was typed after a mistake.
- Product gallery: the 5 photos in order 01–05, crossfade, swipe, arrows,
  keyboard, full-screen viewer with zoom/pan, separate "Read the pack label".
- Product page: Key benefits (approved only), net weight, PIN-code delivery
  check, share buttons, sticky Add to cart bar on phones, ratings breakdown.
- Reviews with up to 5 photos and one video, moderated.
- Homepage: new sections Ingredients, How to enjoy, Verified benefits;
  hero entrance, floating pouch, mask reveals, icon animations, all off for
  "reduce motion" visitors.
- Dashboard overview: all-time orders, customer accounts, products on sale.
- Security updates (Next.js 16.4.3 and others); SEO addresses fixed.
- Wishlist (guests and accounts) and product quick view — added 3 Nov 2026.

## New on 3 November 2026 (all tested locally)
- **Invoices emailed automatically** as a PDF once money is received
  (online payment, or cash on delivery / UPI marked received); download link
  for customers; "Email invoice" button in the dashboard.
- **PhonePe Payment Gateway** as a second online gateway — tested only
  against a local stand-in for PhonePe (success, failure + retry, wrong
  amount, webhook security). Needs your PhonePe Business gateway keys.
- **Pay by UPI to your own UPI ID** (Google Pay / PhonePe Business): QR code
  and "Open my UPI app" link; you confirm each payment in the dashboard.
- **Continue with Google** sign-in — tested against a local stand-in for
  Google. Needs a Google Cloud OAuth client.
- Browser tests: 74 (desktop + phone), all passing on the production build
  with MySQL 8.0 and with MariaDB 11.4; 19 database tests on both.
- **Phone layout fix** for account pages and dashboard tables.
- **Dashboard reports**: sales by payment method, state, city, new vs
  returning customers (CSV too); customers sortable/filterable; orders
  filterable by payment method.
- **WhatsApp**: "Message on WhatsApp" button on every order; automatic
  template messages via Meta's WhatsApp Cloud API for customers who opt in —
  tested only against a local stand-in for Meta.
- **Courier**: Shiprocket tracking now updates by itself (webhook + daily
  job), moving orders to Shipped/Delivered and notifying the customer —
  tested only against a local stand-in for Shiprocket.

## SEO, GEO and security (5 November 2026, tested locally)
- **/llms.txt** — a plain summary for AI assistants (ChatGPT, Gemini,
  Claude, Perplexity), built live from your products, prices, ingredients,
  nutrition (as printed), approved claims, delivery charges, payment
  options, FAQs and contact details. Nothing is invented; unapproved claims
  and shelf life are left out.
- **robots.txt** explicitly welcomes AI search crawlers (GPTBot, ClaudeBot,
  PerplexityBot, Google-Extended…) on public pages; account, checkout,
  admin and sign-in pages stay closed to every crawler.
- **Structured data:** products now include ingredients, allergen advice
  and nutrition per 100 g, seller and "ships within India"; the business is
  marked as an online store serving India with a customer-service contact;
  About and Contact pages say what they are. Page language is en-IN.
- **Security:** two more protective headers (Cross-Origin-Opener-Policy,
  X-Permitted-Cross-Domain-Policies). Shipped packages: 0 known
  vulnerabilities.

## New pictures (5 November 2026)
- Homepage **Our Story** now shows a banana grove and **Ingredients** shows
  the ingredients laid out (bananas, almonds, cashews, black dry grapes,
  sesame, sunflower, melon and pumpkin seeds). These two are **AI-generated
  mood pictures** (Magnific), not photos of the product; product and pack
  pictures everywhere else are still your real photos. The switch happens
  once, only where you hadn't already chosen your own picture; change them
  any time in Dashboard → Content → Homepage. A spare "tea moment" picture is
  at `/images/site/tea-moment.webp`.
- **Our Story page** now has a cover picture (bananas on a banana leaf,
  AI-generated), and the **"page not found"** screen has a friendly picture
  with Shop / Home buttons.
- **Link previews:** sharing the site on WhatsApp, Facebook or X now shows a
  1200×630 card made from your **real** pouch photo and logo
  (`/images/site/share-card.jpg`; change it in Settings → Search engines).

## New on 5 November 2026 (tested locally against a stand-in for WhatsApp)
- **Sign in with mobile number** — 6-digit code on WhatsApp; new customers
  give name + email once; existing customers link their number in Account →
  Security. Appears once the sign-in template is set in Settings → Emails.
  If the real owner of an email later claims an account someone else opened
  with it, the number that person linked is removed.
- **Checkout fix:** browser autofill could fill a hidden anti-spam field and
  block the order with "Please check the highlighted fields" and nothing
  highlighted. The field is renamed, and the message now names the problem.

## New on 4 November 2026 — WhatsApp alert for every new order (tested locally against a stand-in for Meta)
- Up to 5 shop mobile numbers get a WhatsApp message for each new order
  (order number, customer, amount, payment and a dashboard link), once per
  order. Set in Settings → Emails; needs WhatsApp connected and one approved
  template (see `docs/CLAUDE_IN_CHROME_WHATSAPP.md`).

## New on 4 November 2026 — products, checkout (all tested locally)
- **Products, Shopify-style:** search by name/SKU, tick several products to
  publish / move to drafts / archive / delete together, counts on each tab,
  a one-page **Add product** (title, photos with drag-and-drop, price, MRP,
  size, opening stock, collections → Save & publish or Save as draft),
  stock updated right on the product page, "Delete product" on the product
  page, and the rarely-used fields tucked under **More details**.
- **Checkout explains free delivery:** "Free (coupon WELCOME2026)" or
  "Free (order above ₹1,500)", and "Add ₹X more for free delivery".
- **Cash on Delivery:** the Shipping page now warns when COD is ticked on a
  zone but switched off for the whole shop, with a one-click "Switch on Cash
  on Delivery" button; it also warns when no way to pay is switched on.

## New on 4 November 2026 — security (all tested locally)
- **Two-step sign-in** with an authenticator app (Google Authenticator /
  Microsoft Authenticator) plus 10 one-time recovery codes, for any account
  (Account → Security). **Required for staff by default**: the next time
  you open the dashboard you'll be asked to set it up first. Can be changed
  in Dashboard → Settings → Security, along with how long a staff sign-in
  lasts (default 12 hours).
- **Sign out everywhere** and **Delete my account** for customers (orders
  stay on record for invoices, no longer linked to the account; staff
  accounts can't be deleted this way).
- Commonly guessed passwords (e.g. "Password123", "india@123") are refused.
- Stricter browser protection: only the site's own scripts (and the
  Razorpay payment window) can run, using a fresh random key on every page
  view.
- Review uploads stop at 25 MB even if the browser lies about the size.
- `/.well-known/security.txt` tells anyone who finds a problem how to
  contact you.

## ✅ Built and tested

**Storefront**
- Animated homepage (hero, product showcase, story, promise, comparison,
  FAQ preview, reviews, newsletter, Instagram, contact, optional promo
  banner), leaf-inspired motion that switches off for "reduce motion" users.
- Shop with collection filter and sorting; product pages with zoomable
  gallery, label artwork, ingredients, allergens, nutrition, approved claims
  only, related products, Product + Breadcrumb structured data.
- Cart drawer and cart page (server-side cart, merges into account on login).
- Checkout: guest or account, Indian address/PIN/phone validation, coupons,
  shipping by zone (flat or weight), COD rules, GST when configured, stock
  reservation.
- Online payment with Razorpay: success, failure ("Payment not completed —
  you have not been charged" with retry/cancel), forged-signature rejection,
  webhook confirmation after a closed window, replayed webhook ignored,
  tampered amount not marked paid, daily reconcile job — **tested end-to-end
  against a local mock of the Razorpay API**.
- Cash on Delivery order flow — tested.
- Order confirmation, private order link, order tracking page, printable
  invoice, customer accounts (orders, addresses, profile).
- Own sign-in system (no outside service): sign-up with email confirmation,
  sign-in, password reset by email, single-use links that email scanners
  can't use up, one-time `/setup` page for the owner account — tested
  end-to-end with a local mail server.
- About, Contact (rate-limited, spam-protected), FAQs, Journal, policy pages
  (marked *Owner review required*), 404/error pages, sitemap, robots,
  web manifest, favicon from the official leaf mark.
- Mobile layout checked on phone-sized screens (no sideways scrolling);
  accessibility scans (WCAG 2 A/AA, axe-core) pass with no serious issues
  on home, shop, product, checkout and contact.

**Admin dashboard** (`/admin`) — all tested in a browser
- Overview with real figures and a launch checklist; staff without report
  access see their work queue.
- Orders: filters, CSV export, status steps, tracking, notes, refunds
  (via the Razorpay mock), cancel with restock, COD collected, packing slip,
  invoice, resend email.
- Products: list, full editor (texts, images with drag-to-reorder and alt
  text, sizes/prices, label & nutrition, claims approval, shelf-life
  approval, GST fields, SEO preview), duplicate, publish/archive/delete,
  draft preview on the real product page; collections.
- Inventory with history and CSV; customers (accounts + guests) with detail
  pages and CSV; contact messages; review moderation with public replies.
- Content: homepage section editor (draft → preview → publish/discard),
  pages & policies & journal editor, FAQs, banners (scheduled), Instagram
  posts, media library (uploads are re-encoded and stripped of metadata).
- Marketing: coupons (with usage counts), newsletter subscribers + CSV,
  abandoned carts (only shoppers who agreed to reminders).
- Shipping zones and options; every settings group (business, logo,
  colours, SEO, social, menus, footer, checkout/COD, GST, emails &
  templates, reviews, newsletter, product defaults, Shiprocket, maintenance).
- Integrations status (masked keys, webhook URL, test email/Shiprocket
  buttons, webhook and email logs), staff roles, activity log, reports with
  CSV (sales by day, products, coupons, GST, refunds).

**Database (Hostinger MySQL)**
- The site creates and updates its own tables on first start (no SQL to
  paste), loads the starter content once, and never deletes data. Safe when
  several server processes start at once.
- Tested on **MySQL 8.0** and **MariaDB 10.6, 10.11 and 11.4**.
- Images uploaded in the dashboard are stored in the database and served by
  the site itself.

**Security & quality**
- Access rules on every visitor/customer/staff query (the same rules the
  shop had before); 11 database tests pass on all four database versions
  (visitors can't read private data, password hashes are never returned,
  customers can't change prices/stock, can't make themselves staff, can't
  publish fake reviews, only see their own orders and addresses, staff only
  get what their role allows, last owner can't be removed or demoted, three
  shoppers racing for the last pack → exactly one order, a payment confirmed
  twice at the same moment is recorded once).
- Server-side price/stock/coupon checks, signed payment verification,
  idempotent webhooks, rate limits on login/sign-up/setup/contact/reviews/
  checkout, scrypt password hashing, hashed session tokens, security headers
  + Content Security Policy, CSV formula-injection guard, test-only settings
  ignored in production.
- 61 unit tests, 54 browser tests (desktop + phone, production build, run
  against both MySQL 8.0 and MariaDB 11.4), 18 database tests (MySQL 8.0 and
  MariaDB 11.4), lint and type checks pass; the production build succeeds
  without database access (as on Hostinger's build servers).

## ⏳ Waiting for your accounts / credentials
These are fully built but can only be switched on with your own accounts
(see `SETUP_GUIDE.md`):
- **Real Razorpay payments** — needs your Razorpay keys, webhook secret and
  KYC approval. (Tested only against a mock; do a test-mode purchase after
  setup.)
- **Emails** (order confirmations, shipping updates, admin alerts, account
  confirmation and password-reset emails) — needs your Hostinger mailbox
  (SMTP) or a Resend account. SMTP sending was tested end-to-end against a
  local mail server. Until then order emails are logged as "skipped",
  accounts are activated without a confirmation email, and "Forgot
  password" can't send links.
- **Shiprocket** — needs a Shiprocket API user. The integration has not been
  tested against the real Shiprocket service.
- **Live database, hosting and domain** — a MySQL database and a Node.js
  app in Hostinger, DNS records, then your owner account via `/setup`.
- **WhatsApp notifications** — a placeholder only (needs a WhatsApp Business
  API provider; not built).

## 📝 Needs your approval or information
See `OWNER_CHECKLIST.md`. In short: confirm business details; check selling
prices; approve or remove each product claim and the shelf life; enter real
stock; set shipping charges; complete and approve the five policies; GST
details if registered; replace AI-generated product images with real photos
when available (two Fresh Raw Banana images show nuts as props); check the
Fresh Raw Banana back-label text.

## Known limitations
- The payment reconcile job runs daily from a Hostinger cron job you add (it
  also runs on every checkout and when staff open the dashboard).
- Pages are rendered when visitors open them (the database isn't available
  while Hostinger builds the site). With the database on the same server this
  is fast; if traffic grows a lot, caching can be added.
- Reports count revenue when payment is received (COD when marked
  collected). They are management figures, not accounting statements.
- Only one language (English) and INR.

## New on 10 December 2026

- **Store policies finished:** Privacy, Shipping, Refunds & Returns and
  Cancellation policies replace the templates (Terms were done on 3 December).
  The update only replaces pages that still hold the template or its
  `[PLACEHOLDERS]`; pages the owner already rewrote are kept. Choices made for
  the owner to confirm: dispatch in 1–2 business days, delivery usually 3–7
  business days, report problems within 48 hours, refunds started within 5–7
  business days. Not reviewed by a lawyer.
- **Footer credit:** "Designed by Designing Portal" (FSSAI number removed from the footer; still on product pages and in the Terms),
  linking to https://www.designingportal.com.
