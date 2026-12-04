import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api, downloadErrorReport } from "../api";
import { EmptyState, FieldGrid, GhostButton, Notice, PageHeader, Path, PrimaryButton, QueryState, RecordTabs, StatusPill, Table } from "../components";
import { formatMoney } from "../format";
import { useResource } from "../hooks";
import { isFavorite, readRecent, rememberRecent, toggleFavorite } from "../records";

type FileRow = {
  id: string;
  original_filename: string;
  stored_filename: string;
  status: string;
  lifecycle: string;
  reconciliation_status: string | null;
  sha256: string;
  source_system: string;
  file_size: number;
  received_at: string | null;
};

type ClaimLink = {
  id: string;
  patient_control_number: string;
  payer: string | null;
  total_charge: string;
  payment_amount: string;
  denied_amount: string;
  primary_denial_category: string | null;
  is_reversal: boolean;
};

type FileDetail = FileRow & {
  parsed_at: string | null;
  duration_ms: number | null;
  record_counts: { claims?: number; transactions?: number } | null;
  stages: Array<{ stage: string; at: string | null }>;
  payment_amount: string | null;
  trace_numbers: string[];
  claims: ClaimLink[];
  reconciliation: Array<{ scope: string; status: string; expected_amount: string; actual_amount: string; difference: string }>;
  errors: Array<{ stage: string; message: string }>;
};

const stages = ["RECEIVED", "VALIDATING", "PARSING", "NORMALIZING", "ANALYZING", "COMPLETED"];

export function ExplorerPage() {
  const { fileId } = useParams();
  const navigate = useNavigate();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const lifecycle = params.get("lifecycle") ?? "";
  const page = Math.max(1, Number(params.get("page") || "1"));
  const view = params.get("view") === "recent" ? "recent" : "all";
  const [message, setMessage] = useState("");
  const [starred, setStarred] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "Received", dir: "desc" });
  const [tab, setTab] = useState("Details");
  const list = useResource<{ total: number; page_size?: number; items: FileRow[] }>(
    fileId ? null : `/api/v1/remittances?page=${view === "recent" ? 1 : page}&page_size=${view === "recent" ? 100 : 25}${q ? `&q=${encodeURIComponent(q)}` : ""}${lifecycle ? `&lifecycle=${encodeURIComponent(lifecycle)}` : ""}`,
  );
  const detail = useResource<FileDetail>(fileId ? `/api/v1/remittances/${fileId}` : null);
  const active = detail.data;

  useEffect(() => {
    if (!active) return;
    const pin = { to: `/remittances/${active.id}`, label: active.original_filename, object: "Remittance" };
    rememberRecent(pin);
    setStarred(isFavorite(pin.to));
  }, [active]);

  async function retry(id: string) {
    setMessage("");
    try {
      const result = await api<{ lifecycle: string; message: string }>(`/api/v1/remittances/${id}/retry`, { method: "POST" });
      setMessage(`${result.lifecycle}. ${result.message}`);
      await client.invalidateQueries();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Retry failed.");
    }
  }

  const rows = useMemo(() => {
    const recentIds = new Set(readRecent().filter((item) => item.to.startsWith("/remittances/")).map((item) => item.to.split("/").pop()));
    const source = (list.data?.items || []).filter((item) => view === "all" || recentIds.has(item.id));
    const value = (item: FileRow) => {
      if (sort.key === "Remittance Name") return item.original_filename;
      if (sort.key === "Lifecycle") return item.lifecycle;
      if (sort.key === "Reconciliation") return item.reconciliation_status || "";
      if (sort.key === "Source") return item.source_system;
      return item.received_at || "";
    };
    return [...source].sort((a, b) => {
      const order = value(a) < value(b) ? -1 : value(a) > value(b) ? 1 : 0;
      return sort.dir === "asc" ? order : -order;
    });
  }, [list.data?.items, sort, view]);

  if (fileId) {
    const pathStages = active
      ? active.lifecycle === "QUARANTINED"
        ? ["RECEIVED", "VALIDATING", "PARSING", "QUARANTINED"]
        : active.lifecycle === "REQUIRES_REVIEW"
          ? [...stages.slice(0, 5), "REQUIRES_REVIEW"]
          : stages
      : stages;
    return (
      <div className="space-y-3">
        <p className="text-xs text-[#706e6b]">
          <Link className="font-semibold text-brand hover:underline" to="/remittances">Remittances</Link>
          <span> / </span>
          <span>{active?.original_filename || "Record"}</span>
        </p>
        <QueryState loading={detail.isLoading} error={detail.error}>
          {active ? (
            <>
              <PageHeader
                kicker="Remittance"
                title={active.original_filename}
                lede={active.lifecycle}
                actions={
                  <>
                    <GhostButton onClick={() => setStarred(toggleFavorite({ to: `/remittances/${active.id}`, label: active.original_filename, object: "Remittance" }))}>
                      {starred ? "Unfavorite" : "Favorite"}
                    </GhostButton>
                    {active.lifecycle === "QUARANTINED" ? <GhostButton onClick={() => retry(active.id)}>Retry</GhostButton> : null}
                    <GhostButton onClick={() => downloadErrorReport(active.id, active.original_filename).catch((error: Error) => setMessage(error.message))}>Error Report</GhostButton>
                  </>
                }
              />
              <section className="rounded border border-line bg-white px-4 py-3 shadow-card">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div><p className="text-xs text-[#706e6b]">Payment</p><p className="text-sm font-bold">{formatMoney(active.payment_amount)}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Claims</p><p className="text-sm font-bold">{active.record_counts?.claims ?? active.claims.length}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Source</p><p className="text-sm font-bold">{active.source_system}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Status</p><StatusPill value={active.lifecycle} /></div>
                </div>
              </section>
              <Path stages={pathStages} current={pathStages.includes(active.lifecycle) ? active.lifecycle : pathStages[pathStages.length - 1]} />
              {message ? <Notice>{message}</Notice> : null}
              <RecordTabs tabs={["Details", "Related", "Activity"]} active={tab} onChange={setTab}>
                {tab === "Details" ? (
                  <FieldGrid
                    items={[
                      { label: "SHA-256", value: <span className="break-all font-mono text-xs">{active.sha256}</span> },
                      { label: "Stored filename", value: active.stored_filename },
                      { label: "File size", value: `${active.file_size} bytes` },
                      { label: "Duration", value: active.duration_ms == null ? "—" : `${active.duration_ms} ms` },
                      { label: "Trace numbers", value: active.trace_numbers.join(", ") || "—" },
                      { label: "Received", value: active.received_at ? active.received_at.slice(0, 16).replace("T", " ") : "—" },
                      { label: "Source", value: active.source_system },
                      { label: "Reconciliation", value: active.reconciliation_status || "—" },
                    ]}
                  />
                ) : null}
                {tab === "Related" ? (
                  <div className="space-y-4">
                    <h2 className="text-sm font-bold">Claims ({active.claims.length})</h2>
                    <Table
                      framed={false}
                      columns={["Control", "Payer", "Charge", "Paid", "Denied", "Category"]}
                      rows={active.claims.map((row) => [
                        <Link key={row.id} className="font-semibold text-brand hover:underline" to={`/claims/${row.id}`}>{row.patient_control_number}</Link>,
                        row.payer || "—",
                        formatMoney(row.total_charge),
                        formatMoney(row.payment_amount),
                        formatMoney(row.denied_amount),
                        row.is_reversal ? "Reversal" : row.primary_denial_category || "—",
                      ])}
                    />
                    <h2 className="text-sm font-bold">Reconciliation</h2>
                    <Table framed={false} columns={["Scope", "Status", "Expected", "Actual", "Difference"]} rows={active.reconciliation.map((row) => [row.scope, row.status, formatMoney(row.expected_amount), formatMoney(row.actual_amount), formatMoney(row.difference)])} />
                  </div>
                ) : null}
                {tab === "Activity" ? (
                  active.errors.length === 0 ? <Notice>No processing errors on this record.</Notice> : (
                    <ul className="space-y-2 text-sm">
                      {active.errors.map((item) => <li key={`${item.stage}-${item.message}`}><span className="font-bold">{item.stage}.</span> {item.message}</li>)}
                    </ul>
                  )
                ) : null}
              </RecordTabs>
            </>
          ) : null}
        </QueryState>
      </div>
    );
  }

  const total = view === "recent" ? rows.length : list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / 25));
  const arrow = sort.dir === "asc" ? "↑" : "↓";
  function header(label: string) {
    return sort.key === label ? `${label} ${arrow}` : label;
  }
  function setFilter(key: string, value: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next);
  }

  return (
    <div className="space-y-3">
      <PageHeader
        kicker=""
        title="Remittances"
        lede="Original names and SHA-256 checksums stay on the record."
        actions={<PrimaryButton onClick={() => navigate("/processing")}>New</PrimaryButton>}
      />
      <QueryState loading={list.isLoading} error={list.error}>
        {list.data && list.data.total === 0 && !q && !lifecycle && view === "all" ? (
          <EmptyState title="No remittances yet." body="Ingest a downloaded 835, EDI, or ZIP file. The list view fills in after the first file is stored." action={<PrimaryButton onClick={() => navigate("/processing")}>New</PrimaryButton>} />
        ) : (
          <section className="overflow-hidden rounded border border-line bg-white shadow-card">
            <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
              <select aria-label="List view" value={view} onChange={(event) => setFilter("view", event.target.value === "recent" ? "recent" : "")} className="h-8 rounded border border-[#c9c7c5] bg-white px-2 text-sm font-bold">
                <option value="all">All Remittances</option>
                <option value="recent">Recently Viewed</option>
              </select>
              <span className="text-sm text-[#706e6b]">• {total} items</span>
              {picked.length ? (
                <span className="flex items-center gap-2 text-sm">
                  <span className="font-bold">{picked.length} selected</span>
                  {picked.length === 1 ? <GhostButton onClick={() => navigate(`/remittances/${picked[0]}`)}>Open</GhostButton> : null}
                </span>
              ) : null}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <input value={q} onChange={(event) => setFilter("q", event.target.value)} placeholder="Search this list..." className="h-8 w-56 rounded border border-[#c9c7c5] px-2 text-sm outline-none focus:border-brand" />
                <select aria-label="Lifecycle" value={lifecycle} onChange={(event) => setFilter("lifecycle", event.target.value)} className="h-8 rounded border border-[#c9c7c5] bg-white px-2 text-sm">
                  <option value="">All lifecycles</option>
                  {["COMPLETED", "QUARANTINED", "REQUIRES_REVIEW", "RECEIVED", "FAILED"].map((item) => <option key={item}>{item}</option>)}
                </select>
              </div>
            </div>
            <Table
              framed={false}
              onSort={(column) => setSort((current) => ({ key: column, dir: current.key === column && current.dir === "asc" ? "desc" : "asc" }))}
              columns={["", header("Remittance Name"), header("Lifecycle"), header("Reconciliation"), header("Source"), header("Received")]}
              rows={rows.map((item) => [
                <input
                  key={`${item.id}-pick`}
                  aria-label={`Select ${item.original_filename}`}
                  type="checkbox"
                  checked={picked.includes(item.id)}
                  onChange={() => setPicked((current) => current.includes(item.id) ? current.filter((id) => id !== item.id) : [...current, item.id])}
                />,
                <Link key={item.id} className="font-semibold text-brand hover:underline" to={`/remittances/${item.id}`}>{item.original_filename}</Link>,
                <StatusPill value={item.lifecycle} />,
                item.reconciliation_status || "—",
                item.source_system,
                item.received_at ? item.received_at.slice(0, 16).replace("T", " ") : "—",
              ])}
            />
            <footer className="flex items-center justify-between border-t border-line px-3 py-2 text-xs text-[#706e6b]">
              <span>{total === 0 ? "0 items" : view === "recent" ? `${total} recent` : `${(page - 1) * 25 + 1}–${Math.min(page * 25, list.data?.total ?? 0)} of ${list.data?.total ?? 0}`}</span>
              {view === "all" ? (
                <span className="flex gap-2">
                  <GhostButton disabled={page <= 1} onClick={() => setFilter("page", String(page - 1))}>Previous</GhostButton>
                  <GhostButton disabled={page === pages} onClick={() => setFilter("page", String(page + 1))}>Next</GhostButton>
                </span>
              ) : <span>Opens you have already viewed on this browser</span>}
            </footer>
          </section>
        )}
      </QueryState>
    </div>
  );
}
