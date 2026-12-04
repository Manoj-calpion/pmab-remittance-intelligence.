import { useMemo, useState } from "react";
import type { EChartsOption } from "echarts";
import { Basis, Chart, FieldGrid, Notice, PageHeader, Panel, QueryState, RecordTabs, Table, chartChrome } from "../components";
import { formatMoney, formatRate } from "../format";
import { useResource } from "../hooks";
import { useTheme } from "../theme";

type Delays = {
  metric_basis: string;
  notice: string;
  threshold_days: number;
  delayed_count: number | null;
  insufficient_data_count: number;
  items: Array<{ patient_control_number: string; payer: string | null; delay_days: number | null; delayed: boolean; metric_basis: string; reason: string }>;
};

type Underpayments = {
  metric_basis: string;
  notice: string;
  underpaid_count: number;
  underpaid_amount: string | null;
  insufficient_data_count: number;
  items: Array<{ patient_control_number: string; payer: string | null; procedure_code: string | null; expected_amount: string | null; actual_amount: string | null; variance: string | null; metric_basis: string; status?: string; trace: string[] }>;
};

export function PaymentsPage() {
  const delays = useResource<Delays>("/api/v1/analytics/payment-delays");
  const under = useResource<Underpayments>("/api/v1/analytics/underpayments");
  const ready = delays.data && under.data;
  return (
    <div className="space-y-3">
      <PageHeader kicker="" title="Payments" lede="Delayed and underpaid lines. A missing date or contract stays insufficient data." actions={<span className="flex gap-2"><Basis value={delays.data?.metric_basis} /><Basis value={under.data?.metric_basis} /></span>} />
      <QueryState loading={delays.isLoading || under.isLoading} error={delays.error || under.error}>
        {ready ? (
          <section className="overflow-hidden rounded border border-line bg-white shadow-card">
            <div className="border-b border-line px-3 py-2 text-sm font-bold">
              Payment Exceptions <span className="font-normal text-[#706e6b]">• {(delays.data!.items.filter((item) => item.delayed).length) + under.data!.items.length} items</span>
            </div>
            <Table
              framed={false}
              columns={["Control", "Payer", "Issue", "Detail", "Basis"]}
              rows={[
                ...delays.data!.items.filter((item) => item.delayed).map((item) => [item.patient_control_number, item.payer || "—", "Delay", item.delay_days == null ? "—" : `${item.delay_days} days`, item.metric_basis]),
                ...under.data!.items.slice(0, 40).map((item) => [item.patient_control_number, item.payer || "—", "Underpayment", formatMoney(item.variance), item.metric_basis]),
              ]}
            />
            <p className="border-t border-line px-3 py-2 text-xs text-[#706e6b]">{delays.data!.notice} {under.data!.notice}</p>
          </section>
        ) : null}
      </QueryState>
    </div>
  );
}

type Payers = {
  payers: Array<{ label: string; claims: number; denial_rate: string | null; denied_amount: string; delayed_payments: number | null; underpayment_amount: string | null; low_volume?: boolean }>;
  delay_basis: string;
  underpayment_basis: string;
  trend: Array<{ month: string; payer: string; denial_rate: string | null; denied_amount: string }>;
  movement?: Array<{ payer: string; month: string; previous_month: string | null; denial_rate: string | null; denial_rate_change: string | null; claims: number; note: string }>;
  low_volume_minimum_claims?: number;
};

type Anomalies = {
  notice: string;
  count: number;
  items: Array<{ entity_label: string; severity: string; method: string; explanation: string; is_financial_error: boolean }>;
};

export function PayersPage() {
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState("Details");
  const query = useResource<Payers>("/api/v1/analytics/payers");
  const anomalies = useResource<Anomalies>("/api/v1/analytics/anomalies");
  const { theme } = useTheme();
  const chrome = useMemo(() => chartChrome(theme), [theme]);
  const option = useMemo<EChartsOption>(() => {
    const months = [...new Set((query.data?.trend || []).map((row) => row.month))];
    const names = [...new Set((query.data?.trend || []).map((row) => row.payer))];
    return {
      ...chrome.base,
      tooltip: { ...chrome.base.tooltip, trigger: "axis" },
      xAxis: { type: "category", data: months, ...chrome.axis },
      yAxis: { type: "value", ...chrome.axis },
      series: names.map((payer) => ({
        name: payer,
        type: "line",
        smooth: true,
        showSymbol: false,
        data: months.map((month) => {
          const row = query.data?.trend.find((item) => item.month === month && item.payer === payer);
          return row?.denied_amount ? Number(row.denied_amount) : 0;
        }),
      })),
    };
  }, [chrome, query.data?.trend]);

  const payer = query.data?.payers.find((row) => row.label === selected);
  if (payer && query.data) {
    const history = (query.data.movement || []).filter((row) => row.payer === payer.label);
    return (
      <div className="space-y-3">
        <p className="text-xs text-[#706e6b]">
          <button className="font-semibold text-brand hover:underline" onClick={() => setSelected(null)}>Payers</button>
          <span> / </span>
          <span>{payer.label}</span>
        </p>
        <PageHeader kicker="Payer" title={payer.label} lede={payer.low_volume ? "Low volume" : "Comparable volume"} />
        <section className="rounded border border-line bg-white px-4 py-3 shadow-card">
          <div className="grid gap-4 sm:grid-cols-4">
            <div><p className="text-xs text-[#706e6b]">Claims</p><p className="text-sm font-bold">{payer.claims}</p></div>
            <div><p className="text-xs text-[#706e6b]">Denial rate</p><p className="text-sm font-bold">{formatRate(payer.denial_rate)}</p></div>
            <div><p className="text-xs text-[#706e6b]">Denied</p><p className="text-sm font-bold">{formatMoney(payer.denied_amount)}</p></div>
            <div><p className="text-xs text-[#706e6b]">Underpayment</p><p className="text-sm font-bold">{formatMoney(payer.underpayment_amount)}</p></div>
          </div>
        </section>
        <RecordTabs tabs={["Details", "Activity", "Trend"]} active={tab} onChange={setTab}>
          {tab === "Details" ? (
            <FieldGrid
              items={[
                { label: "Claims", value: String(payer.claims) },
                { label: "Denial rate", value: formatRate(payer.denial_rate) },
                { label: "Denied amount", value: formatMoney(payer.denied_amount) },
                { label: "Delayed payments", value: payer.delayed_payments == null ? "Insufficient data" : String(payer.delayed_payments) },
                { label: "Underpayment", value: formatMoney(payer.underpayment_amount) },
                { label: "Volume", value: payer.low_volume ? "Low volume" : "Comparable" },
                { label: "Delay basis", value: <Basis value={query.data.delay_basis} /> },
                { label: "Underpayment basis", value: <Basis value={query.data.underpayment_basis} /> },
              ]}
            />
          ) : null}
          {tab === "Activity" ? (
            <div className="space-y-4">
              <Table framed={false} columns={["Month", "Prior", "Rate", "Change", "Note"]} rows={history.map((row) => [row.month, row.previous_month || "—", formatRate(row.denial_rate), row.denial_rate_change ? formatRate(row.denial_rate_change) : "—", row.note])} />
              <p className="text-xs text-[#706e6b]">{anomalies.data?.notice || "Anomalies are statistical leads, not confirmed payment errors."}</p>
              <Table
                framed={false}
                columns={["Entity", "Severity", "Method", "Finding"]}
                rows={(anomalies.data?.items || []).filter((item) => item.entity_label === payer.label).map((item) => [item.entity_label, item.severity, item.method, item.explanation])}
              />
            </div>
          ) : null}
          {tab === "Trend" ? <Chart option={option} /> : null}
        </RecordTabs>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeader kicker="" title="Payers" lede="Open a payer to see its record. Low-volume payers stay on the list." />
      <QueryState loading={query.isLoading} error={query.error}>
        {query.data ? (
          <section className="overflow-hidden rounded border border-line bg-white shadow-card">
            <div className="border-b border-line px-3 py-2 text-sm font-bold">All Payers <span className="font-normal text-[#706e6b]">• {query.data.payers.length} items</span></div>
            {query.data.payers.length === 0 ? <Notice>No payers have been analyzed.</Notice> : (
              <Table
                framed={false}
                columns={["Payer Name", "Claims", "Denial rate", "Denied", "Delays", "Underpayment", "Volume"]}
                rows={query.data.payers.map((row) => [
                  <button key={row.label} className="font-semibold text-brand hover:underline" onClick={() => { setSelected(row.label); setTab("Details"); }}>{row.label}</button>,
                  row.claims,
                  formatRate(row.denial_rate),
                  formatMoney(row.denied_amount),
                  row.delayed_payments ?? "Insufficient data",
                  formatMoney(row.underpayment_amount),
                  row.low_volume ? "Low volume" : "Comparable",
                ])}
              />
            )}
          </section>
        ) : null}
      </QueryState>
    </div>
  );
}

export function SlicePage({ category, title }: { category: string; title: string }) {
  const query = useResource<{
    claim_level: { denied_claims: number; denied_amount: string | null; denial_rate: string | null; claims: number };
    by_payer: Array<{ label: string; denied_claims: number; denied_amount: string }>;
    by_procedure: Array<{ procedure_code: string; denied_lines: number; denied_amount: string }>;
    by_carc: Array<{ label: string; denied_claims: number }>;
  }>(`/api/v1/analytics/${category}`);
  return (
    <div className="space-y-6">
      <PageHeader kicker={category} title={title} lede="Mapped from approved CARC categories. A code correlation is not a confirmed root cause." />
      <QueryState loading={query.isLoading} error={query.error}>
        {query.data ? (
          <>
            <Notice>{query.data.claim_level.denied_claims} denied claims of {query.data.claim_level.claims}. Amount {formatMoney(query.data.claim_level.denied_amount)}. Rate {formatRate(query.data.claim_level.denial_rate)}.</Notice>
            <div className="grid gap-4 lg:grid-cols-2">
              <Panel title="Payers"><Table columns={["Payer", "Claims", "Amount"]} rows={query.data.by_payer.map((row) => [row.label, row.denied_claims, formatMoney(row.denied_amount)])} /></Panel>
              <Panel title="Procedures"><Table columns={["Procedure", "Lines", "Amount"]} rows={query.data.by_procedure.map((row) => [row.procedure_code, row.denied_lines, formatMoney(row.denied_amount)])} /></Panel>
            </div>
          </>
        ) : null}
      </QueryState>
    </div>
  );
}
