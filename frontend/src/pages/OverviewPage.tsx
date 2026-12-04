import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { EChartsOption } from "echarts";
import { Basis, Chart, EmptyState, Notice, PageHeader, Panel, QueryState, Table, chartChrome, sfChartColors } from "../components";
import { formatMoney, formatRate } from "../format";
import { useResource } from "../hooks";
import { useTheme } from "../theme";

type Overview = {
  demo_mode: boolean;
  as_of?: string;
  total_remittances: number;
  claims_analyzed: number;
  total_paid: string | null;
  payers_analyzed: number;
  denial_rate: string | null;
  denied_amount: string | null;
  potential_underpayments: string | null;
  underpayment_basis: string;
  underpayment_notice: string;
  delayed_payments: number | null;
  delay_basis: string;
  delay_notice: string;
  high_priority_alerts: number;
  anomaly_count: number;
  payment_trend: Array<{ month: string; paid_amount: string | null; denied_amount: string | null; claims: number }>;
  ai_insights: Array<{ id: string; summary: string; provider_name: string; insufficient_evidence: boolean }>;
};

type Denials = {
  definition?: string;
  claim_level: { claims: number; denied_claims: number; denial_rate: string | null; denied_amount: string | null };
  by_category?: Array<{ label: string; denied_claims: number; denied_amount: string; denial_rate: string | null }>;
  by_carc: Array<{ label: string; denied_claims: number; denied_amount: string }>;
  by_payer: Array<{ label: string; claims: number; denial_rate: string | null; denied_amount: string }>;
  trend: Array<{ month: string; payer: string; denial_rate: string | null; denied_amount: string; claims?: number }>;
  by_procedure: Array<{ procedure_code: string; denied_lines: number; denial_rate: string | null; denied_amount: string }>;
};

export function OverviewPage() {
  const { theme } = useTheme();
  const query = useResource<Overview>("/api/v1/analytics/overview");
  const denials = useResource<Denials>("/api/v1/analytics/denials");
  const files = useResource<{ items: Array<{ id: string; original_filename: string; lifecycle: string; source_system: string; received_at: string | null }> }>("/api/v1/remittances?page_size=8");
  const me = useResource<{ email: string }>("/api/v1/auth/me");
  const chrome = useMemo(() => chartChrome(theme), [theme]);

  const paymentOption = useMemo<EChartsOption>(() => {
    const rows = query.data?.payment_trend ?? [];
    return {
      ...chrome.base,
      tooltip: { ...chrome.base.tooltip, trigger: "axis" },
      xAxis: { type: "category", data: rows.map((row) => row.month), ...chrome.axis },
      yAxis: { type: "value", ...chrome.axis },
      series: [
        { name: "Paid", type: "line", smooth: true, showSymbol: false, data: rows.map((row) => Number(row.paid_amount || 0)), lineStyle: { color: "#0176d3", width: 2 } },
        { name: "Denied", type: "bar", data: rows.map((row) => Number(row.denied_amount || 0)), itemStyle: { color: "#c9d9ef" } },
      ],
    };
  }, [chrome, query.data?.payment_trend, theme]);

  if (query.isLoading || query.error || !query.data) return <QueryState loading={query.isLoading} error={query.error}> </QueryState>;
  const data = query.data;
  if (data.total_remittances === 0) {
    return (
      <div className="space-y-8">
        <PageHeader kicker="" title="Home" lede="Upload a downloaded 835 file to start a list view." />
        <EmptyState title="No remittances yet." body="Upload a downloaded 835 file. Metrics stay empty until the parser stores claims." action={<Link className="inline-flex rounded bg-brand px-4 py-1.5 text-sm font-semibold text-white" to="/processing">Open ingestion</Link>} />
      </div>
    );
  }

  const kpis = [
    { label: "Remittances", value: String(data.total_remittances), note: "Stored files, including quarantined originals.", href: "/remittances", animate: true },
    { label: "Claims", value: String(data.claims_analyzed), note: "Reversals are excluded from the denial rate.", href: "/denials", animate: true },
    { label: "Paid", value: formatMoney(data.total_paid), note: "Sum of claim payment amounts.", href: "/payments", animate: false },
    { label: "Denial rate", value: formatRate(data.denial_rate), note: "Denied claims divided by analyzed claims.", href: "/denials", animate: false },
    { label: "Denied", value: formatMoney(data.denied_amount), note: "Mapped denial adjustments only.", href: "/denials", animate: false },
    { label: "Underpayment", value: data.underpayment_basis === "insufficient_data" ? "Insufficient data" : formatMoney(data.potential_underpayments), note: data.underpayment_notice, href: "/payments", animate: false },
    { label: "Delayed", value: data.delayed_payments === null ? "Insufficient data" : String(data.delayed_payments), note: data.delay_notice, href: "/payments", animate: false },
    { label: "Payers", value: String(data.payers_analyzed), note: `${data.anomaly_count} statistical anomalies · ${data.high_priority_alerts} high alerts.`, href: "/payers", animate: true },
  ];

  const findings = [
    ...data.ai_insights.map((item) => ({
      id: item.id,
      title: item.provider_name,
      body: item.summary,
      note: item.insufficient_evidence ? "Insufficient evidence" : "Completed investigation",
    })),
    ...(denials.data?.by_category || []).slice(0, 3).map((row) => ({
      id: row.label,
      title: "Calculated finding",
      body: `${row.label}: ${row.denied_claims} denied claims, ${formatMoney(row.denied_amount)}.`,
      note: "Denial engine",
    })),
  ];

  const greeting = me.data?.email?.split("@")[0] || "there";
  return (
    <div className="space-y-3">
      <header>
        <h1 className="text-xl font-bold text-[#181818]">Good to see you, {greeting}</h1>
        <p className="text-sm text-[#706e6b]">Recent records, assistant notes, and one performance view. {data.as_of ? `As of ${data.as_of.slice(0, 16).replace("T", " ")} UTC.` : ""}</p>
      </header>
      <div className="grid gap-3 lg:grid-cols-3">
        <section className="overflow-hidden rounded border border-line bg-white shadow-card lg:col-span-2">
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-bold">Recent Records</h2>
            <Link className="text-sm font-semibold text-brand" to="/remittances">View All</Link>
          </header>
          <ul className="divide-y divide-line">
            {(files.data?.items || []).map((item) => (
              <li key={item.id}>
                <Link to={`/remittances/${item.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#f3f3f3]">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-[#1b96ff] text-xs font-bold text-white">R</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-brand">{item.original_filename}</span>
                    <span className="block text-xs text-[#706e6b]">Remittance · {item.lifecycle} · {item.received_at ? item.received_at.slice(0, 10) : "—"}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="overflow-hidden rounded border border-line bg-white shadow-card">
          <header className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-bold">Assistant</h2>
            <Link className="text-sm font-semibold text-brand" to="/investigate">Ask</Link>
          </header>
          <ul className="divide-y divide-line">
            {findings.slice(0, 4).map((item) => (
              <li key={item.id} className="px-4 py-3">
                <p className="text-xs font-bold text-[#706e6b]">{item.title}</p>
                <p className="mt-1 text-sm text-[#181818]">{item.body}</p>
              </li>
            ))}
            {findings.length === 0 ? <li className="px-4 py-3 text-sm text-[#706e6b]">No findings yet.</li> : null}
          </ul>
        </section>
      </div>
      <Panel title="Performance" action={<span className="flex gap-2"><Basis value={data.underpayment_basis} /><Basis value={data.delay_basis} /></span>}>
        <div className="mb-4 grid gap-3 sm:grid-cols-4">
          {kpis.slice(0, 4).map((item) => (
            <Link key={item.label} to={item.href} className="rounded border border-line px-3 py-2 hover:bg-[#f3f3f3]" title={item.note}>
              <p className="text-xs text-[#706e6b]">{item.label}</p>
              <p className="text-lg font-bold text-[#181818]">{item.value}</p>
            </Link>
          ))}
        </div>
        {data.payment_trend.length === 0 ? <Notice>No payment dates are available for a trend.</Notice> : <Chart option={paymentOption} />}
      </Panel>
    </div>
  );
}

export function DenialsPage() {
  const [tab, setTab] = useState<"all" | "authorization" | "coding">("all");
  const path = tab === "all" ? "/api/v1/analytics/denials" : `/api/v1/analytics/${tab}`;
  const query = useResource<Denials>(path);
  const claims = useResource<{ items: Array<{ id: string; patient_control_number: string; payer: string | null; primary_denial_category: string | null; primary_carc: string | null; denied_amount: string; denial_scope: string | null }> }>(
    `/api/v1/claims?page_size=100${tab === "all" ? "" : `&denial_category=${tab}`}`,
  );
  const { theme } = useTheme();
  const chrome = useMemo(() => chartChrome(theme), [theme]);
  const option = useMemo<EChartsOption>(() => {
    const months = [...new Set((query.data?.trend || []).map((row) => row.month))];
    const names = [...new Set((query.data?.trend || []).map((row) => row.payer))];
    return {
      ...chrome.base,
      tooltip: { ...chrome.base.tooltip, trigger: "axis" },
      xAxis: { type: "category", data: months, ...chrome.axis },
      yAxis: { type: "value", ...chrome.axis, axisLabel: { ...chrome.axis.axisLabel, formatter: (value: number) => `${(value * 100).toFixed(0)}%` } },
      series: names.map((payer, index) => ({
        name: payer,
        type: "line",
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 2, color: sfChartColors[index % sfChartColors.length] },
        data: months.map((month) => {
          const row = query.data?.trend.find((item) => item.month === month && item.payer === payer);
          return row?.denial_rate ? Number(row.denial_rate) : null;
        }),
      })),
    };
  }, [chrome, query.data?.trend, theme]);

  return (
    <div className="space-y-3">
      <PageHeader kicker="" title="Denials" lede="Open a claim from the list. Charts sit under the records." />
      <div className="flex flex-wrap gap-1 border-b border-line">
        {(["all", "authorization", "coding"] as const).map((item) => (
          <button key={item} className={`border-b-2 px-3 py-2 text-sm font-semibold capitalize ${tab === item ? "border-brand text-brand" : "border-transparent text-[#444444] hover:text-[#181818]"}`} onClick={() => setTab(item)}>
            {item}
          </button>
        ))}
      </div>
      <QueryState loading={query.isLoading} error={query.error}>
        {query.data ? (
          <>
            <section className="overflow-hidden rounded border border-line bg-white shadow-card">
              <div className="border-b border-line px-3 py-2 text-sm font-bold">
                Denied Claims <span className="font-normal text-[#706e6b]">• {query.data.claim_level.denied_claims} denied · {formatRate(query.data.claim_level.denial_rate)} · {formatMoney(query.data.claim_level.denied_amount)}</span>
              </div>
              <Table
                framed={false}
                columns={["Control", "Payer", "Category", "CARC", "Scope", "Denied"]}
                rows={(claims.data?.items || [])
                  .filter((item) => tab !== "all" || Boolean(item.primary_denial_category) || (Number(item.denied_amount) > 0))
                  .map((item) => [<Link key={item.id} className="font-semibold text-brand hover:underline" to={`/claims/${item.id}`}>{item.patient_control_number}</Link>, item.payer || "—", item.primary_denial_category || "—", item.primary_carc || "—", item.denial_scope || "—", formatMoney(item.denied_amount)])}
              />
            </section>
            <Panel title="Denial rate by payer">
              {query.data.trend.length === 0 ? <Notice>No payment-dated trend is available.</Notice> : <Chart option={option} />}
            </Panel>
            <div className="grid gap-3 lg:grid-cols-2">
              <Panel title="Categories">
                <Table framed={false} columns={["Category", "Claims", "Rate", "Amount"]} rows={(query.data.by_category || query.data.by_payer).map((row) => [row.label, "denied_claims" in row ? row.denied_claims : row.claims, formatRate(row.denial_rate), formatMoney(row.denied_amount)])} />
              </Panel>
              <Panel title="CARC">
                <Table framed={false} columns={["Code", "Claims", "Amount"]} rows={query.data.by_carc.map((row) => [row.label, row.denied_claims, formatMoney(row.denied_amount)])} />
              </Panel>
            </div>
          </>
        ) : null}
      </QueryState>
    </div>
  );
}
