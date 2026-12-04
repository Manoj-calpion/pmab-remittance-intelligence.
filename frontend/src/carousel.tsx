import type { ReactNode } from "react";

/** A labelled group of related cards, laid out as a responsive grid (Lightning-style related list). */
export function Carousel({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label} className="space-y-3">
      <h2 className="text-[15px] font-bold text-foam">{label}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
    </section>
  );
}

/** One card inside a Carousel group. */
export function Slide({ children }: { children: ReactNode }) {
  return <div className="min-w-0">{children}</div>;
}
