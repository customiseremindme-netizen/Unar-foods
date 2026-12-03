"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, ExternalLink, Plus, Trash2 } from "lucide-react";
import { saveCouriersAction } from "@/app/admin/_actions/settings";
import { Button } from "@/components/ui/button";
import { Checkbox, Input, Label } from "@/components/ui/field";
import { courierTrackingUrl, type Courier } from "@/lib/shipping/couriers";
import { StickySaveBar, useAdminAction, useUnsavedWarning } from "./forms";
import { Card } from "./ui";

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "courier";

/** Dashboard → Shipping → Courier partners: the list staff pick from when adding tracking to an order. */
export function CourierManager({ initial }: { initial: Courier[] }) {
  const [list, setList] = useState<Courier[]>(initial);
  const [saved, setSaved] = useState(() => JSON.stringify(initial));
  const [sample, setSample] = useState("EX123456789IN");
  const { run, pending } = useAdminAction();
  const dirty = JSON.stringify(list) !== saved;
  useUnsavedWarning(dirty);

  const update = (i: number, patch: Partial<Courier>) => setList((l) => l.map((c, j) => (j === i ? { ...c, ...patch } : c)));
  const move = (i: number, d: -1 | 1) =>
    setList((l) => {
      const j = i + d;
      if (j < 0 || j >= l.length) return l;
      const next = [...l];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  async function save() {
    const cleaned = list.map((c) => ({ ...c, name: c.name.trim(), tracking_url: c.tracking_url.trim(), id: slug(c.name) }));
    const r = await run(() => saveCouriersAction(cleaned));
    if (r.ok) {
      setList(cleaned);
      setSaved(JSON.stringify(cleaned));
    }
  }

  return (
    <Card
      title="Courier partners"
      description={
        <>
          The couriers you pick from when you add tracking to an order. Customers get a &ldquo;Track parcel&rdquo; link to the courier&apos;s
          tracking page. If a courier&apos;s website can open a parcel straight from its address, put <code>{"{awb}"}</code> where the tracking
          number goes — e.g. <code>https://example-courier.in/track?awb={"{awb}"}</code>.
        </>
      }
    >
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="courier-sample">Sample tracking number (to try the links)</Label>
          <Input id="courier-sample" value={sample} onChange={(e) => setSample(e.target.value)} className="max-w-xs" />
        </div>
      </div>
      <ul className="space-y-3">
        {list.map((c, i) => {
          const tryUrl = courierTrackingUrl(c, sample);
          return (
            <li key={i} className="grid gap-3 rounded-xl border border-line/80 bg-paper p-4 md:grid-cols-[1fr_2fr_auto] md:items-end">
              <div>
                <Label htmlFor={`courier-name-${i}`}>Courier name</Label>
                <Input id={`courier-name-${i}`} value={c.name} maxLength={60} onChange={(e) => update(i, { name: e.target.value })} />
              </div>
              <div>
                <Label htmlFor={`courier-url-${i}`}>Tracking link (https://…)</Label>
                <Input
                  id={`courier-url-${i}`}
                  value={c.tracking_url}
                  maxLength={400}
                  placeholder="https://…"
                  onChange={(e) => update(i, { tracking_url: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Checkbox label="In use" checked={c.active} onChange={(e) => update(i, { active: e.target.checked })} />
                {tryUrl ? (
                  <a
                    href={tryUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[0.8rem] font-semibold text-forest underline underline-offset-4"
                  >
                    Try link <ExternalLink className="size-3.5" aria-hidden="true" />
                  </a>
                ) : null}
                <Button type="button" size="sm" variant="ghost" aria-label={`Move ${c.name || "courier"} up`} onClick={() => move(i, -1)} disabled={i === 0}>
                  <ArrowUp className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Move ${c.name || "courier"} down`}
                  onClick={() => move(i, 1)}
                  disabled={i === list.length - 1}
                >
                  <ArrowDown className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  aria-label={`Remove ${c.name || "courier"}`}
                  onClick={() => setList((l) => l.filter((_, j) => j !== i))}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="mt-4"
        disabled={list.length >= 30}
        onClick={() => setList((l) => [...l, { id: `courier-${l.length + 1}`, name: "", tracking_url: "", active: true }])}
      >
        <Plus className="size-4" aria-hidden="true" /> Add a courier
      </Button>
      <StickySaveBar dirty={dirty}>
        <Button type="button" onClick={save} loading={pending}>
          Save courier partners
        </Button>
      </StickySaveBar>
    </Card>
  );
}
