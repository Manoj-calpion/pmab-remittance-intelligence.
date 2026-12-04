import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FieldGrid, GhostButton, Notice, PageHeader, QueryState, RecordTabs, StatusPill, Table } from "../components";
import { formatMoney } from "../format";
import { useResource } from "../hooks";
import { isFavorite, rememberRecent, toggleFavorite } from "../records";

type ClaimRow = {
  id: string;
  patient_control_number: string;
  payer: string | null;
  total_charge: string;
  payment_amount: string;
  denied_amount: string;
  primary_denial_category: string | null;
  primary_carc: string | null;
  denial_scope: string | null;
  is_denied: boolean;
  is_reversal: boolean;
  claim_status_label: string | null;
  remittance_file_id: string | null;
  payment_date: string | null;
  patient_display: string | null;
  member_id: string | null;
  payer_claim_control_number: string | null;
};

type ClaimDetail = ClaimRow & {
  service_lines: Array<{
    line_number: number;
    procedure_code: string | null;
    charge_amount: string;
    paid_amount: string;
    denied_amount: string;
    is_denied: boolean;
    primary_denial_category: string | null;
    primary_carc: string | null;
  }>;
};

export function ClaimsPage() {
  const { claimId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const page = Math.max(1, Number(params.get("page") || "1"));
  const detail = useResource<ClaimDetail>(claimId ? `/api/v1/claims/${claimId}` : null);
  const list = useResource<{ total: number; items: ClaimRow[] }>(claimId ? null : `/api/v1/claims?page=${page}&page_size=25${q ? `&q=${encodeURIComponent(q)}` : ""}`);
  const [starred, setStarred] = useState(false);
  const [sort, setSort] = useState<{ key: string; dir: "asc" | "desc" }>({ key: "Control", dir: "asc" });
  const [tab, setTab] = useState("Details");

  useEffect(() => {
    if (!detail.data) return;
    const pin = { to: `/claims/${detail.data.id}`, label: detail.data.patient_control_number, object: "Claim" };
    rememberRecent(pin);
    setStarred(isFavorite(pin.to));
  }, [detail.data]);

  const rows = useMemo(() => {
    const items = [...(list.data?.items || [])];
    const value = (item: ClaimRow) => {
      if (sort.key === "Payer") return item.payer || "";
      if (sort.key === "Paid") return Number(item.payment_amount);
      if (sort.key === "Denied") return Number(item.denied_amount);
      return item.patient_control_number;
    };
    items.sort((a, b) => {
      const left = value(a);
      const right = value(b);
      const order = left < right ? -1 : left > right ? 1 : 0;
      return sort.dir === "asc" ? order : -order;
    });
    return items;
  }, [list.data?.items, sort]);

  if (claimId) {
    const claim = detail.data;
    return (
      <div className="space-y-3">
        <p className="text-xs text-[#706e6b]">
          <Link className="font-semibold text-brand hover:underline" to="/claims">Claims</Link>
          <span> / </span>
          <span>{claim?.patient_control_number || "Record"}</span>
        </p>
        <QueryState loading={detail.isLoading} error={detail.error}>
          {claim ? (
            <>
              <PageHeader
                kicker="Claim"
                title={claim.patient_control_number}
                lede={claim.claim_status_label || (claim.is_denied ? "Denied" : "Paid")}
                actions={
                  <GhostButton
                    onClick={() => setStarred(toggleFavorite({ to: `/claims/${claim.id}`, label: claim.patient_control_number, object: "Claim" }))}
                  >
                    {starred ? "Unfavorite" : "Favorite"}
                  </GhostButton>
                }
              />
              <section className="rounded border border-line bg-white px-4 py-3 shadow-card">
                <div className="grid gap-4 sm:grid-cols-4">
                  <div><p className="text-xs text-[#706e6b]">Payer</p><p className="text-sm font-bold">{claim.payer || "—"}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Paid</p><p className="text-sm font-bold">{formatMoney(claim.payment_amount)}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Denied</p><p className="text-sm font-bold">{formatMoney(claim.denied_amount)}</p></div>
                  <div><p className="text-xs text-[#706e6b]">Status</p><StatusPill value={claim.is_reversal ? "REVERSAL" : claim.is_denied ? "DENIED" : "PAID"} /></div>
                </div>
              </section>
              <RecordTabs tabs={["Details", "Lines", "Related"]} active={tab} onChange={setTab}>
                {tab === "Details" ? (
                  <FieldGrid
                    items={[
                      { label: "Patient", value: claim.patient_display || "—" },
                      { label: "Member", value: claim.member_id || "—" },
                      { label: "Payer claim control", value: claim.payer_claim_control_number || "—" },
                      { label: "Charge", value: formatMoney(claim.total_charge) },
                      { label: "Category", value: claim.primary_denial_category || "—" },
                      { label: "CARC", value: claim.primary_carc || "—" },
                      { label: "Scope", value: claim.denial_scope || "—" },
                      { label: "Payment date", value: claim.payment_date || "—" },
                    ]}
                  />
                ) : null}
                {tab === "Lines" ? (
                  <Table
                    framed={false}
                    columns={["Line", "Procedure", "Charge", "Paid", "Denied", "Category"]}
                    rows={claim.service_lines.map((line) => [line.line_number, line.procedure_code || "—", formatMoney(line.charge_amount), formatMoney(line.paid_amount), formatMoney(line.denied_amount), line.primary_denial_category || "—"])}
                  />
                ) : null}
                {tab === "Related" ? (
                  claim.remittance_file_id ? (
                    <Link className="text-sm font-semibold text-brand hover:underline" to={`/remittances/${claim.remittance_file_id}`}>Open parent remittance</Link>
                  ) : (
                    <Notice>This claim is not linked to a stored remittance file.</Notice>
                  )
                ) : null}
              </RecordTabs>
            </>
          ) : null}
        </QueryState>
      </div>
    );
  }

  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / 25));
  function pageHref(nextPage: number) {
    return `/claims?page=${nextPage}${q ? `&q=${encodeURIComponent(q)}` : ""}`;
  }
  const arrow = sort.dir === "asc" ? "↑" : "↓";
  function header(label: string) {
    return sort.key === label ? `${label} ${arrow}` : label;
  }

  return (
    <div className="space-y-3">
      <PageHeader kicker="" title="Claims" lede="Open a control number to see the service lines and the parent remittance." />
      <QueryState loading={list.isLoading} error={list.error}>
        <section className="overflow-hidden rounded border border-line bg-white shadow-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
            <p className="text-sm font-bold">All Claims <span className="font-normal text-[#706e6b]">• {total} items</span></p>
            <input
              value={q}
              onChange={(event) => {
                const next = new URLSearchParams(params);
                const value = event.target.value;
                if (value) next.set("q", value);
                else next.delete("q");
                next.delete("page");
                setParams(next);
              }}
              placeholder="Search this list..."
              className="ml-auto h-8 w-56 rounded border border-[#c9c7c5] px-2 text-sm outline-none focus:border-brand"
            />
          </div>
          <Table
            framed={false}
            onSort={(column) => setSort((current) => ({ key: column, dir: current.key === column && current.dir === "asc" ? "desc" : "asc" }))}
            columns={[header("Control"), header("Payer"), header("Paid"), header("Denied"), "Category", "Status"]}
            rows={rows.map((item) => [
              <Link key={item.id} className="font-semibold text-brand hover:underline" to={`/claims/${item.id}`}>{item.patient_control_number}</Link>,
              item.payer || "—",
              formatMoney(item.payment_amount),
              formatMoney(item.denied_amount),
              item.primary_denial_category || "—",
              <StatusPill value={item.is_reversal ? "REVERSAL" : item.is_denied ? "DENIED" : "PAID"} />,
            ])}
          />
          <footer className="flex items-center justify-between border-t border-line px-3 py-2 text-xs text-[#706e6b]">
            <span>{total === 0 ? "0 items" : `${(page - 1) * 25 + 1}–${Math.min(page * 25, total)} of ${total}`}</span>
            <span className="flex gap-2">
              <GhostButton disabled={page <= 1} onClick={() => navigate(pageHref(page - 1))}>Previous</GhostButton>
              <GhostButton disabled={page === pages} onClick={() => navigate(pageHref(page + 1))}>Next</GhostButton>
            </span>
          </footer>
        </section>
      </QueryState>
    </div>
  );
}
