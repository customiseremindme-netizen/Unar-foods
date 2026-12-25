import type { PoolConnection, RowDataPacket } from "mysql2/promise";
import initialData from "./data/initial-data.json";
import { prepareInsertRow } from "./rows";
import { TABLES } from "./schema";
import { keyName } from "./ddl";
import { TERMS_MD } from "./data/terms";
import { POLICIES_MD } from "./data/policies";

/** The starter Terms & Conditions template (2026-10), replaced once by the finished terms. */
export const OLD_TERMS_TEMPLATE = "**These terms are a template. The business owner must review and complete them before launch. They have not been reviewed by a lawyer.**\n\n## About us\n\nThis website is operated by UNAR, 107 A2-4, Sulochana Villa, SAPS Cinema Theatre Thottam, Trichy Road, Palladam, Tiruppur - 641664, Tamil Nadu, India.\n\n## Products and prices\n\nAll prices are in Indian Rupees (₹) and include applicable taxes unless stated otherwise. Product images on this website may show label artwork; the product you receive is the packed product described on its page. We try to keep information accurate, but if we find an error in a price or description after you order, we will contact you before processing the order.\n\n## Orders\n\nAn order is confirmed when payment is successfully received (or, for Cash on Delivery where available, when the order is placed). We may decline or cancel orders in the circumstances described in our Cancellation Policy.\n\n## Payments\n\nOnline payments are processed securely by Razorpay. By paying online you also agree to Razorpay's terms.\n\n## Delivery, returns and refunds\n\nPlease see our Shipping Policy, Refunds & Returns policy and Cancellation Policy.\n\n## Allergens and dietary information\n\nIngredient and allergen information is shown on each product page and printed on each pack. Please read it carefully before consuming, especially if you have food allergies.\n\n## Accounts\n\nYou are responsible for keeping your account password confidential and for activity under your account.\n\n## Governing law\n\nThese terms are governed by the laws of India. Courts at **[CITY]** shall have jurisdiction.\n\n## Contact\n\nEmail unarfoods@gmail.com or call/WhatsApp 9994657693.";

/** The first version of the finished refund policy (10 Dec 2026), replaced by the "check before we refund" version. */
export const REFUND_POLICY_V1 = "This policy explains what to do if something is wrong with your order and how refunds work. It forms part of our [Terms & Conditions](/policies/terms) and does not affect your rights as a consumer under Indian law.\n\n## Food safety comes first\n\nOur products are food, so for hygiene and safety we can't take back packs that have been opened or that have left our care in good condition. This means we can't accept returns for a change of mind, a taste preference or an order placed by mistake after it has been dispatched. To change or cancel an order before it ships, see our [Cancellation Policy](/policies/cancellation-policy).\n\n## When we'll make it right\n\nWe'll replace the item or refund you if your order arrives:\n\n- damaged, leaking or with a broken or tampered seal,\n- with the wrong product or the wrong pack size,\n- with items missing, or\n- past its best-before date, or with a quality problem in an unopened pack.\n\n## How to report a problem\n\nContact us **within 48 hours of delivery** by email (**unarfoods@gmail.com**) or WhatsApp (**+91 99946 57693**) with:\n\n1. your order number,\n2. clear photos of the outer parcel, the pack (including the batch number and best-before date) and the product, and\n3. a short description of the problem. An unboxing video helps us resolve it faster.\n\nPlease keep the product and packaging until we've reviewed your request; we may ask you to send it back or hand it to a courier we arrange, at no cost to you.\n\n## What happens next\n\nWe reply within 2 business days. If your request is approved, we'll send a **replacement** at no extra cost, or a **full refund** for the affected items if a replacement isn't possible or you prefer a refund. Where the whole order is affected, we also refund the delivery charge.\n\n## How refunds are paid\n\n- **Online payments (Razorpay or PhonePe):** refunded to the same card, UPI, bank account or wallet you paid with.\n- **UPI to our UPI ID and Cash on Delivery:** refunded to your UPI ID or bank account — we'll ask you for the details.\n- We start approved refunds within **5–7 business days**. Your bank or payment provider may take a few more working days to show the money in your account.\n- If a payment was taken but your order failed or was cancelled before dispatch, the full amount is refunded automatically or by us — you don't need to do anything.\n\n## Need help?\n\nEmail **unarfoods@gmail.com** or call / WhatsApp **+91 99946 57693** with your order number. If you're not happy with our answer, you can contact our Grievance Officer as described in our [Terms & Conditions](/policies/terms).";

/** The starter policy templates, so the update below only replaces pages the owner has not edited. */
export const OLD_POLICY_TEMPLATES: Record<string, string> = {
  "privacy-policy": "**This policy is a template. The business owner must review and complete it before launch. It has not been reviewed by a lawyer.**\n\nThis policy explains how UNAR (\"we\", \"us\") handles personal data collected through this website, in line with applicable Indian law including the Digital Personal Data Protection Act, 2023.\n\n## What we collect\n\n- **Account details:** your name, email address, phone number and saved addresses when you create an account.\n- **Order details:** the products you buy, delivery and billing addresses, contact details and order history.\n- **Payment details:** payments are processed by Razorpay. We receive confirmation of payment and limited details such as the payment method type. We do not see or store your full card, UPI PIN or bank login details.\n- **Messages:** information you send through our contact form or by email.\n- **Newsletter:** your email address and consent, only if you choose to subscribe.\n- **Technical data:** essential cookies needed to keep you signed in and to remember your cart.\n\n## How we use it\n\nTo process and deliver your orders, provide customer support, send order-related emails, prevent fraud and abuse, meet legal and tax obligations, and — only with your consent — send marketing emails.\n\n## Who we share it with\n\nOnly with service providers who help us run the store, such as our payment partner (Razorpay), courier partners for delivery, our email provider, and our hosting and database providers. We do not sell your personal data.\n\n## How long we keep it\n\nWe keep order records for as long as required for legal, tax and accounting purposes, and other data only as long as needed for the purposes above.\n\n## Your choices and rights\n\nYou can view and update your account details at any time, unsubscribe from marketing emails using the link in any email, and ask us to access, correct or erase your personal data, subject to legal requirements.\n\n## Grievance contact\n\n**[NAME OF GRIEVANCE OFFICER]**, UNAR, 107 A2-4, Sulochana Villa, SAPS Cinema Theatre Thottam, Trichy Road, Palladam, Tiruppur - 641664. Email: unarfoods@gmail.com\n\n## Changes\n\nWe may update this policy from time to time. The latest version will always be available on this page.",
  "shipping-policy": "**This policy is a template. The business owner must review and complete it before launch.**\n\n## Where we ship\n\nWe currently deliver to the PIN codes that our checkout accepts. Enter your PIN code at checkout to see whether delivery is available to your address.\n\n## Shipping charges\n\nShipping charges are calculated at checkout based on your delivery location and order details, and are shown before you pay. Any free-shipping offer is shown at checkout when it applies.\n\n## Processing time\n\nOrders are packed after payment is confirmed (or after a Cash on Delivery order is placed, where available). We aim to dispatch orders within **[NUMBER] business days**. Orders are not dispatched on **[DAYS / PUBLIC HOLIDAYS]**.\n\n## Delivery time\n\nDelivery times depend on your location and our courier partner. Any delivery estimate shown on our website is indicative and is not a guarantee.\n\n## Tracking your order\n\nWhen your order ships we will share tracking details by email where available. You can also check your order status anytime from **My Account → Orders** or the **Track Order** page.\n\n## Damaged or incorrect parcels\n\nIf your parcel arrives damaged or tampered with, please contact us within **[NUMBER] hours** of delivery with your order number and photos of the parcel and products. See our Refunds & Returns policy.\n\n## Contact\n\nEmail unarfoods@gmail.com or call/WhatsApp 9994657693.",
  "refund-policy": "**This policy is a template. The business owner must review and complete it before launch.**\n\n## Food safety\n\nBecause our products are food items, we cannot accept returns of opened packs or packs that have left our care, except where the product is damaged, defective or incorrect.\n\n## Damaged, defective or incorrect items\n\nIf you receive a damaged, defective or incorrect item, contact us within **[NUMBER] days** of delivery with:\n\n- your order number,\n- clear photos of the outer parcel, the pack and the product, and\n- a short description of the problem.\n\nAfter reviewing your request we will offer a **[replacement / refund]** where the request is approved.\n\n## Refunds\n\nApproved refunds for online payments are issued to the original payment method through our payment partner, Razorpay. Banks and payment providers may take additional working days to show the refund in your account. For Cash on Delivery orders, we will contact you to arrange the refund.\n\n## Cancellations\n\nSee our Cancellation Policy.\n\n## Contact\n\nEmail unarfoods@gmail.com or call/WhatsApp 9994657693 with your order number.",
  "cancellation-policy": "**This policy is a template. The business owner must review and complete it before launch.**\n\n## Before your order ships\n\nYou may request cancellation of an order that has not yet been shipped by contacting us as soon as possible with your order number. If the order has not been packed or dispatched, we will cancel it and refund any online payment to the original payment method.\n\n## After your order ships\n\nOrders that have already been shipped cannot be cancelled. Please see our Refunds & Returns policy.\n\n## Cancellations by UNAR\n\nWe may cancel an order if a product becomes unavailable, if we cannot deliver to the address provided, or if a payment cannot be verified. If this happens we will inform you and refund any payment received.\n\n## Contact\n\nEmail unarfoods@gmail.com or call/WhatsApp 9994657693.",
};

/**
 * Versioned data fixes for databases that were set up earlier.
 *
 * Starter data (initial-data.json) is loaded only once, so a correction to it
 * never reaches a database that already exists. Each step below repairs such
 * a database. Rules every step follows:
 * - it runs once (its id is stored in schema_meta) and is safe to run again;
 * - it only changes a value that is STILL exactly what the old starter data
 *   wrote, so anything the owner edited in the dashboard is left alone;
 * - it never inserts duplicates and never deletes anything.
 *
 * To add a fix: append a new step with a new id. Never edit or reorder old ones.
 */
export type DataMigration = { id: string; description: string; run: (conn: PoolConnection) => Promise<void> };

const DRY_FRUITS = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e01";
const FRESH_RAW = "2b7f3a10-5c1e-4f7e-8a51-6f0d9b1c2e02";

const OLD_PHONE = "9994657693";
const NEW_PHONE = "9080533719";

/** Delivery zones as given by the owner on 17 Dec 2026 (amounts in paise). Together they cover every state and UT. */
export const SHIPPING_ZONES: { id: string; name: string; states: string[]; rate: number; freeFrom: number; notes: string }[] = [
  {
    id: "5a1d0c3e-7b2f-4e61-9c0a-1f2e3d4c5b01",
    name: "Tamil Nadu & Puducherry",
    states: ["Tamil Nadu", "Puducherry"],
    rate: 6000,
    freeFrom: 60000,
    notes: "₹60 delivery; free on orders of ₹600 and above.",
  },
  {
    id: "5a1d0c3e-7b2f-4e61-9c0a-1f2e3d4c5b02",
    name: "South India",
    states: ["Kerala", "Karnataka", "Andhra Pradesh", "Telangana"],
    rate: 7000,
    freeFrom: 90000,
    notes: "₹70 delivery; free on orders of ₹900 and above.",
  },
  {
    id: "5a1d0c3e-7b2f-4e61-9c0a-1f2e3d4c5b03",
    name: "North / Rest of India",
    states: [
      // West
      "Maharashtra", "Gujarat", "Goa", "Rajasthan", "Dadra and Nagar Haveli and Daman and Diu",
      // North
      "Delhi", "Haryana", "Punjab", "Uttar Pradesh", "Uttarakhand", "Himachal Pradesh", "Jammu and Kashmir", "Ladakh", "Chandigarh",
      // Central
      "Madhya Pradesh", "Chhattisgarh",
      // East
      "West Bengal", "Bihar", "Jharkhand", "Odisha",
      // North East
      "Assam", "Arunachal Pradesh", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Sikkim", "Tripura",
      // Islands
      "Andaman and Nicobar Islands", "Lakshadweep",
    ],
    rate: 21000,
    freeFrom: 149900,
    notes: "₹210 delivery; free on orders of ₹1,499 and above.",
  },
];

/** [product id, pack size in grams, MRP in paise, selling price in paise] — as given by the owner on 12 Dec 2026. */
const PACK_PRICES: [string, number, number, number][] = [
  [DRY_FRUITS, 100, 19900, 16900],
  [DRY_FRUITS, 200, 39900, 30900],
  [FRESH_RAW, 100, 16900, 12900],
];

/** UPDATE one column only while it still holds the old starter value. */
async function replaceIfUnchanged(conn: PoolConnection, table: string, id: string, column: string, from: string | null, to: string) {
  if (from === null) {
    await conn.query(`UPDATE \`${table}\` SET \`${column}\` = ? WHERE id = ? AND \`${column}\` IS NULL`, [to, id]);
  } else {
    await conn.query(`UPDATE \`${table}\` SET \`${column}\` = ? WHERE id = ? AND \`${column}\` = ?`, [to, id, from]);
  }
}

// Image id → [old sort order, old kind, new sort order, new kind]
const IMAGE_ORDER: Record<string, Record<string, [number, string, number, string]>> = {
  [DRY_FRUITS]: {
    "365e5ef8-8f3c-4232-bc87-1db861ca7cf6": [1, "packshot", 1, "packshot"], // 01 main hero
    "6a9d960f-f015-415c-ad98-d2df72d0e5c2": [3, "packshot", 2, "packshot"], // 02 front & back
    "edac76bc-f363-46c0-9ebe-d95ecfa694b2": [4, "lifestyle", 3, "lifestyle"], // 03 ingredients / benefits
    "d78f3c3a-6068-4e40-a056-b269de2876c3": [2, "packshot", 4, "packshot"], // 04 beauty shot
    "6720d595-1452-4bca-8fd5-e75fa6b79b8d": [5, "lifestyle", 5, "lifestyle"], // 05 lifestyle
    "5124e0b5-ccd6-42fc-a8f0-0d2d7f7c16ab": [6, "front_label", 6, "front_label"],
    "f81417bc-6d2a-4fb5-a914-f6a0237cffd7": [7, "back_label", 7, "back_label"],
  },
  [FRESH_RAW]: {
    "92b61a62-d7b3-4d51-816b-20e4ca02aaca": [5, "packshot", 1, "packshot"],
    "4e78b6ed-4410-4943-aa5b-f440fb0f373c": [4, "packshot", 2, "packshot"],
    "8733a4ad-7bbf-4e0d-98ae-94c4329e9e47": [2, "packshot", 3, "lifestyle"],
    "d293d318-b62d-4a37-b997-486b14b1a910": [1, "packshot", 4, "packshot"],
    "6bfdeaf0-61a7-45ac-9e2f-57b3faffd9eb": [3, "lifestyle", 5, "lifestyle"],
    "0c7cbc55-5190-48f6-836c-c49261f65a99": [6, "front_label", 6, "front_label"],
    "8b213345-0b15-4fb7-ae03-23cf8a42b19c": [7, "back_label", 7, "back_label"],
  },
};

/**
 * Descriptions (alt text) for the owner's uploaded photos, written from what each
 * photo shows. Only filled where the current description is empty, just the
 * product name, or the placeholder "banana purchase".
 */
export const PHOTO_ALT_TEXT: [string, string][] = [
  ["/media/98df56e9-e09f-44d4-b53f-e3768db02834.webp", "UNAR Banana Chewy With Dry Fruits & Seeds pouch, front view, with bananas and banana chews beside it"],
  ["/media/914b8b9f-050c-439a-91be-309a23e4ca1f.webp", "Back of the UNAR Banana Chewy With Dry Fruits & Seeds pouch showing the ingredients list and nutrition label"],
  ["/media/08252fa1-a2fb-40f6-b117-12778bafb065.webp", "The nine ingredients of Banana Chewy With Dry Fruits & Seeds: banana, almonds, cashews, black raisins, black and white sesame seeds, sunflower, melon and pumpkin seeds"],
  ["/media/c0c811d4-39e9-4dd8-8575-00cdfa927546.webp", "UNAR Banana Chewy With Dry Fruits & Seeds pouch with a banana chew topped with nuts and seeds, almonds and cashews around it"],
  ["/media/9c194c23-c393-4e2e-aea3-ba9b3e016cea.webp", "UNAR Banana Chewy With Dry Fruits & Seeds pouch on a picnic blanket with sunglasses, a basket of bananas and banana chews"],
  ["/media/53e2b6f1-1566-4f0e-9d8a-b0ab2b4137a4.webp", "UNAR Banana Chewy Fresh Raw Banana pouch, front view, with a dehydrated banana chew beside it"],
  ["/media/3b174f1c-84f5-4c60-bb2f-b6a6c4b4e2f7.webp", "Back of the UNAR Banana Chewy Fresh Raw Banana pouch showing the ingredients list and nutrition label"],
  ["/media/25847c29-5a26-4cef-82aa-a367cc925d5f.webp", "A bunch of fresh bananas beside sliced, dehydrated banana chews — the one ingredient in Fresh Raw Banana"],
  ["/media/9bba4cf0-c6ce-43b6-9139-448d3f39c0d2.webp", "UNAR Banana Chewy Fresh Raw Banana pouch with soft dehydrated banana chews and banana slices"],
  ["/media/623f714d-c767-4c64-96c2-82006f5ef470.webp", "UNAR Banana Chewy Fresh Raw Banana pouch on a picnic blanket with sunglasses, a basket of bananas and banana chews"],
  ["/media/c66cf571-172e-409c-8688-18efd2979e81.webp", "Choosing fresh bananas at a fruit stall stacked with yellow and red bananas"],
];

/** Describes a photo everywhere it is used, unless the owner already described it. */
async function describePhoto(conn: PoolConnection, url: string, alt: string) {
  await conn.query("UPDATE media_assets SET alt = ? WHERE url = ? AND alt = ''", [alt, url]);
  await conn.query(
    "UPDATE product_images pi JOIN products p ON p.id = pi.product_id SET pi.alt = ? WHERE pi.url = ? AND (pi.alt = '' OR pi.alt = p.title)",
    [alt, url],
  );
  await conn.query("UPDATE instagram_posts SET image_alt = ? WHERE image_url = ? AND (image_alt = '' OR LOWER(image_alt) = 'banana purchase')", [alt, url]);
  await conn.query("UPDATE banners SET image_alt = ? WHERE image_url = ? AND (image_alt IS NULL OR image_alt = '')", [alt, url]);
}

/** True when the 200 g pack of Dry Fruits & Seeds is on sale. */
async function sells200g(conn: PoolConnection) {
  const [rows] = await conn.query<RowDataPacket[]>(
    "SELECT COUNT(*) AS n FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.slug = 'banana-chewy-dry-fruits-seeds' AND v.is_active = 1 AND v.weight_grams = 200",
  );
  return Number(rows[0].n) > 0;
}

/** [wording that leaves out the 200 g pack, wording that covers both packs]. Servings as printed: 4 and 8 of 25 g. */
const BOTH_PACK_SIZES: [string, string][] = [
  [
    "Two ways to enjoy Banana Chewy, each in a 100 g pack.",
    "Two ways to enjoy Banana Chewy: Fresh Raw Banana in 100 g packs, and Dry Fruits & Seeds in 100 g and 200 g packs.",
  ],
  ["Each 100 g pack holds about four 25 g servings", "A 100 g pack holds about four 25 g servings, and a 200 g pack about eight"],
  ["so a 100 g pack holds about four servings.", "so a 100 g pack holds about four servings and a 200 g pack about eight."],
  ["about 4 servings per 100 g.", "about 4 servings in a 100 g pack and 8 in a 200 g pack."],
];

/** Nutrition tables exactly as printed on the December 2026 back labels: [nutrient, per 100 g, per 25 g serving, %RDA]. */
const LABEL_NUTRITION: Record<string, { rows: [string, string, string, string][]; note: string }> = {
  "banana-chewy-dry-fruits-seeds": {
    rows: [
      ["Energy", "344.05 kcal", "86.01 kcal", "4.30%"],
      ["Protein", "3.40 g", "0.85 g", ""],
      ["Carbohydrate", "68.01 g", "17.00 g", ""],
      ["Total Sugars", "11.68 g", "2.92 g", ""],
      ["Added Sugars", "<0.50 g", "<0.125 g", "<0.25%"],
      ["Dietary Fibre", "8.65 g", "2.16 g", ""],
      ["Total Fat", "6.49 g", "1.62 g", "2.42%"],
      ["Saturated Fat", "<0.50 g", "<0.125 g", "<0.57%"],
      ["Trans Fat", "<0.50 g", "<0.125 g", "<6.25%"],
      ["Sodium", "0.026 mg", "0.0065 mg", "<0.01%"],
    ],
    note: "Serving size 25 grams · 4 servings in the 100 g pack, 8 in the 200 g pack. *%RDA per serving is calculated based on a 2,000 kcal daily diet for an average adult.",
  },
  "banana-chewy-fresh-raw-banana": {
    rows: [
      ["Energy", "337.20 kcal", "84.30 kcal", "4.22%"],
      ["Protein", "2.70 g", "0.68 g", ""],
      ["Carbohydrate", "81.60 g", "20.40 g", ""],
      ["Total Sugars", "18.75 g", "4.69 g", ""],
      ["Added Sugars", "<0.50 g", "<0.125 g", "<0.25%"],
      ["Dietary Fibre", "6.14 g", "1.54 g", ""],
      ["Total Fat", "<5.00 g", "<1.25 g", "<1.87%"],
      ["Saturated Fat", "<0.50 g", "<0.125 g", "<0.57%"],
      ["Trans Fat", "<0.50 g", "<0.125 g", "<6.25%"],
      ["Sodium", "0.021 mg", "0.00525 mg", "<0.01%"],
    ],
    note: "Serving size 25 grams · Servings per pack 4. *%RDA per serving is calculated based on a 2,000 kcal daily diet for an average adult.",
  },
};

/** Policy wording changes for "we don't accept Cash on Delivery": [old text, new text]. */
export const NO_COD_POLICY_EDITS: [string, string][] = [
  [
    "Your order is confirmed when we receive your payment, or, for Cash on Delivery, when your order is placed and accepted.",
    "Your order is confirmed when we receive your payment."
  ],
  [
    ", payment by UPI to our own UPI ID, and Cash on Delivery where available.",
    " and payment by UPI to our own UPI ID. We do not accept Cash on Delivery: every order is paid for online before it is dispatched."
  ],
  [
    "\n- **Cash on Delivery:** please keep the exact amount ready. We may limit or switch off Cash on Delivery for some locations, order values or customers, for example after repeated refused deliveries.",
    ""
  ],
  [
    "for Cash on Delivery and UPI-to-our-ID orders we refund",
    "for UPI-to-our-ID orders we refund"
  ],
  [
    "There are no hidden charges at your doorstep — for Cash on Delivery you pay only the order total shown at checkout.",
    "There are no charges at your doorstep: every order is paid for online at checkout (we don't offer Cash on Delivery)."
  ],
  [
    "- Online and UPI orders are dispatched after the payment is confirmed. Cash on Delivery orders are dispatched after the order is placed and, where needed, confirmed with you by phone or WhatsApp.",
    "- Orders are dispatched after the payment is confirmed."
  ],
  [
    " We may switch off Cash on Delivery for addresses or customers with repeated refused deliveries.",
    ""
  ],
  [
    "**UPI to our UPI ID and Cash on Delivery:**",
    "**UPI to our UPI ID:**"
  ],
  [
    "- **Online payments** are refunded in full to the original payment method,\n- **UPI-to-our-UPI-ID** payments are refunded in full to your UPI ID or bank account, and\n- **Cash on Delivery** orders are simply cancelled — there is nothing to pay.",
    "- **Online payments** are refunded in full to the original payment method, and\n- **UPI-to-our-UPI-ID** payments are refunded in full to your UPI ID or bank account."
  ],
  [
    "For a Cash on Delivery order, please don't refuse the parcel without a good reason — repeated refused deliveries may mean Cash on Delivery is switched off for your account or address. ",
    ""
  ]
];

export const DATA_MIGRATIONS: DataMigration[] = [
  {
    id: "2026-11-01-starter-products",
    description: "Publish the two starter products, use their full UNAR names and the 01–05 photo order",
    async run(conn) {
      const names: [string, string, string, string, string, string, string][] = [
        [
          DRY_FRUITS,
          "Dehydrated Banana Chewy — With Dry Fruits & Seeds",
          "UNAR Dehydrated Banana Chewy — With Dry Fruits & Seeds",
          "Banana Chewy — Dry Fruits & Seeds",
          "Banana Chewy — With Dry Fruits & Seeds",
          "Banana Chewy with Dry Fruits & Seeds (100 g)",
          "UNAR Dehydrated Banana Chewy — With Dry Fruits & Seeds (100 g)",
        ],
        [
          FRESH_RAW,
          "Dehydrated Banana Chewy — Fresh Raw Banana",
          "UNAR Dehydrated Banana Chewy — Fresh Raw Banana",
          "Banana Chewy — Fresh Raw Banana",
          "Banana Chewy — Fresh Raw Banana",
          "Banana Chewy — Fresh Raw Banana (100 g)",
          "UNAR Dehydrated Banana Chewy — Fresh Raw Banana (100 g)",
        ],
      ];
      for (const [id, oldTitle, newTitle, oldShort, newShort, oldSeo, newSeo] of names) {
        await replaceIfUnchanged(conn, "products", id, "title", oldTitle, newTitle);
        await replaceIfUnchanged(conn, "products", id, "short_title", oldShort, newShort);
        await replaceIfUnchanged(conn, "products", id, "seo_title", oldSeo, newSeo);
        // Publish only if it was never published (an owner who unpublished or archived it keeps that choice).
        await conn.query(
          "UPDATE products SET status = 'published', published_at = UTC_TIMESTAMP(3) WHERE id = ? AND status = 'draft' AND published_at IS NULL",
          [id],
        );
      }

      // Re-order the gallery only if the owner has not re-ordered it already.
      for (const [productId, images] of Object.entries(IMAGE_ORDER)) {
        const [rows] = await conn.query<RowDataPacket[]>("SELECT id, sort_order, kind FROM product_images WHERE product_id = ?", [productId]);
        const untouched =
          rows.length === Object.keys(images).length &&
          rows.every((r) => {
            const seed = images[String(r.id)];
            return !!seed && Number(r.sort_order) === seed[0] && String(r.kind) === seed[1];
          });
        if (!untouched) continue;
        for (const [imageId, [, , order, kind]] of Object.entries(images)) {
          await conn.query("UPDATE product_images SET sort_order = ?, kind = ? WHERE id = ?", [order, kind, imageId]);
        }
      }
    },
  },
  {
    id: "2026-11-01-home-sections",
    description: "Add the homepage sections Ingredients, How to enjoy and Verified benefits",
    async run(conn) {
      // Copied from the starter data; a section the database already has (same page/key/state) is left alone.
      const keys = new Set(["ingredients", "enjoy", "benefits"]);
      const rows = (initialData.cms_sections as Record<string, unknown>[]).filter((r) => keys.has(String(r.key)));
      for (const input of rows) {
        const row = prepareInsertRow("cms_sections", TABLES.cms_sections!, input);
        const cols = Object.keys(row);
        await conn.query(
          `INSERT INTO cms_sections (${cols.map((c) => `\`${c}\``).join(", ")}) VALUES (${cols.map(() => "?").join(", ")}) ON DUPLICATE KEY UPDATE id = id`,
          cols.map((c) => row[c]),
        );
      }
    },
  },
  {
    id: "2026-11-03-payment-methods",
    description: "Allow the new payment methods (PhonePe, UPI to the shop's UPI ID) on orders",
    async run(conn) {
      // The installer only adds rules; a changed rule has to be replaced here.
      const checks = TABLES.orders!.checks ?? [];
      const index = checks.findIndex((c) => c.includes("`payment_method`"));
      if (index < 0) return;
      const [rows] = await conn.query<RowDataPacket[]>(
        `SELECT cc.CONSTRAINT_NAME AS name, cc.CHECK_CLAUSE AS clause
           FROM information_schema.CHECK_CONSTRAINTS cc
           JOIN information_schema.TABLE_CONSTRAINTS tc
             ON tc.CONSTRAINT_SCHEMA = cc.CONSTRAINT_SCHEMA AND tc.CONSTRAINT_NAME = cc.CONSTRAINT_NAME
          WHERE cc.CONSTRAINT_SCHEMA = DATABASE() AND tc.TABLE_NAME = 'orders' AND tc.CONSTRAINT_TYPE = 'CHECK'`,
      );
      const old = rows.filter((r) => String(r.clause).includes("payment_method") && !String(r.clause).includes("upi_manual"));
      for (const r of old) await conn.query(`ALTER TABLE orders DROP CONSTRAINT \`${String(r.name).replace(/`/g, "")}\``);
      const name = keyName("ck", "orders", String(index + 1));
      const present = rows.some((r) => r.name === name && String(r.clause).includes("upi_manual"));
      if (!present) await conn.query(`ALTER TABLE orders ADD CONSTRAINT \`${name}\` CHECK (${checks[index]})`);
    },
  },
  {
    id: "2026-11-05-home-section-images",
    description: "New pictures for Our Story (banana grove) and Ingredients (the ingredients laid out), unless already changed",
    async run(conn) {
      const swaps = [
        {
          key: "story",
          from: "/images/products/dry-fruits-seeds/05-lifestyle-support-image.webp",
          to: "/images/site/banana-grove.webp",
          alt: "Banana plants with green bunches in a grove at sunrise",
        },
        {
          key: "ingredients",
          from: "/images/products/dry-fruits-seeds/03-ingredients-benefits-display.webp",
          to: "/images/site/ingredients-flatlay.webp",
          alt: "Bananas with small bowls of almonds, cashews, black dry grapes, sesame, sunflower, melon and pumpkin seeds",
        },
      ];
      for (const s of swaps) {
        // Only sections still showing the starter picture; an owner's own choice is kept.
        await conn.query(
          "UPDATE cms_sections SET content = JSON_SET(content, '$.image_url', ?, '$.image_alt', ?) WHERE page = 'home' AND `key` = ? AND JSON_UNQUOTE(JSON_EXTRACT(content, '$.image_url')) = ?",
          [s.to, s.alt, s.key, s.from],
        );
      }
    },
  },
  {
    id: "2026-11-05-about-cover-and-share-card",
    description: "Cover picture for the Our Story page, and a proper link-preview picture, unless already set",
    async run(conn) {
      await conn.query(
        "UPDATE cms_pages SET cover_image_url = ?, cover_image_alt = ? WHERE slug = 'about' AND (cover_image_url IS NULL OR cover_image_url = '')",
        ["/images/site/about-bananas-leaf.webp", "A bunch of ripe bananas on a fresh banana leaf"],
      );
      await conn.query(
        "UPDATE settings SET value = JSON_SET(value, '$.og_image_url', ?) WHERE `key` = 'seo' AND JSON_UNQUOTE(JSON_EXTRACT(value, '$.og_image_url')) IN (?, ?)",
        ["/images/site/share-card.jpg", "/images/products/dry-fruits-seeds/01-main-hero-pouch.webp", "/images/products/nuts-front.webp"],
      );
    },
  },
  {
    id: "2026-12-03-terms-and-conditions",
    description: "Replace the starter Terms & Conditions template with the finished terms, unless the owner already edited them",
    async run(conn) {
      // Only the rows that still hold the untouched starter template.
      await conn.query(
        "UPDATE cms_pages SET body_md = ?, requires_owner_review = 0, published_at = IF(state = 'published', UTC_TIMESTAMP(3), published_at) WHERE kind = 'policy' AND slug = 'terms' AND body_md = ?",
        [TERMS_MD, OLD_TERMS_TEMPLATE],
      );
    },
  },
  {
    id: "2026-12-10-store-policies",
    description: "Replace the starter shipping, refund, cancellation and privacy templates with the finished policies, unless the owner already edited them",
    async run(conn) {
      for (const [slug, body] of Object.entries(POLICIES_MD)) {
        // The untouched template, or a page that still has its [PLACEHOLDERS] to fill in.
        await conn.query(
          "UPDATE cms_pages SET body_md = ?, requires_owner_review = 0, published_at = IF(state = 'published', UTC_TIMESTAMP(3), published_at) WHERE kind = 'policy' AND slug = ? AND (body_md = ? OR body_md LIKE '%[NUMBER]%' OR body_md LIKE '%[NAME OF GRIEVANCE OFFICER]%' OR body_md LIKE '%[replacement / refund]%')",
          [body, slug, OLD_POLICY_TEMPLATES[slug] ?? ""],
        );
      }
    },
  },
  {
    id: "2026-12-10-refund-after-check",
    description: "Refund policy: say clearly that refunds and replacements follow a check of the photos or returned product",
    async run(conn) {
      await conn.query(
        "UPDATE cms_pages SET body_md = ?, published_at = IF(state = 'published', UTC_TIMESTAMP(3), published_at) WHERE kind = 'policy' AND slug = 'refund-policy' AND body_md = ?",
        [POLICIES_MD["refund-policy"], REFUND_POLICY_V1],
      );
    },
  },
  {
    id: "2026-12-12-contact-number",
    description: "Change the shop's phone / WhatsApp number from 99946 57693 to 90805 33719 in settings and on the policy pages",
    async run(conn) {
      const [rows] = await conn.query("SELECT `key`, value FROM settings WHERE `key` IN ('store', 'social')");
      for (const row of rows as { key: string; value: unknown }[]) {
        const value = (typeof row.value === "string" ? JSON.parse(row.value) : row.value) as Record<string, unknown> | null;
        if (!value || typeof value !== "object") continue;
        let changed = false;
        for (const field of ["phone", "whatsapp", "whatsapp_number"]) {
          const v = value[field];
          if (typeof v === "string" && v.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "") === OLD_PHONE) {
            value[field] = NEW_PHONE;
            changed = true;
          }
        }
        if (changed) await conn.query("UPDATE settings SET value = ? WHERE `key` = ?", [JSON.stringify(value), row.key]);
      }
      await conn.query(
        "UPDATE cms_pages SET body_md = REPLACE(REPLACE(body_md, '99946 57693', '90805 33719'), ?, ?) WHERE body_md LIKE '%99946 57693%' OR body_md LIKE ?",
        [OLD_PHONE, NEW_PHONE, `%${OLD_PHONE}%`],
      );
    },
  },
  {
    id: "2026-12-12-pack-prices",
    description: "Set the owner's prices (100 g Dry Fruits & Seeds 169/199, 200 g 309/399, 100 g Fresh Raw Banana 129/169) and make those sizes available",
    async run(conn) {
      // A size is matched by its shipping weight or by its name ("200 g", "200g", "200 gm"…).
      const sizeMatch = "(weight_grams = ? OR REPLACE(LOWER(title), ' ', '') LIKE ?)";
      for (const [productId, grams, mrp, price] of PACK_PRICES) {
        await conn.query(
          `UPDATE product_variants SET mrp_paise = ?, price_paise = ?, is_active = 1 WHERE product_id = ? AND ${sizeMatch}`,
          [mrp, price, productId, grams, `${grams}g%`],
        );
      }
    },
  },
  {
    id: "2026-12-17-shipping-zones",
    description: "Owner's delivery zones: Tamil Nadu & Puducherry ₹60 (free from ₹600), South India ₹70 (free from ₹900), rest of India ₹210 (free from ₹1,499)",
    async run(conn) {
      // Keep the owner's Cash on Delivery choice from the zones in use today.
      const [cod] = await conn.query("SELECT MAX(cod_available) AS on_active, (SELECT MAX(cod_available) FROM shipping_zones) AS on_any FROM shipping_zones WHERE is_active = 1");
      const row = (cod as { on_active: number | null; on_any: number | null }[])[0];
      const codAvailable = Number(row?.on_active ?? row?.on_any ?? 0) ? 1 : 0;
      const ids = SHIPPING_ZONES.map((z) => z.id);
      await conn.query(`UPDATE shipping_zones SET is_active = 0 WHERE id NOT IN (${ids.map(() => "?").join(", ")})`, ids);
      for (const [i, z] of SHIPPING_ZONES.entries()) {
        await conn.query(
          `INSERT INTO shipping_zones (id, name, is_active, sort_order, match_type, states, pincode_prefixes, rate_type, flat_rate_paise, free_shipping_threshold_paise, cod_available, notes)
           VALUES (?, ?, 1, ?, 'states', ?, '[]', 'flat', ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE name = VALUES(name), is_active = 1, sort_order = VALUES(sort_order), match_type = 'states', states = VALUES(states),
             rate_type = 'flat', flat_rate_paise = VALUES(flat_rate_paise), free_shipping_threshold_paise = VALUES(free_shipping_threshold_paise), cod_available = VALUES(cod_available), notes = VALUES(notes)`,
          [z.id, z.name, i, JSON.stringify(z.states), z.rate, z.freeFrom, codAvailable, z.notes],
        );
      }
    },
  },
  {
    id: "2026-12-23-photo-alt-text",
    description: "Describe each uploaded product and Instagram photo (alt text) instead of repeating the product name",
    async run(conn) {
      for (const [url, alt] of PHOTO_ALT_TEXT) await describePhoto(conn, url, alt);
    },
  },
  {
    id: "2026-12-23-seo-text",
    description: "Fuller search descriptions; product titles and the pack-size FAQ cover both pack sizes",
    async run(conn) {
      // Each update only replaces the exact text the site shipped with, so anything edited in the admin is kept.
      const pages: [string, string, string][] = [
        ["about", "The story behind UNAR and Banana Chewy — one healthy habit a day.", "The story behind UNAR and Banana Chewy, our chewy dehydrated banana snacks, and the simple idea behind them: one healthy habit a day."],
        ["privacy-policy", "How UNAR collects, uses and protects your personal data.", "How UNAR collects, uses, shares and protects your personal data when you shop on unarfoods.com, and how to reach our Grievance Officer."],
        ["cancellation-policy", "UNAR order cancellation policy.", "How to cancel a UNAR order before it is dispatched, what happens to an online payment, and when UNAR may cancel an order."],
      ];
      for (const [slug, oldText, next] of pages) {
        await conn.query("UPDATE cms_pages SET seo_description = ? WHERE slug = ? AND seo_description = ?", [next, slug, oldText]);
      }
      await conn.query(
        "UPDATE categories SET seo_description = ? WHERE slug = 'banana-chewy' AND (seo_description IS NULL OR seo_description = '')",
        ["Shop UNAR Banana Chewy: chewy dehydrated banana snacks in two varieties, Fresh Raw Banana and With Dry Fruits & Seeds. Delivered across India."],
      );
      await conn.query(
        "UPDATE products SET seo_title = REPLACE(seo_title, ' (100 g)', '') WHERE slug IN ('banana-chewy-dry-fruits-seeds', 'banana-chewy-fresh-raw-banana') AND seo_title LIKE '% (100 g)'",
      );
      if (await sells200g(conn)) {
        await conn.query(
          "UPDATE products SET seo_description = REPLACE(seo_description, '100 g pack.', 'In 100 g and 200 g packs.') WHERE slug = 'banana-chewy-dry-fruits-seeds' AND seo_description LIKE '%100 g pack.%'",
        );
        await conn.query(
          "UPDATE faqs SET answer_md = ? WHERE answer_md = ?",
          [
            "Banana Chewy — Fresh Raw Banana comes in a 100 g pack. Banana Chewy — With Dry Fruits & Seeds comes in 100 g and 200 g packs. The nutrition panel lists a serving size of 25 g — about 4 servings per 100 g.",
            "Each pack has a net weight of 100 g. The nutrition panel lists a serving size of 25 g — about 4 servings per pack.",
          ],
        );
      }
    },
  },
  {
    id: "2026-12-23-brand-palette",
    description: "Switch the shop theme to the new UNAR colour palette (only colours still on the original values)",
    async run(conn) {
      const swap: Record<string, [string, string]> = {
        forest: ["#2E4E36", "#104334"],
        olive: ["#7A8F3D", "#637C36"],
        cream: ["#F2F1E6", "#FAEBDC"],
        sage: ["#A8B99A", "#777862"],
        accent: ["#E2B33C", "#F9D086"],
      };
      const [rows] = await conn.query("SELECT value FROM settings WHERE `key` = 'theme'");
      const row = (rows as { value: unknown }[])[0];
      if (!row) return;
      const value = (typeof row.value === "string" ? JSON.parse(row.value) : row.value) as Record<string, string>;
      let changed = false;
      for (const [key, [oldColour, newColour]] of Object.entries(swap)) {
        // A colour chosen in the admin (anything but the original) is kept.
        if (String(value[key] ?? "").toLowerCase() === oldColour.toLowerCase()) {
          value[key] = newColour;
          changed = true;
        }
      }
      if (changed) await conn.query("UPDATE settings SET value = ? WHERE `key` = 'theme'", [JSON.stringify(value)]);
    },
  },
  {
    id: "2026-12-23-label-nutrition",
    description: "Nutrition tables from the new back labels (per 100 g, per serving and %RDA) for both Banana Chewy packs",
    async run(conn) {
      for (const [slug, label] of Object.entries(LABEL_NUTRITION)) {
        const nutrition = label.rows.map(([nutrient, per_100g, per_serving, rda]) => ({ nutrient, per_100g, per_serving, rda }));
        await conn.query("UPDATE products SET nutrition = ?, nutrition_note = ? WHERE slug = ?", [JSON.stringify(nutrition), label.note, slug]);
        // Match the pack's capital S in "Chewy & Satisfying Snack", keeping whatever approval is set.
        await conn.query("UPDATE products SET benefits = REPLACE(benefits, 'Chewy & Satisfying snack', 'Chewy & Satisfying Snack') WHERE slug = ?", [slug]);
      }
      await conn.query(
        "UPDATE products SET short_description = ? WHERE slug = 'banana-chewy-dry-fruits-seeds' AND short_description = ?",
        ["Dehydrated banana with almonds, cashews, black dry grapes and seeds. In 100 g and 200 g packs.", "Dehydrated banana with almonds, cashews, black dry grapes and seeds. 100 g pack."],
      );
    },
  },
  {
    id: "2026-12-24-delivery-times",
    description: "Delivery times per zone (2–3, 3–5 and 5–7 working days) in checkout and the Shipping Policy",
    async run(conn) {
      const times: [string, string][] = [
        [SHIPPING_ZONES[0].id, "2–3 working days"],
        [SHIPPING_ZONES[1].id, "3–5 working days"],
        [SHIPPING_ZONES[2].id, "5–7 working days"],
      ];
      for (const [id, eta] of times) await conn.query("UPDATE shipping_zones SET delivery_estimate = ? WHERE id = ?", [eta, id]);
      // Only replaces the paragraph if it is still the wording the site shipped with.
      const oldText =
        "After dispatch, most orders arrive within **3–7 business days**, depending on your location and the courier. Orders within Tamil Nadu usually arrive sooner, and remote areas can take longer.";
      const newText =
        "After dispatch, orders usually arrive within:\n\n- **Tamil Nadu & Puducherry:** 2–3 working days\n- **South India** (Kerala, Karnataka, Andhra Pradesh, Telangana): 3–5 working days\n- **North India and the rest of India:** 5–7 working days\n\nRemote areas can take longer.";
      await conn.query("UPDATE cms_pages SET body_md = REPLACE(body_md, ?, ?) WHERE slug = 'shipping-policy' AND body_md LIKE CONCAT('%', ?, '%')", [oldText, newText, oldText]);
    },
  },
  {
    id: "2026-12-24-no-cash-on-delivery",
    description: "Switch off Cash on Delivery (the shop only takes online payments) and remove it from the policies",
    async run(conn) {
      await conn.query("UPDATE settings SET value = JSON_SET(value, '$.cod_enabled', false) WHERE `key` = 'checkout'");
      await conn.query("UPDATE shipping_zones SET cod_available = 0");
      // Exact-text replacements: any sentence the owner has reworded is left alone.
      for (const [oldText, newText] of NO_COD_POLICY_EDITS) {
        await conn.query("UPDATE cms_pages SET body_md = REPLACE(body_md, ?, ?) WHERE kind = 'policy' AND body_md LIKE CONCAT('%', ?, '%')", [oldText, newText, oldText]);
      }
    },
  },
  {
    id: "2026-12-24-official-email",
    description: "Use the official address info@unarfoods.com in the policy pages instead of unarfoods@gmail.com",
    async run(conn) {
      // Exact-text replacement of the old address only; nothing else in the pages changes.
      await conn.query("UPDATE cms_pages SET body_md = REPLACE(body_md, ?, ?) WHERE kind = 'policy' AND body_md LIKE CONCAT('%', ?, '%')", [
        "unarfoods@gmail.com",
        "info@unarfoods.com",
        "unarfoods@gmail.com",
      ]);
    },
  },
  {
    id: "2026-12-25-both-pack-sizes",
    description: "Homepage, product and FAQ texts cover the 200 g pack too; tidy its size name and describe its back photo",
    async run(conn) {
      if (!(await sells200g(conn))) return;
      // Exact-text replacements: any sentence the owner has reworded is left alone.
      for (const [oldText, newText] of BOTH_PACK_SIZES) {
        const edit = [oldText, newText, oldText];
        await conn.query("UPDATE cms_sections SET content = REPLACE(content, ?, ?) WHERE page = 'home' AND content LIKE CONCAT('%', ?, '%')", edit);
        await conn.query(
          "UPDATE products SET description_md = REPLACE(description_md, ?, ?) WHERE slug = 'banana-chewy-dry-fruits-seeds' AND description_md LIKE CONCAT('%', ?, '%')",
          edit,
        );
        await conn.query("UPDATE faqs SET answer_md = REPLACE(answer_md, ?, ?) WHERE answer_md LIKE CONCAT('%', ?, '%')", edit);
      }
      await conn.query("UPDATE product_variants SET title = '200 g' WHERE title = '200g'");
      await describePhoto(
        conn,
        "/media/40253585-2a54-479b-98f2-19c7c6b885b3.webp",
        "Back of the 200 g UNAR Banana Chewy With Dry Fruits & Seeds pouch showing the ingredients list and nutrition label",
      );
    },
  },
];

/** Runs every step that has not run yet, in order. Returns the ids that ran. */
export async function runDataMigrations(conn: PoolConnection, done: Set<string>, markDone: (id: string) => Promise<void>): Promise<string[]> {
  const ran: string[] = [];
  for (const step of DATA_MIGRATIONS) {
    if (done.has(step.id)) continue;
    await conn.beginTransaction();
    try {
      await step.run(conn);
      await markDone(step.id);
      await conn.commit();
    } catch (error) {
      await conn.rollback();
      throw error;
    }
    ran.push(step.id);
  }
  return ran;
}
