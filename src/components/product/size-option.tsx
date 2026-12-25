import { formatINR } from "@/lib/money";
import { cn } from "@/lib/utils";

/** The look of one pack size, shared by the product page (links) and the quick view (buttons). */
export function sizeOptionClass(selected: boolean) {
  return cn(
    "inline-flex min-w-24 flex-col rounded-2xl border px-4 py-2.5 text-left transition-colors",
    selected ? "border-forest bg-forest text-cream" : "border-line bg-paper text-forest hover:border-forest",
  );
}

export function SizeOption({ title, pricePaise, soldOut, selected }: { title: string; pricePaise: number; soldOut: boolean; selected: boolean }) {
  return (
    <>
      <span className="text-[0.92rem] font-semibold">{title}</span>
      <span className={cn("text-[0.78rem] tabular-nums", selected ? "text-cream/85" : "text-muted")}>
        {formatINR(pricePaise)}
        {soldOut ? " · Sold out" : ""}
      </span>
    </>
  );
}
