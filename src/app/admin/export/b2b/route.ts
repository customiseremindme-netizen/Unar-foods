import { getStaffAccess } from "@/lib/auth/session";
import { getUserDb } from "@/lib/db/client";
import { csvResponse, toCsv } from "@/lib/csv";
import { B2B_STATUSES, BUSINESS_TYPES, labelOf, QUANTITY_RANGES } from "@/lib/b2b/options";

export const dynamic = "force-dynamic";

/** CSV of all wholesale (B2B) enquiries. */
export async function GET() {
  const access = await getStaffAccess();
  if (!access?.permissions.has("customers.read")) return new Response("Forbidden", { status: 403 });
  const db = (await getUserDb())!;
  const { data, error } = await db.from("b2b_enquiries").select("*").order("created_at", { ascending: false }).limit(20000);
  if (error) return new Response("Export failed", { status: 500 });
  const csv = toCsv(
    ["Received", "Status", "Business", "Type", "Contact", "Mobile", "Email", "GSTIN", "City", "State", "Products", "Quantity", "Message", "Notes"],
    (data ?? []).map((r) => [
      r.created_at,
      labelOf(B2B_STATUSES, r.status),
      r.business_name,
      labelOf(BUSINESS_TYPES, r.business_type),
      r.contact_name,
      r.phone,
      r.email,
      r.gstin,
      r.city,
      r.state,
      (r.products ?? []).join("; "),
      labelOf(QUANTITY_RANGES, r.quantity),
      r.message,
      r.admin_notes,
    ]),
  );
  return csvResponse(`unar-wholesale-enquiries-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
