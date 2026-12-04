import { FormEvent, useEffect, useMemo, useState } from "react";
import { NavLink, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { Bell, ChevronDown, HelpCircle, LayoutGrid, Search, Settings, Star } from "lucide-react";
import { api, getToken, setToken } from "./api";
import { AlertsPage, InvestigatePage, ProcessingPage, ReportsPage, SettingsPage } from "./pages/AlertsPage";
import { ClaimsPage } from "./pages/ClaimsPage";
import { ExplorerPage } from "./pages/ExplorerPage";
import { DenialsPage, OverviewPage } from "./pages/OverviewPage";
import { PayersPage, PaymentsPage, SlicePage } from "./pages/PaymentsPage";
import { useResource } from "./hooks";
import { readFavorites, readRecent } from "./records";

const links = [
  { to: "/", label: "Home" },
  { to: "/remittances", label: "Remittances" },
  { to: "/claims", label: "Claims" },
  { to: "/denials", label: "Denials" },
  { to: "/payments", label: "Payments" },
  { to: "/payers", label: "Payers" },
  { to: "/reports", label: "Reports" },
];

const moreLinks = [
  { to: "/investigate", label: "Agents" },
  { to: "/processing", label: "Ingestion" },
  { to: "/alerts", label: "Alerts" },
  { to: "/settings", label: "Setup" },
];

const paletteLinks = [
  ...links,
  ...moreLinks,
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
    <main className="relative grid min-h-screen place-items-center bg-[#f3f3f3] px-4 py-10 pt-16">
      <div className="absolute inset-x-0 top-0 h-12 bg-[#032d60]" />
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
  const navigate = useNavigate();
  const meta = useResource<Meta>("/api/v1/meta");
  const me = useResource<{ email: string; role: string }>("/api/v1/auth/me");
  const [palette, setPalette] = useState(false);
  const [query, setQuery] = useState("");
  const [launcher, setLauncher] = useState(false);
  const [more, setMore] = useState(false);
  const [userMenu, setUserMenu] = useState(false);
  const [stars, setStars] = useState(false);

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

  useEffect(() => {
    setLauncher(false);
    setMore(false);
    setUserMenu(false);
    setStars(false);
    setPalette(false);
  }, [location.pathname]);

  const term = query.trim();
  const matches = useMemo(
    () => paletteLinks.filter((item) => item.label.toLowerCase().includes(term.toLowerCase())),
    [term],
  );
  const fileHits = useResource<{ items: Array<{ id: string; original_filename: string; lifecycle: string }> }>(palette && term.length >= 2 ? `/api/v1/remittances?page_size=6&q=${encodeURIComponent(term)}` : null);
  const claimHits = useResource<{ items: Array<{ id: string; patient_control_number: string; payer: string | null }> }>(palette && term.length >= 2 ? `/api/v1/claims?page_size=6&q=${encodeURIComponent(term)}` : null);
  const initials = (me.data?.email ?? "PM").slice(0, 2).toUpperCase();

  const moreActive = moreLinks.some((item) => location.pathname === item.to);

  return (
    <div className="min-h-screen bg-canvas text-foam">
      <header className="sticky top-0 z-40 bg-[#032d60] text-white">
        <div className="flex h-[52px] items-center gap-1 px-2">
          <button aria-label="App launcher" aria-expanded={launcher} className="grid h-10 w-10 place-items-center rounded hover:bg-white/10" onClick={() => { setLauncher((open) => !open); setMore(false); setUserMenu(false); }}>
            <LayoutGrid size={20} />
          </button>
          <button className="hidden items-center gap-1 rounded px-2 py-1 text-sm font-bold hover:bg-white/10 sm:flex" onClick={() => setLauncher((open) => !open)}>
            PMAB Intelligence
            <ChevronDown size={14} />
          </button>
          <div className="relative mx-2 min-w-0 flex-1 md:mx-6 md:max-w-xl">
            <Search size={14} className="pointer-events-none absolute left-3 top-2 text-[#706e6b]" />
            <input
              value={query}
              onChange={(event) => { setQuery(event.target.value); setPalette(true); }}
              onFocus={() => { setPalette(true); setLauncher(false); setMore(false); setUserMenu(false); setStars(false); }}
              placeholder="Search remittances and claims"
              aria-label="Search PMAB Intelligence"
              className="h-8 w-full rounded-full bg-white pl-8 pr-3 text-sm text-[#181818] outline-none"
            />
            {palette ? (
              <div className="absolute left-0 right-0 top-10 z-50 max-h-96 overflow-auto rounded border border-line bg-white py-1 text-foam shadow-lift">
                {term.length < 2 ? (
                  <>
                    <p className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#706e6b]">Recent</p>
                    {readRecent().length === 0 ? <p className="px-3 py-2 text-sm text-[#706e6b]">Records you open will show up here.</p> : readRecent().slice(0, 6).map((item) => (
                      <NavLink key={item.to} to={item.to} className="block px-3 py-2 text-sm hover:bg-[#f3f3f3]"><span className="text-xs text-[#706e6b]">{item.object}</span><br />{item.label}</NavLink>
                    ))}
                  </>
                ) : (
                  <>
                    <p className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#706e6b]">Remittances</p>
                    {(fileHits.data?.items.length ?? 0) === 0 ? <p className="px-3 py-2 text-sm text-[#706e6b]">{fileHits.isLoading ? "Searching…" : "No remittances match."}</p> : fileHits.data?.items.map((item) => (
                      <NavLink key={item.id} to={`/remittances/${item.id}`} className="block px-3 py-2 text-sm hover:bg-[#f3f3f3]">{item.original_filename}<span className="ml-2 text-xs text-[#706e6b]">{item.lifecycle}</span></NavLink>
                    ))}
                    <p className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#706e6b]">Claims</p>
                    {(claimHits.data?.items.length ?? 0) === 0 ? <p className="px-3 py-2 text-sm text-[#706e6b]">{claimHits.isLoading ? "Searching…" : "No claims match."}</p> : claimHits.data?.items.map((item) => (
                      <NavLink key={item.id} to={`/claims/${item.id}`} className="block px-3 py-2 text-sm hover:bg-[#f3f3f3]">{item.patient_control_number}<span className="ml-2 text-xs text-[#706e6b]">{item.payer || "No payer"}</span></NavLink>
                    ))}
                  </>
                )}
                <p className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#706e6b]">Navigation</p>
                {matches.map((item) => (
                  <NavLink key={item.to} to={item.to} className="block px-3 py-2 text-sm hover:bg-[#f3f3f3]">{item.label}</NavLink>
                ))}
              </div>
            ) : null}
          </div>
          <div className="relative ml-auto flex items-center">
            <button aria-label="Favorites" aria-expanded={stars} className="hidden h-10 w-10 place-items-center rounded hover:bg-white/10 sm:grid" onClick={() => { setStars((open) => !open); setLauncher(false); setMore(false); setUserMenu(false); setPalette(false); }}><Star size={16} /></button>
            {stars ? (
              <div className="absolute right-0 top-11 z-50 w-72 rounded border border-line bg-white py-1 text-foam shadow-lift">
                <p className="px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#706e6b]">Favorites</p>
                {readFavorites().length === 0 ? <p className="px-3 py-2 text-sm text-[#706e6b]">No favorites yet. Open a record and choose Favorite.</p> : readFavorites().map((item) => (
                  <NavLink key={item.to} to={item.to} className="block px-3 py-2 text-sm hover:bg-[#f3f3f3]"><span className="text-xs text-[#706e6b]">{item.object}</span><br />{item.label}</NavLink>
                ))}
              </div>
            ) : null}
            <button aria-label="Help" className="grid h-10 w-10 place-items-center rounded hover:bg-white/10" onClick={() => navigate("/settings")}><HelpCircle size={16} /></button>
            <button aria-label="Setup" className="grid h-10 w-10 place-items-center rounded hover:bg-white/10" onClick={() => navigate("/settings")}><Settings size={16} /></button>
            <button aria-label="Notifications" className="grid h-10 w-10 place-items-center rounded hover:bg-white/10" onClick={() => navigate("/alerts")}><Bell size={16} /></button>
            <button aria-label="View profile" aria-expanded={userMenu} title={me.data?.email} className="ml-1 grid h-8 w-8 place-items-center rounded-full bg-[#1b96ff] text-xs font-bold" onClick={() => { setUserMenu((open) => !open); setLauncher(false); setMore(false); }}>
              {initials}
            </button>
          </div>
        </div>
        <nav aria-label="App tabs" className="flex h-10 items-end gap-0.5 overflow-x-auto px-2">
          {links.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === "/"}
              className={({ isActive }) =>
                `whitespace-nowrap border-b-[3px] px-3 py-2 text-sm ${isActive ? "border-white font-bold text-white" : "border-transparent font-semibold text-white/80 hover:border-white/40 hover:text-white"}`
              }
            >
              {item.label}
            </NavLink>
          ))}
          <div className="relative">
            <button aria-expanded={more} className={`flex items-center gap-1 whitespace-nowrap border-b-[3px] px-3 py-2 text-sm font-semibold ${moreActive || more ? "border-white text-white" : "border-transparent text-white/80 hover:text-white"}`} onClick={() => { setMore((open) => !open); setLauncher(false); setUserMenu(false); }}>
              More <ChevronDown size={14} />
            </button>
            {more ? (
              <div className="absolute left-0 top-full z-50 mt-1 w-48 rounded border border-line bg-white py-1 text-foam shadow-lift">
                {moreLinks.map((item) => (
                  <NavLink key={item.to} to={item.to} className={({ isActive }) => `block px-3 py-2 text-sm hover:bg-[#f3f3f3] ${isActive ? "bg-[#eef4ff] font-bold text-brand" : ""}`}>
                    {item.label}
                  </NavLink>
                ))}
              </div>
            ) : null}
          </div>
        </nav>
        {launcher ? (
          <div className="absolute left-2 top-[52px] z-50 w-[340px] rounded border border-line bg-white p-3 text-foam shadow-lift">
            <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wide text-[#706e6b]">App Launcher</p>
            <div className="grid grid-cols-3 gap-1">
              {paletteLinks.map((item) => (
                <NavLink key={item.to} to={item.to} className="flex flex-col items-center gap-1 rounded px-1 py-2 text-center text-xs font-semibold text-[#181818] hover:bg-[#f3f3f3]">
                  <span className="grid h-9 w-9 place-items-center rounded bg-[#1b96ff] text-sm font-bold text-white">{item.label.charAt(0)}</span>
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ) : null}
        {userMenu ? (
          <div className="absolute right-2 top-[46px] z-50 w-64 rounded border border-line bg-white p-3 text-foam shadow-lift">
            <p className="truncate text-sm font-bold">{me.data?.email || "Signed in"}</p>
            <p className="text-xs capitalize text-[#706e6b]">{me.data?.role || "user"}</p>
            <button
              className="mt-3 w-full rounded border border-[#c9c7c5] px-3 py-1.5 text-sm font-semibold text-brand hover:bg-[#f3f3f3]"
              onClick={() => {
                setToken(null);
                window.location.assign("/");
              }}
            >
              Log Out
            </button>
          </div>
        ) : null}
      </header>

      {meta.data?.demo_mode ? (
        <div className="border-b border-[#fcdb8a] bg-[#fef3cd] px-4 py-2 text-xs text-[#5c4300]">
          Synthetic demo · calculated from labeled fixtures · not an approved payer result
        </div>
      ) : null}

      <main key={location.pathname} className="space-y-3 px-3 py-3 md:px-4">
        <Routes location={location}>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/remittances" element={<ExplorerPage />} />
          <Route path="/remittances/:fileId" element={<ExplorerPage />} />
          <Route path="/claims" element={<ClaimsPage />} />
          <Route path="/claims/:claimId" element={<ClaimsPage />} />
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

      {palette || stars || launcher || more || userMenu ? <button aria-label="Close menu" className="fixed inset-0 z-30 cursor-default bg-transparent" onClick={() => { setPalette(false); setStars(false); setLauncher(false); setMore(false); setUserMenu(false); }} /> : null}
    </div>
  );
}
