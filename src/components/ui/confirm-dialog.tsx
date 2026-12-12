"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { AlertTriangle, HelpCircle } from "lucide-react";
import { Button } from "./button";

/**
 * The website's own "Are you sure?" box, used instead of the browser's grey
 * confirm() popup. Call `await confirmDialog("Delete this address?")` (or pass
 * options) anywhere in client code; it resolves to true (confirmed) or false.
 * <ConfirmHost /> is mounted once in the root layout.
 */
export type ConfirmOptions = {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  /** "danger" for things that can't be undone (delete, cancel, refund). */
  tone?: "danger" | "default";
};

type Pending = ConfirmOptions & { resolve: (ok: boolean) => void };

let current: Pending | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function confirmDialog(input: string | ConfirmOptions): Promise<boolean> {
  const opts: ConfirmOptions = typeof input === "string" ? { message: input } : input;
  if (typeof window === "undefined") return Promise.resolve(false);
  // No host on this page (should not happen): fall back to the browser box.
  if (listeners.size === 0) return Promise.resolve(window.confirm(opts.message));
  current?.resolve(false);
  return new Promise<boolean>((resolve) => {
    current = { ...opts, resolve };
    emit();
  });
}

const DANGER = /\b(delete|remove|cancel|refund|throw away|discard|hide|cannot be undone)\b/i;

export function ConfirmHost() {
  const pending = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
    () => null,
  );
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (pending && !dialog.open) dialog.showModal();
    else if (!pending && dialog.open) dialog.close();
  }, [pending]);

  const finish = (ok: boolean) => {
    const p = current;
    current = null;
    emit();
    p?.resolve(ok);
  };

  const view = pending;
  const danger = view ? (view.tone ? view.tone === "danger" : DANGER.test(`${view.title ?? ""} ${view.message} ${view.confirmLabel ?? ""}`)) : false;
  const Icon = danger ? AlertTriangle : HelpCircle;

  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={(e) => {
        e.preventDefault();
        finish(false);
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) finish(false);
      }}
      className="m-auto w-[min(26rem,calc(100vw-2rem))] rounded-[1.5rem] border border-line bg-paper p-0 text-graphite shadow-[0_30px_80px_-30px_rgb(30_50_35/0.55)] backdrop:bg-forest-deep/45 backdrop:backdrop-blur-[2px] open:animate-[fade-in_160ms_ease-out]"
    >
      {view ? (
        <div className="p-6">
          <div className="flex items-start gap-4">
            <span className={`mt-0.5 grid size-10 shrink-0 place-items-center rounded-full ${danger ? "bg-danger/10 text-danger" : "bg-sage/40 text-forest"}`}>
              <Icon className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id="confirm-title" className="font-sans text-[1.05rem] font-semibold tracking-normal text-forest">
                {view.title ?? (danger ? "Are you sure?" : "Please confirm")}
              </h2>
              <p id="confirm-message" className="mt-1.5 text-[0.9rem] leading-relaxed text-muted">
                {view.message}
              </p>
            </div>
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="secondary" size="sm" onClick={() => finish(false)}>
              {view.cancelLabel ?? "Go back"}
            </Button>
            <Button type="button" variant={danger ? "danger" : "primary"} size="sm" autoFocus onClick={() => finish(true)}>
              {view.confirmLabel ?? "Yes, continue"}
            </Button>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
