import { WhatsAppComposer } from "@/components/admin/whatsapp-composer";
import { contactWhatsAppTemplates } from "@/lib/whatsapp-templates";
import { whatsappNumber } from "@/lib/notifications/whatsapp";
import { getAllSettings } from "@/lib/settings";
import Link from "@/components/ui/link";
import { requireStaffPage } from "@/lib/auth/session";
import { getUserDb } from "@/lib/db/client";
import { formatDateTime } from "@/lib/utils";
import { PageHeader, Pagination } from "@/components/admin/ui";
import { B2bEnquiryActions } from "@/components/admin/b2b-actions";
import { Badge, EmptyState } from "@/components/ui/misc";
import { B2B_STATUSES, BUSINESS_TYPES, labelOf, QUANTITY_RANGES } from "@/lib/b2b/options";

export const metadata = { title: "Wholesale enquiries" };
const PAGE_SIZE = 20;

export default async function B2bPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireStaffPage("customers.read");
  const storeName = (await getAllSettings()).store.name;
  const params = await searchParams;
  const status = B2B_STATUSES.some((s) => s.value === params.status) ? params.status! : "open";
  const page = Math.max(1, Number(params.page) || 1);
  const db = (await getUserDb())!;
  let query = db
    .from("b2b_enquiries")
    .select("*", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  query = status === "open" ? query.in("status", ["new", "contacted", "quoted"]) : query.eq("status", status);
  const { data: rows, count } = await query;
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE));

  return (
    <div>
      <PageHeader
        title="Wholesale enquiries"
        description="Bulk and business enquiries from the Wholesale page (unarfoods.com/wholesale). Reply by phone or email, then keep the status up to date."
        actions={
          <a href="/admin/export/b2b" className="rounded-full border border-line bg-paper px-4 py-2 text-[0.82rem] font-semibold text-forest hover:border-forest">
            Download CSV
          </a>
        }
      />
      <div className="mb-4 flex flex-wrap gap-2 text-[0.8rem]">
        {[{ value: "open", label: "Open" }, ...B2B_STATUSES].map((o) => (
          <Link
            key={o.value}
            href={`/admin/b2b?status=${o.value}`}
            aria-current={status === o.value ? "page" : undefined}
            className="rounded-full border border-line bg-paper px-3 py-1.5 hover:border-forest aria-[current=page]:border-forest aria-[current=page]:bg-forest aria-[current=page]:text-cream"
          >
            {o.label}
          </Link>
        ))}
      </div>
      {!rows || rows.length === 0 ? (
        <EmptyState title="No enquiries here" description="Enquiries sent from the Wholesale page will appear here." />
      ) : (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.id}>
              <details open={r.status === "new"} className="rounded-[1.25rem] border border-line bg-paper">
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                  <Badge tone={r.status === "new" ? "banana" : r.status === "won" ? "success" : "muted"}>{labelOf(B2B_STATUSES, r.status)}</Badge>
                  <span className="font-semibold text-forest">{r.business_name}</span>
                  <span className="text-[0.82rem] text-muted">
                    {labelOf(BUSINESS_TYPES, r.business_type)} · {r.city}, {r.state} · {formatDateTime(r.created_at)}
                  </span>
                </summary>
                <div className="border-t border-line px-5 py-4 text-[0.9rem]">
                  <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-[0.78rem] text-muted">Contact</dt>
                      <dd>
                        {r.contact_name} ·{" "}
                        <a href={`tel:+91${r.phone}`} className="text-forest underline">
                          {r.phone}
                        </a>{" "}
                        ·{" "}
                        {whatsappNumber(r.phone) ? (
                          <WhatsAppComposer
                            variant="link"
                            to={whatsappNumber(r.phone)!}
                            defaultTemplate="received"
                            templates={contactWhatsAppTemplates({ name: r.contact_name, company: r.business_name, storeName, kind: "wholesale" })}
                          />
                        ) : null}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.78rem] text-muted">Email</dt>
                      <dd>
                        <a href={`mailto:${r.email}?subject=${encodeURIComponent("Your wholesale enquiry — UNAR")}`} className="break-all text-forest underline">
                          {r.email}
                        </a>
                      </dd>
                    </div>
                    <div>
                      <dt className="text-[0.78rem] text-muted">Products</dt>
                      <dd>{(r.products ?? []).join(", ")}</dd>
                    </div>
                    <div>
                      <dt className="text-[0.78rem] text-muted">Quantity</dt>
                      <dd>{labelOf(QUANTITY_RANGES, r.quantity)}</dd>
                    </div>
                    {r.gstin ? (
                      <div>
                        <dt className="text-[0.78rem] text-muted">GSTIN</dt>
                        <dd className="font-mono">{r.gstin}</dd>
                      </div>
                    ) : null}
                  </dl>
                  {r.message ? <p className="mt-3 whitespace-pre-wrap leading-relaxed">{r.message}</p> : null}
                  <B2bEnquiryActions id={r.id} status={r.status} notes={r.admin_notes} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
      <Pagination page={page} pages={pages} makeHref={(p) => `/admin/b2b?status=${status}&page=${p}`} />
    </div>
  );
}
