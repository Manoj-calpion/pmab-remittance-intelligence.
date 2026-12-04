import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import * as echarts from "echarts";
import { basisLabel } from "./format";
import { useTheme } from "./theme";

/** Lightning-style card: white surface, thin border, bold section heading. */
export function Panel({ title, action, children, className = "" }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded border border-line bg-panel shadow-card ${className}`}>
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="text-[15px] font-bold text-foam">{title}</h2>
          {action}
        </header>
      ) : null}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function Card(props: { title?: string; children: ReactNode; action?: ReactNode }) {
  return <Panel {...props} />;
}

/** Object-home header, sitting on the workspace grey the way a Lightning object name does. */
export function PageHeader({ kicker, title, lede, actions }: { kicker: string; title: string; lede?: string; actions?: ReactNode }) {
  const mark = title.replace(/[^A-Za-z]/g, "").charAt(0).toUpperCase() || "P";
  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[#1b96ff] text-sm font-bold text-white">
          {mark}
        </span>
        <div className="min-w-0">
          {kicker ? <p className="text-[11px] font-bold uppercase tracking-wide text-[#706e6b]">{kicker}</p> : null}
          <h1 className="truncate text-lg font-bold leading-tight text-[#181818]">{title}</h1>
          {lede ? <p className="truncate text-xs text-[#706e6b]">{lede}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** Label-above-value pairs, each cell underlined the way a Lightning details tab is. */
export function FieldGrid({ items }: { items: Array<{ label: string; value: ReactNode }> }) {
  return (
    <dl className="grid sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label} className="min-w-0 border-b border-line px-3 py-2">
          <dt className="text-xs text-[#706e6b]">{item.label}</dt>
          <dd className="mt-0.5 break-words text-sm text-[#181818]">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Details / Related / Activity tabs on a record. */
export function RecordTabs({ tabs, active, onChange, children }: { tabs: string[]; active: string; onChange: (tab: string) => void; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded border border-line bg-white shadow-card">
      <div className="flex border-b border-line px-2" role="tablist">
        {tabs.map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={active === tab}
            className={`border-b-2 px-4 py-2.5 text-sm font-semibold ${active === tab ? "border-brand text-brand" : "border-transparent text-[#444444] hover:text-[#181818]"}`}
            onClick={() => onChange(tab)}
          >
            {tab}
          </button>
        ))}
      </div>
      <div className="p-4" role="tabpanel">{children}</div>
    </section>
  );
}

/** Chevron path, the same control Lightning uses for a record stage. */
export function Path({ stages, current }: { stages: string[]; current: string }) {
  const index = stages.indexOf(current);
  return (
    <ol className="flex overflow-x-auto" aria-label="Stage">
      {stages.map((stage, step) => {
        const state = stage === current ? "active" : index > step ? "done" : "todo";
        const tone = state === "active" ? "bg-brand text-white" : state === "done" ? "bg-[#d8e6fe] text-[#014486]" : "bg-[#e5e5e5] text-[#444444]";
        const first = step === 0;
        const last = step === stages.length - 1;
        const notch = last
          ? "polygon(12px 0, 100% 0, 100% 100%, 12px 100%, 0 50%)"
          : first
            ? "polygon(0 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 0 100%)"
            : "polygon(12px 0, calc(100% - 12px) 0, 100% 50%, calc(100% - 12px) 100%, 12px 100%, 0 50%)";
        return (
          <li
            key={stage}
            className={`flex min-w-0 flex-1 items-center justify-center px-4 py-2 text-center text-[11px] font-bold leading-tight ${first ? "" : "-ml-1.5"} ${tone}`}
            style={{ clipPath: notch }}
            aria-current={state === "active" ? "step" : undefined}
          >
            {stage.replaceAll("_", " ")}
          </li>
        );
      })}
    </ol>
  );
}

/** Key-metric tile, styled like a Lightning highlights-panel field. */
export function Metric({ label, value, note, hint }: { label: string; value: ReactNode; note?: string; hint?: string }) {
  return (
    <div className="h-full rounded border border-line bg-panel p-4 transition hover:bg-inset" title={hint}>
      <div className="text-xs text-faint">{label}</div>
      <div className="mt-2 text-2xl font-bold text-foam">{value}</div>
      {note ? <div className="mt-2 text-xs leading-5 text-mist">{note}</div> : null}
    </div>
  );
}

export function Basis({ value }: { value?: string | null }) {
  const synthetic = value === "synthetic_demo" || value === "mixed";
  const missing = !value || value === "insufficient_data";
  const tone = synthetic
    ? "bg-[#fef3cd] text-[#5c4300]"
    : missing
      ? "bg-[#f3f3f3] text-mist"
      : "bg-[#d8f0e0] text-[#1a5c2e]";
  return <span className={`inline-flex rounded-badge px-2.5 py-0.5 text-xs font-medium ${tone}`}>{basisLabel(value)}</span>;
}

export function StatusPill({ value }: { value: string }) {
  const attention = value === "QUARANTINED" || value === "FAILED" || value === "REQUIRES_REVIEW";
  return (
    <span className={`inline-flex rounded-badge px-2.5 py-0.5 text-xs font-medium ${attention ? "bg-[#fbe7e6] text-[#ba0517]" : "bg-[#eef4ff] text-brand-dark"}`}>
      {value.replace(/_/g, " ").toLowerCase()}
    </span>
  );
}

export function Chart({ option, height = "h-72" }: { option: echarts.EChartsOption; height?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  useEffect(() => {
    if (!ref.current) return;
    const chart = echarts.init(ref.current, undefined, { renderer: "canvas" });
    chart.setOption(option);
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(ref.current);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [option, theme]);
  return <div ref={ref} className={`${height} w-full`} />;
}

/** Salesforce chart palette: brand blue, then the standard data-viz colors. */
export const sfChartColors = ["#0176d3", "#dd7a01", "#2e844a", "#9050e9", "#c23934", "#706e6b", "#04844b", "#0b5cab"];

export function chartChrome(_theme: "dark" | "light") {
  const text = "#706e6b";
  const line = "#dddbda";
  const ink = "#181818";
  return {
    base: {
      backgroundColor: "transparent",
      color: sfChartColors,
      textStyle: { color: text, fontFamily: "Source Sans 3, Segoe UI, Arial, sans-serif" },
      tooltip: { backgroundColor: "#ffffff", borderColor: line, textStyle: { color: ink } },
      legend: { textStyle: { color: text }, top: 0 },
      grid: { left: 56, right: 16, top: 36, bottom: 28 },
    },
    axis: {
      axisLine: { lineStyle: { color: line } },
      axisLabel: { color: text },
      splitLine: { lineStyle: { color: "#eeeded" } },
    },
  };
}

export function Notice({ children }: { children: ReactNode }) {
  return <p className="text-sm text-mist">{children}</p>;
}

/** Lightning-style list view: grey header row, row hover, dividers. */
export function Table({ columns, rows, framed = true, onSort }: { columns: string[]; rows: Array<Array<ReactNode>>; framed?: boolean; onSort?: (column: string) => void }) {
  return (
    <div className={framed ? "overflow-x-auto rounded border border-line" : "overflow-x-auto"}>
      <table className="w-full border-collapse text-left text-sm">
        <thead className="bg-[#f3f2f2] text-xs font-bold text-mist">
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col" className="border-b border-line px-3 py-2 font-bold">
                {onSort ? (
                  <button type="button" className="font-bold hover:text-brand" onClick={() => onSort(column.replace(/ [↑↓]$/, ""))}>
                    {column}
                  </button>
                ) : (
                  column
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-panel">
          {rows.length === 0 ? (
            <tr>
              <td className="px-3 py-6 text-center text-mist" colSpan={columns.length}>
                No rows for this filter.
              </td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={index} className="border-b border-line last:border-b-0 hover:bg-[#f3f3f3]">
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex} className="px-3 py-2.5 align-top text-foam">
                    {cell}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="rounded border border-line bg-panel px-6 py-12 text-center shadow-card">
      <img alt="" aria-hidden src="data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80'><rect width='80' height='80' rx='8' fill='%23eef4ff'/><path d='M22 52l12-14 10 8 14-18' stroke='%230176d3' stroke-width='4' fill='none' stroke-linecap='round'/></svg>" className="mx-auto h-20 w-20" />
      <h2 className="mt-4 text-lg font-bold text-foam">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-mist">{body}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return <div role="alert" className="rounded border border-[#ba0517] bg-[#fbe7e6] px-4 py-3 text-sm text-[#ba0517]">{message}</div>;
}

export function LoadingSkeleton({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      {Array.from({ length: lines }).map((_, index) => (
        <div key={index} className="h-14 animate-pulse rounded bg-[#e5e5e5]" />
      ))}
    </div>
  );
}

export function QueryState({ loading, error, children }: { loading: boolean; error: unknown; children: ReactNode }) {
  if (loading) return <LoadingSkeleton />;
  if (error) return <ErrorState message={error instanceof Error ? error.message : "The request failed."} />;
  return <>{children}</>;
}

/** Brand (blue) action button. */
export function PrimaryButton({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded border border-brand bg-brand px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-brand-dark hover:border-brand-dark disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

/** Neutral (white, bordered) action button. */
export function GhostButton({ children, className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex items-center justify-center rounded border border-[#c9c7c5] bg-white px-4 py-1.5 text-sm font-semibold text-brand transition hover:bg-[#f3f2f2] disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}
