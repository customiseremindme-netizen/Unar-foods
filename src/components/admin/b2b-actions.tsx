"use client";

import { useState } from "react";
import { deleteB2bEnquiryAction, updateB2bEnquiryAction } from "@/app/admin/_actions/store-ops";
import { Button } from "@/components/ui/button";
import { Label, Select, Textarea } from "@/components/ui/field";
import { B2B_STATUSES } from "@/lib/b2b/options";
import { ActionButton, useAdminAction } from "./forms";

export function B2bEnquiryActions({ id, status, notes }: { id: string; status: string; notes: string | null }) {
  const [s, setS] = useState(status);
  const [n, setN] = useState(notes ?? "");
  const { run, pending } = useAdminAction();
  return (
    <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
      <div>
        <Label htmlFor={`b2b-status-${id}`}>Status</Label>
        <Select id={`b2b-status-${id}`} value={s} onChange={(e) => setS(e.target.value)}>
          {B2B_STATUSES.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <Label htmlFor={`b2b-notes-${id}`}>Your notes (only staff see these)</Label>
        <Textarea id={`b2b-notes-${id}`} rows={3} maxLength={4000} value={n} onChange={(e) => setN(e.target.value)} placeholder="e.g. Quoted on 3 Dec, follow up next week" />
      </div>
      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button size="sm" loading={pending} onClick={() => run(() => updateB2bEnquiryAction(id, { status: s, admin_notes: n }))}>
          Save
        </Button>
        <ActionButton size="sm" variant="ghost" action={() => deleteB2bEnquiryAction(id)} confirm="Delete this enquiry? This can't be undone.">
          Delete
        </ActionButton>
      </div>
    </div>
  );
}
