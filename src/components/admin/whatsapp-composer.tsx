"use client";

import { useId, useRef, useState } from "react";
import { X } from "lucide-react";
import { WhatsappIcon } from "@/components/brand/icons";
import type { WaTemplate } from "@/lib/whatsapp-templates";

/**
 * "WhatsApp" button for staff: opens a small window to pick a ready-written
 * message, edit it if needed, then open WhatsApp (app or web) with the text
 * filled in. Nothing is sent until staff press send inside WhatsApp.
 */
export function WhatsAppComposer({
  to,
  templates,
  defaultTemplate,
  label = "WhatsApp",
  variant = "button",
}: {
  /** International number without "+", e.g. 919876543210. */
  to: string;
  templates: WaTemplate[];
  defaultTemplate?: string;
  label?: string;
  variant?: "button" | "link" | "small";
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const initial = templates.find((t) => t.id === defaultTemplate) ?? templates[0];
  const [selected, setSelected] = useState(initial?.id ?? "");
  const [text, setText] = useState(initial?.text ?? "");
  const href = `https://wa.me/${to}?text=${encodeURIComponent(text)}`;

  function pick(id: string) {
    const t = templates.find((x) => x.id === id);
    setSelected(id);
    if (t) setText(t.text);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={
          variant === "link"
            ? "inline-flex items-center gap-1 text-forest underline"
            : variant === "small"
              ? "inline-flex h-8 items-center gap-1.5 rounded-full border border-[#1f8f4e]/40 bg-white px-3 text-[0.78rem] font-semibold text-[#187a41] hover:border-[#1f8f4e] hover:bg-[#1f8f4e]/5"
              : "inline-flex h-10 items-center gap-2 rounded-full border border-line bg-paper px-4 text-[0.85rem] font-semibold text-forest hover:border-forest"
        }
      >
        <WhatsappIcon className="size-4" /> {label}
      </button>
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        className="m-auto w-[min(34rem,calc(100vw-2rem))] rounded-[1.5rem] bg-paper p-0 text-graphite shadow-soft backdrop:bg-forest-deep/45"
      >
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="font-display text-[1.25rem] text-forest">
                Send on WhatsApp
              </h2>
              <p className="text-[0.8rem] text-muted">To +{to.replace(/^91/, "91 ")}</p>
            </div>
            <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="rounded-full p-1.5 text-muted hover:bg-cream hover:text-forest">
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Message template">
            {templates.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected === t.id}
                onClick={() => pick(t.id)}
                className={`rounded-full border px-3 py-1.5 text-[0.78rem] font-semibold transition ${
                  selected === t.id ? "border-forest bg-forest text-paper" : "border-line bg-white text-forest hover:border-forest"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <label className="block">
            <span className="mb-1 block text-[0.78rem] font-semibold text-muted">Message (you can edit it)</span>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSelected("");
              }}
              rows={8}
              maxLength={2000}
              className="w-full rounded-xl border border-line bg-white p-3 text-[0.88rem] leading-relaxed focus:border-forest focus:outline-none"
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="inline-flex h-10 items-center rounded-full border border-line px-4 text-[0.85rem] font-semibold text-forest hover:border-forest">
              Close
            </button>
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => ref.current?.close()}
              aria-disabled={!text.trim()}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-[#1f8f4e] px-5 text-[0.85rem] font-semibold text-white hover:bg-[#187a41] aria-disabled:pointer-events-none aria-disabled:opacity-50"
            >
              <WhatsappIcon className="size-4" /> Open WhatsApp
            </a>
          </div>
        </div>
      </dialog>
    </>
  );
}
