"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Big "Copy tracking number" button for customers opening the link from WhatsApp. */
export function CopyTrackingNumber({ number }: { number: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      size="lg"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(number);
        } catch {
          // Older browsers: fall back to selecting the number so it can be copied by hand.
          const el = document.getElementById("tracking-number");
          if (el) window.getSelection()?.selectAllChildren(el);
        }
        setCopied(true);
      }}
    >
      {copied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
      {copied ? "Copied" : "Copy tracking number"}
    </Button>
  );
}
