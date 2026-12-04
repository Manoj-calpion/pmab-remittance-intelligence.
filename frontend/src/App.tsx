import { FormEvent, useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, LayoutGrid, Search } from "lucide-react";
import { api, getToken, setToken } from "./api";
import { AlertsPage, InvestigatePage, ProcessingPage, ReportsPage, SettingsPage } from "./pages/AlertsPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { DenialsPage, OverviewPage } from "./pages/OverviewPage";
import { PayersPage, PaymentsPage, SlicePage } from "./pages/PaymentsPage";
import { useResource } from "./hooks";

// Object-style tabs across the top of the app, as in a Salesforce app.
const links = [
  { to: "/", label: "Home" },
  { to: "/remittances", label: "Remittances" },
  { to: "/denials", label: "Denials" },
  { to: "/payments", label: "Payments" },
  { to: "/payers", label: "Payers" },
  { to: "/investigate", label: "Agents" },
  { to: "/reports", label: "Reports" },
  { to: "/processing", label: "Ingestion" },
  { to: "/alerts", label: "Alerts" },
  { to: "/settings", label: "Governance" },
];

const paletteLinks = [
  ...links,
  { to: "/authorization", label: "Authorization denials" },
  { to: "/coding", label: "Coding denials" },
];

type Meta = {
  demo_mode: boolean;
  demo_email?: string;
  demo_password?: string;
  central_reach_status: string;
  llm_provider: string;
  ingestion_note?: string;
  filename_pattern?: string;
};

export function App() {
  const token = getToken();
  if (!token) return <Login />;
  return <Shell />;
}

function Login() {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const meta = useResource<Meta>("/api/v1/meta");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const result = await api<{ access_token: string }>("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: form.get("email"), password: form.get("password") }),
      });
      setToken(result.access_token);
      navigate("/");
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    }
  }

  if (meta.isLoading) return <main className="grid min-h-screen place-items-center text-sm text-mist">Loading sign-in…</main>;
  const demoEmail = meta.data?.demo_email ?? "analyst@pmab.demo";
  const demoPassword = meta.data?.demo_password ?? "";

  return (
    <main className="grid min-h-screen place-items-center bg-[#f3f3f3] px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center justify-center gap-3">
          <span className="grid h-12 w-12 place-items-center rounded bg-brand text-lg font-bold text-white">P</span>
          <span className="text-2xl font-bold text-[#181818]">PMAB Intelligence</span>
        </div>
        <form onSubmit={submit} className="rounded border border-line bg-white p-6 shadow-lift">
          <h1 className="text-xl font-bold text-foam">Log in to PMAB Intelligence</h1>
          <p className="mt-1 text-sm text-mist">Calculated ERA/835 analytics. No live payer connection is assumed.</p>
          {meta.data?.demo_mode ? (
            <p className="mt-4 rounded border border-[#fcdb8a] bg-[#fef3cd] p-3 text-xs text-[#5c4300]">
              Synthetic demo mode. Analyst {demoEmail}. Password {demoPassword}. The same password works for admin@pmab.demo and viewer@pmab.demo.
            </p>
          ) : null}
          <label className="mt-5 block text-xs font-semibold text-mist">
            Username
            <input name="email" type="email" required autoComplete="off" defaultValue={demoEmail} className="mt-1 w-full rounded border border-[#8e8e8e] bg-white px-3 py-2 text-sm text-foam focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand" />
          </label>
          <label className="mt-4 block text-xs font-semibold text-mist">
            Password
            <input name="password" type={meta.data?.demo_mode ? "text" : "password"} required autoComplete="off" defaultValue={demoPassword} className="mt-1 w-full rounded border border-[#8e8e8e] bg-white px-3 py-2 text-sm text-foam focus:border-brand focus:outline-none focus:ring-1 focus:ring-brand" />
          </label>
          {error ? <p role="alert" className="mt-3 text-sm text-[#ba0517]">{error}</p> : null}
          <button className="mt-5 w-full rounded bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-dark" type="submit">
            Log in
          </button>
        </form>
      </div>
    </main>
  );
}

function Shell() {
  const location = useLocation();
  const meta = useResource<Meta>("/api/v1/meta");
  const me = useResource<{ email: string; role: string }>("/api/v1/auth/me");
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPalette((open) => !open);
      }
      if (event.key === "Escape") setPalette(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const matches = useMemo(
    () => paletteLinks.filter((item) => item.label.toLowerCase().includes(query.toLowerCase())),
    [query],
  );
  const initials = (me.data?.email ?? "PM").slice(0, 2).toUpperCase();

  return (
    <div className="min-h-screen bg-canvas text-foam">
      {/* Global header */}
      <header className="sticky top-0 z-30 flex h-12 items-center gap-3 bg-navy px-3 text-white">
        <button aria-label="App launcher" className="grid h-9 w-9 place-items-center rounded hover:bg-white/10">
          <LayoutGrid size={18} />
        </button>
        <div className="hidden items-center gap-2 pr-2 sm:flex">
          <span className="grid h-7 w-7 place-items-center rounded bg-white text-xs font-bold text-navy">P</span>
          <span className="text-sm font-bold">PMAB Intelligence</span>
        </div>
        <button
          className="ml-auto flex h-8 w-full max-w-xl items-center gap-2 rounded bg-white/15 px-3 text-left text-sm text-white/90 hover:bg-white/25 md:mx-auto"
          onClick={() => setPalette(true)}
        >
          <Search size={14} />
          Search PMAB Intelligence…
          <span className="ml-auto hidden font-mono text-[10px] text-white/70 sm:inline">Ctrl K</span>
        </button>
        <div className="ml-auto flex items-center gap-1">
          <button aria-label="Alerts" className="grid h-9 w-9 place-items-center rounded hover:bg-white/10" onClick={() => window.location.assign("/alerts")}>
            <Bell size={16} />
          </button>
          <button
            aria-label="Sign out"
            title={me.data?.email}
            className="grid h-8 w-8 place-items-center rounded-full bg-[#c23934] text-xs font-bold text-white hover:opacity-90"
            onClick={() => {
              setToken(null);
              window.location.assign("/");
            }}
          >
            {initials}
          </button>
        </div>
      </header>

      {/* App tabs */}
      <nav aria-label="App tabs" className="sticky top-12 z-20 border-b border-line bg-white px-3">
        <div className="flex gap-1 overflow-x-auto">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `whitespace-nowrap border-b-2 px-3 py-3 text-sm ${isActive ? "border-brand font-bold text-brand" : "border-transparent font-semibold text-mist hover:text-foam"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>

      {meta.data?.demo_mode ? (
        <div className="border-b border-[#fcdb8a] bg-[#fef3cd] px-4 py-2 text-xs text-[#5c4300]">
          Synthetic demo · calculated from labeled fixtures · not an approved payer result
        </div>
      ) : null}

      <main key={location.pathname} className="mx-auto max-w-[1400px] space-y-4 px-4 py-4 md:px-6">
        <Routes location={location}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/remittances" element={<ExplorerPage />} />
          <Route path="/denials" element={<DenialsPage />} />
          <Route path="/payments" element={<PaymentsPage />} />
          <Route path="/payers" element={<PayersPage />} />
          <Route path="/authorization" element={<SlicePage category="authorization" title="Authorization denials" />} />
          <Route path="/coding" element={<SlicePage category="coding" title="Coding denials" />} />
          <Route path="/investigate" element={<InvestigatePage provider={meta.data?.llm_provider} />} />
          <Route path="/alerts" element={<AlertsPage />} />
          <Route path="/processing" element={<ProcessingPage demoMode={meta.data?.demo_mode} />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/settings" element={<SettingsPage status={meta.data?.central_reach_status} note={meta.data?.ingestion_note} pattern={meta.data?.filename_pattern} provider={meta.data?.llm_provider} />} />
          <Route path="/login" element={<Navigate to="/" replace />} />
        </Routes>
      </main>

      {palette ? (
        <div className="fixed inset-0 z-40 bg-black/50 p-4" onClick={() => setPalette(false)}>
          <div className="mx-auto mt-[12vh] max-w-xl rounded border border-line bg-white shadow-lift" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center gap-2 border-b border-line px-3">
              <Search size={14} className="text-mist" />
              <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search PMAB Intelligence…" className="w-full bg-transparent py-3 text-sm outline-none" />
            </div>
            <div className="max-h-80 overflow-auto p-1">
              {matches.map((item) => (
                <NavLink key={item.to} to={item.to} onClick={() => setPalette(false)} className="block rounded px-3 py-2.5 text-sm hover:bg-[#f3f2f2]">
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
