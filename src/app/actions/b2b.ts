"use server";

import { z } from "zod";
import { getServiceDb } from "@/lib/db/client";
import { getAllSettings } from "@/lib/settings";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { getClientIp } from "@/lib/security/request";
import { emailSchema, INDIAN_STATES, nameSchema, toFieldErrors } from "@/lib/validation/common";
import { sendEmail } from "@/lib/email/send";
import { escapeHtml } from "@/lib/email/templates";
import { logError } from "@/lib/monitoring";
import { BUSINESS_TYPES, labelOf, QUANTITY_RANGES } from "@/lib/b2b/options";
import type { FormState } from "./engagement";

const enquirySchema = z.object({
  business_name: z.string().trim().min(2, "Enter your business name").max(160),
  contact_name: nameSchema,
  email: emailSchema,
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, "").replace(/^(\+91|0)/, ""))
    .refine((v) => /^[6-9]\d{9}$/.test(v), "Enter a 10-digit mobile number"),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .transform((v) => v || undefined)
    .refine((v) => !v || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v), "Enter a valid 15-character GSTIN, or leave it empty")
    .optional(),
  business_type: z.enum(BUSINESS_TYPES.map((b) => b.value) as [string, ...string[]], { error: "Choose your type of business" }),
  city: z.string().trim().min(2, "Enter your city").max(80),
  state: z.enum(INDIAN_STATES, { error: "Choose your state" }),
  products: z.array(z.string().trim().min(1).max(160)).min(1, "Choose at least one product").max(20),
  quantity: z.enum(QUANTITY_RANGES.map((q) => q.value) as [string, ...string[]], { error: "Choose a quantity" }),
  message: z
    .string()
    .trim()
    .max(2000, "Please keep this under 2000 characters")
    .transform((v) => v || undefined)
    .optional(),
  website: z.string().max(500).optional(), // spam trap: filled only by bots
});

const FIELDS = ["business_name", "contact_name", "email", "phone", "gstin", "business_type", "city", "state", "quantity", "message"];

/** Wholesale / bulk enquiry from /wholesale. Saved for the dashboard and emailed to the shop. */
export async function submitB2bEnquiryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = Object.fromEntries(FIELDS.map((k) => [k, typeof formData.get(k) === "string" ? String(formData.get(k)).slice(0, 2000) : ""]));
  values.products = formData.getAll("products").map(String).join("|");
  const parsed = enquirySchema.safeParse({
    ...values,
    products: formData.getAll("products").map(String),
    website: formData.get("hp_check") ?? "",
  });
  if (!parsed.success) return { ok: false, message: null, errors: toFieldErrors(parsed.error), values };
  if (parsed.data.website) return { ok: true, message: "Thank you! We've received your enquiry." };
  if (!(await checkRateLimit("b2b", await getClientIp()))) {
    return { ok: false, message: "You've sent several enquiries recently. Please try again later or email us directly.", values };
  }
  const db = getServiceDb();
  if (!db) return { ok: false, message: "Our enquiry form is not available right now. Please email us directly.", values };
  const d = parsed.data;
  const { error } = await db.from("b2b_enquiries").insert({
    business_name: d.business_name,
    contact_name: d.contact_name,
    email: d.email,
    phone: d.phone,
    gstin: d.gstin ?? null,
    business_type: d.business_type,
    city: d.city,
    state: d.state,
    products: d.products,
    quantity: d.quantity,
    message: d.message ?? null,
  });
  if (error) {
    logError("b2b.insert", error);
    return { ok: false, message: "We couldn't send your enquiry. Please try again or email us directly.", values };
  }

  const settings = await getAllSettings();
  if (settings.notifications.admin_recipients.length > 0) {
    const rows: [string, string][] = [
      ["Business", d.business_name],
      ["Contact", d.contact_name],
      ["Email", d.email],
      ["Mobile", d.phone],
      ["GSTIN", d.gstin ?? "—"],
      ["Type", labelOf(BUSINESS_TYPES, d.business_type)],
      ["Location", `${d.city}, ${d.state}`],
      ["Products", d.products.join(", ")],
      ["Quantity", labelOf(QUANTITY_RANGES, d.quantity)],
    ];
    await sendEmail({
      to: settings.notifications.admin_recipients,
      subject: `New wholesale enquiry: ${d.business_name} (${d.city})`,
      replyTo: d.email,
      fromName: settings.notifications.from_name,
      html: `<p>A new wholesale / bulk enquiry arrived on the website.</p><table>${rows
        .map(([k, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#6b6e64">${escapeHtml(k)}</td><td>${escapeHtml(v)}</td></tr>`)
        .join("")}</table>${d.message ? `<p style="white-space:pre-wrap">${escapeHtml(d.message)}</p>` : ""}<p>Open Dashboard → Wholesale enquiries to reply and track it.</p>`,
      text: `${rows.map(([k, v]) => `${k}: ${v}`).join("\n")}${d.message ? `\n\n${d.message}` : ""}\n\nOpen Dashboard → Wholesale enquiries to reply and track it.`,
    }).catch((e) => logError("b2b.email", e));
  }
  return { ok: true, message: "Thank you! We've received your enquiry and will get back to you with prices and terms." };
}
