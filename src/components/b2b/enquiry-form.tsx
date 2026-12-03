"use client";

import { useActionState } from "react";
import { submitB2bEnquiryAction } from "@/app/actions/b2b";
import type { FormState } from "@/app/actions/engagement";
import { Button } from "@/components/ui/button";
import { Field, FormMessage, Input, Select, Textarea } from "@/components/ui/field";
import { BUSINESS_TYPES, QUANTITY_RANGES } from "@/lib/b2b/options";
import { INDIAN_STATES } from "@/lib/validation/common";

const initial: FormState = { ok: false, message: null };

export function B2bEnquiryForm({ products }: { products: string[] }) {
  const [state, action, pending] = useActionState(submitB2bEnquiryAction, initial);
  if (state.ok) return <FormMessage tone="success">{state.message}</FormMessage>;
  const e = state.errors ?? {};
  const v = state.values ?? {};
  const picked = new Set((v.products ?? "").split("|").filter(Boolean));
  return (
    <form action={action} className="grid gap-5 sm:grid-cols-2" noValidate>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 overflow-hidden">
        <input name="hp_check" tabIndex={-1} autoComplete="off" />
      </div>
      {state.message ? (
        <div className="sm:col-span-2">
          <FormMessage tone="error">{state.message}</FormMessage>
        </div>
      ) : null}
      <Field label="Business name" htmlFor="b2b-business" required error={e.business_name}>
        <Input id="b2b-business" name="business_name" defaultValue={v.business_name} autoComplete="organization" aria-invalid={!!e.business_name} />
      </Field>
      <Field label="Type of business" htmlFor="b2b-type" required error={e.business_type}>
        <Select id="b2b-type" name="business_type" defaultValue={v.business_type ?? ""} aria-invalid={!!e.business_type}>
          <option value="" disabled>
            Choose…
          </option>
          {BUSINESS_TYPES.map((b) => (
            <option key={b.value} value={b.value}>
              {b.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Your name" htmlFor="b2b-name" required error={e.contact_name}>
        <Input id="b2b-name" name="contact_name" defaultValue={v.contact_name} autoComplete="name" aria-invalid={!!e.contact_name} />
      </Field>
      <Field label="Mobile number" htmlFor="b2b-phone" required error={e.phone}>
        <Input id="b2b-phone" name="phone" defaultValue={v.phone} inputMode="tel" autoComplete="tel" aria-invalid={!!e.phone} />
      </Field>
      <Field label="Email" htmlFor="b2b-email" required error={e.email}>
        <Input id="b2b-email" name="email" type="email" defaultValue={v.email} autoComplete="email" aria-invalid={!!e.email} />
      </Field>
      <Field label="GSTIN (optional)" htmlFor="b2b-gstin" error={e.gstin}>
        <Input id="b2b-gstin" name="gstin" defaultValue={v.gstin} maxLength={15} className="uppercase" aria-invalid={!!e.gstin} />
      </Field>
      <Field label="City" htmlFor="b2b-city" required error={e.city}>
        <Input id="b2b-city" name="city" defaultValue={v.city} autoComplete="address-level2" aria-invalid={!!e.city} />
      </Field>
      <Field label="State" htmlFor="b2b-state" required error={e.state}>
        <Select id="b2b-state" name="state" defaultValue={v.state ?? ""} aria-invalid={!!e.state}>
          <option value="" disabled>
            Choose…
          </option>
          {INDIAN_STATES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      </Field>
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-[0.88rem] font-semibold text-forest">
          Products you&apos;re interested in <span className="text-danger">*</span>
        </legend>
        <div className="flex flex-wrap gap-3">
          {products.map((p) => (
            <label key={p} className="flex items-center gap-2 rounded-full border border-line bg-paper px-4 py-2 text-[0.88rem] has-[:checked]:border-forest has-[:checked]:bg-forest/[0.05]">
              <input type="checkbox" name="products" value={p} defaultChecked={picked.has(p)} className="accent-[var(--color-forest)]" />
              {p}
            </label>
          ))}
        </div>
        {e.products ? <p className="mt-1 text-[0.8rem] font-medium text-danger">{e.products}</p> : null}
      </fieldset>
      <Field label="Approximate quantity" htmlFor="b2b-qty" required error={e.quantity}>
        <Select id="b2b-qty" name="quantity" defaultValue={v.quantity ?? ""} aria-invalid={!!e.quantity}>
          <option value="" disabled>
            Choose…
          </option>
          {QUANTITY_RANGES.map((q) => (
            <option key={q.value} value={q.value}>
              {q.label}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Anything else we should know? (optional)" htmlFor="b2b-message" error={e.message} className="sm:col-span-2" hint="e.g. delivery location, custom packaging, how often you need stock.">
        <Textarea id="b2b-message" name="message" defaultValue={v.message} rows={5} maxLength={2000} />
      </Field>
      <div className="sm:col-span-2">
        <Button type="submit" size="lg" loading={pending}>
          Send enquiry
        </Button>
        <p className="mt-3 text-[0.78rem] text-muted">We use these details only to reply to your enquiry.</p>
      </div>
    </form>
  );
}
