import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { Moon, Sun, MessageCircle } from "lucide-react";
import { FinancialCalculator, CalculatorDetail, setKonsultasiAgent, getKonsultasiUrl } from "./pages/FinancialCalculator";
import { saveFinancialPlan } from "./lib/financialPlans";
import { getAppLanguage, setAppLanguage, type AppLanguage } from "./lib/format";
import { AgentContext, fetchAgent, useAgent, whatsappLink, agentBasePath, type Agent } from "./lib/agents";

const THEME_KEY = "wealthplanner-theme";

function readTheme(): "light" | "dark" {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    /* Storage unavailable. */
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function useLanguage(): AppLanguage {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  return language;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("");
}

function AgentAvatar({ agent, size = 44 }: { agent: Agent; size?: number }) {
  const [broken, setBroken] = React.useState(false);
  if (agent.photoUrl && !broken) {
    return <img src={agent.photoUrl} alt={agent.name} width={size} height={size} className="gri-agent-avatar" style={{ width: size, height: size }} onError={() => setBroken(true)} />;
  }
  return <span className="gri-agent-avatar gri-agent-initials" style={{ width: size, height: size }} aria-hidden="true">{initials(agent.name)}</span>;
}

function Shell({ children }: { children: React.ReactNode }) {
  const language = useLanguage();
  const isId = language === "id";
  const agent = useAgent();
  const [theme, setTheme] = React.useState<"light" | "dark">(readTheme);

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    document.documentElement.style.colorScheme = theme;
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* Storage unavailable. */
    }
  }, [theme]);

  React.useEffect(() => {
    document.title = agent ? `${agent.name} · GRI DSS` : "GRI DSS · Hitung Impian dan Tujuan Finansialmu";
  }, [agent]);

  const wa = whatsappLink(agent, `Halo ${agent?.name || ""}, saya ingin konsultasi perencanaan keuangan.`);

  return (
    <div className="gri-shell min-h-screen">
      <header className="gri-topbar">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to={agentBasePath(agent) || "/"} className="gri-brand">
            <img className="gri-brand-mark" src="/assets/gri-mark.png" alt="" aria-hidden="true" width={38} height={38} />
            <span className="min-w-0">
              <b>GRI<span className="gri-brand-long"> · Gemah Ripah Indonesia</span></b>
              <small>{agent ? `${agent.name} · ${agent.title}` : isId ? "Komunitas konsultan keuangan" : "Financial consultant community"}</small>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <a href={getKonsultasiUrl()} className="gri-nav-cta">{isId ? "Konsultasi Asuransi" : "Insurance Consultation"}</a>
            <button
              type="button"
              className="gri-icon-btn"
              onClick={() => setAppLanguage(isId ? "en" : "id")}
              aria-label={isId ? "Ganti ke bahasa Inggris" : "Switch to Indonesian"}
            >
              {isId ? "EN" : "ID"}
            </button>
            <button
              type="button"
              className="gri-icon-btn"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? (isId ? "Mode terang" : "Light mode") : (isId ? "Mode gelap" : "Dark mode")}
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1120px] px-4 pb-16 pt-4 sm:px-6 lg:pt-6">{children}</main>
      <footer className="gri-footer">
        {agent && (
          <p className="gri-footer-agent">
            <b>{agent.name}</b> · {agent.title}, GRI (Gemah Ripah Indonesia)
            {wa && <> · <a href={wa} target="_blank" rel="noopener">WhatsApp</a></>}
          </p>
        )}
        {isId
          ? "Semua hasil adalah simulasi edukatif berdasarkan angka yang kamu isi, bukan penawaran produk."
          : "All results are educational estimates based on the numbers you enter, not a product offer."}
      </footer>
      {wa && (
        <a className="gri-wa-float" href={wa} target="_blank" rel="noopener" aria-label={isId ? `Chat WhatsApp dengan ${agent?.name}` : `WhatsApp ${agent?.name}`}>
          <MessageCircle size={22} />
        </a>
      )}
    </div>
  );
}

/** Judul halaman portal + kartu agen. */
function PortalHero() {
  const agent = useAgent();
  const isId = useLanguage() === "id";
  const wa = whatsappLink(agent, `Halo ${agent?.name || ""}, saya ingin konsultasi perencanaan keuangan.`);
  return (
    <section className="gri-portal-hero">
      <div className="min-w-0">
        <p className="gri-portal-eyebrow">{isId ? "Kalkulator Finansial by Gemah Ripah Indonesia" : "Financial Calculator by Gemah Ripah Indonesia"}</p>
        <h1 className="gri-portal-title">{isId ? "Hitung Impian dan Tujuan Finansialmu!" : "Calculate Your Dreams and Financial Goals!"}</h1>
        <p className="gri-portal-sub">
          {isId
            ? "Rumah, pendidikan anak, pensiun, sampai ibadah haji: hitung berapa dana yang kamu butuhkan dan berapa yang perlu disisihkan tiap bulan. Hasilnya bisa kamu unduh sebagai laporan PDF."
            : "Home, children's education, retirement, even Hajj: work out how much you need and how much to set aside each month. Download the result as a PDF report."}
        </p>
      </div>
      {agent && (
        <div className="gri-agent-card">
          <AgentAvatar agent={agent} size={56} />
          <div className="min-w-0 flex-1">
            <small>{isId ? "Konsultan keuanganmu" : "Your financial consultant"}</small>
            <b>{agent.name}</b>
            <span>{agent.title} · GRI</span>
          </div>
          {wa && <a className="gri-agent-wa" href={wa} target="_blank" rel="noopener"><MessageCircle size={16} /> WhatsApp</a>}
        </div>
      )}
    </section>
  );
}

function CalculatorRoute() {
  const navigate = useNavigate();
  const agent = useAgent();
  const base = agentBasePath(agent);
  const { id } = useParams();

  const saveResult = (result: any) => {
    if (result?.plan) {
      saveFinancialPlan({
        calculatorId: result.id,
        type: result.plan.type,
        name: result.title,
        ...result.plan,
      });
    }
  };

  if (id) {
    return (
      <CalculatorDetail
        id={id}
        onBack={() => navigate(base || "/")}
        onSaveResult={saveResult}
        onNavigate={(action: any) => {
          // "Lindungi Rencana" membuka Konsultasi Asuransi.
          if (action?.name === "protection") window.location.href = getKonsultasiUrl();
        }}
      />
    );
  }

  return (
    <>
      <PortalHero />
      <FinancialCalculator onOpen={(calculatorId) => navigate(`${base}/kalkulator/${calculatorId}`)} />
    </>
  );
}

function withAgent(agent: Agent | null, children: React.ReactNode) {
  setKonsultasiAgent(agent);
  if (agent) {
    // Dibaca halaman statis Konsultasi Asuransi (?agen=<slug>) supaya nama & WhatsApp mengikuti agen.
    try { localStorage.setItem("gri_current_agent", JSON.stringify(agent)); } catch { /* abaikan */ }
  }
  return (
    <AgentContext.Provider value={agent}>
      <Shell>{children}</Shell>
    </AgentContext.Provider>
  );
}

/** Portal agen: /<slug> dan /<slug>/kalkulator/<id>. Slug tidak dikenal kembali ke halaman umum. */
function AgentPortal() {
  const { agent: slug } = useParams();
  const [state, setState] = React.useState<{ slug?: string; agent: Agent | null; loading: boolean }>({ agent: null, loading: true });

  React.useEffect(() => {
    let alive = true;
    if (state.slug === slug && !state.loading) return;
    setState({ agent: null, loading: true });
    fetchAgent(slug || "").then((agent) => alive && setState({ slug, agent, loading: false }));
    return () => { alive = false; };
  }, [slug]);

  if (state.loading) return <div className="gri-loading" aria-busy="true" />;
  if (!state.agent) return <Navigate to="/" replace />;
  return withAgent(
    state.agent,
    <Routes>
      <Route index element={<CalculatorRoute />} />
      <Route path="kalkulator/:id" element={<CalculatorRoute />} />
      <Route path="*" element={<Navigate to={`/${state.agent.slug}`} replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={withAgent(null, <CalculatorRoute />)} />
        <Route path="/kalkulator/:id" element={withAgent(null, <CalculatorRoute />)} />
        <Route path="/konsultasi-asuransi" element={<KonsultasiRedirect />} />
        <Route path="/:agent/*" element={<AgentPortal />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function KonsultasiRedirect() {
  React.useEffect(() => {
    window.location.replace(getKonsultasiUrl() + window.location.search);
  }, []);
  return null;
}
