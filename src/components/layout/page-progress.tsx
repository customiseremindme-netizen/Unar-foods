"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { PAGE_CHANGE, type PageChange } from "@/lib/page-change";

/**
 * A thin line along the top while the next page is on its way, so a tap never seems to do
 * nothing. Pages that are already loaded open at once, without it.
 */
export function PageProgress() {
  return (
    <Suspense>
      <Line />
    </Suspense>
  );
}

function Line() {
  const page = `${usePathname()}?${useSearchParams()}`;
  /** The page being left. The line goes as soon as another one is on screen. */
  const [leaving, setLeaving] = useState<string | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const start = (e: Event) => {
      const next = (e as CustomEvent<PageChange>).detail;
      clearTimeout(timer);
      if (`${next.pathname}?${new URLSearchParams(next.search)}` === page) return;
      timer = setTimeout(() => {
        setLeaving(page);
        // If the page never comes (connection lost), don't pretend it still will.
        timer = setTimeout(() => setLeaving(null), 15_000);
      }, 80);
    };
    window.addEventListener(PAGE_CHANGE, start);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(PAGE_CHANGE, start);
    };
  }, [page]);

  if (leaving !== page) return null;
  return <div data-page-progress aria-hidden="true" className="fixed inset-x-0 top-0 z-[95] h-[3px] origin-left animate-page-loading bg-banana" />;
}
