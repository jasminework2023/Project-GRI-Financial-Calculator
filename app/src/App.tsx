import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import { FinancialCalculator, CalculatorDetail, KONSULTASI_URL } from "./pages/FinancialCalculator";
import { saveFinancialPlan } from "./lib/financialPlans";
import { getAppLanguage, setAppLanguage, type AppLanguage } from "./lib/format";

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

function Shell({ children }: { children: React.ReactNode }) {
  const language = useLanguage();
  const isId = language === "id";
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

  return (
    <div className="gri-shell min-h-screen">
      <header className="gri-topbar">
        <div className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="gri-brand">
            <span className="gri-brand-mark" aria-hidden="true">G</span>
            <span className="min-w-0">
              <b>GRI Financial Calculator</b>
              <small>{isId ? "Hitung dulu, baru putuskan" : "Calculate first, then decide"}</small>
            </span>
          </Link>
          <nav className="flex items-center gap-2">
            <a href={KONSULTASI_URL} className="gri-nav-cta">{isId ? "Konsultasi Asuransi" : "Insurance Consultation"}</a>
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
        {isId
          ? "Semua hasil adalah simulasi edukatif berdasarkan angka yang kamu isi, bukan penawaran produk."
          : "All results are educational estimates based on the numbers you enter, not a product offer."}
      </footer>
    </div>
  );
}

function CalculatorRoute() {
  const navigate = useNavigate();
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
        onBack={() => navigate("/")}
        onSaveResult={saveResult}
        onNavigate={(action: any) => {
          // "Lindungi Rencana" membuka Konsultasi Asuransi.
          if (action?.name === "protection") window.location.href = KONSULTASI_URL;
        }}
      />
    );
  }

  return <FinancialCalculator onOpen={(calculatorId) => navigate(`/kalkulator/${calculatorId}`)} />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell>
        <Routes>
          <Route path="/" element={<CalculatorRoute />} />
          <Route path="/kalkulator/:id" element={<CalculatorRoute />} />
          <Route path="/konsultasi-asuransi" element={<KonsultasiRedirect />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Shell>
    </BrowserRouter>
  );
}

function KonsultasiRedirect() {
  React.useEffect(() => {
    window.location.replace(KONSULTASI_URL);
  }, []);
  return null;
}
