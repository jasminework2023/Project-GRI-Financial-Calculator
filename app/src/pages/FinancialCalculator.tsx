/* Real calculator engine ported from wealthplanner.id public calculator. */
// @ts-nocheck
import React from "react";
import { ArrowRight, Check, Plus, Activity, TrendingUp, Shield, Home, GraduationCap, Clock, CreditCard, CircleArrowUp, Scale, ChevronRight, Info, Trash2, Download } from "lucide-react";

// Ikon cincin (lucide versi ini belum punya ikon "ring"), gaya garis sama dengan ikon lucide.
function RingIcon({ size = 24, strokeWidth = 2, ...rest }) {
  return <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...rest}>
    <circle cx="12" cy="15" r="6.5" />
    <path d="M9.5 3h5l1.5 2.5-4 3.5-4-3.5z" />
  </svg>;
}
import { useFinanceData } from "../lib/useFinanceData";
import { loadFinancialPlans } from "../lib/financialPlans";
import { getAppLanguage } from "../lib/format";
import { tieredSchedule, normalizeTiers, MAX_KPR_TIERS } from "../lib/kprTiered";
import { konsultasiHref } from "../lib/agents";
import { collectReportFromDom } from "../lib/report";
import { LeadReportModal } from "../components/LeadReportModal";

/** Halaman Konsultasi Asuransi (dibawa dari website wealthplanner.id). Membawa ?agen=<slug> saat dibuka dari portal agen. */
let currentKonsultasiUrl = konsultasiHref(null);
export function setKonsultasiAgent(agent) { currentKonsultasiUrl = konsultasiHref(agent); }
export function getKonsultasiUrl() { return currentKonsultasiUrl; }

export const CALCULATOR_META = [
  { id: "checkup", title: "Financial Check-Up", desc: "Cek kesehatan cashflow, utang, dana darurat, dan likuiditas.", titleEn: "Financial Check-Up", descEn: "Check the health of your cash flow, debt, emergency fund, and liquidity." },
  { id: "rumah", title: "KPR", desc: "Simulasikan KPR konvensional atau syariah dengan skenario cicilan.", titleEn: "Mortgage", descEn: "Simulate conventional or Sharia-compliant mortgages and compare monthly payments." },
  { id: "edu", title: "Dana Pendidikan", desc: "Hitung kebutuhan biaya pendidikan sampai anak lulus.", titleEn: "Education Fund", descEn: "Calculate education costs until your child graduates." },
  { id: "pension", title: "Dana Pensiun", desc: "Proyeksikan kebutuhan pensiun dan tabungan bulanan.", titleEn: "Retirement Fund", descEn: "Project your retirement needs and monthly savings." },
  { id: "warisan", title: "Perencanaan Warisan", desc: "Simulasikan pembagian aset berdasarkan input ahli waris.", titleEn: "Inheritance Planning", descEn: "Simulate how assets are divided based on your heirs." },
  { id: "haji", title: "Haji & Umroh", desc: "Rencanakan target biaya dan budget pelunasan.", titleEn: "Hajj & Umrah", descEn: "Plan your target cost and payoff budget." },
  { id: "nikah", title: "Dana Pernikahan", desc: "Hitung biaya menikah di masa depan dan tabungan bulanannya.", titleEn: "Wedding Fund", descEn: "Calculate future wedding costs and the monthly savings needed." },
  { id: "zakat", title: "Zakat dan Wakaf", desc: "Simulasikan zakat penghasilan, zakat maal, dan wakaf.", titleEn: "Zakat & Waqf", descEn: "Simulate income zakat, wealth zakat (zakat maal), and waqf." },
  { id: "invest", title: "Investasi", desc: "Hitung kebutuhan investasi rutin untuk mencapai target.", titleEn: "Investing", descEn: "Calculate the regular investment needed to reach your target." },
  { id: "insurance", title: "Kebutuhan Asuransi", desc: "Estimasi kebutuhan uang pertanggungan berdasarkan income.", titleEn: "Insurance Needs", descEn: "Estimate the coverage amount you need based on income." },
  { id: "debt-payoff", title: "Manajemen Utang", desc: "Atur strategi pelunasan utang dan tambahan pembayaran bulanan.", titleEn: "Debt Management", descEn: "Calculate a debt payoff strategy and the extra monthly payment needed." }
];

const COLORS = ["#7C9CFF", "#C6F24E", "#FFB800", "#E5A4FF", "#5EE5B0", "#FF9A6B"];

const HUB_SECTIONS = [
  { key: "tools", title: { id: "TOOLS", en: "TOOLS" }, items: [
    { id: "checkup", icon: Activity, text: { id: { title: "Financial Checkup", desc: "Cek cashflow, utang, dana darurat, dan likuiditas" }, en: { title: "Financial Checkup", desc: "Check cash flow, debt, emergency fund, and liquidity" } } },
    { id: "invest", icon: TrendingUp, text: { id: { title: "Investasi", desc: "Setoran rutin untuk capai target" }, en: { title: "Investing", desc: "Regular contributions to reach your goal" } } },
    { id: "insurance", icon: Shield, text: { id: { title: "Asuransi", desc: "Uang pertanggungan ideal dari income" }, en: { title: "Insurance", desc: "Ideal coverage amount based on income" } } },
    { id: "debt-payoff", icon: CreditCard, text: { id: { title: "Manajemen Utang", desc: "Strategi melunasi utang lebih cepat" }, en: { title: "Debt Management", desc: "Strategy to pay off debt faster" } } },
  ] },
  { key: "life-plans", title: { id: "RENCANA HIDUP", en: "LIFE PLANS" }, items: [
    { id: "rumah", icon: Home, text: { id: { title: "Rumah", desc: "KPR atau sewa, konvensional maupun syariah" }, en: { title: "Home", desc: "Mortgage or rent, conventional or Sharia-compliant" } } },
    { id: "edu", icon: GraduationCap, text: { id: { title: "Dana Pendidikan", desc: "Biaya sampai anak lulus" }, en: { title: "Education Fund", desc: "Costs until your child graduates" } } },
    { id: "pension", icon: Clock, text: { id: { title: "Dana Pensiun", desc: "Kebutuhan pensiun & tabungan bulanan" }, en: { title: "Retirement Fund", desc: "Retirement needs & monthly savings" } } },
    { id: "nikah", icon: RingIcon, text: { id: { title: "Dana Pernikahan", desc: "Biaya menikah & tabungan bulanan" }, en: { title: "Wedding Fund", desc: "Wedding costs & monthly savings" } } },
    { id: "haji", icon: CreditCard, text: { id: { title: "Haji", desc: "Target biaya & budget pelunasan" }, en: { title: "Hajj", desc: "Target cost & payoff budget" } } },
    { id: "zakat", icon: CircleArrowUp, text: { id: { title: "Zakat dan Wakaf", desc: "Zakat maal, penghasilan, dan wakaf" }, en: { title: "Zakat & Waqf", desc: "Zakat on wealth, income, and waqf" } } },
    { id: "warisan", icon: Scale, text: { id: { title: "Warisan", desc: "Pembagian aset ke ahli waris" }, en: { title: "Inheritance", desc: "Dividing assets among heirs" } } },
  ] },
] as const;


function formatIDR(n) {
  return Number(n || 0).toLocaleString("id-ID");
}
function formatThousands(n) {
  return Number(n || 0).toLocaleString("id-ID");
}
function Button({ children, variant="primary", size, onClick, icon, iconRight, style }) {
  return <button type="button" onClick={onClick} style={{
    display:"inline-flex", alignItems:"center", justifyContent:"center", gap:7,
    minHeight: size==="sm" ? 46 : 46, flex: size==="sm" ? "1 1 0" : undefined,
    borderRadius:14,
    border:variant==="outline" || variant==="secondary" ? "1px solid var(--calc-border)" : "1px solid transparent",
    padding:"0 15px", fontSize:13, fontWeight:800, cursor:"pointer",
    background:variant==="primary" ? "var(--calc-primary)" : "var(--calc-card)",
    color:variant==="primary" ? "var(--calc-primary-ink)" : "var(--calc-text)",
    ...style
  }}>{icon}{children}{iconRight}</button>;
}
function Tag({ children, variant="default" }) {
  return <span style={{display:"inline-flex",alignItems:"center",borderRadius:999,padding:"5px 9px",minHeight:28,fontSize:10,fontWeight:700,letterSpacing:".04em",background:"var(--calc-surface)",color:"var(--calc-text)",border:"1px solid var(--calc-border)"}}>{children}</span>;
}
function Section({ children, style }) { return <section style={style}><div style={{maxWidth:1200,margin:"0 auto"}}>{children}</div></section>; }
// Autosave isian kalkulator: tiap input disimpan di browser (localStorage) per kalkulator,
// jadi tidak hilang saat pindah kalkulator, buka Konsultasi Asuransi, atau reload halaman.
// Data lama hanya dipakai bila bentuknya sama dengan nilai bawaan (aman saat form berubah).
const SAVED_PREFIX = "gri-input:";
function sameShape(saved, def) {
  if (def === null || def === undefined) return true;
  if (Array.isArray(def)) return Array.isArray(saved);
  if (typeof def === "object") return saved && typeof saved === "object" && !Array.isArray(saved) && Object.keys(def).every((k) => k in saved && sameShape(saved[k], def[k]));
  return typeof saved === typeof def && !(typeof def === "number" && !Number.isFinite(saved));
}
function useSaved(key, init, ignoreStored = false) {
  const storageKey = SAVED_PREFIX + key;
  const [value, setValue] = React.useState(() => {
    const def = typeof init === "function" ? init() : init;
    if (ignoreStored) return def;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw !== null) { const saved = JSON.parse(raw); if (sameShape(saved, def)) return saved; }
    } catch { /* storage unavailable */ }
    return def;
  });
  React.useEffect(() => { try { window.localStorage.setItem(storageKey, JSON.stringify(value)); } catch { /* storage unavailable */ } }, [storageKey, value]);
  return [value, setValue];
}

// Input nominal: titik pemisah ribuan langsung muncul saat mengetik (format Indonesia),
// posisi kursor dijaga supaya tidak loncat ke ujung saat titik bertambah/berkurang.
function useThousandsTyping(onDigits) {
  const ref = React.useRef(null);
  const caret = React.useRef(null);
  const [raw, setRaw] = React.useState(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || caret.current === null || document.activeElement !== el) return;
    let seen = 0, pos = 0;
    while (pos < el.value.length && seen < caret.current) { if (/\d/.test(el.value[pos])) seen++; pos++; }
    caret.current = null;
    try { el.setSelectionRange(pos, pos); } catch (e) {}
  });
  const handle = (e) => {
    const v = e.target.value, at = e.target.selectionStart ?? v.length;
    caret.current = v.slice(0, at).replace(/\D/g, "").replace(/^0+(?=\d)/, "").length;
    const d = v.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    setRaw(d === "" ? "" : formatThousands(Number(d)));
    onDigits(d);
  };
  return { ref, raw, setRaw, handle };
}
function NumberInput({ label, value, onChange, prefix, suffix, min=0, step=1, hint, help }) {
  const { ref, raw, setRaw, handle } = useThousandsTyping((d) => { if (d !== "") onChange(Number(d)); });
  const display=raw!==null?raw:formatThousands(value);
  const inputId = `calc-input-${String(label).toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return <div className="wp-calc-field">
    {help?<div className="wp-calc-label-row"><label htmlFor={inputId} className="wp-calc-label">{label}</label><HelpTip text={help} label={label}/></div>:<label htmlFor={inputId} className="wp-calc-label">{label}</label>}
    <div style={{display:"flex",alignItems:"stretch"}}>
      {prefix&&<div className="wp-calc-affix" style={{borderRight:0,borderRadius:"14px 0 0 14px"}}>{prefix}</div>}
      <input ref={ref} id={inputId} inputMode="numeric" value={display} onChange={handle} onBlur={()=>{if(raw===null)return;/* hanya fokus tanpa mengetik: nilai jangan diubah */const n=raw===""?min:Number(String(raw).replace(/\D/g,""));onChange(Math.max(min,n));setRaw(null)}} style={{width:"100%",border:"1px solid rgb(var(--c-border))",borderRadius:prefix?(suffix?0:"0 14px 14px 0"):(suffix?"14px 0 0 14px":14),padding:"12px 13px",outline:"none",fontSize:13,boxSizing:"border-box",background:"rgb(var(--c-surface))",color:"rgb(var(--c-charcoal))",fontVariantNumeric:"tabular-nums"}}/>
      {suffix&&<div className="wp-calc-affix" style={{borderLeft:0,borderRadius:"0 14px 14px 0"}}>{suffix}</div>}
    </div>
    {hint&&<div style={{fontSize:11,color:"rgb(var(--c-muted))",marginTop:5}}>{hint}</div>}
  </div>;
}
function Slider({ label,value,onChange,min,max,step=1,format,help }) {
  const sliderId = `calc-slider-${String(label).toLowerCase().replace(/[^a-z0-9]+/g,"-")}`;
  return <div className="wp-calc-field">
    <div className="wp-calc-slider-head">{help?<span className="wp-calc-label-row"><label htmlFor={sliderId}>{label}</label><HelpTip text={help} label={label}/></span>:<label htmlFor={sliderId}>{label}</label>}<span>{format?format(value):value}</span></div>
    <input id={sliderId} aria-label={label} type="range" min={min} max={max} step={step} value={value} onChange={e=>onChange(Number(e.target.value))} className="wp-calc-range"/>
  </div>;
}
function ResultTile({ label,value,sub }) {
  return <div className="wp-calc-result-tile wp-calc-legacy-result">
    <div className="wp-calc-result-label">{label}</div>
    <div className="wp-calc-result-value">{value}</div>
    {sub&&<div className="wp-calc-result-sub">{sub}</div>}
  </div>;
}
function ScoreRow({ label, value, status, target }) {
  const color = status === "good" ? "#2e9e6b" : status === "ok" ? "#e0a100" : "#d64545";
  return <div className="card card-tight row-between" style={{background:"rgb(var(--c-surface))",border:"1px solid rgb(var(--c-border))",borderRadius:14,padding:"12px 14px",alignItems:"center"}}>
    <div><div style={{fontSize:14,fontWeight:600,color:"rgb(var(--c-charcoal))"}}>{label}</div><div className="muted mono" style={{fontSize:11,marginTop:2}}>target {target}</div></div>
    <div style={{display:"flex",alignItems:"center",gap:12}}><span className="mono" style={{fontWeight:600,color:"rgb(var(--c-charcoal))"}}>{value}</span><span style={{width:10,height:10,borderRadius:999,background:color,display:"inline-block"}}/></div>
  </div>;
}
// Tanda "?" berisi penjelasan istilah. Klik/tap untuk membuka (bisa di HP), Esc atau klik lagi untuk menutup.
function HelpTip({ text, label }) {
  const [pos, setPos] = React.useState(null);
  const id = React.useId();
  React.useEffect(() => {
    if (!pos) return;
    const close = () => setPos(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [pos]);
  const toggle = (e) => {
    e.preventDefault();
    if (pos) { setPos(null); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const width = Math.min(260, window.innerWidth - 24);
    setPos({ top: r.bottom + 6, left: Math.max(12, Math.min(r.left - 10, window.innerWidth - width - 12)), width });
  };
  // Posisi fixed supaya tidak terpotong kartu yang overflow:hidden.
  return <span className="wp-calc-tip-wrap">
    <button type="button" className="wp-calc-tip" aria-label={"Penjelasan: " + (label || "")} aria-expanded={!!pos} aria-controls={id} onClick={toggle} onKeyDown={(e)=>{if(e.key==="Escape")setPos(null);}} onBlur={()=>setPos(null)}>?</button>
    {pos&&<span id={id} role="tooltip" className="wp-calc-tip-pop" style={{ top: pos.top, left: pos.left, width: pos.width }}>{text}</span>}
  </span>;
}
// Kelompok form bernomor (langkah 1, 2, 3 ...) seperti di mockup kalkulator.
function FormStep({ n, title, desc, help, aside, children }) {
  return <section className="wp-calc-step">
    <div className="wp-calc-step-head"><span className="wp-calc-step-n">{n}</span><div className="min-w-0" style={{ flex: 1 }}><h4>{title}{help&&<HelpTip text={help} label={title}/>}</h4>{desc&&<p>{desc}</p>}</div>{aside&&<div style={{ flex: "none" }}>{aside}</div>}</div>
    <div className="wp-calc-step-body">{children}</div>
  </section>;
}
// Tombol cepat untuk mengisi angka (mis. DP 10/20/30%, tambahan +500 rb).
function QuickChips({ items, active }) {
  return <div className="wp-calc-chips">{items.map((item)=><button key={item.label} type="button" className={"wp-calc-chip"+(active!==undefined&&active===item.value?" on":"")} onClick={item.onClick}>{item.label}</button>)}</div>;
}
// Bulan & tahun sekitar N bulan dari sekarang, untuk "perkiraan lunas/tercapai".
function monthFromNow(months, isId) {
  if (!Number.isFinite(months) || months < 0) return "";
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + Math.round(months));
  return d.toLocaleDateString(isId ? "id-ID" : "en-US", { month: "long", year: "numeric" });
}
function Card({children,style}) { return <div className="wp-calc-card" style={{background:"var(--calc-card)",border:"1px solid var(--calc-border)",borderRadius:20,padding:"18px",overflow:"hidden",boxShadow:"none",backgroundClip:"padding-box",...style}}>{children}</div>; }

function CalculatorBody({ id, onSaveResult, onNavigate }) {
  switch (id) {
    case "checkup": return <CheckupCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "rumah": return <RumahCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "edu": return <EduCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "pension": return <PensionCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "warisan": return <WarisanCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "haji": return <HajiCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "zakat": return <ZakatCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "nikah": return <NikahCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "invest": return <InvestCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "insurance": return <InsuranceCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    case "debt-payoff": return <DebtPayoffCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
    default: return <CheckupCalc onSaveResult={onSaveResult} onNavigate={onNavigate} />;
  }
}

// ============================================================
// 1. FINANCIAL CHECK-UP (laporan keuangan pribadi, versi umum)
// ============================================================
// Alur mengikuti format laporan keuangan pribadi: Data diri, pemasukan tahunan, pengeluaran
// tahunan per pos, dana darurat, lalu kebutuhan asuransi jiwa. Patokan pos pengeluaran memakai
// rasio umum perencana keuangan (persentase dari total pemasukan tahunan).
const CHECKUP_POS = [
  { key: "social", label: "Pos Sosial & Donasi", short: "Sosial & donasi", rule: "Disarankan", pct: 5 },
  { key: "debtProd", label: "Cicilan Utang Produktif", short: "Cicilan utang produktif", rule: "Maksimal", pct: 20, sub: true },
  { key: "debtCons", label: "Cicilan Utang Konsumtif", short: "Cicilan utang konsumtif", rule: "Maksimal", pct: 10, sub: true },
  { key: "insurance", label: "Pos Premi Asuransi", short: "Premi asuransi", rule: "Minimal", pct: 10 },
  { key: "saving", label: "Pos Tabungan & Investasi", short: "Tabungan & investasi", rule: "Minimal", pct: 10 },
  { key: "living", label: "Pos Biaya Hidup", short: "Biaya hidup", rule: "Maksimal", pct: 45 },
];
const CHECKUP_POS_HELP = {
  social: "Donasi, sumbangan, bantuan untuk keluarga, dan kegiatan sosial lainnya dalam setahun.",
  debtProd: "Cicilan utang yang menghasilkan atau menambah nilai aset, mis. KPR, kredit usaha, atau kredit pendidikan.",
  debtCons: "Cicilan utang untuk konsumsi, mis. kartu kredit, paylater, kredit kendaraan pribadi, dan kredit tanpa agunan.",
  insurance: "Total premi asuransi jiwa, kesehatan, dan penyakit kritis dalam setahun.",
  saving: "Uang yang disisihkan untuk tujuan masa depan: tabungan, deposito, reksa dana, saham, emas, dan dana pensiun.",
  living: "Kebutuhan rumah tangga sehari-hari: makan, transportasi, listrik, pendidikan, hiburan, dan belanja lainnya.",
};
const CHECKUP_DEBTS = [
  { key: "kpr", label: "Sisa utang KPR" },
  { key: "vehicle", label: "Sisa utang kendaraan" },
  { key: "business", label: "Sisa kredit usaha" },
  { key: "card", label: "Sisa tagihan kartu kredit" },
  { key: "other", label: "Sisa utang lainnya" },
];

function CheckupCalc({ onSaveResult, onNavigate }) {
  const [personName, setPersonName] = useSaved("checkup:personName", "");
  const [gender, setGender] = useSaved("checkup:gender", "");
  const [personAge, setPersonAge] = useSaved("checkup:personAge", "");
  const [incomeFixed, setIncomeFixed] = useSaved("checkup:incomeFixed", 180000000);
  const [incomeVar, setIncomeVar] = useSaved("checkup:incomeVar", 20000000);
  const [pos, setPos] = useSaved("checkup:pos", { social: 5000000, debtProd: 0, debtCons: 24000000, insurance: 6000000, saving: 12000000, living: 110000000 });
  const [emergency, setEmergency] = useSaved("checkup:emergency", 15000000);
  const [debts, setDebts] = useSaved("checkup:debts", { kpr: 0, vehicle: 30000000, business: 0, card: 5000000, other: 0 });
  const [years, setYears] = useSaved("checkup:years", 10);
  const [ret, setRet] = useSaved("checkup:ret", 6);
  const [infl, setInfl] = useSaved("checkup:infl", 4);
  const [finalCost, setFinalCost] = useSaved("checkup:finalCost", 50000000);
  const [existingCover, setExistingCover] = useSaved("checkup:existingCover", 100000000);

  const rp = (v) => (v < 0 ? "-Rp " : "Rp ") + formatIDR(Math.round(Math.abs(Number.isFinite(v) ? v : 0)));
  const pctId = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const pctFmt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const income = incomeFixed + incomeVar;
  const share = (v) => (income > 0 ? (v / income) * 100 : 0);
  const debtPay = pos.debtProd + pos.debtCons;
  const totalOut = CHECKUP_POS.reduce((s, p) => s + pos[p.key], 0);
  const surplus = income - totalOut;
  const idealOf = (p) => income * p.pct / 100;
  const idealTotal = CHECKUP_POS.reduce((s, p) => s + idealOf(p), 0);
  const posStatus = (rule, actual, ideal) => {
    if (income <= 0) return "-";
    if (rule === "Maksimal") return actual <= ideal + 0.5 ? "Ideal" : "Terlalu besar";
    if (rule === "Minimal") return actual + 0.5 >= ideal ? "Ideal" : "Masih kurang";
    return actual + 0.5 >= ideal ? "Ideal" : "Bisa ditambah";
  };
  const debtPct = share(debtPay);

  // Dana darurat: 3 sampai 6 kali pengeluaran bulanan (tanpa pos tabungan & investasi).
  const monthlyExp = Math.max(0, totalOut - pos.saving) / 12;
  const efMin = monthlyExp * 3, efMax = monthlyExp * 6;
  const efMonths = monthlyExp > 0 ? emergency / monthlyExp : 0;
  const efStatus = emergency <= 0 ? "Belum tersedia" : emergency < efMin ? "Belum ideal" : emergency <= efMax ? "Ideal" : "Lebih dari cukup";
  const monthsTxt = (m) => `${m.toLocaleString("id-ID", { maximumFractionDigits: 1 })} bulan`;

  // Asuransi jiwa: nilai sekarang penghasilan tetap yang perlu digantikan selama masa perlindungan
  // (naik sesuai inflasi, didiskonto dengan harapan imbal hasil investasi), ditambah utang dan biaya akhir.
  const totalDebt = CHECKUP_DEBTS.reduce((s, d) => s + debts[d.key], 0);
  const n = Math.max(0, Math.round(years));
  const r = ret / 100, g = infl / 100;
  const incomeNeed = n <= 0 || incomeFixed <= 0 ? 0 : Math.abs(r - g) < 1e-9 ? incomeFixed * n : incomeFixed * (1 - Math.pow((1 + g) / (1 + r), n)) / ((r - g) / (1 + r));
  const coverNeed = incomeNeed + totalDebt + finalCost;
  const coverGap = Math.max(0, coverNeed - existingCover);

  React.useEffect(() => {
    try { window.localStorage.setItem("wp-calc-checkup", JSON.stringify({ debtOutstanding: totalDebt })); } catch { /* storage unavailable */ }
  }, [totalDebt]);

  const ratio = (label, actual, rule, pct) => ({ label, cells: [label, pctId(actual), `${rule === "Maksimal" ? "Maks." : "Min."} ${pctId(pct)}`, posStatus(rule, actual, pct)] });
  const summaryRows = [
    { label: "Total pemasukan per tahun", cells: ["Total pemasukan per tahun", rp(income), "-", "-"] },
    { label: "Total pengeluaran per tahun", cells: ["Total pengeluaran per tahun", rp(totalOut), `Maks. ${rp(income)}`, totalOut <= income ? "Ideal" : "Melebihi pemasukan"] },
    { label: "Surplus (defisit) per tahun", cells: ["Surplus (defisit) per tahun", rp(surplus), "Min. Rp 0", surplus >= 0 ? "Ideal" : "Defisit"] },
    ratio("Rasio tabungan & investasi", share(pos.saving), "Minimal", 10),
    ratio("Rasio cicilan utang", debtPct, "Maksimal", 30),
    ratio("Rasio premi asuransi", share(pos.insurance), "Minimal", 10),
    ratio("Rasio biaya hidup", share(pos.living), "Maksimal", 45),
    { label: "Dana darurat", cells: ["Dana darurat", `${rp(emergency)}\n${monthsTxt(efMonths)}`, "3 - 6 bulan", efStatus] },
    { label: "Uang pertanggungan asuransi jiwa", cells: ["Uang pertanggungan asuransi jiwa", rp(existingCover), rp(coverNeed), coverGap > 0 ? `Kurang ${rp(coverGap)}` : "Ideal"] },
  ];
  const summaryHead = ["Indikator", "Kondisimu", "Ideal", "Status"];
  const summaryWeights = [34, 22, 20, 24];

  const detailHead = ["Keterangan", "Kondisimu", "Ideal"];
  const withPct = (v) => `${rp(v)}\n${pctId(share(v))} pemasukan`;
  const idealPos = (i, rule, pct) => `${rule} ${pctId(pct)}\n${rp(idealOf(CHECKUP_POS[i]))}`;
  const detailRows = [
    { kind: "group", label: "A. Catatan arus kas (tahunan)" },
    { label: "Pemasukan tetap", cells: ["Pemasukan tetap", rp(incomeFixed), "-"] },
    { label: "Pemasukan tidak tetap", cells: ["Pemasukan tidak tetap", rp(incomeVar), "-"] },
    { kind: "subtotal", label: "Total pemasukan", cells: ["Total pemasukan", rp(income), "-"] },
    { label: "1. Pos sosial & donasi", cells: ["1. Pos sosial & donasi", withPct(pos.social), idealPos(0, "Disarankan", 5)] },
    { label: "2. Pos cicilan utang", cells: ["2. Pos cicilan utang\n    a. produktif " + rp(pos.debtProd) + "\n    b. konsumtif " + rp(pos.debtCons), withPct(debtPay), `Maks. ${pctId(30)}\n${rp(income * 0.3)}`] },
    { label: "3. Pos premi asuransi", cells: ["3. Pos premi asuransi", withPct(pos.insurance), idealPos(3, "Min.", 10)] },
    { label: "4. Pos tabungan & investasi", cells: ["4. Pos tabungan & investasi", withPct(pos.saving), idealPos(4, "Min.", 10)] },
    { label: "5. Pos biaya hidup", cells: ["5. Pos biaya hidup", withPct(pos.living), idealPos(5, "Maks.", 45)] },
    { kind: "subtotal", label: "Total pengeluaran", cells: ["Total pengeluaran", withPct(totalOut), rp(idealTotal)] },
    { kind: "subtotal", label: "Surplus (defisit)", cells: ["Surplus (defisit)", rp(surplus), "Min. Rp 0"] },
    { kind: "group", label: "B. Dana darurat" },
    { label: "Pengeluaran per bulan", cells: ["Pengeluaran per bulan\n(tanpa tabungan & investasi)", rp(monthlyExp), "-"] },
    { kind: "subtotal", label: "Dana darurat", cells: ["Dana darurat", `${rp(emergency)}\n${monthsTxt(efMonths)}`, `${rp(efMin)} -\n${rp(efMax)}\n(3 - 6 bulan)`] },
    { kind: "group", label: "C. Rencana perlindungan asuransi jiwa" },
    { label: "Pengganti penghasilan", cells: [`Pengganti penghasilan\n${n} tahun, inflasi ${pctId(infl)}, imbal hasil ${pctId(ret)}`, "-", rp(incomeNeed)] },
    { label: "Pelunasan utang", cells: ["Pelunasan utang" + (CHECKUP_DEBTS.some((d) => debts[d.key] > 0) ? "\n" + CHECKUP_DEBTS.filter((d) => debts[d.key] > 0).map((d) => `${d.label.replace("Sisa ", "")} ${rp(debts[d.key])}`).join("\n") : ""), "-", rp(totalDebt)] },
    { label: "Biaya akhir", cells: ["Biaya akhir (rumah sakit & pemakaman)", "-", rp(finalCost)] },
    { kind: "subtotal", label: "Uang pertanggungan asuransi jiwa", cells: ["Uang pertanggungan asuransi jiwa", rp(existingCover), rp(coverNeed)] },
    { kind: "total", label: "Kekurangan uang pertanggungan", cells: ["Kekurangan uang pertanggungan", rp(coverGap), ""] },
  ];
  const detailNote = "Ideal = patokan umum perencanaan keuangan dari total pemasukan tahunan. Dana darurat ideal 3 sampai 6 kali pengeluaran bulanan, disimpan di instrumen yang mudah dicairkan. Uang pertanggungan asuransi jiwa = pengganti penghasilan + pelunasan utang + biaya akhir.";

  const report = () => ({
    templateKey: "checkup",
    inputs: [],
    summary: { head: summaryHead, rows: summaryRows, weights: summaryWeights, note: "Ideal = patokan umum perencanaan keuangan, dihitung dari total pemasukan tahunan." },
    details: [{ type: "summary", head: detailHead, rows: detailRows, weights: [46, 27, 27], note: detailNote }],
  });

  const textInput = { width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 } as React.CSSProperties;
  const calcBox = (label, value) => <div className="wp-calc-field" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", fontSize: 12 }}>
    <span style={{ color: "rgb(var(--c-forest-800))", fontWeight: 600 }}>{label}</span>
    <b style={{ fontVariantNumeric: "tabular-nums" }}>{value}</b>
  </div>;
  const statusClass = (s) => (s === "Ideal" ? "gri-status ok" : s === "-" ? "" : "gri-status warn");

  return <CalcLayout
    inputs={<>
      <FormStep n={1} title="Data diri">
        <div className="gri-edu-grid2">
          <div className="wp-calc-field"><label htmlFor="checkup-person-name" className="wp-calc-label">Nama</label><input id="checkup-person-name" data-report-field="Nama" type="text" value={personName} maxLength={40} onChange={(e) => setPersonName(e.target.value)} placeholder="Nama" style={textInput} /></div>
          <div className="wp-calc-field"><label htmlFor="checkup-person-age" className="wp-calc-label">Usia</label><input id="checkup-person-age" data-report-field="Usia" data-report-suffix="tahun" type="text" inputMode="numeric" value={personAge} maxLength={3} onChange={(e) => setPersonAge(e.target.value.replace(/[^0-9]/g, ""))} placeholder="tahun" style={textInput} /></div>
        </div>
        <div className="wp-calc-field"><label htmlFor="checkup-gender" className="wp-calc-label">Jenis kelamin</label>
          <select id="checkup-gender" data-report-field="Jenis kelamin" value={gender} onChange={(e) => setGender(e.target.value)} style={{ ...textInput, height: 44 }}><option value="">Pilih</option><option value="Laki-laki">Laki-laki</option><option value="Perempuan">Perempuan</option></select>
        </div>
      </FormStep>
      <FormStep n={2} title="Pemasukan tahunan" desc="Pemasukan dibedakan antara yang tetap dan tidak tetap, sebagai dasar menghitung pengeluaran yang ideal.">
        <NumberInput label="Pemasukan tetap per tahun" prefix="Rp" value={incomeFixed} onChange={setIncomeFixed} step={1000000} help="Gaji pokok, tunjangan tetap, dan penghasilan rutin lainnya dalam setahun." />
        <NumberInput label="Pemasukan tidak tetap per tahun" prefix="Rp" value={incomeVar} onChange={setIncomeVar} step={1000000} help="Bonus, THR, komisi, hasil usaha sampingan, dan penghasilan tidak rutin lainnya." />
        {calcBox("Total pemasukan", rp(income))}
      </FormStep>
      <FormStep n={3} title="Pengeluaran tahunan" desc="Pengeluaran dibagi ke dalam pos sesuai prioritas keuangan.">
        <NumberInput label="1. Pos sosial & donasi" prefix="Rp" value={pos.social} onChange={(v) => setPos({ ...pos, social: v })} step={500000} help={CHECKUP_POS_HELP.social} />
        <div className="wp-calc-label" style={{ marginTop: 4 }}>2. Pos cicilan utang</div>
        <NumberInput label="a. Cicilan utang produktif" prefix="Rp" value={pos.debtProd} onChange={(v) => setPos({ ...pos, debtProd: v })} step={500000} help={CHECKUP_POS_HELP.debtProd} />
        <NumberInput label="b. Cicilan utang konsumtif" prefix="Rp" value={pos.debtCons} onChange={(v) => setPos({ ...pos, debtCons: v })} step={500000} help={CHECKUP_POS_HELP.debtCons} />
        {calcBox("Total cicilan utang", rp(debtPay))}
        <NumberInput label="3. Pos premi asuransi" prefix="Rp" value={pos.insurance} onChange={(v) => setPos({ ...pos, insurance: v })} step={500000} help={CHECKUP_POS_HELP.insurance} />
        <NumberInput label="4. Pos tabungan & investasi" prefix="Rp" value={pos.saving} onChange={(v) => setPos({ ...pos, saving: v })} step={500000} help={CHECKUP_POS_HELP.saving} />
        <NumberInput label="5. Pos biaya hidup" prefix="Rp" value={pos.living} onChange={(v) => setPos({ ...pos, living: v })} step={1000000} help={CHECKUP_POS_HELP.living} />
        {calcBox("Total pengeluaran", rp(totalOut))}
      </FormStep>
      <FormStep n={4} title="Dana darurat" desc="Dana untuk kebutuhan mendadak yang tidak direncanakan. Idealnya 3 sampai 6 kali pengeluaran bulanan, disimpan di rekening bank, deposito, atau reksa dana pasar uang yang mudah dicairkan.">
        <NumberInput label="Dana darurat yang dimiliki" prefix="Rp" value={emergency} onChange={setEmergency} step={1000000} />
      </FormStep>
      <FormStep n={5} title="Asuransi jiwa" desc="Asuransi jiwa menjadi sumber dana pengganti penghasilan dan pelunasan utang bila pencari nafkah meninggal dunia, supaya keluarga tetap bisa melanjutkan hidup dengan baik.">
        <div className="wp-calc-label">Utang yang perlu dilunasi</div>
        {CHECKUP_DEBTS.map((d) => <NumberInput key={d.key} label={d.label} prefix="Rp" value={debts[d.key]} onChange={(v) => setDebts({ ...debts, [d.key]: v })} step={1000000} />)}
        {calcBox("Total kewajiban", rp(totalDebt))}
        <div className="wp-calc-label" style={{ marginTop: 4 }}>Pengganti penghasilan</div>
        {calcBox("Penghasilan tetap per tahun", rp(incomeFixed))}
        <Slider label="Masa perlindungan" value={years} onChange={setYears} min={1} max={30} step={1} format={(v) => `${v} tahun`} help="Berapa lama keluarga perlu dibiayai bila penghasilanmu berhenti, mis. sampai anak bungsu mandiri." />
        <Slider label="Harapan hasil investasi per tahun" value={ret} onChange={setRet} min={0} max={15} step={0.5} format={pctFmt} />
        <Slider label="Perkiraan inflasi per tahun" value={infl} onChange={setInfl} min={0} max={15} step={0.5} format={pctFmt} />
        {calcBox("Dana pengganti penghasilan", rp(incomeNeed))}
        <NumberInput label="Perkiraan biaya akhir" prefix="Rp" value={finalCost} onChange={setFinalCost} step={1000000} help="Tagihan rumah sakit dan biaya pemakaman yang mungkin timbul." />
        <NumberInput label="Manfaat asuransi jiwa yang sudah dimiliki" prefix="Rp" value={existingCover} onChange={setExistingCover} step={1000000} />
        {calcBox("Kebutuhan uang pertanggungan", rp(coverNeed))}
      </FormStep>
    </>}
    results={<>
      <div className="gri-report-skip" style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Ringkasan hasil</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr>{summaryHead.map((h, i) => <th key={h} className={i > 0 && i < 3 ? "num" : undefined}>{h}</th>)}</tr></thead>
          <tbody>{summaryRows.map((row) => <tr key={row.label}><td>{row.cells[0]}</td><td className="num" style={{ whiteSpace: "pre" }}>{row.cells[1]}</td><td className="num">{row.cells[2]}</td><td><span className={statusClass(row.cells[3])}>{row.cells[3]}</span></td></tr>)}</tbody>
        </table></div>
        <p className="gri-table-note">Ideal = patokan umum perencanaan keuangan, dihitung dari total pemasukan tahunan.</p>
      </div>
      <div className="gri-report-skip" style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Rincian perhitungan</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr>{detailHead.map((h, i) => <th key={h} className={i > 0 ? "num" : undefined}>{h}</th>)}</tr></thead>
          <tbody>{detailRows.map((row) => row.kind === "group"
            ? <tr key={row.label} className="group"><td colSpan={3}><b>{row.label}</b></td></tr>
            : <tr key={row.label} className={row.kind ? "subtotal" : undefined}><td style={{ whiteSpace: "pre-line" }}>{row.cells[0]}</td><td className="num" style={{ whiteSpace: "pre" }}>{row.cells[1]}</td><td className="num" style={{ whiteSpace: "pre" }}>{row.cells[2]}</td></tr>)}</tbody>
        </table></div>
        <p className="gri-table-note">{detailNote}</p>
      </div>
    </>}
    onSave={() => onSaveResult({ id: "checkup", title: "Financial Check-Up", value: `Surplus ${rp(surplus)}/thn · UP kurang ${rp(coverGap)}`, plan: { type: "cashflow", targetAmount: coverNeed, monthlyAmount: income / 12, preparedAssets: emergency, timeframe: 1 } })}
    onNavigate={onNavigate}
    primaryResults={[
      { label: surplus >= 0 ? "SURPLUS PER TAHUN" : "DEFISIT PER TAHUN", value: rp(surplus), sub: `Pemasukan ${rp(income)} · pengeluaran ${rp(totalOut)}` },
      { label: "KEKURANGAN UANG PERTANGGUNGAN", value: rp(coverGap), sub: `Kebutuhan ${rp(coverNeed)} · dana darurat ${monthsTxt(efMonths)}` },
    ]}
    nextSteps={[
      surplus < 0 ? <>Pengeluaran melebihi pemasukan <b>{rp(-surplus)}</b> per tahun. Mulai dari pos yang melewati batas maksimal.</> : null,
      share(pos.saving) < 10 ? <>Naikkan pos tabungan & investasi ke minimal <b>{rp(income * 0.1)}</b> per tahun (10% pemasukan).</> : null,
      efStatus === "Belum tersedia" || efStatus === "Belum ideal" ? <>Lengkapi dana darurat sampai minimal <b>{rp(efMin)}</b> (3 bulan pengeluaran).</> : null,
      coverGap > 0 ? <>Tambah uang pertanggungan asuransi jiwa sekitar <b>{rp(coverGap)}</b> agar keluarga tetap terlindungi.</> : null,
    ].filter(Boolean).slice(0, 3)}
    reportOverride={report}
    calcId="checkup"
    relatedId="checkup"
  />;
}

// ============================================================
// 2. PELUNASAN UTANG
// ============================================================
function DebtPayoffCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";

  const [outstanding, setOutstanding] = useSaved("debt-payoff:outstanding", 800000000);
  const [monthlyPayment, setMonthlyPayment] = useSaved("debt-payoff:monthlyPayment", 7650000);
  const [interestRate, setInterestRate] = useSaved("debt-payoff:interestRate", 8);
  const [extraPayment, setExtraPayment] = useSaved("debt-payoff:extraPayment", 1000000);
  const [personName, setPersonName] = useSaved("debt-payoff:personName", "");
  const [personAge, setPersonAge] = useSaved("debt-payoff:personAge", "");

  const finite = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const principal = finite(outstanding);
  const payment = finite(monthlyPayment);
  const annualRate = finite(interestRate);
  const extra = finite(extraPayment);
  const monthlyRate = annualRate / 100 / 12;
  const totalMonthly = payment + extra;

  const payoffMonths = React.useMemo(() => {
    if (principal <= 0) return 0;
    if (totalMonthly <= 0) return Infinity;
    if (monthlyRate === 0) return Math.ceil(principal / totalMonthly);
    if (totalMonthly <= principal * monthlyRate) return Infinity;
    const months = -Math.log(1 - (principal * monthlyRate) / totalMonthly) / Math.log(1 + monthlyRate);
    return Math.ceil(months);
  }, [principal, totalMonthly, monthlyRate]);

  // Total bunga dihitung bulan per bulan, termasuk pembayaran terakhir yang lebih kecil.
  const simInterest = (pay, months) => {
    if (!Number.isFinite(months)) return Infinity;
    let bal = principal, total = 0;
    for (let m = 0; m < months && bal > 0.5; m++) { const i = bal * monthlyRate; total += i; bal = Math.max(0, bal + i - pay); }
    return total;
  };
  const interestTotal = simInterest(totalMonthly, payoffMonths);

  const baseMonths = React.useMemo(() => {
    if (principal <= 0) return 0;
    if (payment <= 0) return Infinity;
    if (monthlyRate === 0) return Math.ceil(principal / payment);
    if (payment <= principal * monthlyRate) return Infinity;
    return Math.ceil(-Math.log(1 - (principal * monthlyRate) / payment) / Math.log(1 + monthlyRate));
  }, [principal, payment, monthlyRate]);

  const savedMonths = Number.isFinite(baseMonths) && Number.isFinite(payoffMonths)
    ? Math.max(0, baseMonths - payoffMonths)
    : 0;

  const money = (v) => Number.isFinite(v) ? formatIDR(Math.round(v)) : (isId ? "Tidak lunas" : "Not paid off");
  const duration = (months) => {
    if (!Number.isFinite(months)) return isId ? "Tidak lunas dengan pembayaran ini" : "Not paid off at this payment";
    const years = Math.floor(months / 12);
    const rem = months % 12;
    return years > 0 ? `${years} ${isId ? "thn" : "yr"} ${rem} ${isId ? "bln" : "mo"}` : `${rem} ${isId ? "bln" : "mo"}`;
  };

  const rp = (v) => Number.isFinite(v) ? "Rp " + formatIDR(Math.round(v)) : "Tidak lunas";
  const baseInterest = simInterest(payment, baseMonths);
  const dSummary = { rows: [
    { label: "Sisa pokok utang", value: rp(principal) },
    { label: "Bunga efektif per tahun", value: `${String(annualRate).replace(".", ",")}%` },
    { label: "Cicilan per bulan saat ini", value: rp(payment) },
    { label: "Tambahan pembayaran per bulan", value: rp(extra) },
    { label: "Total pembayaran per bulan", value: rp(totalMonthly) },
    ...(extra > 0 ? [{ label: "Lama pelunasan tanpa tambahan", value: duration(baseMonths) }, { label: "Total bunga tanpa tambahan", value: rp(baseInterest) }] : []),
    { label: "Lama pelunasan", value: duration(payoffMonths) + (Number.isFinite(payoffMonths) && payoffMonths > 0 ? ` (lunas ${monthFromNow(payoffMonths, true)})` : ""), strong: true },
    { label: "Total bunga", value: rp(interestTotal) },
    ...(extra > 0 && savedMonths > 0 ? [{ label: "Lebih cepat lunas", value: duration(savedMonths) }, { label: "Bunga yang dihemat", value: rp(Math.max(0, baseInterest - interestTotal)) }] : []),
  ] };
  const dRows = [];
  if (Number.isFinite(payoffMonths) && principal > 0) {
    let bal = principal;
    for (let y = 1; y <= 50 && bal > 0.5; y++) {
      let paid = 0, interest = 0;
      for (let m = 0; m < 12 && bal > 0.5; m++) { const i = bal * monthlyRate; const pay = Math.min(totalMonthly, bal + i); interest += i; paid += pay; bal = bal + i - pay; }
      dRows.push({ label: `Tahun ke-${y}`, cells: [`Tahun ke-${y}`, rp(paid), rp(paid - interest), rp(interest), rp(Math.max(0, bal))] });
    }
  }
  const dDetail = { head: ["Tahun", "Total bayar", "Pokok", "Bunga", "Sisa utang"], weights: [20, 20, 20, 20, 20], rows: dRows,
    note: "Dihitung dengan amortisasi sederhana, bunga efektif tetap, dan pembayaran " + rp(totalMonthly) + " per bulan. Untuk pinjaman dengan bunga floating, hasil aktual dapat berbeda." };

  return (
    <CalcLayout
      inputs={
        <>
          <DataDiriStep n={1} idPrefix="debt" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
          <FormStep n={2} title={isId ? "Utangmu sekarang" : "Your debt today"} desc={isId ? "Lihat angka ini di tagihan atau aplikasi bank." : "Find these numbers on your statement or banking app."}>
          <NumberInput label={isId ? "Sisa pokok utang" : "Outstanding debt"} prefix="Rp" value={outstanding} onChange={setOutstanding} step={1000000} hint={isId ? "Sisa pokok, bukan total tagihan awal" : "Remaining principal, not the original amount"} />
          <NumberInput label={isId ? "Cicilan bulanan saat ini" : "Current monthly payment"} prefix="Rp" value={monthlyPayment} onChange={setMonthlyPayment} step={100000} />
          <Slider label={isId ? "Bunga efektif tahunan" : "Effective annual interest rate"} help={isId ? "Bunga efektif dihitung dari sisa pokok yang belum dibayar, jadi porsi bunga mengecil seiring utang berkurang. Lihat angkanya di perjanjian kredit atau aplikasi bank. Kalau yang tertulis bunga per bulan, kalikan 12." : "Effective interest is charged on the remaining principal, so the interest portion shrinks as the debt goes down. Check your loan agreement or banking app. If only a monthly rate is shown, multiply it by 12."} value={interestRate} onChange={setInterestRate} min={0} max={30} step={0.1} format={(v) => `${Number(v).toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 })}%`} />
          </FormStep>
          <FormStep n={3} title={isId ? "Mau bayar lebih?" : "Want to pay more?"} desc={isId ? "Tambahan kecil tiap bulan langsung memotong pokok utang." : "A small extra each month goes straight to the principal."}>
          <div>
          <NumberInput label={isId ? "Tambahan pembayaran per bulan" : "Extra monthly payment"} prefix="Rp" value={extraPayment} onChange={setExtraPayment} step={100000} hint={isId ? "Masukkan tambahan yang sanggup dialokasikan untuk mempercepat pelunasan." : "Enter the extra amount you can allocate to accelerate payoff."} />
          <QuickChips active={extra} items={[250000, 500000, 1000000, 2000000].map((v) => ({ value: v, label: "+" + (v >= 1000000 ? (v / 1000000) + (isId ? " jt" : "M") : (v / 1000) + (isId ? " rb" : "k")), onClick: () => setExtraPayment(v) }))} />
          </div>
          </FormStep>
        </>
      }
      results={<GriReportTables summary={dSummary} detail={dDetail} />}
      reportOverride={griReport("debt-payoff", dSummary, dDetail)}
      onSave={() => onSaveResult({
        id: "debt-payoff",
        title: isId ? "Manajemen Utang" : "Debt Management",
        value: isId ? `${duration(payoffMonths)} · Rp ${formatIDR(Math.round(totalMonthly))}/bln` : `${duration(payoffMonths)} · Rp ${formatIDR(Math.round(totalMonthly))}/mo`,
        plan: { type: "debt-payoff", targetAmount: principal, monthlyAmount: totalMonthly, timeframe: Number.isFinite(payoffMonths) ? payoffMonths / 12 : 0 },
      })}
      onNavigate={onNavigate}
      primaryResults={[
        { label: isId ? "SISA POKOK UTANG" : "OUTSTANDING DEBT", value: money(principal), sub: isId ? "Saldo yang perlu dilunasi" : "Balance to be repaid" },
        { label: isId ? "PELUNASAN ESTIMASI" : "ESTIMATED PAYOFF", value: duration(payoffMonths), sub: isId ? "Dengan pembayaran saat ini" : "With current payment" }
      ].concat(Number.isFinite(payoffMonths) && payoffMonths > 0 ? [{ label: isId ? "Perkiraan lunas" : "Estimated payoff date", value: monthFromNow(payoffMonths, isId), sub: isId ? "Dihitung dari bulan ini" : "Counted from this month" }] : [])
        .concat(extra > 0 && Number.isFinite(payoffMonths) ? [{ label: isId ? "Tanpa tambahan, lunas dalam" : "Without extra, paid off in", value: duration(baseMonths), sub: savedMonths > 0 ? (isId ? "Tambahan membuatmu lunas " + duration(savedMonths) + " lebih cepat" : "The extra makes you debt-free " + duration(savedMonths) + " sooner") : undefined }] : [])}
      nextSteps={!Number.isFinite(payoffMonths)
        ? [isId ? <>Pembayaranmu belum menutup bunga bulanan, jadi utang tidak berkurang. Bayar di atas <b>Rp {formatIDR(Math.ceil(principal * monthlyRate))}/bulan</b>, atau tanyakan opsi restrukturisasi ke bank.</> : <>Your payment doesn't cover the monthly interest, so the debt never shrinks. Pay more than <b>Rp {formatIDR(Math.ceil(principal * monthlyRate))}/month</b>, or ask your bank about restructuring.</>]
        : principal <= 0 ? []
        : savedMonths > 0
          ? [isId ? <>Atur auto-debit tambahan <b>Rp {formatIDR(Math.round(extra))}</b> di tanggal gajian supaya tidak terlewat.</> : <>Set up an auto-debit of <b>Rp {formatIDR(Math.round(extra))}</b> on payday so you don't miss it.</>,
             isId ? "Kalau punya beberapa utang, arahkan tambahan ke utang dengan bunga tertinggi lebih dulu." : "If you have several debts, put the extra toward the highest-interest one first.",
             isId ? "Tanyakan ke bank apakah ada biaya pelunasan dipercepat sebelum membayar lebih." : "Ask your bank whether there's an early repayment fee before paying more."]
          : [isId ? "Coba isi tambahan pembayaran, mis. +Rp 500 rb, untuk melihat seberapa cepat utang lunas." : "Try an extra payment, e.g. +Rp 500k, to see how much sooner you'd be debt-free.",
             isId ? "Tanyakan ke bank apakah ada biaya pelunasan dipercepat sebelum membayar lebih." : "Ask your bank whether there's an early repayment fee before paying more."]}
      calcId="debt-payoff"
      relatedId="checkup"
    />
  );
}

// ============================================================
// 2. SIMULASI RUMAH (KPR vs Sewa Comparison)
// ============================================================
// Card "Data diri" di awal form (Nama, Usia); ikut tampil di laporan PDF.
// Laporan seragam untuk semua kalkulator: Ringkasan hasil = 1 tabel, Rincian perhitungan = 1 tabel.
// Data yang sama dipakai di web (GriReportTables) dan di PDF (griReport -> reportOverride).
// Baris: { label, value } untuk 2 kolom, atau { cells: [...] } untuk banyak kolom;
// kind "group" = judul kelompok, "subtotal"/"total" = tebal; strong = baris kunci; win = indeks sel hijau.
function GriTable({ title, table }) {
  if (!table || !table.rows?.length) return null;
  const head = table.head && table.head.length ? table.head : ["Keterangan", "Nilai"];
  return <div style={{ minWidth: 0 }}>
    <h4 className="gri-table-title">{title}</h4>
    <div className="gri-table-wrap"><table className="gri-table">
      <thead><tr>{head.map((h, i) => <th key={i} className={i > 0 ? "num" : undefined}>{h}</th>)}</tr></thead>
      <tbody>{table.rows.map((row, ri) => row.kind === "group"
        ? <tr key={ri} className="group"><td colSpan={head.length}><b>{row.label}</b>{row.sub && <small>{row.sub}</small>}</td></tr>
        : <tr key={ri} className={row.strong || row.kind ? "subtotal" : undefined}>{(row.cells || [row.label, row.value ?? ""]).map((c, ci) => <td key={ci} className={[ci > 0 ? "num" : "", row.win?.includes(ci) ? "gri-win" : ""].filter(Boolean).join(" ") || undefined} style={{ whiteSpace: ci > 0 ? "pre" : "pre-line" }}>{c}{ci === 0 && row.sub && <small className="gri-row-sub">{row.sub}</small>}</td>)}</tr>)}</tbody>
    </table></div>
    {table.note && <p className="gri-table-note" style={{ whiteSpace: "pre-line" }}>{table.note}</p>}
  </div>;
}
function GriReportTables({ summary, detail }) {
  return <div className="gri-report-skip" style={{ display: "grid", gap: 16, minWidth: 0 }}>
    <GriTable title="Ringkasan hasil" table={summary} />
    <GriTable title="Rincian perhitungan" table={detail} />
  </div>;
}
function griReport(templateKey, summary, detail) {
  // sub (keterangan kecil) di baris biasa digabung ke sel label agar ikut tercetak di PDF.
  const flat = (rows) => rows.map((r) => (r.kind !== "group" && r.sub && !r.cells ? { ...r, cells: [`${r.label}\n${r.sub}`, r.value ?? ""], sub: undefined } : r));
  return () => ({
    templateKey,
    inputs: [],
    summary: { head: summary.head || ["Keterangan", "Nilai"], rows: flat(summary.rows), note: summary.note, weights: summary.weights },
    details: detail && detail.rows?.length ? [{ type: "summary", head: detail.head || ["Keterangan", "Nilai"], rows: flat(detail.rows), note: detail.note, weights: detail.weights }] : [],
  });
}

function DataDiriStep({ n, idPrefix, name, setName, age, setAge }) {
  const textInput = { width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 } as React.CSSProperties;
  return <FormStep n={n} title="Data diri">
    <div className="gri-edu-grid2">
      <div className="wp-calc-field"><label htmlFor={idPrefix + "-person-name"} className="wp-calc-label">Nama</label><input id={idPrefix + "-person-name"} data-report-field="Nama" type="text" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Nama" style={textInput} /></div>
      <div className="wp-calc-field"><label htmlFor={idPrefix + "-person-age"} className="wp-calc-label">Usia</label><input id={idPrefix + "-person-age"} data-report-field="Usia" data-report-suffix="tahun" type="text" inputMode="numeric" value={age} maxLength={3} onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ""))} placeholder="tahun" style={textInput} /></div>
    </div>
  </FormStep>;
}

function RumahCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  const initialKprMode = new URLSearchParams(window.location.search).get("mode") === "existing" ? "existing" : "new";
  const [kprMode, setKprMode] = useSaved("rumah:kprMode", initialKprMode, new URLSearchParams(window.location.search).has("mode"));
  const [homePrice, setHomePrice] = useSaved("rumah:homePrice", 1000000000); const [downPayment, setDownPayment] = useSaved("rumah:downPayment", 200000000); const [loanAmount, setLoanAmount] = useSaved("rumah:loanAmount", 800000000);
  const [outstanding, setOutstanding] = useSaved("rumah:outstanding", 650000000); const [remainingYears, setRemainingYears] = useSaved("rumah:remainingYears", 15); const [currentRate, setCurrentRate] = useSaved("rumah:currentRate", 7); const [currentInstallment, setCurrentInstallment] = useSaved("rumah:currentInstallment", 0);
  const [financingType, setFinancingType] = useSaved("rumah:financingType", "conventional"); const [fixedRate, setFixedRate] = useSaved("rumah:fixedRate", 5.5); const [fixedYears, setFixedYears] = useSaved("rumah:fixedYears", 5); const [floatingRate, setFloatingRate] = useSaved("rumah:floatingRate", 9); const [tenor, setTenor] = useSaved("rumah:tenor", 20); const [syariahMargin, setSyariahMargin] = useSaved("rumah:syariahMargin", 5); const [rentalPrice, setRentalPrice] = useSaved("rumah:rentalPrice", 5000000); const [annualRentIncrease, setAnnualRentIncrease] = useSaved("rumah:annualRentIncrease", 5); const [investmentReturn, setInvestmentReturn] = useSaved("rumah:investmentReturn", 6); const [annualHomeAppreciation, setAnnualHomeAppreciation] = useSaved("rumah:annualHomeAppreciation", 0);
  // KPR Syariah (mockup 14 Des 2026): beli rumah N tahun lagi, harga naik, DP dalam % dari harga yang akan datang.
  const [yearsToBuy, setYearsToBuy] = useSaved("rumah:yearsToBuy", 3); const [dpPct, setDpPct] = useSaved("rumah:dpPct", 20);
  // Skema KPR baru: "standard" = fix & floating (konvensional) / margin flat murabahah (syariah); "tiered" = fix berjenjang / margin berjenjang.
  const [rateScheme, setRateScheme] = useSaved("rumah:rateScheme", "standard");
  const [personName, setPersonName] = useSaved("rumah:personName", ""); const [personAge, setPersonAge] = useSaved("rumah:personAge", "");
  const [convTiers, setConvTiers] = useSaved("rumah:convTiers", [{years:2,rate:5},{years:3,rate:7},{years:0,rate:9}]);
  const [syariahTiers, setSyariahTiers] = useSaved("rumah:syariahTiers", [{years:2,rate:6},{years:3,rate:8},{years:0,rate:10}]);
  React.useEffect(()=>{
    const params = new URLSearchParams(window.location.search);
    const planId = params.get("planId");
    if (!planId) return;
    const saved = loadFinancialPlans().find((p:any) => p.id === planId);
    if (!saved) return;
    if (saved.kprMode) setKprMode(saved.kprMode);
    if (saved.financingType) setFinancingType(saved.financingType);
    if (typeof saved.homePrice === "number") setHomePrice(saved.homePrice);
    if (typeof saved.downPayment === "number") setDownPayment(saved.downPayment);
    if (typeof saved.loanAmount === "number") setLoanAmount(saved.loanAmount);
    if (typeof saved.outstanding === "number") setOutstanding(saved.outstanding);
    if (typeof saved.remainingYears === "number") setRemainingYears(saved.remainingYears);
    if (typeof saved.currentRate === "number") setCurrentRate(saved.currentRate);
    if (typeof saved.currentInstallment === "number") setCurrentInstallment(saved.currentInstallment);
    if (typeof saved.fixedRate === "number") setFixedRate(saved.fixedRate);
    if (typeof saved.fixedYears === "number") setFixedYears(saved.fixedYears);
    if (typeof saved.floatingRate === "number") setFloatingRate(saved.floatingRate);
    if (typeof saved.tenor === "number") setTenor(saved.tenor);
    if (typeof saved.syariahMargin === "number") setSyariahMargin(saved.syariahMargin);
    if (typeof saved.rentalPrice === "number") setRentalPrice(saved.rentalPrice);
    if (typeof saved.annualRentIncrease === "number") setAnnualRentIncrease(saved.annualRentIncrease);
    if (typeof saved.investmentReturn === "number") setInvestmentReturn(saved.investmentReturn);
    if (typeof saved.annualHomeAppreciation === "number") setAnnualHomeAppreciation(saved.annualHomeAppreciation);
    if (saved.rateScheme === "tiered") setRateScheme("tiered");
    if (typeof saved.yearsToBuy === "number") setYearsToBuy(saved.yearsToBuy);
    if (typeof saved.dpPct === "number") setDpPct(saved.dpPct);
    if (Array.isArray(saved.tiers) && saved.tiers.length >= 2) (saved.financingType === "syariah" ? setSyariahTiers : setConvTiers)(saved.tiers.slice(0, MAX_KPR_TIERS));
  },[]);
  const isSyar=kprMode==="new"&&financingType==="syariah";
  // KPR Baru (syariah & konvensional) memakai UI baru: jangka waktu beli, harga yang akan datang, DP % (Jasmine, 14 Des 2026).
  const isNewUI=kprMode==="new";
  const futurePrice=Math.max(0,Number(homePrice||0))*Math.pow(1+Math.max(-99,Number(annualHomeAppreciation||0))/100,Math.max(0,Number(yearsToBuy||0)));
  const dpFromPct=futurePrice*Math.min(100,Math.max(0,Number(dpPct||0)))/100;
  // Harga beli & DP yang dipakai: syariah memakai harga yang akan datang dan DP %; konvensional tetap seperti sebelumnya.
  const purchasePrice=isNewUI?futurePrice:Number(homePrice||0); const effDP=isNewUI?dpFromPct:Number(downPayment||0);
  React.useEffect(()=>{if(kprMode==="new")setLoanAmount(Math.max(0,Math.round(purchasePrice-effDP)));},[purchasePrice,effDP,kprMode]);
  const safeLoan=kprMode==="existing"?Math.max(0,Number(outstanding||0)):isNewUI?Math.max(0,purchasePrice-effDP):Math.max(0,Math.min(Number(loanAmount||0),Number(homePrice||0)));
  const effectiveTenor=kprMode==="existing"?Math.max(1,Number(remainingYears||1)):Math.max(1,Number(tenor||1)); const months=effectiveTenor*12;
  const monthlyPaymentFor=(principal,rate,n)=>{if(principal<=0||n<=0)return 0;const r=rate/100/12;return r===0?principal/n:principal*(r*Math.pow(1+r,n))/(Math.pow(1+r,n)-1)};
  const balanceAfterPayments=(principal,rate,payment,n)=>{if(principal<=0||n<=0)return principal;const r=rate/100/12;if(r===0)return Math.max(0,principal-payment*n);return Math.max(0,principal*Math.pow(1+r,n)-payment*((Math.pow(1+r,n)-1)/r));};
  const isTiered=kprMode==="new"&&rateScheme==="tiered";
  const tiers=financingType==="syariah"?syariahTiers:convTiers;const setTiers=financingType==="syariah"?setSyariahTiers:setConvTiers;
  let tierPlan=[];
  let monthlyPayment=0,totalPaid=0,totalInterest=0,fixedPeriodInterest=0,schedule=[];
  const fullSchedule=[];
  const monthlyPayments=[];
  if(kprMode==="existing") { monthlyPayment=currentInstallment>0?currentInstallment:monthlyPaymentFor(safeLoan,currentRate,months); let balance=safeLoan; for(let m=1;m<=months;m++){const mr=currentRate/100/12;const interest=mr>0?balance*mr:0;let principal=Math.max(0,monthlyPayment-interest);if(m===months||principal>balance)principal=balance;const actual=principal+interest;monthlyPayments.push(actual);balance=Math.max(0,balance-principal);fullSchedule.push({month:m,rate:currentRate,payment:actual,principal,interest,balance});totalPaid+=actual;totalInterest+=interest;if(m===1||m===12||m===60||m===120||m===months)schedule.push({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate:currentRate,payment:actual,principal,interest,balance});} }
  else if(isTiered) {const t=tieredSchedule(safeLoan,effectiveTenor,tiers);tierPlan=t.plan;totalPaid=t.totalPaid;totalInterest=t.totalInterest;monthlyPayment=t.plan[0]?.payment||0;t.rows.forEach(r=>{monthlyPayments.push(r.payment);fullSchedule.push(r);});}
  else if(financingType==="conventional") {const fixedMonths=Math.min(months,Math.max(0,Number(fixedYears||0)*12));const initialRate=fixedMonths>0?fixedRate:floatingRate;const initialPayment=monthlyPaymentFor(safeLoan,initialRate,months);let balance=safeLoan,currentPayment=initialPayment;for(let m=1;m<=months;m++){const fixed=fixedMonths>0&&m<=fixedMonths;const rate=fixed?fixedRate:floatingRate;if(!fixed&&m===fixedMonths+1)currentPayment=monthlyPaymentFor(balance,floatingRate,months-m+1);const mr=rate/100/12;const interest=mr>0?balance*mr:0;let principal=currentPayment-interest;if(m===months||principal>balance)principal=balance;const actual=principal+interest;monthlyPayments.push(actual);balance=Math.max(0,balance-principal);fullSchedule.push({month:m,rate,fixed,payment:actual,principal,interest,balance});totalPaid+=actual;totalInterest+=interest;if(fixed)fixedPeriodInterest+=interest;if(m===1||m===12||m===60||m===120||m===180||m===months)schedule.push({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate,payment:actual,principal,interest,balance});}monthlyPayment=initialPayment;}
  else {const margin=safeLoan*(syariahMargin/100)*effectiveTenor;const selling=safeLoan+margin;monthlyPayment=selling/months;totalPaid=selling;totalInterest=margin;for(let m=1;m<=months;m++){monthlyPayments.push(monthlyPayment);fullSchedule.push({month:m,rate:syariahMargin,payment:monthlyPayment,principal:safeLoan/months,interest:margin/months,balance:Math.max(0,selling-monthlyPayment*m),principalBalance:Math.max(0,safeLoan-(safeLoan/months)*m)});}schedule=[1,12,60,120,months].filter((m,i,a)=>m>0&&m<=months&&a.indexOf(m)===i).map(m=>({month:m,label:m%12===0?`${isId?"Tahun":"Year"} ${m/12}`:`${isId?"Bulan":"Month"} ${m}`,rate:syariahMargin,payment:monthlyPayment,principal:safeLoan/months,interest:margin/months,balance:Math.max(0,selling-monthlyPayment*m)}));}
  const fixedPayment=kprMode==="existing"||isTiered?monthlyPayment:financingType==="conventional"?monthlyPaymentFor(safeLoan,(fixedYears>0?fixedRate:floatingRate),months):monthlyPayment;
  const fixedMonths=isTiered?0:Math.min(months,Math.max(0,Number(fixedYears||0)*12));const remainingAfterFixed=isTiered?0:Math.max(0,months-fixedMonths);const balanceAfterFixed=financingType==="conventional"&&fixedMonths>0?balanceAfterPayments(safeLoan,fixedRate,fixedPayment,fixedMonths):safeLoan;const floatingPayment=financingType==="conventional"&&remainingAfterFixed>0?monthlyPaymentFor(balanceAfterFixed,floatingRate,remainingAfterFixed):fixedPayment;
  // Plan 2 invests the unused DP upfront and the monthly amount by which KPR exceeds rent. Plan 1 (KPR) invests the monthly amount by which rent exceeds the KPR installment (Jasmine OK 7 Dec 2026), at the same return. Rent increases annually; investment return compounds monthly.
  const initialInvestment=kprMode==="new"?Math.max(0,effDP):0;
  const yearlyComparison=[];let cumulativeKPR=0,cumulativeRental=0,investmentBalance=initialInvestment,totalInvested=initialInvestment,buyerInvestment=0;
  for(let m=1;m<=months;m++){
    const currentRent=Number(rentalPrice||0)*Math.pow(1+Math.max(0,Number(annualRentIncrease||0))/100,Math.floor((m-1)/12));
    const currentKprPayment=monthlyPayments[m-1]??monthlyPayment;
    cumulativeKPR+=currentKprPayment;cumulativeRental+=currentRent;
    const monthlyInvestment=Math.max(0,currentKprPayment-currentRent);
    investmentBalance*=Math.pow(1+Math.max(-99,Number(investmentReturn||0))/100,1/12);
    investmentBalance+=monthlyInvestment;totalInvested+=monthlyInvestment;
    buyerInvestment*=Math.pow(1+Math.max(-99,Number(investmentReturn||0))/100,1/12);
    buyerInvestment+=Math.max(0,currentRent-currentKprPayment);
    if(m%12===0||m===months)yearlyComparison.push({month:m,kprCumulative:cumulativeKPR,rentalCumulative:cumulativeRental,investmentBalance,buyerInvestment});
  }
  // Cek kemampuan bayar (tambahan, tidak mengubah rumus KPR): cicilan terberat dibanding penghasilan bersih.
  const [monthlyIncome, setMonthlyIncome] = useSaved("rumah:monthlyIncome", 0);
  const peakPayment=monthlyPayments.length?Math.max(...monthlyPayments):monthlyPayment;
  const incomeRatio=monthlyIncome>0?peakPayment/monthlyIncome*100:null;
  const affordKind=incomeRatio===null?null:incomeRatio<=30?"ok":incomeRatio<=40?"warn":"bad";
  const affordLabel=affordKind===null?"":affordKind==="ok"?(isId?"Aman":"Safe"):affordKind==="warn"?(isId?"Batas atas":"Upper limit"):(isId?"Terlalu berat":"Too heavy");
  const affordColor=affordKind==="ok"?"rgb(var(--c-accent-text))":affordKind==="warn"?"#B45309":"#DC2626";
  const pct1=(v)=>Number(v||0).toLocaleString(isId?"id-ID":"en-US",{maximumFractionDigits:1});
  const finalInvestmentValue=investmentBalance;const finalTotalInvested=totalInvested;const finalInvestmentGain=finalInvestmentValue-finalTotalInvested;
  const finTypeToggle = <div>
    <div className="wp-calc-label-row" style={{marginBottom:7}}><span className="wp-calc-label" style={{marginBottom:0}}>{isId?"Jenis pembiayaan":"Financing type"}</span><HelpTip label={isId?"Jenis pembiayaan":"Financing type"} text={isId?"Konvensional: memakai bunga, biasanya fixed beberapa tahun lalu floating. Syariah (murabahah): bank membeli rumah lalu menjualnya ke kamu dengan margin yang disepakati di awal, sehingga angsuran tetap sampai lunas.":"Conventional: uses interest, usually fixed for some years then floating. Sharia (murabaha): the bank buys the home and sells it to you at a margin agreed upfront, so installments stay fixed until paid off."}/></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" onClick={()=>setFinancingType("conventional")} style={{padding:"11px 10px",borderRadius:10,border:financingType==="conventional"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:financingType==="conventional"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Konvensional":"Conventional Mortgage"}</button>
      <button type="button" aria-pressed={financingType==="syariah"} onClick={()=>setFinancingType("syariah")} style={{padding:"11px 10px",borderRadius:10,border:financingType==="syariah"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:financingType==="syariah"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Syariah":"Sharia Mortgage"}</button>
    </div>
    <div className="wp-calc-label-row" style={{margin:"12px 0 7px"}}><span className="wp-calc-label" style={{marginBottom:0}}>{isId?"Jenis KPR":"Mortgage type"}</span><HelpTip label={isId?"Jenis KPR":"Mortgage type"} text={financingType==="conventional"?(isId?"Fix & floating: bunga tetap beberapa tahun, lalu mengikuti bunga pasar. Fix berjenjang: bunga sudah ditentukan bertahap, misalnya tahun 1-2, 3-5, lalu sisanya, dan cicilan dihitung ulang tiap tahap.":"Fixed & floating: a fixed rate for some years, then a market rate. Tiered fixed: the rate is set in steps (e.g. years 1-2, 3-5, then the rest) and the installment is recalculated at each step."):(isId?"Margin flat (murabahah): margin dihitung dari pokok x tenor, cicilan sama sampai lunas. Margin berjenjang: margin naik bertahap per periode, cicilan dihitung ulang tiap tahap.":"Flat margin (murabaha): margin = principal x tenor, same installment until paid off. Tiered margin: the margin steps up per period and the installment is recalculated at each step.")}/></div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" aria-pressed={rateScheme==="standard"} onClick={()=>setRateScheme("standard")} style={{padding:"11px 10px",borderRadius:10,border:rateScheme==="standard"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:rateScheme==="standard"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{financingType==="conventional"?(isId?"Fix & Floating":"Fixed & Floating"):(isId?"Margin Flat (Murabahah)":"Flat Margin (Murabaha)")}</button>
      <button type="button" aria-pressed={rateScheme==="tiered"} onClick={()=>setRateScheme("tiered")} style={{padding:"11px 10px",borderRadius:10,border:rateScheme==="tiered"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:rateScheme==="tiered"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{financingType==="conventional"?(isId?"Fix Berjenjang":"Tiered Fixed"):(isId?"Margin Berjenjang":"Tiered Margin")}</button>
    </div>
  </div>;
  const tierRows=normalizeTiers(tiers,effectiveTenor);
  const updateTier=(i,key,val)=>setTiers(tiers.map((t,j)=>j===i?{...t,[key]:val}:t));
  const tierInputStyle={width:"100%",minWidth:0,border:"1px solid rgb(var(--c-border))",borderRadius:10,padding:"9px 10px",fontSize:13,fontWeight:700,background:"rgb(var(--c-surface))",color:"rgb(var(--c-charcoal))"};
  const tierEditor = <div className="wp-calc-field">
    <div className="wp-calc-label-row" style={{marginBottom:7}}><span className="wp-calc-label" style={{marginBottom:0}}>{financingType==="conventional"?(isId?"Bunga per tahap":"Rate per step"):(isId?"Margin per tahap":"Margin per step")}</span><HelpTip label={isId?"Tahap":"Steps"} text={isId?"Contoh brosur: tahun 1-2 sekian persen, tahun 3-5 sekian persen, lalu sisanya. Di awal tiap tahap, cicilan dihitung ulang dari sisa pokok dan sisa tenor.":"Brochure example: years 1-2 at one rate, years 3-5 at another, then the rest. At the start of each step the installment is recalculated from the remaining principal and remaining tenor."}/></div>
    <div style={{display:"grid",gap:8}}>
      {tiers.map((t,i)=>{const row=tierRows[i];const isLast=i===tiers.length-1;return <div key={i} style={{display:"grid",gridTemplateColumns:"minmax(0,1.1fr) minmax(0,1fr) minmax(0,1fr) 28px",gap:6,alignItems:"center",opacity:row?1:.5}}>
        <div style={{fontSize:12,fontWeight:700,color:"rgb(var(--c-charcoal))",lineHeight:1.3}}>{isId?"Tahap":"Step"} {i+1}<div style={{fontSize:11,fontWeight:500,color:"rgb(var(--c-muted))"}}>{row?(isId?"Tahun ":"Years ")+row.startYear+(row.endYear>row.startYear?"–"+row.endYear:""):(isId?"Melebihi tenor":"Beyond tenor")}</div></div>
        {isLast?<div style={{...tierInputStyle,background:"rgb(var(--c-cream))",fontWeight:600,color:"rgb(var(--c-muted))"}}>{row?(row.endYear-row.startYear+1):0} {isId?"thn (sisa)":"yrs (rest)"}</div>
          :<label style={{display:"flex",alignItems:"center",gap:4}}><input aria-label={(isId?"Lama tahap ":"Step length ")+(i+1)} type="number" inputMode="numeric" min={1} max={30} step={1} value={t.years} onChange={e=>updateTier(i,"years",Math.max(1,Math.round(Number(e.target.value)||1)))} style={tierInputStyle}/><span style={{fontSize:11,color:"rgb(var(--c-muted))"}}>{isId?"thn":"yrs"}</span></label>}
        <label style={{display:"flex",alignItems:"center",gap:4}}><input aria-label={(isId?"Rate tahap ":"Step rate ")+(i+1)} type="number" inputMode="decimal" min={0} max={30} step={0.25} value={t.rate} onChange={e=>updateTier(i,"rate",Math.max(0,Number(e.target.value)||0))} style={tierInputStyle}/><span style={{fontSize:11,color:"rgb(var(--c-muted))"}}>%</span></label>
        {tiers.length>2?<button type="button" aria-label={(isId?"Hapus tahap ":"Remove step ")+(i+1)} onClick={()=>setTiers(tiers.filter((_,j)=>j!==i))} style={{width:28,height:28,borderRadius:8,border:"1px solid rgb(var(--c-border))",background:"rgb(var(--c-surface))",color:"rgb(var(--c-muted))",fontSize:15,lineHeight:1}}>×</button>:<span/>}
      </div>})}
    </div>
    {tiers.length<MAX_KPR_TIERS&&<button type="button" onClick={()=>{const last=tiers[tiers.length-1];setTiers([...tiers.slice(0,-1),{...last,years:2},{years:0,rate:Number(last.rate||0)+1}]);}} style={{marginTop:8,padding:"8px 12px",borderRadius:10,border:"1px dashed rgb(var(--c-border))",background:"transparent",fontSize:12,fontWeight:700,color:"rgb(var(--c-accent-text))"}}>+ {isId?"Tambah tahap":"Add step"}</button>}
    {tiers.length>tierRows.length&&<div style={{fontSize:11,color:"#B45309",marginTop:6}}>{isId?"Total lama tahap melebihi tenor. Tahap yang lewat tenor tidak dihitung.":"Steps exceed the tenor. Steps beyond the tenor are ignored."}</div>}
  </div>;
  const isConvUI=financingType==="conventional";
  const yrsTxtEarly=(t)=>{const a=Math.floor((t.startMonth-1)/12)+1,b=t.endMonth/12;return (isId?"Tahun ":"Years ")+a+(b>a?"–"+b:"");};
  const calcBox=(label,value)=><div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:10,padding:"10px 12px",borderRadius:12,background:"rgb(var(--c-forest-50))",border:"1px solid rgb(var(--c-forest-100))",fontSize:12.5}}><span style={{color:"rgb(var(--c-charcoal))"}}>{label}</span><b style={{color:"rgb(var(--c-accent-text))",whiteSpace:"nowrap",fontVariantNumeric:"tabular-nums"}}>Rp {formatIDR(Math.round(value))}</b></div>;
  const syariahInputs = <>
    <FormStep n={3} title={isId?"Rumahnya":"The home"} desc={isId?"Harga hari ini, kapan dibeli, dan uang muka yang disiapkan.":"Today's price, when you'll buy, and the down payment."}>
    <NumberInput label={isId?"Harga rumah hari ini":"Home price today"} prefix="Rp" value={homePrice} onChange={setHomePrice} step={10000000}/>
    <Slider label={isId?"Jangka waktu untuk membeli rumah":"Time until you buy"} value={yearsToBuy} onChange={setYearsToBuy} min={0} max={30} format={v=>v===0?(isId?"Sekarang":"Now"):`${v} ${isId?"tahun lagi":"years from now"}`}/>
    <NumberInput label={isId?"Kenaikan harga rumah":"Home price increase"} value={annualHomeAppreciation} onChange={setAnnualHomeAppreciation} suffix="%/tahun" step={1}/>
    {calcBox(isId?"Harga rumah yang akan datang":"Future home price",futurePrice)}
    <NumberInput label={isId?"Persentase uang muka":"Down payment percentage"} value={dpPct} onChange={(v)=>setDpPct(Math.min(100,v))} suffix="%" step={1}/>
    {calcBox(isId?"Uang muka yang harus disiapkan":"Down payment to prepare",dpFromPct)}
    </FormStep>
    <FormStep n={4} title={isConvUI?(isId?"Pembiayaan konvensional":"Conventional financing"):(isId?"Pembiayaan syariah":"Sharia financing")} desc={isTiered?(isConvUI?(isId?"Isi lama dan bunga tiap tahap sesuai brosur bank.":"Enter each step's length and rate from the bank's brochure."):(isId?"Isi lama dan margin tiap tahap sesuai brosur bank.":"Enter each step's length and margin from the bank's brochure.")):isConvUI?(isId?"Lihat brosur bank. Biasanya bunga fixed beberapa tahun, lalu floating.":"Check the bank's brochure. Usually fixed for a few years, then floating."):(isId?"Margin murabahah disepakati di awal dan tidak berubah.":"The murabaha margin is agreed upfront and doesn't change.")}>
    {isTiered ? tierEditor : isConvUI ? <>
      <NumberInput label={isId?"Bunga fixed":"Fixed interest rate"} value={fixedRate} onChange={setFixedRate} suffix="%/tahun" step={0.25} help={isId?"Bunga yang terkunci selama periode tertentu di awal KPR (sering disebut bunga promo).":"The rate locked for a set period at the start of the mortgage."}/>
      <Slider label={isId?"Periode fixed":"Fixed-rate period"} value={fixedYears} onChange={setFixedYears} min={0} max={Math.max(1,tenor)} format={v=>v===0?(isId?"Tanpa periode fixed":"No fixed period"):`${v} ${isId?"tahun":"years"}`}/>
      <NumberInput label={isId?"Bunga floating setelah fixed":"Floating rate after fixed"} value={floatingRate} onChange={setFloatingRate} suffix="%/tahun" step={0.25} help={isId?"Bunga setelah masa fixed berakhir. Mengikuti suku bunga pasar dan kebijakan bank, jadi bisa naik atau turun. Isi angka yang konservatif.":"The rate after the fixed period ends; it can go up or down. Use a conservative number."}/>
    </> : <NumberInput label={isId?"Margin bank":"Bank margin"} value={syariahMargin} onChange={setSyariahMargin} suffix="%/tahun" step={0.25} help={isId?"Margin keuntungan bank syariah per tahun dari pokok pembiayaan. Angka di sini ilustrasi, bukan penawaran.":"The sharia bank's yearly margin on the financing principal. Illustrative, not an offer."}/>}
    <Slider label={isId?"Jangka waktu pinjaman":"Financing term"} value={tenor} onChange={setTenor} min={1} max={30} format={v=>`${v} ${isId?"tahun":"years"}`}/>
    {calcBox(isConvUI?(isId?"Total pembayaran ke bank (pokok + bunga)":"Total paid to the bank (principal + interest)"):(isId?"Harga rumah yang ditentukan bank":"Bank's selling price"),totalPaid)}
    {isConvUI&&!isTiered&&fixedMonths>0&&remainingAfterFixed>0 ? <>{calcBox(isId?"Cicilan KPR per bulan masa fixed":"Monthly installment, fixed period",fixedPayment)}{calcBox(isId?"Cicilan KPR per bulan setelah fixed":"Monthly installment after fixed",floatingPayment)}</>
      : isTiered ? tierPlan.map((t,i)=><React.Fragment key={i}>{calcBox((isConvUI?(isId?"Cicilan KPR ":"Installment "):(isId?"Angsuran PPR ":"PPR installment "))+yrsTxtEarly(t).toLowerCase(),t.payment)}</React.Fragment>)
      : calcBox(isConvUI?(isId?"Cicilan KPR per bulan":"Monthly installment"):(isId?"Angsuran PPR per bulan":"Monthly PPR installment"),monthlyPayment)}
    </FormStep>
  </>;
  const existingInputs = <FormStep n={3} title={isId?"KPR yang sedang berjalan":"Your current mortgage"} desc={isId?"Cek di aplikasi bank atau surat tagihan.":"Check your banking app or statement."}>
    <NumberInput label={isId?"Sisa pokok pinjaman / pembiayaan":"Outstanding loan / financing principal"} prefix="Rp" value={outstanding} onChange={setOutstanding} step={10000000}/>
    <Slider label={isId?"Sisa tenor":"Remaining term"} value={remainingYears} onChange={setRemainingYears} min={1} max={30} format={v=>`${v} ${isId?"tahun":"years"}`}/>
    <Slider label={isId?"Suku bunga saat ini":"Current interest rate"} value={currentRate} onChange={setCurrentRate} min={0} max={20} step={.25} format={v=>`${v}%/tahun`}/>
    <NumberInput label={isId?"Cicilan saat ini / bulan (opsional)":"Current monthly payment (optional)"} prefix="Rp" value={currentInstallment} onChange={setCurrentInstallment} step={100000}/>
  </FormStep>;
  // Kartu hasil (gaya daftar). Semua angka dari perhitungan di atas; bunga tetap/mengambang = totalInterest yang dipisah per periode.
  const rpTight=v=>"Rp"+formatIDR(Math.round(v));
  const rateTxt=v=>String(v).replace(".",isId?",":".")+(isId?"%/tahun":"%/year");
  const isConv=financingType==="conventional";
  const tierPays=tierPlan.map(t=>t.payment);
  const hasRange=isTiered?tierPays.length>1&&Math.round(Math.min(...tierPays))!==Math.round(Math.max(...tierPays)):kprMode==="new"&&isConv&&fixedMonths>0&&remainingAfterFixed>0&&Math.round(floatingPayment)!==Math.round(fixedPayment);
  const lowPay=isTiered?Math.min(...tierPays):Math.min(fixedPayment,floatingPayment),highPay=isTiered?Math.max(...tierPays):Math.max(fixedPayment,floatingPayment);
  const yrsTxt=(t)=>{const a=Math.floor((t.startMonth-1)/12)+1,b=t.endMonth/12;return (isId?"Tahun ":"Years ")+a+(b>a?"–"+b:"");};
  const interestPct=safeLoan>0?Math.round(totalInterest/safeLoan*100):0;
  const kprHero=[
    {label:isId?"Ringkasan Cicilan KPR per Bulan":"Monthly KPR Installment Summary",value:hasRange?rpTight(lowPay)+"–"+rpTight(highPay):rpTight(monthlyPayment)},
    ...(kprMode==="new"?[
      {label:isId?"Harga properti":"Property price",value:rpTight(homePrice)},
      {label:isId?"Uang muka":"Down payment",value:rpTight(downPayment)},
    ]:[]),
    {label:kprMode==="existing"?(isId?"Sisa pokok pinjaman":"Outstanding principal"):(isId?"Pokok pinjaman":"Loan principal"),value:rpTight(safeLoan)},
    ...(isTiered?tierPlan.map(t=>({label:(isId?"Cicilan ":"Installment ")+yrsTxt(t).toLowerCase()+" · "+rateTxt(t.rate),value:rpTight(t.payment)+(isId?"/bln":"/mo")})):[]),
    ...(kprMode==="new"&&isConv&&fixedMonths>0?[{label:(isId?"Bunga tetap":"Fixed interest")+" · "+fixedMonths+(isId?" bulan":" months")+" · "+rateTxt(fixedRate),value:rpTight(fixedPeriodInterest)}]:[]),
    ...(kprMode==="new"&&isConv&&remainingAfterFixed>0?[{label:(isId?"Bunga mengambang":"Floating interest")+" · "+remainingAfterFixed+(isId?" bulan":" months")+" · "+rateTxt(floatingRate),value:rpTight(totalInterest-fixedPeriodInterest)}]:[]),
    {label:(kprMode==="existing"||isConv?(isId?"Total bunga":"Total interest"):(isId?"Total margin":"Total margin"))+" · "+interestPct+(isId?"% dari pinjaman":"% of loan"),value:rpTight(totalInterest),strong:true},
    {label:kprMode==="existing"||isConv?(isId?"Total angsuran pokok dan bunga":"Total principal and interest"):(isId?"Total angsuran pokok dan margin":"Total principal and margin"),value:rpTight(totalPaid)},
  ];
  // Ringkasan hasil: satu tabel (web & PDF). Input + hasil, lalu kelompok Asumsi.
  const pctY=v=>String(v).replace(".",",")+"%/tahun";
  const rpS=v=>"Rp "+formatIDR(Math.round(v));
  const payTxt=hasRange?rpS(lowPay)+" – "+rpS(highPay):rpS(monthlyPayment);
  const kprSummary=[
    ...(kprMode==="new"?[
      {label:"Harga properti",value:rpS(homePrice)},
      {label:"Uang muka (DP)",value:rpS(downPayment)},
      {label:"Total pinjaman / pembiayaan",value:rpS(safeLoan)},
      {label:"Jenis pembiayaan",value:(isConv?"KPR Konvensional":"KPR Syariah")+(isTiered?(isConv?" · fix berjenjang":" · margin berjenjang"):"")},
      {label:"Tenor",value:effectiveTenor+" tahun"},
      ...(isTiered?tierPlan.map(t=>({label:(isConv?"Bunga ":"Margin ")+yrsTxt(t).toLowerCase(),value:pctY(t.rate)})):isConv?[
        ...(fixedMonths>0?[{label:"Bunga fixed",value:pctY(fixedRate)},{label:"Periode fixed",value:fixedYears+" tahun"}]:[]),
        {label:fixedMonths>0?"Bunga floating setelah fixed":"Bunga floating",value:pctY(floatingRate)},
      ]:[{label:"Margin murabahah",value:pctY(syariahMargin)}]),
    ]:[
      {label:"Sisa pokok pinjaman",value:rpS(safeLoan)},
      {label:"Sisa tenor",value:effectiveTenor+" tahun"},
      {label:"Suku bunga saat ini",value:pctY(currentRate)},
    ]),
    ...(isTiered?tierPlan.map(t=>({label:"Cicilan per bulan "+yrsTxt(t).toLowerCase(),value:rpS(t.payment)})):
      kprMode==="new"&&isConv&&fixedMonths>0&&remainingAfterFixed>0?[
        {label:"Cicilan per bulan masa fixed",value:rpS(fixedPayment),strong:true},
        {label:"Cicilan per bulan setelah fixed",value:rpS(floatingPayment),strong:true},
      ]:[{label:"Cicilan per bulan",value:rpS(monthlyPayment),strong:true}]),
    {label:kprMode==="existing"||isConv?"Total bunga":"Total margin",value:rpS(totalInterest)},
    {label:kprMode==="existing"||isConv?"Total angsuran pokok dan bunga":"Total angsuran pokok dan margin",value:rpS(totalPaid)},
    {label:"Biaya sewa rumah per bulan (Plan 2)",value:rpS(rentalPrice)},
    {label:"Kenaikan sewa per tahun",value:pctY(annualRentIncrease)},
    ...(incomeRatio!==null?[{label:"Penghasilan bersih per bulan",value:rpS(monthlyIncome)},{label:"Cicilan terberat dibanding penghasilan",value:pct1(incomeRatio)+"% · "+affordLabel}]:[]),
  ];
  const kprAssumptions=[
    {label:"Imbal hasil investasi per tahun",value:pctY(investmentReturn)},
    {label:"Kenaikan harga rumah per tahun",value:pctY(annualHomeAppreciation)},
  ];
  const syariahSummary=[
    {kind:"group",label:"Rumah"},
    {label:"Harga rumah hari ini",value:rpS(homePrice)},
    {label:"Jangka waktu untuk membeli rumah",value:Number(yearsToBuy||0)===0?"Sekarang":yearsToBuy+" tahun"},
    {label:"Kenaikan harga rumah",value:pctY(annualHomeAppreciation)},
    {label:"Harga rumah yang akan datang",value:rpS(futurePrice),strong:true},
    {label:"Persentase uang muka",value:String(dpPct).replace(".",",")+"%"},
    {label:"Uang muka yang harus disiapkan",value:rpS(dpFromPct),strong:true},
    ...(isConvUI?[
      {kind:"group",label:"Pembiayaan konvensional"},
      {label:"Pokok pinjaman (harga − DP)",value:rpS(safeLoan)},
      ...(isTiered?tierPlan.map(t=>({label:"Bunga "+yrsTxt(t).toLowerCase(),value:pctY(t.rate)})):[
        ...(fixedMonths>0?[{label:"Bunga fixed",value:pctY(fixedRate)},{label:"Periode fixed",value:fixedYears+" tahun"}]:[]),
        {label:fixedMonths>0?"Bunga floating setelah fixed":"Bunga floating",value:pctY(floatingRate)},
      ]),
      {label:"Jangka waktu pinjaman",value:effectiveTenor+" tahun"},
      {label:"Total bunga",value:rpS(totalInterest)},
      {label:"Total pembayaran ke bank (pokok + bunga)",value:rpS(totalPaid),strong:true},
      ...(isTiered?tierPlan.map(t=>({label:"Cicilan KPR per bulan "+yrsTxt(t).toLowerCase(),value:rpS(t.payment),strong:true})):fixedMonths>0&&remainingAfterFixed>0?[
        {label:"Cicilan KPR per bulan masa fixed",value:rpS(fixedPayment),strong:true},
        {label:"Cicilan KPR per bulan setelah fixed",value:rpS(floatingPayment),strong:true},
      ]:[{label:"Cicilan KPR per bulan",value:rpS(monthlyPayment),strong:true}]),
    ]:[
      {kind:"group",label:"Pembiayaan syariah"},
      {label:"Pokok pembiayaan (harga − DP)",value:rpS(safeLoan)},
      ...(isTiered?tierPlan.map(t=>({label:"Margin bank "+yrsTxt(t).toLowerCase(),value:pctY(t.rate)})):[{label:"Margin bank",value:pctY(syariahMargin)}]),
      {label:"Jangka waktu pinjaman",value:effectiveTenor+" tahun"},
      {label:"Total margin",value:rpS(totalInterest)},
      {label:"Harga rumah yang ditentukan bank",value:rpS(totalPaid),strong:true},
      ...(isTiered?tierPlan.map(t=>({label:"Angsuran PPR per bulan "+yrsTxt(t).toLowerCase(),value:rpS(t.payment),strong:true})):[{label:"Angsuran PPR per bulan",value:rpS(monthlyPayment),strong:true}]),
    ]),
    ...(incomeRatio!==null?[{label:"Penghasilan bersih per bulan",value:rpS(monthlyIncome)},{label:(isConvUI?"Cicilan":"Angsuran")+" terberat dibanding penghasilan",value:pct1(incomeRatio)+"% · "+affordLabel}]:[]),
    {kind:"group",label:"Asumsi pembanding sewa"},
    {label:"Biaya sewa rumah per bulan",value:rpS(rentalPrice)},
    {label:"Kenaikan sewa per tahun",value:pctY(annualRentIncrease)},
    {label:"Investasi yang diharapkan per tahun",value:pctY(investmentReturn)},
  ];
  const kprSummaryTable={rows:isNewUI?syariahSummary:[...kprSummary,{kind:"group",label:"Asumsi"},...kprAssumptions]};
  const kprDetail={head:["Tahun","Sisa pinjaman",isSyar?"Bayar PPR":"Bayar KPR","Bayar sewa","Nilai Rumah*","Hasil Investasi**"],weights:[8,18,18,18,19,19],
    rows:yearlyComparison.map((r)=>{const row=fullSchedule[r.month-1];const bal=Math.max(0,row?.principalBalance??row?.balance??0);const equity=Math.max(0,Number(purchasePrice||0)*Math.pow(1+Math.max(-99,Number(annualHomeAppreciation||0))/100,r.month/12)-bal);const buyerWealth=equity+r.buyerInvestment;const kprAhead=buyerWealth>=r.investmentBalance;
      const yl=r.month%12===0?String(r.month/12):"Bln "+r.month;return {label:yl,cells:[yl,rpS(bal),rpS(r.kprCumulative),rpS(r.rentalCumulative),rpS(buyerWealth),rpS(r.investmentBalance)],win:[kprAhead?4:5]};}),
    note:(isNewUI?"Tahun 1 = tahun pertama setelah rumah dibeli"+(Number(yearsToBuy||0)>0?" ("+yearsToBuy+" tahun lagi)":"")+".\n"+(isSyar?"Bayar PPR":"Bayar KPR")+" / Bayar Sewa: total yang sudah dibayarkan sampai akhir tahun tersebut.\n":"Bayar KPR / Bayar Sewa: total yang sudah dibayarkan sampai akhir tahun tersebut.\n")+"Nilai Rumah*: bagian rumah yang sudah jadi milikmu, yaitu nilai rumah dikurangi sisa pokok pinjaman. Untuk KPR syariah, margin yang belum dibayar tidak ikut dikurangkan.\nHasil Investasi**: perkembangan dana jika kamu memilih menyewa, lalu menginvestasikan uang yang tidak dipakai untuk KPR.\nAngka hijau menandakan pilihan yang lebih menguntungkan di tahun tersebut.\nDisclaimer: Hasil ini adalah simulasi untuk edukasi, bukan penawaran pembiayaan. Biaya provisi, administrasi, asuransi, pajak, notaris, perawatan, dan biaya lainnya belum diperhitungkan."};
  const kprReport=griReport("rumah",kprSummaryTable,kprDetail);
  // Saran langkah berikutnya, dari angka yang sudah dihitung di atas.
  const n3 = kprMode==="new" ? 5 : 4;
  const kprNext = [
    incomeRatio===null ? (isId?"Isi penghasilan bersih di langkah \u201cCek kemampuan bayar\u201d untuk melihat apakah cicilan ini aman.":"Enter your net income under \u201cAffordability check\u201d to see whether this installment is safe.")
      : affordKind==="ok" ? (isId?<>Cicilan terberat {pct1(incomeRatio)}% dari penghasilan, masih di bawah 30%.</>:<>The highest installment is {pct1(incomeRatio)}% of income, below 30%.</>)
      : (isId?<>Cicilan terberat <b>{pct1(incomeRatio)}%</b> dari penghasilan. Coba DP lebih besar atau tenor lebih panjang agar di bawah 30%.</>:<>The highest installment is <b>{pct1(incomeRatio)}%</b> of income. Try a bigger down payment or a longer tenor to get under 30%.</>),
    kprMode==="new"&&financingType==="conventional"&&fixedMonths>0&&remainingAfterFixed>0&&floatingPayment>fixedPayment ? (isId?<>Setelah masa fixed {fixedYears} tahun, cicilan bisa naik jadi <b>Rp {formatIDR(Math.round(floatingPayment))}/bulan</b> (+Rp {formatIDR(Math.round(floatingPayment-fixedPayment))}). Siapkan ruang di anggaran dari sekarang.</>:<>After the {fixedYears}-year fixed period, the installment may rise to <b>Rp {formatIDR(Math.round(floatingPayment))}/month</b> (+Rp {formatIDR(Math.round(floatingPayment-fixedPayment))}). Make room in your budget now.</>) : null,
    isTiered&&hasRange ? (isId?<>Cicilan berubah tiap tahap, antara <b>Rp {formatIDR(Math.round(lowPay))}</b> dan <b>Rp {formatIDR(Math.round(highPay))}/bulan</b>. Pastikan cicilan tertinggi masih muat di anggaran.</>:<>The installment changes each step, between <b>Rp {formatIDR(Math.round(lowPay))}</b> and <b>Rp {formatIDR(Math.round(highPay))}/month</b>. Make sure the highest installment still fits your budget.</>) : null,
    kprMode==="new" ? (isId?"Siapkan dana di luar DP untuk provisi, administrasi, asuransi, pajak, dan notaris, yang belum dihitung di sini.":"Set aside money beyond the down payment for provision, admin, insurance, tax, and notary costs, which aren't included here.")
      : (isId?"Kalau bunga floating terasa berat, tanyakan ke bank soal biaya pelunasan dipercepat atau opsi pindah bank (take over).":"If the floating rate feels heavy, ask your bank about early repayment fees or refinancing with another bank."),
  ];
  return <CalcLayout nextSteps={kprNext} inputs={< >
    <DataDiriStep n={1} idPrefix="kpr" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
    <FormStep n={2} title={isId?"Situasi KPR-mu":"Your mortgage situation"} desc={isId?"Pilih yang paling sesuai.":"Pick the one that fits."}>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:8}}>
      <button type="button" aria-pressed={kprMode==="new"} onClick={()=>setKprMode("new")} style={{padding:"11px 10px",borderRadius:10,border:kprMode==="new"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:kprMode==="new"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Baru":"New Mortgage"}</button>
      <button type="button" aria-pressed={kprMode==="existing"} onClick={()=>setKprMode("existing")} style={{padding:"11px 10px",borderRadius:10,border:kprMode==="existing"?"2px solid rgb(var(--c-accent-text))":"1px solid rgb(var(--c-border))",background:kprMode==="existing"?"rgb(var(--c-forest-50))":"rgb(var(--c-surface))",fontSize:12,fontWeight:700}}>{isId?"KPR Berjalan":"Existing Mortgage"}</button>
    </div>
    {kprMode==="new" && finTypeToggle}
    </FormStep>
    {kprMode==="existing" ? existingInputs : syariahInputs}
    <FormStep n={n3} title={isId?"Bandingkan dengan sewa (Plan 2)":"Compare with renting (Plan 2)"} desc={isId?"Plan 1 = KPR. Plan 2 = sewa rumah, lalu DP dan selisih cicilan diinvestasikan.":"Plan 1 = mortgage. Plan 2 = rent, and invest the down payment and the payment difference."}><NumberInput label={isId?"Biaya sewa rumah per bulan":"Monthly rent"} prefix="Rp" value={rentalPrice} onChange={setRentalPrice} step={500000}/><NumberInput label={isId?"Kenaikan sewa per tahun":"Annual rent increase"} value={annualRentIncrease} onChange={setAnnualRentIncrease} suffix="%/tahun" step={1} hint={isId?"Asumsi kenaikan sewa setiap tahun.":"Assumed annual rent increase."}/><NumberInput label={isNewUI?(isId?"Investasi yang diharapkan per tahun":"Expected investment return per year"):(isId?"Imbal hasil investasi per tahun":"Annual investment return")} value={investmentReturn} onChange={setInvestmentReturn} suffix="%/tahun" step={1} hint={isId?"Asumsi imbal hasil investasi; tidak dijamin. DP dan selisih cicilan KPR dengan sewa diinvestasikan.":"Assumed investment return; not guaranteed. The down payment and positive difference between mortgage payments and rent are invested."}/>{!isNewUI&&<NumberInput label={isId?"Kenaikan harga rumah per tahun":"Annual home price appreciation"} value={annualHomeAppreciation} onChange={setAnnualHomeAppreciation} suffix="%/tahun" step={1} hint={isId?"Asumsi kenaikan nilai rumah; default 0% agar tidak mengasumsikan harga pasti naik.":"Assumed home value appreciation; defaults to 0% without assuming prices will rise."}/>}
    </FormStep>
    <FormStep n={n3+1} title={isId?"Cek kemampuan bayar":"Affordability check"} help={isId?"DSR (debt service ratio): porsi penghasilan untuk membayar cicilan. Di sini dihitung dari cicilan terberat dibagi penghasilan bersih; di bawah 30% ditandai aman.":"DSR (debt service ratio): the share of income going to installments. Here it's the highest installment divided by net income; under 30% is marked safe."}>
    <NumberInput label={isId?"Penghasilan bersih per bulan":"Net monthly income"} prefix="Rp" value={monthlyIncome} onChange={setMonthlyIncome} step={500000} hint={isId?"Opsional. Bank umumnya membatasi cicilan maksimal 30–40% penghasilan. Isi untuk melihat apakah cicilan ini aman.":"Optional. Banks usually cap installments at 30–40% of income. Fill in to see whether this installment is safe."}/>
    {incomeRatio!==null&&<div style={{padding:12,borderRadius:12,border:"1px solid rgb(var(--c-border))",background:"rgb(var(--c-surface))",fontSize:12.5,lineHeight:1.55,color:"rgb(var(--c-charcoal))"}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,fontWeight:700}}><span>{isId?"Cicilan terberat":"Highest installment"} Rp {formatIDR(Math.round(peakPayment))}</span><span style={{color:affordColor}}>{pct1(incomeRatio)}% · {affordLabel}</span></div>
      <div style={{height:8,borderRadius:99,background:"rgb(var(--c-border))",position:"relative",marginTop:8}}><div style={{height:"100%",width:Math.min(100,incomeRatio)+"%",background:affordColor,borderRadius:99}}/><div aria-hidden="true" style={{position:"absolute",left:"30%",top:-3,height:14,borderLeft:"2px solid rgb(var(--c-charcoal))"}}/></div>
      <div style={{marginTop:6,color:"rgb(var(--c-muted))"}}>{affordKind==="ok"?(isId?"Masih di bawah batas aman 30% penghasilan.":"Still below the 30% safe limit."):(isId?"Di atas 30% penghasilan. Coba DP lebih besar atau tenor lebih panjang.":"Above 30% of income. Try a larger down payment or a longer tenor.")}</div>
    </div>}
    </FormStep>
  </>} results={<>
    <GriReportTables summary={kprSummaryTable} detail={kprDetail} />
  </>} onSave={()=>onSaveResult({id:"rumah",title:"KPR",value:`Rp ${formatIDR(Math.round(safeLoan))} · Rp ${formatIDR(Math.round(monthlyPayment))}/bln`,plan:{type:"home",targetAmount:kprMode==="existing"?safeLoan:homePrice,obligationAmount:safeLoan,monthlyAmount:monthlyPayment,timeframe:effectiveTenor,preparedAssets:kprMode==="new"?effDP:0,financingType,kprMode,homePrice,downPayment:kprMode==="new"?Math.round(effDP):downPayment,loanAmount,outstanding,remainingYears,currentRate,currentInstallment,fixedRate,fixedYears,floatingRate,tenor,syariahMargin,rentalPrice,annualRentIncrease,investmentReturn,annualHomeAppreciation,rateScheme,tiers,yearsToBuy,dpPct}})} onNavigate={onNavigate} reportOverride={kprReport} primaryResults={[{label:isSyar?"ANGSURAN PPR PER BULAN":"CICILAN PER BULAN",value:payTxt,sub:(hasRange?"Berubah sesuai periode bunga · ":"")+"Tenor "+effectiveTenor+" tahun"},{label:kprMode==="existing"?"SISA POKOK PINJAMAN":"TOTAL PINJAMAN",value:rpTight(safeLoan),sub:(kprMode==="existing"||isConv?"Total bunga ":"Total margin ")+rpTight(totalInterest)}]}
      calcId="rumah" relatedId="kpr"/>;
}

// ============================================================
// 3. INVESTMENT PLANNER
// ============================================================
// Illustrative potential returns only; adjust these assumptions to your product research.
const DEFAULT_INSTRUMENTS = [
  { id: "money-market", nameKey: "moneyMarket", name: "", returnPct: 4.5, weight: 20 },
  { id: "sukuk", nameKey: "fixedIncome", name: "", returnPct: 6.5, weight: 25 },
  { id: "equity", nameKey: "equity", name: "", returnPct: 10, weight: 35 },
  { id: "gold", nameKey: "gold", name: "", returnPct: 6, weight: 15 },
  { id: "other", nameKey: "other", name: "", returnPct: 7, weight: 5 },
];

function InvestCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";
  const [starting, setStarting] = useSaved("invest:starting", 120000000);
  const [monthly, setMonthly] = useSaved("invest:monthly", 2000000);
  const [years, setYears] = useSaved("invest:years", 10);
  const [instruments, setInstruments] = useSaved("invest:instruments", () => DEFAULT_INSTRUMENTS.map((item) => ({ ...item })));
  const [returnHelpOpen, setReturnHelpOpen] = React.useState(false);
  const [allocationHelpOpen, setAllocationHelpOpen] = React.useState(false);
  const [nextId, setNextId] = useSaved("invest:nextId", 1);
  const [personName, setPersonName] = useSaved("invest:personName", "");
  const [personAge, setPersonAge] = useSaved("invest:personAge", "");

  const instrumentNames = {
    moneyMarket: isId ? "Pasar Uang" : "Money Market",
    fixedIncome: isId ? "Obligasi / pendapatan tetap" : "Bonds / fixed income",
    equity: isId ? "Saham / reksa dana saham" : "Stocks / equity funds",
    gold: isId ? "Emas" : "Gold",
    other: isId ? "Lainnya (properti, dll.)" : "Others (property, etc.)",
    new: isId ? "Instrumen baru" : "New instrument",
  };
  const nameFor = (item) => item.name !== "" ? item.name : (instrumentNames[item.nameKey] || instrumentNames.new);
  const totalWeight = instruments.reduce((sum, item) => sum + (Number(item.weight) || 0), 0);
  const weightedReturn = totalWeight > 0
    ? instruments.reduce((sum, item) => sum + (Number(item.returnPct) || 0) * (Number(item.weight) || 0), 0) / totalWeight
    : 0;
  const safeStarting = Math.max(0, Number(starting) || 0);
  const safeMonthly = Math.max(0, Number(monthly) || 0);
  const safeYears = Math.max(1, Math.min(30, Number(years) || 1));
  const annualRate = Math.max(0, Number(weightedReturn) || 0) / 100;
  const monthlyRate = Math.pow(1 + annualRate, 1 / 12) - 1;
  const months = safeYears * 12;
  const fvContributions = (periods) => monthlyRate === 0
    ? safeMonthly * periods
    : safeMonthly * ((Math.pow(1 + monthlyRate, periods) - 1) / monthlyRate);
  const finalValue = Math.max(0, safeStarting * Math.pow(1 + annualRate, safeYears) + fvContributions(months));
  const totalContributed = safeStarting + safeMonthly * months;
  const investmentReturn = finalValue - totalContributed;
  const series = Array.from({ length: safeYears + 1 }, (_, year) => ({
    year,
    value: Math.max(0, safeStarting * Math.pow(1 + annualRate, year) + fvContributions(year * 12)),
    contributed: safeStarting + safeMonthly * 12 * year,
  }));
  const chartMax = Math.max(1, ...series.map((point) => Math.max(point.value, point.contributed)));
  const chartX = (year) => 12 + (year / safeYears) * 316;
  const chartY = (value) => 104 - (Math.max(0, value) / chartMax) * 88;
  const valuePoints = series.map((point) => chartX(point.year) + "," + chartY(point.value)).join(" ");
  const contributedPoints = series.map((point) => chartX(point.year) + "," + chartY(point.contributed)).join(" ");
  const formatPercent = (value, digits = 2) => {
    const formatted = (Number.isFinite(value) ? value : 0).toFixed(digits);
    return formatted.replace(".", isId ? "," : ".") + "%";
  };
  const updateInstrument = (id, field, value) => {
    setInstruments((current) => current.map((item) => item.id === id ? { ...item, [field]: value } : item));
  };
  const addInstrument = () => {
    if (instruments.length >= 10) return;
    setInstruments((current) => [...current, { id: "custom-" + nextId, nameKey: "new", name: "", returnPct: 5, weight: 0 }]);
    setNextId((id) => id + 1);
  };
  const normalizeWeights = () => {
    if (totalWeight <= 0) return;
    const exact = instruments.map((item) => (Number(item.weight) || 0) * 100 / totalWeight);
    const rounded = exact.map((weight) => Math.round(weight));
    const largestIndex = instruments.reduce((largest, item, index) =>
      (Number(item.weight) || 0) > (Number(instruments[largest].weight) || 0) ? index : largest, 0);
    rounded[largestIndex] += 100 - rounded.reduce((sum, weight) => sum + weight, 0);
    setInstruments((current) => current.map((item, index) => ({ ...item, weight: Math.max(0, rounded[index]) })));
  };

  const rp = (v) => "Rp " + formatIDR(Math.round(v || 0));
  const iSummary = { rows: [
    { label: "Dana investasi saat ini", value: rp(safeStarting) },
    { label: "Setoran per bulan", value: rp(safeMonthly) },
    { label: "Jangka waktu", value: `${safeYears} tahun` },
    { label: "Total modal disetor", value: rp(totalContributed) },
    { label: "Potensi hasil investasi", value: rp(investmentReturn) },
    { label: `Estimasi nilai investasi (${safeYears} tahun)`, value: rp(finalValue), strong: true },
    { kind: "group", label: "Asumsi" },
    { label: "Imbal hasil rata-rata tertimbang", value: `${formatPercent(weightedReturn)}/tahun` },
    ...instruments.filter((it) => Number(it.weight) > 0).map((it) => ({ label: `Alokasi ${nameFor(it)}`, value: `${it.weight}% · return ${String(it.returnPct).replace(".", ",")}%` })),
  ] };
  const iAge = Number(personAge) || 0;
  const iDetail = { head: ["Tahun", "Modal disetor", "Hasil investasi", "Nilai investasi"], weights: [22, 26, 26, 26],
    rows: series.filter((pt) => pt.year > 0).map((pt) => ({ label: `Tahun ke-${pt.year}`, cells: [`Tahun ke-${pt.year}${iAge ? `\nusia ${iAge + pt.year}` : ""}`, rp(pt.contributed), rp(pt.value - pt.contributed), rp(pt.value)] })),
    note: "Nilai di akhir tahun. Potensi return adalah asumsi ilustratif, bukan jaminan. Simulasi edukatif, bukan rekomendasi produk investasi." };
  const fieldStyle = {
    width: "100%", minWidth: 0, boxSizing: "border-box", border: "1px solid rgb(var(--c-border))",
    borderRadius: 8, background: "rgb(var(--c-cream))", color: "rgb(var(--c-charcoal))",
    padding: "6px 7px", fontSize: 12, lineHeight: 1.35,
  };
  const smallLabelStyle = { fontSize: 11, lineHeight: 1.25, color: "rgb(var(--c-muted))", minWidth: 0, overflowWrap: "anywhere" };
  const helpButtonStyle = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", width: 18, height: 18,
    flex: "0 0 18px", borderRadius: 999, border: "1px solid rgb(var(--c-border))",
    background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))",
    fontSize: 11, fontWeight: 800, cursor: "pointer", padding: 0,
  };
  const rowStyle = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid rgb(var(--c-border))", minWidth: 0 };

  return (
    <CalcLayout
      inputs={
        <>
          <DataDiriStep n={1} idPrefix="invest" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
          <FormStep n={2} title={isId ? "Modal & setoran" : "Capital & contributions"} desc={isId ? "Uang yang sudah diinvestasikan dan rencana setoran rutin." : "What you've invested so far and your regular deposit plan."}>
          <NumberInput label={isId ? "Total investasi saat ini" : "Current investment"} prefix="Rp" value={starting} onChange={setStarting} step={5000000} />
          <NumberInput label={isId ? "Setoran bulanan" : "Monthly contribution"} prefix="Rp" value={monthly} onChange={setMonthly} step={250000} />
          <Slider label={isId ? "Jangka waktu" : "Time horizon"} value={safeYears} onChange={setYears} min={1} max={30} step={1} format={(v) => isId ? v + " tahun" : v + " years"} />
          </FormStep>
          <FormStep n={3} title={isId ? "Alokasi aset" : "Asset allocation"} desc={isId ? "Return dihitung dari bobot tiap instrumen." : "The return is calculated from each instrument's weight."}>
          <div style={{ display: "grid", gap: 6 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Return (rata-rata tertimbang)" : "Return (weighted average)"}</span>
              <button type="button" aria-expanded={returnHelpOpen} onClick={() => setReturnHelpOpen((open) => !open)} style={helpButtonStyle} aria-label={isId ? "Penjelasan return" : "Return explanation"}>!</button>
            </div>
            {returnHelpOpen && <div style={{ padding: "9px 10px", border: "1px solid rgb(var(--c-border))", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.5 }}>{isId ? "Rata-rata tertimbang dari tabel potensi return dan bobot di bawah. Ubah bobot, return ikut berubah." : "Weighted average of the potential returns and weights in the table below. Change the weights and the return will update."}</div>}
            <div aria-readonly="true" style={{ display: "flex", alignItems: "center", gap: 10, border: "1px solid rgb(var(--c-border))", borderRadius: 10, padding: "10px 12px", background: "rgb(var(--c-cream))" }}>
              <div style={{ height: 6, flex: 1, minWidth: 0, borderRadius: 99, background: "rgb(var(--c-border))", overflow: "hidden" }}><div style={{ width: Math.max(0, Math.min(100, weightedReturn / 30 * 100)) + "%", height: "100%", borderRadius: 99, background: "rgb(var(--c-accent-text))" }} /></div>
              <strong style={{ whiteSpace: "nowrap", fontSize: 13, color: "rgb(var(--c-charcoal))" }}>{formatPercent(weightedReturn)}/{isId ? "tahun" : "year"}</strong>
            </div>
          </div>
          <Card style={{ marginTop: 10, padding: 14, minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
              <h4 style={{ margin: 0, fontSize: 14, color: "rgb(var(--c-charcoal))" }}>{isId ? "Alokasi aset" : "Asset allocation"}</h4>
              <button type="button" aria-expanded={allocationHelpOpen} onClick={() => setAllocationHelpOpen((open) => !open)} style={helpButtonStyle} aria-label={isId ? "Penjelasan alokasi aset" : "Asset allocation explanation"}>!</button>
            </div>
            {allocationHelpOpen && <div style={{ marginBottom: 10, padding: "9px 10px", border: "1px solid rgb(var(--c-border))", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 12, lineHeight: 1.5 }}>{isId ? "Ubah nama instrumen, potensi return, dan bobot sesuai rencanamu. Total bobot harus 100%. Return rata-rata dihitung otomatis dari bobot dan ikut mengubah proyeksi di atas." : "Edit instrument names, potential returns, and weights to fit your plan. Total weight must be 100%. The weighted average return is calculated automatically and updates the projection above."}</div>}
            <div style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,.9fr) minmax(0,.8fr) 28px", gap: 6, alignItems: "center", minWidth: 0, marginBottom: 4 }}>
              <span style={smallLabelStyle}>{isId ? "Instrumen" : "Instrument"}</span>
              <span style={smallLabelStyle}>{isId ? "Potensi return" : "Potential return"}</span>
              <span style={{ ...smallLabelStyle, textAlign: "right" }}>{isId ? "Bobot" : "Weight"}</span><span />
            </div>
            <div style={{ display: "grid", gap: 3, minWidth: 0 }}>
              {instruments.map((item) => (
                <div key={item.id} style={{ display: "grid", gridTemplateColumns: "minmax(0,1.5fr) minmax(0,.9fr) minmax(0,.8fr) 28px", gap: 6, alignItems: "center", minWidth: 0 }}>
                  <input aria-label={isId ? "Nama instrumen" : "Instrument name"} value={nameFor(item)} onChange={(event) => updateInstrument(item.id, "name", event.target.value)} style={{ ...fieldStyle, textAlign: "left" }} />
                  <div style={{ position: "relative", minWidth: 0 }}>
                    <input aria-label={isId ? "Potensi return (%)" : "Potential return (%)"} type="number" min={0} max={30} step={0.5} value={item.returnPct} onChange={(event) => updateInstrument(item.id, "returnPct", event.target.value === "" ? 0 : Math.max(0, Math.min(30, Number(event.target.value) || 0)))} style={{ ...fieldStyle, paddingRight: 21, textAlign: "right" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11, color: "rgb(var(--c-muted))" }}>%</span>
                  </div>
                  <div style={{ position: "relative", minWidth: 0 }}>
                    <input aria-label={isId ? "Bobot (%)" : "Weight (%)"} type="number" min={0} max={100} step={5} value={item.weight} onChange={(event) => updateInstrument(item.id, "weight", event.target.value === "" ? 0 : Math.max(0, Math.min(100, Number(event.target.value) || 0)))} style={{ ...fieldStyle, paddingRight: 21, textAlign: "right" }} />
                    <span aria-hidden="true" style={{ position: "absolute", right: 6, top: "50%", transform: "translateY(-50%)", pointerEvents: "none", fontSize: 11, color: "rgb(var(--c-muted))" }}>%</span>
                  </div>
                  <button type="button" aria-label={isId ? "Hapus instrumen" : "Remove instrument"} title={isId ? "Hapus instrumen" : "Remove instrument"} disabled={instruments.length <= 1} onClick={() => setInstruments((current) => current.length > 1 ? current.filter((entry) => entry.id !== item.id) : current)} style={{ width: 28, height: 30, border: "1px solid rgb(var(--c-border))", borderRadius: 8, background: "rgb(var(--c-cream))", color: "rgb(var(--c-charcoal))", cursor: instruments.length <= 1 ? "not-allowed" : "pointer", opacity: instruments.length <= 1 ? 0.4 : 1, fontSize: 13, padding: 0 }}>✕</button>
                </div>
              ))}
            </div>
            <button type="button" disabled={instruments.length >= 10} onClick={addInstrument} style={{ width: "100%", marginTop: 9, border: "1px dashed rgb(var(--c-accent))", borderRadius: 10, background: "transparent", color: "rgb(var(--c-accent-text))", padding: "9px 10px", fontSize: 12, fontWeight: 700, cursor: instruments.length >= 10 ? "not-allowed" : "pointer", opacity: instruments.length >= 10 ? 0.45 : 1 }}>{isId ? "+ Tambah instrumen" : "+ Add instrument"}</button>
            <div style={{ ...rowStyle, flexWrap: "wrap", alignItems: "flex-start", marginTop: 4 }}>
              <span style={{ fontSize: 12, color: "rgb(var(--c-forest-800))" }}>{isId ? "Total bobot" : "Total weight"}</span>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "flex-end", gap: 6, minWidth: 0 }}>
                {totalWeight === 100
                  ? <span style={{ display: "inline-flex", borderRadius: 999, padding: "4px 8px", background: "rgb(var(--c-forest-50))", color: "rgb(var(--c-forest-800))", fontSize: 10.5, fontWeight: 700 }}>{isId ? "Sesuai 100%" : "Matches 100%"}</span>
                  : <><span style={{ display: "inline-flex", borderRadius: 8, padding: "4px 7px", background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-charcoal))", fontSize: 10.5, fontWeight: 700 }}>{isId ? "Total bobot " + totalWeight + "% — harus 100%" : "Total weight " + totalWeight + "% — must be 100%"}</span>{totalWeight > 0 && <button type="button" onClick={normalizeWeights} style={{ border: "1px solid rgb(var(--c-border))", borderRadius: 8, padding: "5px 7px", background: "rgb(var(--c-surface))", color: "rgb(var(--c-forest-800))", fontSize: 10.5, fontWeight: 700, cursor: "pointer" }}>{isId ? "Samakan ke 100%" : "Normalize to 100%"}</button>}</>}
              </div>
            </div>
            <div style={{ ...rowStyle, borderBottom: 0, paddingBottom: 0 }}>
              <span style={{ fontSize: 12, color: "rgb(var(--c-forest-800))" }}>{isId ? "Rata-rata tertimbang (return)" : "Weighted average (return)"}</span>
              <strong style={{ fontSize: 12, color: "rgb(var(--c-accent-text))", whiteSpace: "nowrap" }}>{formatPercent(weightedReturn)}/{isId ? "tahun" : "year"}</strong>
            </div>
          </Card>
          </FormStep>
        </>
      }
      results={<GriReportTables summary={iSummary} detail={iDetail} />}
      reportOverride={griReport("invest", iSummary, iDetail)}
      onSave={() => onSaveResult({
        id: "invest",
        title: isId ? "Investasi" : "Investment",
        value: formatIDR(Math.round(finalValue)),
        plan: { type: "investment", targetAmount: finalValue, monthlyAmount: safeMonthly, timeframe: safeYears, preparedAssets: safeStarting },
      })}
      onNavigate={onNavigate}
      nextSteps={[
        totalWeight !== 100 ? (isId ? `Total bobot alokasi masih ${formatPercent(totalWeight, 0)}. Rapikan ke 100% supaya return rata-ratanya tepat.` : `Allocation weights add up to ${formatPercent(totalWeight, 0)}. Bring them to 100% so the average return is right.`) : null,
        safeMonthly > 0 ? (isId ? <>Atur setoran otomatis <b>Rp {formatIDR(Math.round(safeMonthly))}/bulan</b> di tanggal gajian supaya konsisten.</> : <>Set up an automatic <b>Rp {formatIDR(Math.round(safeMonthly))}/month</b> deposit on payday to stay consistent.</>) : (isId ? "Coba isi setoran bulanan untuk melihat efek menabung rutin." : "Try a monthly contribution to see the effect of regular saving."),
        isId ? <>Dari estimasi Rp {formatIDR(Math.round(finalValue))}, <b>Rp {formatIDR(Math.round(totalContributed))}</b> adalah setoranmu sendiri; sisanya potensi hasil investasi yang tidak dijamin.</> : <>Of the estimated Rp {formatIDR(Math.round(finalValue))}, <b>Rp {formatIDR(Math.round(totalContributed))}</b> is your own money; the rest is potential, unguaranteed return.</>,
        isId ? "Cocokkan alokasi dengan profil risiko dan jangka waktumu, lalu tinjau setahun sekali." : "Match the allocation to your risk profile and time horizon, and review it once a year.",
      ]}
      primaryResults={[{label:isId?"ESTIMASI NILAI INVESTASI":"ESTIMATED INVESTMENT VALUE",value:formatIDR(Math.round(finalValue)),sub:(isId?"Dalam ":"In ")+safeYears+(isId?" tahun":" years")},{label:isId?"SETORAN BULANAN":"MONTHLY CONTRIBUTION",value:formatIDR(Math.round(safeMonthly)),sub:(isId?"Total setoran ":"Total contributions ")+formatIDR(Math.round(totalContributed))}]}
      calcId="invest"
      relatedId="invest"
    />
  );
}

// ============================================================
// 4. INSURANCE CALCULATOR (WITH INFLATION)
// ============================================================
const INS_DEBTS = [
  { key: "kpr", label: "Sisa KPR" },
  { key: "vehicle", label: "Sisa kredit kendaraan" },
  { key: "business", label: "Sisa kredit bisnis" },
  { key: "card", label: "Sisa saldo kartu kredit" },
  { key: "other", label: "Sisa utang lainnya" },
];
function InsuranceCalc({ onSaveResult, onNavigate }) {
  const [personName, setPersonName] = useSaved("insurance:personName", "");
  const [personAge, setPersonAge] = useSaved("insurance:personAge", "");
  const [debts, setDebts] = useSaved("insurance:debts", { kpr: 500000000, vehicle: 100000000, business: 0, card: 10000000, other: 0 });
  const [income, setIncome] = useSaved("insurance:income", 120000000);
  const [years, setYears] = useSaved("insurance:years", 10);
  const [ret, setRet] = useSaved("insurance:ret", 7);
  const [infl, setInfl] = useSaved("insurance:infl", 5);
  const [legacy, setLegacy] = useSaved("insurance:legacy", 0);
  const [finalCost, setFinalCost] = useSaved("insurance:finalCost", 50000000);
  const [existing, setExisting] = useSaved("insurance:existing", 500000000);
  const safe = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const rp = (v) => "Rp " + formatIDR(Math.round(v || 0));
  const pctFmt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const nIncome = safe(income), nLegacy = safe(legacy), nFinal = safe(finalCost), nExisting = safe(existing);
  const totalDebt = INS_DEBTS.reduce((s, d) => s + safe(debts[d.key]), 0);

  // Pengganti penghasilan: nilai sekarang penghasilan bersih yang naik sesuai inflasi selama masa perlindungan,
  // didiskonto dengan asumsi hasil investasi (dana diterima di awal tiap tahun).
  const n = Math.max(0, Math.round(safe(years)));
  const r = safe(ret) / 100, g = safe(infl) / 100;
  const schedule = Array.from({ length: n }, (_, i) => {
    const need = nIncome * Math.pow(1 + g, i);
    return { year: i + 1, need, pv: need / Math.pow(1 + r, i) };
  });
  const incomeNeed = schedule.reduce((s, y) => s + y.pv, 0);
  const grossNeed = totalDebt + incomeNeed + nLegacy + nFinal;
  const coverNeed = Math.max(0, grossNeed - nExisting);

  React.useEffect(() => {
    try { window.localStorage.setItem("wp-calc-insurance", JSON.stringify({ coverNeed, gapTotal: coverNeed })); } catch { /* Storage unavailable. */ }
  }, [coverNeed]);

  const calcBox = (label, value) => <div className="wp-calc-field" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", fontSize: 12 }}>
    <span style={{ color: "rgb(var(--c-forest-800))", fontWeight: 600 }}>{label}</span>
    <b style={{ fontVariantNumeric: "tabular-nums" }}>{value}</b>
  </div>;

  const insSummary = { rows: [
    { kind: "group", label: "Melunasi utang" },
    ...INS_DEBTS.map((d) => ({ label: d.label, value: rp(safe(debts[d.key])) })),
    { kind: "subtotal", label: "Total kewajiban", value: rp(totalDebt) },
    { kind: "group", label: "Pengganti penghasilan" },
    { label: "Penghasilan bersih per tahun", value: rp(nIncome) },
    { label: "Masa perlindungan keluarga", value: `${n} tahun` },
    { label: "Asumsi hasil investasi per tahun", value: pctFmt(safe(ret)) },
    { label: "Asumsi inflasi per tahun", value: pctFmt(safe(infl)) },
    { kind: "subtotal", label: "Pengganti penghasilan yang dibutuhkan", value: rp(incomeNeed) },
    { kind: "group", label: "Kebutuhan lain" },
    { label: "Dana warisan/donasi yang ingin disiapkan", value: rp(nLegacy) },
    { label: "Perkiraan biaya akhir", value: rp(nFinal) },
    { label: "Manfaat asuransi yang sudah dimiliki", value: nExisting > 0 ? "- " + rp(nExisting) : rp(0) },
    { kind: "total", label: "Kebutuhan uang pertanggungan", value: rp(coverNeed) },
  ], note: "Kebutuhan uang pertanggungan = total kewajiban + pengganti penghasilan + dana warisan/donasi + biaya akhir - manfaat asuransi yang sudah dimiliki." };
  const insDetail = { head: ["Tahun ke", "Kebutuhan penghasilan", "Nilai sekarang"], weights: [20, 40, 40], rows: [
    ...schedule.map((y) => ({ label: String(y.year), cells: [String(y.year), rp(y.need), rp(y.pv)] })),
    { kind: "total", label: "TOTAL", cells: ["TOTAL", rp(schedule.reduce((s, y) => s + y.need, 0)), rp(incomeNeed)] },
  ], note: `Kebutuhan penghasilan naik ${pctFmt(safe(infl))} per tahun mengikuti inflasi. Nilai sekarang = kebutuhan tahun itu didiskonto dengan asumsi hasil investasi ${pctFmt(safe(ret))} per tahun, dengan dana diterima di awal tiap tahun. Jumlah nilai sekarang = pengganti penghasilan yang dibutuhkan.` };

  return <CalcLayout
    inputs={<div style={{ display: "grid", gap: 16, minWidth: 0 }}>
      <DataDiriStep n={1} idPrefix="insurance" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
      <FormStep n={2} title="Melunasi utang" desc="Sisa utang yang perlu dilunasi supaya keluarga tidak mewarisi cicilan. Isi 0 jika tidak ada.">
        {INS_DEBTS.map((d) => <NumberInput key={d.key} label={d.label} prefix="Rp" value={debts[d.key]} onChange={(v) => setDebts({ ...debts, [d.key]: v })} step={1000000} />)}
        {calcBox("Total kewajiban", rp(totalDebt))}
      </FormStep>
      <FormStep n={3} title="Pengganti penghasilan" desc="Dana agar keluarga tetap bisa hidup seperti biasa selama beberapa tahun tanpa penghasilanmu.">
        <NumberInput label="Penghasilan bersih per tahun" prefix="Rp" value={income} onChange={setIncome} step={1000000} help="Penghasilan setelah pajak dan potongan dalam setahun." />
        <Slider label="Masa perlindungan keluarga" value={years} onChange={setYears} min={1} max={30} step={1} format={(v) => `${v} tahun`} help="Berapa lama keluarga perlu dibiayai bila penghasilanmu berhenti, mis. sampai anak bungsu mandiri." />
        <Slider label="Asumsi hasil investasi per tahun" value={ret} onChange={setRet} min={0} max={15} step={0.5} format={pctFmt} />
        <Slider label="Asumsi inflasi per tahun" value={infl} onChange={setInfl} min={0} max={15} step={0.5} format={pctFmt} />
        {calcBox("Pengganti penghasilan yang dibutuhkan", rp(incomeNeed))}
      </FormStep>
      <FormStep n={4} title="Kebutuhan lain & proteksi yang dimiliki" desc="Isi 0 jika tidak ada.">
        <NumberInput label="Dana warisan/donasi yang ingin disiapkan" prefix="Rp" value={legacy} onChange={setLegacy} step={1000000} help="Dana yang ingin tetap kamu tinggalkan atau salurkan, mis. warisan untuk anak atau donasi." />
        <NumberInput label="Perkiraan biaya akhir" prefix="Rp" value={finalCost} onChange={setFinalCost} step={1000000} help="Tagihan rumah sakit terakhir, biaya pemakaman, dan urusan administrasi." />
        <NumberInput label="Manfaat asuransi jiwa yang sudah dimiliki" prefix="Rp" value={existing} onChange={setExisting} step={10000000} help="Total uang pertanggungan asuransi jiwa yang sudah kamu punya, lihat di polis." />
        {calcBox("Kebutuhan uang pertanggungan", rp(coverNeed))}
      </FormStep>
    </div>}
    results={<GriReportTables summary={insSummary} detail={insDetail} />}
    reportOverride={griReport("insurance", insSummary, insDetail)}
    onSave={() => onSaveResult({ id: "insurance", title: "Kebutuhan Asuransi", value: rp(coverNeed), plan: { type: "income_protection", targetAmount: coverNeed, income: nIncome / 12, timeframe: n, preparedAssets: nExisting } })}
    nextSteps={coverNeed > 0
      ? [<>Kamu butuh tambahan uang pertanggungan asuransi jiwa sekitar <b>{rp(coverNeed)}</b> agar keluarga tetap terlindungi.</>, "Tinjau ulang setiap ada perubahan besar: menikah, punya anak, atau ambil KPR."]
      : ["Manfaat asuransi jiwa yang kamu miliki sudah menutup kebutuhan. Tinjau ulang setiap ada perubahan besar: menikah, punya anak, atau ambil KPR."]}
    onNavigate={onNavigate} primaryResults={[{ label: "KEBUTUHAN UANG PERTANGGUNGAN", value: rp(coverNeed), sub: "Asuransi jiwa" }]}
      calcId="insurance" relatedId="insurance"
  />;
}
function BreakdownRow({ label, value, sub, highlight, muted }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12, padding: "9px 0", borderBottom: "1px solid rgb(var(--c-border))", color: muted ? "rgb(var(--c-muted))" : "rgb(var(--c-charcoal))", minWidth: 0 }}>
      <div style={{ minWidth: 0, flex: "1 1 50%" }}>
        <div style={{ fontSize: 12, fontWeight: highlight ? 700 : 500, lineHeight: 1.4, overflowWrap: "anywhere" }}>{label}</div>
        {sub && <div style={{ fontSize: 10, lineHeight: 1.45, color: "rgb(var(--c-muted))", marginTop: 3 }}>{sub}</div>}
      </div>
      <div style={{ minWidth: 0, maxWidth: "60%", textAlign: "right", fontSize: highlight ? 14 : 12, fontWeight: highlight ? 800 : 600, color: highlight ? "rgb(var(--c-accent-text))" : "rgb(var(--c-charcoal))", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

// ============================================================
// 5. EDUCATION FUND CALCULATOR
// ============================================================
function EduMoney({ value, onChange, label }) {
  const { ref, raw, setRaw, handle } = useThousandsTyping((d) => onChange(d === "" ? 0 : Number(d)));
  const display = raw !== null ? raw : (value ? formatThousands(value) : "");
  return <input ref={ref} className="gri-edu-input gri-edu-money" aria-label={label} inputMode="numeric" placeholder="0" value={display}
    onChange={handle}
    onBlur={() => setRaw(null)} />;
}

const EDU_FREQS = [
  { value: "once", label: "Sekali bayar", per: () => 1 },
  { value: "monthly", label: "Bulanan", per: (y) => 12 * y },
  { value: "semester", label: "Semester", per: (y) => 2 * y },
  { value: "annual", label: "Tahunan", per: (y) => y },
];
const eduItems = (list) => list.map(([name, amount, freq]) => ({ name, amount, freq }));
const EDU_DEFAULT_LEVELS = [
  { key: "TK", name: "Taman Kanak-kanak (TK)", short: "TK", enabled: false, entryAge: 5, years: 2, inflation: 10, items: eduItems([["Uang pangkal", 5000000, "once"], ["SPP sekolah", 750000, "monthly"], ["Daftar ulang / kenaikan kelas", 1500000, "annual"], ["Seragam, buku, alat tulis", 1000000, "annual"], ["Biaya lainnya", 0, "monthly"]]) },
  { key: "SD", name: "Sekolah Dasar (SD)", short: "SD", enabled: true, entryAge: 7, years: 6, inflation: 10, items: eduItems([["Uang pangkal", 15000000, "once"], ["SPP sekolah", 1500000, "monthly"], ["Daftar ulang / kenaikan kelas", 3000000, "annual"], ["Seragam, buku, alat tulis", 2000000, "annual"], ["Biaya lainnya (ekskul, transport)", 300000, "monthly"]]) },
  { key: "SMP", name: "Sekolah Menengah Pertama (SMP)", short: "SMP", enabled: true, entryAge: 13, years: 3, inflation: 10, items: eduItems([["Uang pangkal", 20000000, "once"], ["SPP sekolah", 2000000, "monthly"], ["Daftar ulang / kenaikan kelas", 4000000, "annual"], ["Seragam, buku, alat tulis", 2500000, "annual"], ["Biaya lainnya (ekskul, transport)", 400000, "monthly"]]) },
  { key: "SMA", name: "Sekolah Menengah Atas (SMA)", short: "SMA", enabled: true, entryAge: 16, years: 3, inflation: 10, items: eduItems([["Uang pangkal", 25000000, "once"], ["SPP sekolah", 2500000, "monthly"], ["Daftar ulang / kenaikan kelas", 5000000, "annual"], ["Seragam, buku, alat tulis", 3000000, "annual"], ["Biaya lainnya (ekskul, transport)", 500000, "monthly"]]) },
  { key: "S1", name: "Sarjana (S1)", short: "S1", enabled: true, entryAge: 19, years: 4, inflation: 5, items: eduItems([["Uang pangkal", 40000000, "once"], ["UKT / SPP kuliah", 10000000, "semester"], ["Buku dan perlengkapan", 3000000, "annual"], ["Biaya lainnya (kos, transport)", 1500000, "monthly"]]) },
  { key: "S2", name: "Magister (S2)", short: "S2", enabled: false, entryAge: 23, years: 2, inflation: 5, items: eduItems([["Uang pangkal", 30000000, "once"], ["UKT / SPP kuliah", 20000000, "semester"], ["Buku dan perlengkapan", 3000000, "annual"], ["Biaya lainnya (kos, transport)", 2000000, "monthly"]]) },
];

function EduCalc({ onSaveResult, onNavigate }) {
  const currentYear = new Date().getFullYear();
  const [parentName, setParentName] = useSaved("edu:parentName", "");
  const [parentAge, setParentAge] = useSaved("edu:parentAge", "");
  const [childName, setChildName] = useSaved("edu:childName", "");
  const [childAge, setChildAge] = useSaved("edu:childAge", "4");
  const [returnRate, setReturnRate] = useSaved("edu:returnRate", 6);
  const [levels, setLevels] = useSaved("edu:levels", EDU_DEFAULT_LEVELS);
  const [openKey, setOpenKey] = React.useState("SD");

  const rp = (n) => `Rp ${formatIDR(Math.round(Number.isFinite(n) ? n : 0))}`;
  const pctTxt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
  const ageNow = Math.max(0, Math.floor(Number(String(childAge).replace(",", ".")) || 0));
  const updateLevel = (key, patch) => setLevels((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const updateItem = (key, idx, patch) => setLevels((ls) => ls.map((l) => (l.key === key ? { ...l, items: l.items.map((it, i) => (i === idx ? { ...it, ...patch } : it)) } : l)));

  // Hitungan per jenjang: biaya saat ini x unit, dinaikkan inflasi sampai tahun masuk,
  // lalu target tabungan bulanan (imbal hasil investasi per bulan) sampai jenjang dimulai.
  const rm = Math.max(0, Number(returnRate) || 0) / 100 / 12;
  const plan = levels.filter((l) => l.enabled).map((l) => {
    const years = Math.max(1, Math.floor(Number(l.years) || 1));
    const n = Math.max(0, Math.floor(Number(l.entryAge) || 0) - ageNow);
    const entry = currentYear + n;
    const factor = Math.pow(1 + Math.max(0, Number(l.inflation) || 0) / 100, n);
    const items = l.items.map((it) => {
      const units = (EDU_FREQS.find((f) => f.value === it.freq) || EDU_FREQS[0]).per(years);
      const now = (Number(it.amount) || 0) * units;
      return { ...it, units, now, fut: now * factor };
    });
    const now = items.reduce((a, b) => a + b.now, 0);
    const fut = now * factor;
    const m = n * 12;
    const monthly = m === 0 ? 0 : rm > 0 ? fut * rm / (Math.pow(1 + rm, m) - 1) : fut / m;
    return { ...l, years, n, entry, items, now, fut, m, monthly };
  });
  const totNow = plan.reduce((a, b) => a + b.now, 0);
  const totFut = plan.reduce((a, b) => a + b.fut, 0);
  const totMonthly = plan.reduce((a, b) => a + b.monthly, 0);
  const nearest = plan.find((p) => p.n > 0) || plan[0];
  const groupSub = (p) => `Masuk ${p.entry} (usia ${p.entryAge} tahun) · lama sekolah ${p.years} tahun · inflasi ${pctTxt(p.inflation)} per tahun · ${p.n > 0 ? `dana harus siap dalam ${p.n} tahun` : "dana dibutuhkan sekarang"}`;
  const freqLabel = (v) => (EDU_FREQS.find((f) => f.value === v) || EDU_FREQS[0]).label;
  const summaryNote = `*Biaya saat ini dinaikkan sesuai asumsi inflasi pendidikan sampai tahun masuk. Target tabungan memakai asumsi imbal hasil investasi ${pctTxt(returnRate)} per tahun; tabungan tiap jenjang berjalan bersamaan sejak sekarang.`;
  const detailNote = "Frekuensi = berapa kali dibayar selama jenjang tersebut (mis. SPP bulanan 6 tahun = 72 kali).";

  const eduReport = () => ({
    inputs: [],
    summary: {
      head: ["Jenjang", "Biaya saat ini", "Biaya mendatang*", "Target tabungan/bulan"], weights: [37, 21, 21, 21],
      rows: [
        ...plan.map((p) => ({ label: p.short, cells: [`${p.name}\nmasuk ${p.entry}, ${p.n > 0 ? `${p.n} tahun lagi` : "tahun ini"}`, rp(p.now), rp(p.fut), p.n > 0 ? rp(p.monthly) : "Siapkan sekarang"] })),
        { kind: "total", label: "TOTAL", cells: ["TOTAL", rp(totNow), rp(totFut), rp(totMonthly)] },
      ],
      note: summaryNote,
    },
    details: [{
      type: "summary", head: ["Komponen biaya", "Biaya x frekuensi", "Biaya Saat Ini", "Biaya Saat Masuk"], weights: [34, 24, 21, 21], note: detailNote,
      rows: plan.flatMap((p) => [
        { kind: "group", label: p.name, sub: groupSub(p) },
        ...p.items.filter((it) => it.now > 0).map((it) => ({ label: it.name, cells: [it.name, `${rp(it.amount)} x ${it.units}`, rp(it.now), rp(it.fut)] })),
        { kind: "subtotal", label: "Total", cells: [`Total biaya ${p.short}`, "", rp(p.now), rp(p.fut)] },
      ]),
    }],
  });

  const field = (id, label, input) => <div className="wp-calc-field"><label htmlFor={id} className="wp-calc-label">{label}</label>{input}</div>;
  const textInput = { width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 };

  return <CalcLayout
    inputs={<>
      <FormStep n={1} title="Data diri">
        <div className="gri-edu-grid2">
          {field("edu-parent-name", "Nama", <input id="edu-parent-name" data-report-field="Nama" type="text" value={parentName} maxLength={40} onChange={(e) => setParentName(e.target.value)} placeholder="Nama" style={textInput} />)}
          {field("edu-parent-age", "Usia", <input id="edu-parent-age" data-report-field="Usia" data-report-suffix="tahun" type="text" inputMode="numeric" value={parentAge} maxLength={3} onChange={(e) => setParentAge(e.target.value.replace(/[^0-9]/g, ""))} placeholder="tahun" style={textInput} />)}
          {field("edu-child-name", "Nama anak", <input id="edu-child-name" data-report-field="Nama anak" type="text" value={childName} maxLength={40} onChange={(e) => setChildName(e.target.value)} placeholder="mis. Aisyah" style={textInput} />)}
          {field("edu-child-age", "Usia anak", <input id="edu-child-age" data-report-field="Usia anak" data-report-suffix="tahun" type="text" inputMode="numeric" value={childAge} maxLength={2} onChange={(e) => setChildAge(e.target.value.replace(/[^0-9]/g, ""))} placeholder="tahun" style={textInput} />)}
        </div>
      </FormStep>
      <FormStep n={2} title="Jenjang yang direncanakan" desc="Pilih jenjang mana saja yang mau direncanakan (tidak harus mulai dari TK). Klik lagi untuk menghapus.">
        <div className="gri-edu-chips">
          {levels.map((l) => <button key={l.key} type="button" aria-pressed={l.enabled} title={l.enabled ? `Hapus ${l.short}` : `Tambah ${l.short}`} className={l.enabled ? "on" : ""} onClick={() => { updateLevel(l.key, { enabled: !l.enabled }); if (!l.enabled) setOpenKey(l.key); }}>{l.enabled ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />}{l.short}</button>)}
        </div>
        <div className="gri-edu-levels">
          {levels.filter((l) => l.enabled).map((l) => {
            const p = plan.find((x) => x.key === l.key);
            const open = openKey === l.key;
            return <div key={l.key} className={"gri-edu-level" + (open ? " open" : "")}>
              <button type="button" className="gri-edu-level-head" aria-expanded={open} onClick={() => setOpenKey(open ? "" : l.key)}>
                <span><b>{l.name}</b><small>Masuk {p.entry} · {p.n > 0 ? `dana siap dalam ${p.n} tahun` : "dibutuhkan sekarang"}</small></span>
                <span className="gri-edu-level-total">{rp(p.fut)}</span>
              </button>
              {open && <div className="gri-edu-level-body">
                <div className="gri-edu-level-actions"><button type="button" className="gri-edu-remove" onClick={() => updateLevel(l.key, { enabled: false })}><Trash2 size={13} aria-hidden="true" />Hapus jenjang {l.short}</button></div>
                <div className="gri-edu-grid3">
                  <label>Usia masuk<span className="gri-edu-affix"><input className="gri-edu-input" inputMode="numeric" value={l.entryAge} onChange={(e) => updateLevel(l.key, { entryAge: Number(e.target.value.replace(/[^0-9]/g, "")) || 0 })} /><em>tahun</em></span></label>
                  <label>Lama sekolah<span className="gri-edu-affix"><input className="gri-edu-input" inputMode="numeric" value={l.years} onChange={(e) => updateLevel(l.key, { years: Number(e.target.value.replace(/[^0-9]/g, "")) || 0 })} /><em>tahun</em></span></label>
                  <label>Inflasi pendidikan<span className="gri-edu-affix"><input className="gri-edu-input" inputMode="decimal" value={l.inflation} onChange={(e) => updateLevel(l.key, { inflation: Number(e.target.value.replace(",", ".").replace(/[^0-9.]/g, "")) || 0 })} /><em>%</em></span></label>
                </div>
                <table className="gri-table gri-edu-items">
                  <thead><tr><th>Komponen</th><th className="num">Biaya (Rp)</th><th>Periode bayar</th><th className="num">Unit</th></tr></thead>
                  <tbody>{l.items.map((it, i) => <tr key={i}>
                    <td>{it.name}</td>
                    <td className="num"><EduMoney label={`${it.name} ${l.short}`} value={it.amount} onChange={(v) => updateItem(l.key, i, { amount: v })} /></td>
                    <td><select className="gri-edu-input" value={it.freq} onChange={(e) => updateItem(l.key, i, { freq: e.target.value })}>{EDU_FREQS.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}</select></td>
                    <td className="num">{p.items[i].units}</td>
                  </tr>)}</tbody>
                </table>
              </div>}
            </div>;
          })}
        </div>
      </FormStep>
      <FormStep n={3} title="Asumsi investasi" help="Imbal hasil tabungan/investasi pendidikan per tahun. Dipakai untuk menghitung target tabungan bulanan.">
        <Slider label="Imbal hasil investasi per tahun" value={returnRate} onChange={setReturnRate} min={0} max={15} step={0.5} format={pctTxt} />
      </FormStep>
    </>}
    results={<div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14, minWidth: 0 }}>
      <div style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Ringkasan hasil</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr><th>Jenjang</th><th className="num">Biaya saat ini</th><th className="num">Biaya mendatang*</th><th className="num">Target tabungan/bulan</th></tr></thead>
          <tbody>
            {plan.map((p) => <tr key={p.key}><td>{p.name}<small>masuk {p.entry}, {p.n > 0 ? `${p.n} tahun lagi` : "tahun ini"}</small></td><td className="num">{rp(p.now)}</td><td className="num">{rp(p.fut)}</td><td className="num">{p.n > 0 ? rp(p.monthly) : "Siapkan sekarang"}</td></tr>)}
            {plan.length === 0 && <tr><td colSpan={4}>Pilih minimal satu jenjang.</td></tr>}
          </tbody>
          <tfoot><tr><td>TOTAL</td><td className="num">{rp(totNow)}</td><td className="num">{rp(totFut)}</td><td className="num">{rp(totMonthly)}</td></tr></tfoot>
        </table></div>
        <p className="gri-table-note">{summaryNote}</p>
      </div>
      <div style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Rincian perhitungan</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr><th>Komponen biaya</th><th className="num">Biaya x frekuensi</th><th className="num">Biaya Saat Ini</th><th className="num">Biaya Saat Masuk</th></tr></thead>
          {plan.map((p) => <tbody key={p.key}>
            <tr className="group"><td colSpan={4}><b>{p.name}</b><small>{groupSub(p)}</small></td></tr>
            {p.items.filter((it) => it.now > 0).map((it, i) => <tr key={i}><td>{it.name}</td><td className="num">{rp(it.amount)} x {it.units}</td><td className="num">{rp(it.now)}</td><td className="num">{rp(it.fut)}</td></tr>)}
            <tr className="subtotal"><td>Total biaya {p.short}</td><td /><td className="num">{rp(p.now)}</td><td className="num">{rp(p.fut)}</td></tr>
          </tbody>)}
        </table></div>
        <p className="gri-table-note">{detailNote}</p>
      </div>
    </div>}
    onSave={() => onSaveResult({
      id: "edu", title: "Dana Pendidikan", value: formatIDR(Math.round(totFut)),
      plan: { type: "education", targetAmount: totFut, monthlyAmount: totMonthly, timeframe: nearest ? nearest.n : 0, targetYear: nearest ? nearest.entry : currentYear, stages: plan.map((p) => ({ level: p.key, startYear: p.entry, duration: p.years, total: p.now, requiredAtStart: p.fut, monthlySaving: p.monthly })) },
    })}
    onNavigate={onNavigate}
    nextSteps={[
      totMonthly > 0 ? <>Sisihkan <b>{rp(totMonthly)}/bulan</b> di pos tabungan khusus pendidikan{childName.trim() ? " " + childName.trim() : ""}, terpisah dari dana darurat.</> : null,
      "Cek ulang biaya ke sekolah/kampus tujuan setiap tahun dan perbarui angkanya di sini.",
    ]}
    primaryResults={[
      { label: "TARGET TABUNGAN/BULAN", value: rp(totMonthly), sub: `Untuk ${plan.length} jenjang` + (childName.trim() ? ` · ${childName.trim()}` : "") },
      { label: "BIAYA MENDATANG", value: rp(totFut), sub: `Biaya saat ini ${rp(totNow)}` },
    ]}
    reportOverride={eduReport}
    calcId="edu"
    relatedId="edu"
  />;
}

// ============================================================
// PERENCANAAN DANA PERNIKAHAN
// ============================================================
// Biaya menikah hari ini dinaikkan inflasi selama n tahun. Tabungan yang sudah ada tumbuh
// dengan imbal hasilnya sendiri. Kekurangannya ditutup dengan setoran tahunan (anuitas, imbal
// hasil syariah). Setoran per bulan = anuitas bulanan (imbal hasil/12), sama dengan AWPS.
function NikahCalc({ onSaveResult, onNavigate }) {
  const [personName, setPersonName] = useSaved("nikah:personName", "");
  const [personAge, setPersonAge] = useSaved("nikah:personAge", "");
  const [costNow, setCostNow] = useSaved("nikah:costNow", 150000000);
  const [years, setYears] = useSaved("nikah:years", 3);
  const [inflation, setInflation] = useSaved("nikah:inflation", 5);
  const [saved, setSaved] = useSaved("nikah:saved", 20000000);
  const [savedReturn, setSavedReturn] = useSaved("nikah:savedReturn", 3);
  const [sharia, setSharia] = useSaved("nikah:sharia", 6);

  const rp = (v) => "Rp " + formatIDR(Math.round(Number.isFinite(v) ? v : 0));
  const pctId = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
  const pctFmt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const n = Math.max(0, Math.round(years));
  const costFut = costNow * Math.pow(1 + inflation / 100, n);
  const savedFut = saved * Math.pow(1 + savedReturn / 100, n);
  const gap = Math.max(0, costFut - savedFut);
  const r = sharia / 100;
  // Sama dengan AWPS: setoran tiap akhir bulan, imbal hasil per bulan = imbal hasil tahunan / 12.
  const im = r / 12, months = n * 12;
  const monthly = gap > 0 && months > 0 ? (im > 0 ? gap * im / (Math.pow(1 + im, months) - 1) : gap / months) : 0;
  const annual = monthly * 12;
  const ageNum = Number(personAge) || 0;

  const rows = [];
  { let bal = 0; for (let t = 1; t <= Math.min(n, 40); t++) { const start = bal; for (let k = 0; k < 12; k++) bal = bal * (1 + im) + monthly; const ret = bal - start - annual; rows.push({ t, age: ageNum > 0 ? ageNum + t : null, ret, bal, old: saved * Math.pow(1 + savedReturn / 100, t), need: costNow * Math.pow(1 + inflation / 100, t) }); } }

  const summary = [
    { label: "Perkiraan biaya menikah sekarang", value: rp(costNow) },
    { label: "Tahun lagi rencana menikah", value: `${n} tahun` },
    { label: "Perkiraan biaya menikah yang akan datang", value: rp(costFut) },
    { label: "Tabungan menikah yang sudah ada", value: rp(saved) },
    { label: "Dana menikah di masa depan yang sudah ada", value: rp(savedFut) },
    { label: "Kekurangan biaya menikah yang dibutuhkan", value: rp(gap) },
    { label: "Tabungan per bulan", value: gap <= 0 ? "Sudah cukup" : n > 0 ? rp(monthly) : "Siapkan sekarang", strong: true },
  ];
  const assumptions = [
    { label: "Perkiraan tingkat inflasi per tahun", value: pctId(inflation) },
    { label: "Ekspektasi return tabungan yang sudah ada", value: pctId(savedReturn) },
    { label: "Harapan hasil investasi syariah per tahun", value: pctId(sharia) },
  ];
  const report = () => ({
    templateKey: "nikah",
    inputs: [],
    summary: { head: ["Keterangan", "Nilai"], rows: [...summary, { kind: "group", label: "Asumsi" }, ...assumptions] },
    details: rows.length > 0 && gap > 0 ? [{
      type: "summary", head: ["Tahun", "Setoran", "Saldo tabungan baru", "Nilai tabungan lama", "Biaya menikah"], weights: [20, 20, 20, 20, 20],
      rows: rows.map((x) => ({ label: `Tahun ke-${x.t}`, cells: [`Tahun ke-${x.t}${x.age ? `\nusia ${x.age} th` : ""}`, rp(annual), rp(x.bal), rp(x.old), rp(x.need)] })),
      note: "Saldo di akhir tahun. Setoran per tahun = tabungan per bulan x 12, disetor tiap akhir bulan dan berkembang bulanan. Imbal hasil adalah asumsi, bukan jaminan.",
    }] : [],
  });
  const gapBox = (label, value) => <div className="wp-calc-field" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", fontSize: 12 }}>
    <span style={{ color: "rgb(var(--c-forest-800))", fontWeight: 600 }}>{label}</span>
    <b style={{ fontVariantNumeric: "tabular-nums" }}>{value}</b>
  </div>;

  return <CalcLayout
    inputs={<>
      <DataDiriStep n={1} idPrefix="nikah" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
      <FormStep n={2} title="Perhitungan perencanaan pernikahan">
        <NumberInput label="Berapa perkiraan biaya menikah sekarang?" prefix="Rp" value={costNow} onChange={setCostNow} step={1000000} help="Total biaya: lamaran, akad, resepsi, mahar, busana, dokumentasi, dan lainnya, dengan harga hari ini." />
        <Slider label="Berapa tahun lagi rencana menikah" value={years} onChange={setYears} min={0} max={20} step={1} format={(v) => `${v} tahun`} />
        <Slider label="Perkiraan tingkat inflasi per tahun" value={inflation} onChange={setInflation} min={0} max={15} step={0.5} format={pctFmt} />
        {gapBox("Perkiraan biaya menikah yang akan datang", rp(costFut))}
        <NumberInput label="Tabungan menikah yang sudah ada" prefix="Rp" value={saved} onChange={setSaved} step={1000000} />
        <Slider label="Ekspektasi return tabungan yang sudah ada" value={savedReturn} onChange={setSavedReturn} min={0} max={15} step={0.5} format={pctFmt} />
        {gapBox("Berapa dana menikah di masa depan yang sudah ada", rp(savedFut))}
        {gapBox("Kekurangan biaya menikah yang dibutuhkan", rp(gap))}
        <Slider label="Harapan hasil investasi syariah per tahun" value={sharia} onChange={setSharia} min={0} max={15} step={0.5} format={pctFmt} help="Asumsi imbal hasil untuk tabungan baru yang disisihkan tiap bulan." />
        {gapBox("Tabungan per bulan", gap <= 0 ? "Sudah cukup" : n > 0 ? rp(monthly) : "Siapkan sekarang")}
      </FormStep>
    </>}
    results={<>
      <div className="gri-report-skip" style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Ringkasan hasil</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr><th>Keterangan</th><th className="num">Nilai</th></tr></thead>
          <tbody>
            {summary.map((row) => <tr key={row.label} className={row.strong ? "subtotal" : undefined}><td>{row.label}</td><td className="num">{row.value}</td></tr>)}
            <tr className="group"><td colSpan={2}><b>Asumsi</b></td></tr>
            {assumptions.map((row) => <tr key={row.label}><td>{row.label}</td><td className="num">{row.value}</td></tr>)}
          </tbody>
        </table></div>
      </div>
      {rows.length > 0 && gap > 0 && <div className="gri-report-skip" style={{ minWidth: 0 }}>
        <h4 className="gri-table-title">Rincian perhitungan</h4>
        <div className="gri-table-wrap"><table className="gri-table">
          <thead><tr><th>Tahun</th><th className="num">Setoran</th><th className="num">Saldo tabungan baru</th><th className="num">Nilai tabungan lama</th><th className="num">Biaya menikah</th></tr></thead>
          <tbody>{rows.map((x) => <tr key={x.t}><td>Tahun ke-{x.t}{x.age ? ` (${x.age} th)` : ""}</td><td className="num">{rp(annual)}</td><td className="num">{rp(x.bal)}</td><td className="num">{rp(x.old)}</td><td className="num">{rp(x.need)}</td></tr>)}</tbody>
        </table></div>
        <p className="gri-table-note">Saldo di akhir tahun. Imbal hasil adalah asumsi, bukan jaminan.</p>
      </div>}
    </>}
    onSave={() => onSaveResult({ id: "nikah", title: "Dana Pernikahan", value: `${rp(monthly)}/bln · ${n} tahun`, plan: { type: "wedding", targetAmount: costFut, monthlyAmount: monthly, timeframe: n, preparedAssets: saved } })}
    onNavigate={onNavigate}
    primaryResults={[
      { label: "TABUNGAN PER BULAN", value: gap <= 0 ? "Rp 0" : rp(n > 0 ? monthly : gap), sub: gap <= 0 ? "Tabungan yang ada sudah cukup" : n > 0 ? `Selama ${n} tahun · ${rp(annual)}/tahun` : "Dana dibutuhkan tahun ini" },
      { label: "BIAYA MENIKAH YANG AKAN DATANG", value: rp(costFut), sub: `Kekurangan ${rp(gap)}` },
    ]}
    nextSteps={[
      gap > 0 && n > 0 ? <>Sisihkan <b>{rp(monthly)}/bulan</b> di rekening khusus dana pernikahan, terpisah dari dana darurat.</> : null,
      "Susun anggaran per pos (akad, resepsi, mahar, dokumentasi) bersama pasangan dan perbarui angkanya di sini.",
    ]}
    reportOverride={report}
    calcId="nikah"
    relatedId={null}
  />;
}

// ============================================================
// 6. PENSION CALCULATOR
// ============================================================
function PensionCalc({ onSaveResult, onNavigate }) {
  const [personName, setPersonName] = useSaved("pension:personName", "");
  const [personAge, setPersonAge] = useSaved("pension:personAge", "");
  const [yrs, setYrs] = useSaved("pension:yrs", 25);
  const [income, setIncome] = useSaved("pension:income", 120000000);
  const [dur, setDur] = useSaved("pension:dur", 20);
  const [ret, setRet] = useSaved("pension:ret", 7);
  const [infl, setInfl] = useSaved("pension:infl", 5);
  const [owned, setOwned] = useSaved("pension:owned", 50000000);
  const safe = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const rp = (v) => "Rp " + formatIDR(Math.round(v || 0));
  const pctFmt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const n = Math.round(safe(yrs)), m = Math.round(safe(dur));
  const r = safe(ret) / 100, g = safe(infl) / 100, rm = r / 12;
  const nIncome = safe(income), nOwned = safe(owned);
  // Penghasilan dinaikkan inflasi sampai pensiun; kebutuhan = nilai saat pensiun dari penghasilan yang terus naik
  // mengikuti inflasi selama masa pensiun, didiskonto imbal hasil (diterima di awal tiap tahun).
  const incomeAtRet = nIncome * Math.pow(1 + g, n);
  const need = m <= 0 ? 0 : Math.abs(r - g) < 1e-9 ? incomeAtRet * m : incomeAtRet * (1 - Math.pow((1 + g) / (1 + r), m)) / ((r - g) / (1 + r));
  const ownedFut = nOwned * Math.pow(1 + r, n);
  const gap = Math.max(0, need - ownedFut);
  const months = n * 12;
  const monthly = gap <= 0 ? 0 : months <= 0 ? gap : rm === 0 ? gap / months : gap * rm / (Math.pow(1 + rm, months) - 1);
  const ageNow = Number(personAge) || 0;

  const pSummary = { rows: [
    { label: "Pensiun dalam", value: `${n} tahun lagi${ageNow ? ` (usia ${ageNow + n})` : ""}` },
    { label: "Penghasilan per tahun yang diinginkan saat pensiun (nilai hari ini)", value: rp(nIncome) },
    { label: "Lama masa pensiun", value: `${m} tahun` },
    { label: "Asumsi imbal hasil investasi per tahun", value: pctFmt(safe(ret)) },
    { label: "Asumsi inflasi per tahun", value: pctFmt(safe(infl)) },
    { label: "Dana pensiun yang sudah dimiliki", value: rp(nOwned) },
    { kind: "subtotal", label: "Total dana pensiun yang dibutuhkan", value: rp(need) },
    { kind: "total", label: "Target tabungan/bulan", value: rp(monthly) },
  ], note: `Penghasilan yang diinginkan naik mengikuti inflasi menjadi ${rp(incomeAtRet)} per tahun saat mulai pensiun, lalu tetap naik setiap tahun selama masa pensiun. Dana pensiun yang sudah dimiliki diasumsikan ikut berkembang menjadi ${rp(ownedFut)}. Target tabungan per bulan menutup selisihnya sampai waktu pensiun.` };

  return (
    <CalcLayout
      inputs={<div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <DataDiriStep n={1} idPrefix="pension" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
        <FormStep n={2} title="Rencana pensiun" desc="Isi rencana pensiun dan dana yang sudah kamu siapkan.">
          <Slider label="Pensiun dalam" value={yrs} onChange={setYrs} min={1} max={45} step={1} format={(v) => `${v} tahun lagi`} />
          <NumberInput label="Penghasilan per tahun yang diinginkan saat pensiun" prefix="Rp" value={income} onChange={setIncome} step={1000000} help="Isi dengan nilai hari ini. Kenaikan harga sampai waktu pensiun sudah dihitung otomatis." />
          <Slider label="Lama masa pensiun" value={dur} onChange={setDur} min={1} max={40} step={1} format={(v) => `${v} tahun`} help="Perkiraan berapa lama kamu menjalani masa pensiun." />
          <Slider label="Asumsi imbal hasil investasi per tahun" value={ret} onChange={setRet} min={0} max={15} step={0.5} format={pctFmt} help="Tidak dijamin." />
          <Slider label="Asumsi inflasi per tahun" value={infl} onChange={setInfl} min={0} max={15} step={0.5} format={pctFmt} />
          <NumberInput label="Dana pensiun yang sudah dimiliki" prefix="Rp" value={owned} onChange={setOwned} step={1000000} help="Tabungan atau investasi yang memang disiapkan untuk pensiun, mis. DPLK atau JHT." />
        </FormStep>
      </div>}
      results={<GriReportTables summary={pSummary} detail={null} />}
      reportOverride={griReport("pension", pSummary, null)}
      onSave={() => onSaveResult({ id: "pension", title: "Dana Pensiun", value: rp(monthly) + "/bln", plan: { type: "retirement", targetAmount: need, monthlyAmount: monthly, timeframe: n } })}
      onNavigate={onNavigate}
      nextSteps={[
        gap > 0 ? <>Sisihkan <b>{rp(monthly)}/bulan</b> selama {n} tahun ke instrumen investasi jangka panjang.</> : "Dana pensiun yang sudah kamu miliki diperkirakan cukup. Pertahankan dan tinjau ulang setiap tahun.",
        "Tinjau ulang rencana ini setiap tahun atau saat penghasilan berubah.",
      ]}
      primaryResults={[{ label: "TOTAL DANA PENSIUN YANG DIBUTUHKAN", value: rp(need), sub: `Saat mulai pensiun, ${n} tahun lagi` }, { label: "TARGET TABUNGAN/BULAN", value: rp(monthly), sub: `Selama ${n} tahun` }]}
      calcId="pension"
      relatedId="pension"
    />
  );
}

// ============================================================
// 7. HAJI & UMROH CALCULATOR
// ============================================================
function HajiCalc({ onSaveResult, onNavigate }) {
  const tahunSaatIni = new Date().getFullYear();
  const [personName, setPersonName] = useSaved("haji:personName", "");
  const [personAge, setPersonAge] = useSaved("haji:personAge", "");
  const [biaya, setBiaya] = useSaved("haji:biaya", 60000000);
  const [yrsDaftar, setYrsDaftar] = useSaved("haji:yrsDaftar", 2);
  const [naik, setNaik] = useSaved("haji:naik", 5);
  const [dp, setDp] = useSaved("haji:dp", 25000000);
  const [ret, setRet] = useSaved("haji:ret", 6);
  const [tunggu, setTunggu] = useSaved("haji:tunggu", 15);
  const [keluarga, setKeluarga] = useSaved("haji:keluarga", 10000000);

  const safe = (v) => Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0;
  const rp = (v) => "Rp " + formatIDR(Math.round(v || 0));
  const pctFmt = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%`;
  const nBiaya = safe(biaya), nDp = safe(dp), nKeluarga = safe(keluarga);
  const d = Math.round(safe(yrsDaftar)), w = Math.round(safe(tunggu));
  const g = safe(naik) / 100, rm = safe(ret) / 100 / 12;
  // Tabungan bulanan agar mencapai target dalam n bulan (setoran di akhir bulan, imbal hasil dibagi 12).
  const monthly = (target, months) => target <= 0 ? 0 : months <= 0 ? target : rm === 0 ? target / months : target * rm / (Math.pow(1 + rm, months) - 1);
  const biayaNanti = nBiaya * Math.pow(1 + g, d + w);
  const tabDaftar = monthly(nDp, d * 12);
  const kurang = Math.max(0, biayaNanti - nDp);
  const totalPelunasan = kurang + nKeluarga;
  const tabPelunasan = monthly(totalPelunasan, w * 12);

  const ageNow = Number(personAge) || 0;
  const hSummary = { rows: [
    { label: "Estimasi biaya haji saat ini", value: rp(nBiaya) },
    { label: "Rencana mendaftar dalam", value: d > 0 ? `${d} tahun` : "Tahun ini" },
    { label: "Asumsi kenaikan biaya haji per tahun", value: pctFmt(safe(naik)) },
    { label: "Estimasi biaya haji saat berangkat", value: rp(biayaNanti) },
    { label: "Setoran awal pendaftaran", value: rp(nDp) },
    { label: "Asumsi imbal hasil investasi per tahun", value: pctFmt(safe(ret)) },
    { label: "Target tabungan setoran awal/bulan", value: d > 0 ? rp(tabDaftar) : `${rp(nDp)} (sekarang)`, strong: true },
    { label: "Perkiraan masa tunggu keberangkatan", value: `${w} tahun` },
    { label: "Sisa biaya haji yang perlu disiapkan", value: rp(kurang) },
    { label: "Dana untuk keluarga selama berhaji", value: rp(nKeluarga) },
    { label: "Total dana pelunasan & keluarga", value: rp(totalPelunasan) },
    { kind: "total", label: "Target tabungan pelunasan/bulan", value: w > 0 ? rp(tabPelunasan) : `${rp(totalPelunasan)} (sekarang)` },
  ], note: "Estimasi biaya haji saat berangkat = biaya saat ini x (1 + kenaikan)^(tahun sampai mendaftar + masa tunggu). Sisa biaya = biaya saat berangkat - setoran awal. Tabungan per bulan dihitung agar target tercapai tepat waktu dengan imbal hasil investasi yang diasumsikan." };

  const hRows = [];
  let bal = 0;
  for (let t = 1; t <= Math.min(d + w, 40); t++) {
    const phase1 = t <= d;
    const pay = phase1 ? tabDaftar : tabPelunasan;
    if (t === d + 1) bal = 0;
    for (let m = 0; m < 12; m++) bal = bal * (1 + rm) + pay;
    hRows.push({ label: String(tahunSaatIni + t), cells: [
      `${tahunSaatIni + t}${ageNow ? `\nusia ${ageNow + t}` : ""}`,
      phase1 ? "Setoran awal" : "Pelunasan",
      rp(pay * 12),
      rp(bal),
      rp(nBiaya * Math.pow(1 + g, t)),
    ] });
  }
  const hDetail = { head: ["Tahun", "Tahap", "Tabungan per tahun", "Saldo akhir tahun", "Estimasi biaya haji"], weights: [16, 18, 22, 22, 22], rows: hRows,
    note: d > 0
      ? `Tahap setoran awal: ${d} tahun pertama, saldo dipakai untuk mendaftar. Tahap pelunasan: selama masa tunggu ${w} tahun, untuk sisa biaya haji dan dana keluarga.`
      : `Setoran awal dibayar sekarang. Tahap pelunasan berjalan selama masa tunggu ${w} tahun, untuk sisa biaya haji dan dana keluarga.` };

  return (
    <CalcLayout
      inputs={<div style={{ display: "grid", gap: 16, minWidth: 0 }}>
        <DataDiriStep n={1} idPrefix="haji" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
        <FormStep n={2} title="Biaya haji & setoran awal" desc="Perkiraan biaya haji dan dana untuk mendaftar (setoran awal).">
          <NumberInput label="Estimasi biaya haji saat ini" prefix="Rp" value={biaya} onChange={setBiaya} step={1000000} help="Biaya haji per orang yang dibayar jemaah tahun ini. Untuk haji reguler, lihat pengumuman resmi pemerintah; untuk haji khusus, tanyakan ke travel pilihanmu." />
          <Slider label="Rencana mendaftar dalam" value={yrsDaftar} onChange={setYrsDaftar} min={0} max={10} step={1} format={(v) => v > 0 ? `${v} tahun` : "Tahun ini"} />
          <Slider label="Asumsi kenaikan biaya haji per tahun" value={naik} onChange={setNaik} min={0} max={15} step={0.5} format={pctFmt} />
          <NumberInput label="Setoran awal pendaftaran" prefix="Rp" value={dp} onChange={setDp} step={1000000} help="Dana yang disetorkan saat mendaftar untuk mendapat nomor porsi." />
          <Slider label="Asumsi imbal hasil investasi per tahun" value={ret} onChange={setRet} min={0} max={15} step={0.5} format={pctFmt} help="Isi 0 jika ditabung biasa. Tidak dijamin." />
        </FormStep>
        <FormStep n={3} title="Masa tunggu & pelunasan" desc="Dana yang perlu disiapkan sampai waktu keberangkatan.">
          <Slider label="Perkiraan masa tunggu keberangkatan" value={tunggu} onChange={setTunggu} min={0} max={40} step={1} format={(v) => `${v} tahun`} help="Lama antrean dari mendaftar sampai berangkat, sesuai daerah domisili." />
          <NumberInput label="Dana untuk keluarga selama berhaji" prefix="Rp" value={keluarga} onChange={setKeluarga} step={1000000} help="Biaya hidup keluarga di rumah selama kamu berangkat, ditambah persiapan lain." />
        </FormStep>
      </div>}
      results={<GriReportTables summary={hSummary} detail={hDetail} />}
      reportOverride={griReport("haji", hSummary, hDetail)}
      onSave={() => onSaveResult({
        id: "haji",
        title: "Biaya Haji",
        value: `Rp ${formatIDR(Math.round(tabPelunasan))}/bln`,
        plan: { type: "hajj", targetAmount: biayaNanti + nKeluarga, monthlyAmount: d > 0 ? tabDaftar : tabPelunasan, timeframe: d + w, preparedAssets: 0, targetYear: tahunSaatIni + d + w },
      })}
      onNavigate={onNavigate}
      nextSteps={[
        d > 0 ? <>Sisihkan <b>{rp(tabDaftar)}/bulan</b> selama {d} tahun untuk setoran awal pendaftaran.</> : <>Siapkan setoran awal <b>{rp(nDp)}</b> untuk mendaftar tahun ini.</>,
        <>Setelah mendaftar, sisihkan <b>{rp(tabPelunasan)}/bulan</b> selama masa tunggu untuk pelunasan dan dana keluarga.</>,
        "Cek ulang biaya haji setiap tahun saat biaya baru diumumkan, lalu perbarui angkanya di sini.",
      ]}
      primaryResults={[{ label: "TABUNGAN SETORAN AWAL/BULAN", value: rp(tabDaftar), sub: d > 0 ? `Selama ${d} tahun` : "Dibayar sekarang" }, { label: "TABUNGAN PELUNASAN/BULAN", value: rp(tabPelunasan), sub: `Selama masa tunggu ${w} tahun` }]}
      calcId="haji"
      relatedId={null}
    />
  );
}
// ============================================================
// 8. WARISAN CALCULATOR (REBUILT — CLEAN, SIMPLE, PIE CHART)
// ============================================================
// Redeploy trigger: refresh WarisanCalc production build.
function WarisanCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  // INPUT STATE
  const [totalAset, setTotalAset] = useSaved("warisan:totalAset", 1000000000);
  const [hutang, setHutang] = useSaved("warisan:hutang", 0);
  const [biayaPemakaman, setBiayaPemakaman] = useSaved("warisan:biayaPemakaman", 10000000);
  const [genderPewaris, setGenderPewaris] = useSaved("warisan:genderPewaris", "laki"); // "laki" → pasangan=Istri; "perempuan" → pasangan=Suami
  const [jumlahIstri, setJumlahIstri] = useSaved("warisan:jumlahIstri", 1);
  const [suamiHidup, setSuamiHidup] = useSaved("warisan:suamiHidup", true);
  const [jumlahAnakLaki, setJumlahAnakLaki] = useSaved("warisan:jumlahAnakLaki", 1);
  const [jumlahAnakPerempuan, setJumlahAnakPerempuan] = useSaved("warisan:jumlahAnakPerempuan", 1);
  const [ayahHidup, setAyahHidup] = useSaved("warisan:ayahHidup", true);
  const [ibuHidup, setIbuHidup] = useSaved("warisan:ibuHidup", true);
  const [modeWarisan, setModeWarisan] = useSaved("warisan:modeWarisan", "syariah");
  const [targetWarisan, setTargetWarisan] = useSaved("warisan:targetWarisan", 1000000000);
  const [personName, setPersonName] = useSaved("warisan:personName", "");
  const [personAge, setPersonAge] = useSaved("warisan:personAge", "");

  // CALCULATIONS
  const hartaBersih = Math.max(0, totalAset - hutang - biayaPemakaman);
  const totalAnak = jumlahAnakLaki + jumlahAnakPerempuan;
  const adaAnak = totalAnak > 0;
  const adaAnakLaki = jumlahAnakLaki > 0;

  // ===== FARAIDH LOGIC =====
  // Aturan dasar (sesuai tabel):
  //  Pasangan: Suami 1/4 (ada anak) / 1/2 (tdk); Istri 1/8 (ada anak) / 1/4 (tdk)
  //  Ibu:      1/6 (ada anak) / 1/3 (tdk)
  //  Ayah:     1/6 (ada anak)  / Sisa/Ashabah (tdk ada anak)
  //  Anak:     Jika ada anak laki — semua ashabah, laki 2× perempuan
  //            Jika hanya anak perempuan — 1 anak: 1/2; 2+ anak: 2/3 (dibagi rata),
  //                                        sisa ke ashabah (ayah jika hidup)

  // 1) Pasangan
  let pasanganInfo = null;
  if (genderPewaris === "laki" && jumlahIstri > 0) {
    const total = adaAnak ? 1/8 : 1/4;
    pasanganInfo = {
      tipe: "istri",
      jumlah: jumlahIstri,
      totalFraksi: total,
      perOrang: total / jumlahIstri,
      label: adaAnak ? "1/8" : "1/4",
    };
  } else if (genderPewaris === "perempuan" && suamiHidup) {
    const total = adaAnak ? 1/4 : 1/2;
    pasanganInfo = {
      tipe: "suami",
      jumlah: 1,
      totalFraksi: total,
      perOrang: total,
      label: adaAnak ? "1/4" : "1/2",
    };
  }
  const pasanganFraksi = pasanganInfo ? pasanganInfo.totalFraksi : 0;

  // 2) Ibu
  const ibuFraksi = ibuHidup ? (adaAnak ? 1/6 : 1/3) : 0;

  // 3) Ayah — porsi tetap hanya jika ada anak
  const ayahTetap = (ayahHidup && adaAnak) ? 1/6 : 0;

  // 4) Anak
  let anakInfo = null;
  if (adaAnak) {
    if (adaAnakLaki) {
      // Semua anak ashabah, berbagi sisa setelah furudh
      const sisaUntukAnak = Math.max(0, 1 - pasanganFraksi - ibuFraksi - ayahTetap);
      const unit = sisaUntukAnak / (2 * jumlahAnakLaki + jumlahAnakPerempuan);
      anakInfo = {
        mode: "ashabah",
        fraksiLaki: 2 * unit,
        fraksiPerempuan: unit,
        totalFraksi: sisaUntukAnak,
      };
    } else {
      // Hanya anak perempuan → fardh
      const total = jumlahAnakPerempuan === 1 ? 1/2 : 2/3;
      anakInfo = {
        mode: "furudh",
        totalFraksi: total,
        perOrang: total / jumlahAnakPerempuan,
        label: jumlahAnakPerempuan === 1 ? "1/2" : "2/3",
      };
    }
  }
  const anakFraksi = anakInfo ? anakInfo.totalFraksi : 0;

  // Sisa untuk Ayah (ashabah) — bisa terjadi:
  //   • Tidak ada anak → ayah dapat seluruh sisa
  //   • Anak perempuan saja → ayah dapat 1/6 (tetap) + sisa setelah anak perempuan
  const ayahSisa = ayahHidup
    ? Math.max(0, 1 - pasanganFraksi - ibuFraksi - ayahTetap - anakFraksi)
    : 0;
  // Ayah hanya boleh mengambil sisa kalau "berhak ashabah" — yaitu saat tidak ada anak laki
  const ayahDapatSisa = ayahHidup && !adaAnakLaki ? ayahSisa : 0;

  // ===== BUILD DISPLAY ROWS =====
  const ahliWaris = [];

  // Pasangan
  if (pasanganInfo) {
    if (pasanganInfo.tipe === "istri") {
      for (let i = 0; i < pasanganInfo.jumlah; i++) {
        ahliWaris.push({
          nama: `Istri${pasanganInfo.jumlah > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabul Furudh",
          fraksiText: pasanganInfo.jumlah > 1
            ? `${pasanganInfo.label} ÷ ${pasanganInfo.jumlah}`
            : pasanganInfo.label,
          fraksi: pasanganInfo.perOrang,
        });
      }
    } else {
      ahliWaris.push({
        nama: "Suami",
        status: "Ashabul Furudh",
        fraksiText: pasanganInfo.label,
        fraksi: pasanganInfo.totalFraksi,
      });
    }
  }

  // Ayah — gabung porsi tetap + sisa
  if (ayahHidup) {
    const ayahTotal = ayahTetap + ayahDapatSisa;
    if (ayahTotal > 1e-9) {
      let status, fraksiText;
      if (ayahTetap > 0 && ayahDapatSisa > 0) {
        status = "Ashabul Furudh + Ashabah";
        fraksiText = "1/6 + sisa";
      } else if (ayahTetap > 0) {
        status = "Ashabul Furudh";
        fraksiText = "1/6";
      } else {
        status = "Ashabah";
        fraksiText = "Sisa";
      }
      ahliWaris.push({ nama: "Ayah", status, fraksiText, fraksi: ayahTotal });
    }
  }

  // Ibu
  if (ibuHidup) {
    ahliWaris.push({
      nama: "Ibu",
      status: "Ashabul Furudh",
      fraksiText: adaAnak ? "1/6" : "1/3",
      fraksi: ibuFraksi,
    });
  }

  // Anak
  if (anakInfo) {
    if (anakInfo.mode === "ashabah") {
      for (let i = 0; i < jumlahAnakLaki; i++) {
        ahliWaris.push({
          nama: `Anak Laki-laki${jumlahAnakLaki > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabah",
          fraksiText: `${(anakInfo.fraksiLaki * 100).toFixed(1)}%`,
          fraksi: anakInfo.fraksiLaki,
        });
      }
      for (let i = 0; i < jumlahAnakPerempuan; i++) {
        ahliWaris.push({
          nama: `Anak Perempuan${jumlahAnakPerempuan > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabah",
          fraksiText: `${(anakInfo.fraksiPerempuan * 100).toFixed(1)}%`,
          fraksi: anakInfo.fraksiPerempuan,
        });
      }
    } else {
      // Hanya anak perempuan
      for (let i = 0; i < jumlahAnakPerempuan; i++) {
        ahliWaris.push({
          nama: `Anak Perempuan${jumlahAnakPerempuan > 1 ? " " + (i + 1) : ""}`,
          status: "Ashabul Furudh",
          fraksiText: jumlahAnakPerempuan > 1
            ? `${anakInfo.label} ÷ ${jumlahAnakPerempuan}`
            : anakInfo.label,
          fraksi: anakInfo.perOrang,
        });
      }
    }
  }

  // Koreksi 'aul: normalisasi bagian saat total furudh melebihi harta.
  const totalFraksiSebelumAul = ahliWaris.reduce((sum, aw) => sum + aw.fraksi, 0);
  const adaAul = totalFraksiSebelumAul > 1 + 1e-9;
  if (adaAul) ahliWaris.forEach((aw) => { aw.fraksi /= totalFraksiSebelumAul; aw.fraksiText = "Bagian disesuaikan ('aul)"; });

  // Tambahkan nominal
  ahliWaris.forEach((aw) => { aw.nominal = hartaBersih * aw.fraksi; });

  // PIE CHART DATA
  const pieData = ahliWaris.map((aw) => ({
    name: aw.nama,
    value: Math.round(aw.nominal),
    fraksi: aw.fraksi,
  }));

  const COLORS = ["rgb(var(--c-accent))", "rgb(var(--c-forest-800))", "rgb(var(--c-accent-text))", "rgb(var(--c-forest-50))", "rgb(var(--c-accent-ink))", "rgb(var(--c-muted))", "rgb(var(--c-charcoal))"];

  const pctTarget = targetWarisan > 0 ? Math.min(100, Math.round((Math.max(0, hartaBersih) / targetWarisan) * 100)) : 0;
  const kurangTarget = Math.max(0, targetWarisan - Math.max(0, hartaBersih));
  const totalNominalBagi = ahliWaris.reduce((sum, aw) => sum + aw.nominal, 0);
  const rp = (v) => "Rp " + formatIDR(Math.round(v || 0));
  const wSummary = { rows: [
    { label: "Metode pembagian", value: modeWarisan === "syariah" ? "Syariah (faraidh)" : "Umum" },
    { label: "Total aset", value: rp(totalAset) },
    { label: "Utang", value: rp(hutang) },
    { label: "Biaya pemakaman & kewajiban lain", value: rp(biayaPemakaman) },
    { label: "Harta bersih yang dibagi", value: rp(Math.max(0, hartaBersih)), strong: modeWarisan === "syariah" },
    { label: "Target warisan", value: rp(targetWarisan) },
    { label: kurangTarget > 0 ? "Kekurangan dari target" : "Target warisan tercapai", value: rp(kurangTarget), strong: modeWarisan !== "syariah" },
    ...(modeWarisan === "syariah" ? [{ label: "Jumlah ahli waris", value: `${ahliWaris.length} kelompok` }] : []),
  ] };
  const wDetail = modeWarisan === "syariah" && ahliWaris.length > 0 ? {
    head: ["Ahli waris", "Bagian", "Persentase", "Nominal"], weights: [34, 22, 18, 26],
    rows: [
      ...ahliWaris.map((aw) => ({ label: aw.nama, cells: [`${aw.nama}\n${aw.status}`, aw.fraksiText, `${(aw.fraksi * 100).toFixed(1).replace(".", ",")}%`, rp(aw.nominal)] })),
      { kind: "total", label: "Total dibagikan", cells: ["Total dibagikan", "", `${(totalNominalBagi / Math.max(1, hartaBersih) * 100).toFixed(1).replace(".", ",")}%`, rp(totalNominalBagi)] },
    ],
    note: (adaAul ? "Terjadi 'aul: bagian tiap ahli waris dikurangi secara proporsional. " : "") + "Simulasi edukatif; hasil dapat berbeda tergantung kondisi ahli waris. Untuk kasus lebih lengkap (saudara, kakek/nenek, wasiat), konsultasikan ke ahli faraidh atau Pengadilan Agama.",
  } : null;
  const modeBtn = (active) => ({
    flex: 1, minWidth: 0, padding: "8px 6px", borderRadius: 10, border: 0, cursor: "pointer",
    font: "inherit", fontSize: 12, fontWeight: 700,
    background: active ? "rgb(var(--c-accent))" : "rgb(var(--c-cream))",
    color: active ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-forest-800))",
  });
  const th = { padding: "6px 0", fontWeight: 600, color: "rgb(var(--c-forest-800))", fontSize: 11 };
  const td = { padding: "7px 0", fontSize: 12, fontWeight: 600, fontVariantNumeric: "tabular-nums" };

  return (
    <CalcLayout
      nextSteps={[
        kurangTarget > 0 ? <>Harta bersih masih kurang <b>Rp {formatIDR(Math.round(kurangTarget))}</b> dari target. Asuransi jiwa bisa menutup kekurangan ini.</> : "Harta bersih sudah mencapai target warisan.",
        "Simpan daftar aset dan utang di satu tempat agar keluarga mudah mengurusnya.",
        modeWarisan === "syariah" ? "Untuk kasus lebih lengkap (saudara, kakek/nenek, wasiat), konsultasikan ke ahli faraidh atau Pengadilan Agama." : "Pembagian ke tiap ahli waris (faraidh) hanya ditampilkan pada mode Syariah.",
      ]}
      primaryResults={[{label:isId?"TOTAL HARTA YANG DIBAGI":"TOTAL ESTATE TO DISTRIBUTE",value:formatIDR(Math.round(Math.max(0,hartaBersih))),sub:"Aset "+formatIDR(totalAset)+" − Hutang "+formatIDR(hutang)+" − Pemakaman "+formatIDR(biayaPemakaman)}]}
      calcId="warisan"
      onNavigate={onNavigate}
      onSave={() => onSaveResult({
        id: "warisan",
        title: "Perencanaan Warisan",
        value: modeWarisan === "umum"
          ? `Harta bersih ${formatIDR(Math.round(hartaBersih))} · ${pctTarget}% dari target`
          : `${ahliWaris.length} ahli waris · Total ${formatIDR(Math.round(totalNominalBagi))}`,
        plan: { type: "inheritance", targetAmount: modeWarisan === "umum" ? targetWarisan : totalAset, preparedAssets: totalAset - hutang, timeframe: 1 },
      })}
      inputs={
        <>
          <DataDiriStep n={1} idPrefix="warisan" name={personName} setName={setPersonName} age={personAge} setAge={setPersonAge} />
          <FormStep n={2} title="Metode pembagian" help="Faraidh: pembagian warisan menurut hukum Islam, dengan bagian yang sudah ditentukan untuk tiap ahli waris. Umum: hanya menghitung harta bersih dan kecukupannya terhadap target.">
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" onClick={() => setModeWarisan("umum")} style={modeBtn(modeWarisan === "umum")}>Umum</button>
            <button type="button" onClick={() => setModeWarisan("syariah")} style={modeBtn(modeWarisan === "syariah")}>Syariah (Faraidh)</button>
          </div>
          </FormStep>
          <FormStep n={3} title="Harta yang ditinggalkan" desc="Utang dan biaya dibayar lebih dulu sebelum harta dibagi.">
          <NumberInput label="Total Aset" prefix="Rp" value={totalAset} onChange={setTotalAset} step={50000000} />
          <NumberInput label="Hutang" prefix="Rp" value={hutang} onChange={setHutang} step={10000000} />
          <NumberInput label="Biaya Pemakaman & Kewajiban" help="Biaya pengurusan jenazah dan kewajiban lain yang harus diselesaikan lebih dulu sebelum harta dibagi ke ahli waris." prefix="Rp" value={biayaPemakaman} onChange={setBiayaPemakaman} step={5000000} />
          </FormStep>
          <FormStep n={4} title="Target warisan">
          <NumberInput label="Target Warisan" prefix="Rp" value={targetWarisan} onChange={setTargetWarisan} step={50000000} hint="Target digunakan untuk melihat kecukupan harta bersih." />
          </FormStep>
          {modeWarisan === "syariah" && (
            <FormStep n={5} title="Ahli waris yang masih hidup" desc="Kalkulator ini mencakup pasangan, anak, ayah, dan ibu.">
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))", marginBottom: 7 }}>Jenis Kelamin Pewaris</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button type="button" onClick={() => setGenderPewaris("laki")} style={modeBtn(genderPewaris === "laki")}>Laki-laki</button>
                  <button type="button" onClick={() => setGenderPewaris("perempuan")} style={modeBtn(genderPewaris === "perempuan")}>Perempuan</button>
                </div>
                <div style={{ fontSize: 11, marginTop: 5, lineHeight: 1.4, color: "rgb(var(--c-muted))" }}>Menentukan pasangan ahli waris: laki-laki → istri, perempuan → suami.</div>
              </div>
              {genderPewaris === "laki" ? (
                <Slider label="Jumlah Istri" value={jumlahIstri} onChange={setJumlahIstri} min={0} max={4} step={1} format={(v) => `${v}`} />
              ) : (
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={suamiHidup} onChange={(e) => setSuamiHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Suami masih hidup
                </label>
              )}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
                <Slider label="Anak Laki-laki" value={jumlahAnakLaki} onChange={setJumlahAnakLaki} min={0} max={10} step={1} format={(v) => `${v}`} />
                <Slider label="Anak Perempuan" value={jumlahAnakPerempuan} onChange={setJumlahAnakPerempuan} min={0} max={10} step={1} format={(v) => `${v}`} />
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 10 }}>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={ayahHidup} onChange={(e) => setAyahHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Ayah masih hidup
                </label>
                <label style={{ display: "flex", gap: 8, alignItems: "center", cursor: "pointer", fontSize: 13, fontWeight: 500 }}>
                  <input type="checkbox" checked={ibuHidup} onChange={(e) => setIbuHidup(e.target.checked)} style={{ width: 16, height: 16 }} /> Ibu masih hidup
                </label>
              </div>
            </FormStep>
          )}
        </>
      }
      results={<GriReportTables summary={wSummary} detail={wDetail} />}
      reportOverride={griReport("warisan", wSummary, wDetail)}
    />
  );
}

// Simple Pie Chart Component
function SimplePieChart({ data, colors }) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  if (!data.length || total <= 0) return null;

  let currentAngle = -90;
  const slices = data.map((item, idx) => {
    const percentage = item.value / total;
    const sliceAngle = percentage * 360;
    const startAngle = currentAngle;
    const endAngle = currentAngle + sliceAngle;
    currentAngle = endAngle;
    const startRad = (startAngle * Math.PI) / 180;
    const endRad = (endAngle * Math.PI) / 180;
    const x1 = 100 + 80 * Math.cos(startRad);
    const y1 = 100 + 80 * Math.sin(startRad);
    const x2 = 100 + 80 * Math.cos(endRad);
    const y2 = 100 + 80 * Math.sin(endRad);
    const largeArc = sliceAngle > 180 ? 1 : 0;
    const pathData = `M 100 100 L ${x1} ${y1} A 80 80 0 ${largeArc} 1 ${x2} ${y2} Z`;
    return <path key={idx} d={pathData} fill={colors[idx % colors.length]} stroke="rgb(var(--c-surface))" strokeWidth="1.5" />;
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 16, alignItems: "center", width: "100%", minWidth: 0 }}>
      <svg role="img" aria-label="Inheritance distribution chart" viewBox="0 0 200 200" style={{ display: "block", width: "min(100%, 220px)", height: "auto", aspectRatio: "1 / 1", flex: "0 1 auto" }}>
        {slices}
      </svg>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 9, width: "100%", minWidth: 0 }}>
        {data.map((item, idx) => (
          <div key={idx} style={{ display: "flex", gap: 8, alignItems: "center", minWidth: 0, fontSize: 12, color: "rgb(var(--c-charcoal))" }}>
            <span aria-hidden="true" style={{ width: 11, height: 11, borderRadius: 3, background: colors[idx % colors.length], flex: "0 0 11px" }} />
            <span style={{ flex: "1 1 auto", minWidth: 0, overflowWrap: "anywhere" }}>{item.name}</span>
            <span style={{ flex: "0 0 auto", fontWeight: 700, color: "rgb(var(--c-forest-800))", fontVariantNumeric: "tabular-nums" }}>{(item.fraksi * 100).toFixed(1).replace(".", ",")}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// 9. ZAKAT CALCULATOR
// ============================================================
function ZakatCalc({ onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);
  const isId = language === "id";
  const [tab, setTab] = useSaved("zakat:tab", "income");
  const [income, setIncome] = useSaved("zakat:income", 20000000);
  const [basis, setBasis] = useSaved("zakat:basis", "gross");
  const [basicNeeds, setBasicNeeds] = useSaved("zakat:basicNeeds", 9000000);
  const [goldPrice, setGoldPrice] = useSaved("zakat:goldPrice", 2500000);
  const [rate, setRate] = useSaved("zakat:rate", 2.5);
  const [showIncomeInfo, setShowIncomeInfo] = React.useState(false);
  const [savings, setSavings] = useSaved("zakat:savings", 60000000);
  const [investments, setInvestments] = useSaved("zakat:investments", 120000000);
  const [goldSilver, setGoldSilver] = useSaved("zakat:goldSilver", 30000000);
  const [receivables, setReceivables] = useSaved("zakat:receivables", 0);
  const [debts, setDebts] = useSaved("zakat:debts", 10000000);
  const [showDebtInfo, setShowDebtInfo] = React.useState(false);
  const [personName, setPersonName] = useSaved("zakat:personName", "");
  const [personAge, setPersonAge] = useSaved("zakat:personAge", "");
  const [waqfTarget, setWaqfTarget] = useSaved("zakat:waqfTarget", 100000000);
  const [waqfHave, setWaqfHave] = useSaved("zakat:waqfHave", 20000000);
  const [waqfYearsPlan, setWaqfYearsPlan] = useSaved("zakat:waqfYearsPlan", 10);
  const [waqfInflation, setWaqfInflation] = useSaved("zakat:waqfInflation", 5);
  const [waqfReturn, setWaqfReturn] = useSaved("zakat:waqfReturn", 6);

  const fmt = (n) => formatIDR(Math.round(Number.isFinite(n) ? n : 0));
  const pct = (n) => `${Number(n).toLocaleString(isId ? "id-ID" : "en-US", { maximumFractionDigits: 1 })}%`;
  const monthlyNisab = 85 * goldPrice / 12;
  const incomeBasis = basis === "gross" ? income : Math.max(0, income - basicNeeds);
  const monthlyZakat = incomeBasis >= monthlyNisab ? incomeBasis * rate / 100 : 0;
  const annualZakat = monthlyZakat * 12;
  const totalAssets = savings + investments + goldSilver + receivables;
  const netWealth = Math.max(0, totalAssets - debts);
  const maalNisab = 85 * goldPrice;
  const maalZakat = netWealth >= maalNisab ? netWealth * 0.025 : 0;
  // Wakaf, sama dengan AWPS: selisih wakaf dikumpulkan dengan imbal hasil bersih
  // (harapan hasil investasi syariah - inflasi). Tahunan = anuitas tahunan, bulanan = anuitas
  // bulanan dengan imbal hasil bersih / 12 selama tenor x 12 bulan.
  // Contoh AWPS: 800 jt, 5 th, inflasi 3%, hasil 6% -> 150.683.657/thn dan 12.374.953/bln.
  const waqfN = Math.max(0, Math.round(waqfYearsPlan));
  const waqfGap = Math.max(0, waqfTarget - waqfHave);
  const waqfR = (waqfReturn - waqfInflation) / 100;
  const waqfRm = waqfR / 12;
  const waqfAnnual = waqfN > 0 && waqfGap > 0 ? (waqfR !== 0 ? waqfGap * waqfR / (Math.pow(1 + waqfR, waqfN) - 1) : waqfGap / waqfN) : 0;
  const waqfMonthly = waqfN > 0 && waqfGap > 0 ? (waqfRm !== 0 ? waqfGap * waqfRm / (Math.pow(1 + waqfRm, waqfN * 12) - 1) : waqfGap / (waqfN * 12)) : 0;
  const waqfProtected = waqfGap;
  const waqfLegacy = waqfGap;
  const ageNum = Number(String(personAge).replace(",", "."));
  const waqfRows = [];
  { let bal = 0; for (let t = 1; t <= Math.min(waqfN, 40); t++) { const ret = bal * waqfR; bal += ret + waqfAnnual; waqfRows.push({ t, age: ageNum > 0 ? Math.round(ageNum) + t : null, ret, bal, need: waqfGap }); } }
  const pctId = (n) => `${Number(n).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%`;
  const rpZ = (v) => `Rp ${fmt(v)}`;
  const waqfSummary = [
    { label: "Berniat wakaf uang", value: rpZ(waqfTarget) },
    { label: "Dana wakaf yang telah disiapkan saat ini", value: rpZ(waqfHave) },
    { label: "Selisih wakaf uang", value: rpZ(waqfGap) },
    { label: "Tenor tahapan wakaf uang tahunan", value: `${waqfN} tahun` },
    { label: "Tahapan wakaf uang tahunan", value: rpZ(waqfAnnual) },
    { label: "Tahapan wakaf uang bulanan", value: rpZ(waqfMonthly), strong: true },
    { label: "Manfaat asuransi* wakaf", value: rpZ(waqfProtected) },
    { label: "Warisan* wakaf uang", value: rpZ(waqfLegacy) },
    { kind: "group", label: "Asumsi" },
    { label: "Perkiraan tingkat inflasi", value: pctId(waqfInflation) },
    { label: "Harapan hasil investasi syariah", value: pctId(waqfReturn) },
  ];
  const waqfNote = "*Ketentuan Fatwa DSN dan Hukum Waris.";
  const zakatNote = "Simulasi edukatif. Konfirmasi nisab dan haul ke lembaga zakat resmi (BAZNAS atau LAZ).";
  const zTables = tab === "income" ? {
    key: "zakat-income",
    summary: { rows: [
      { label: "Penghasilan per bulan", value: rpZ(income) },
      { label: "Dasar perhitungan", value: basis === "gross" ? "Penghasilan bruto" : "Penghasilan netto (setelah kebutuhan pokok)" },
      { label: "Harga emas per gram", value: rpZ(goldPrice) },
      { label: "Nisab per bulan (85 g emas / 12)", value: rpZ(monthlyNisab) },
      { label: "Status", value: incomeBasis >= monthlyNisab ? "Wajib zakat" : "Belum wajib zakat" },
      { label: "Tarif zakat", value: pctId(rate) },
      { label: "Zakat penghasilan per bulan", value: rpZ(monthlyZakat), strong: true },
      { label: "Zakat penghasilan per tahun", value: rpZ(annualZakat) },
    ], note: zakatNote },
    detail: { head: ["Keterangan", "Per bulan", "Per tahun"], weights: [46, 27, 27], rows: [
      { label: "Penghasilan", cells: ["Penghasilan", rpZ(income), rpZ(income * 12)] },
      ...(basis === "gross" ? [] : [{ label: "Kebutuhan pokok", cells: ["Dikurangi kebutuhan pokok", rpZ(basicNeeds), rpZ(basicNeeds * 12)] }]),
      { kind: "subtotal", label: "Dasar zakat", cells: ["Dasar perhitungan zakat", rpZ(incomeBasis), rpZ(incomeBasis * 12)] },
      { label: "Nisab", cells: ["Nisab (85 g emas)", rpZ(monthlyNisab), rpZ(monthlyNisab * 12)] },
      { kind: "total", label: "Zakat", cells: [`Zakat penghasilan (${pctId(rate)})`, rpZ(monthlyZakat), rpZ(annualZakat)] },
    ], note: "Zakat penghasilan wajib bila dasar perhitungan mencapai nisab. Zakat yang dibayar ke lembaga resmi dapat menjadi pengurang penghasilan bruto saat lapor SPT." },
  } : tab === "maal" ? {
    key: "zakat-maal",
    summary: { rows: [
      { label: "Total harta (sudah 1 tahun / haul)", value: rpZ(totalAssets) },
      { label: "Utang jatuh tempo", value: rpZ(debts) },
      { label: "Harta bersih", value: rpZ(netWealth) },
      { label: "Harga emas per gram", value: rpZ(goldPrice) },
      { label: "Nisab (85 g emas)", value: rpZ(maalNisab) },
      { label: "Status", value: netWealth >= maalNisab ? "Wajib zakat" : "Belum wajib zakat" },
      { label: "Zakat maal (2,5%)", value: rpZ(maalZakat), strong: true },
    ], note: zakatNote },
    detail: { rows: [
      { label: "Tabungan & deposito", value: rpZ(savings) },
      { label: "Investasi", value: rpZ(investments) },
      { label: "Emas & perak", value: rpZ(goldSilver) },
      { label: "Piutang yang bisa ditagih", value: rpZ(receivables) },
      { kind: "subtotal", label: "Total harta", value: rpZ(totalAssets) },
      { label: "Dikurangi utang jatuh tempo", value: rpZ(debts) },
      { kind: "subtotal", label: "Harta bersih", value: rpZ(netWealth) },
      { kind: "total", label: "Zakat maal (2,5% x harta bersih)", value: rpZ(maalZakat) },
    ], note: "Zakat maal wajib bila harta bersih mencapai nisab dan sudah dimiliki penuh selama satu tahun hijriah (haul)." },
  } : {
    key: "zakat-waqf",
    summary: { rows: waqfSummary, note: waqfNote },
    detail: { head: ["Tahun", "Tahapan tahunan", "Hasil investasi bersih", "Saldo dana wakaf", "Selisih wakaf"], weights: [20, 20, 20, 20, 20],
      rows: waqfRows.map((r) => ({ label: `Tahun ke-${r.t}`, cells: [`Tahun ke-${r.t}${r.age ? `\nusia ${r.age}` : ""}`, rpZ(waqfAnnual), rpZ(r.ret), rpZ(r.bal), rpZ(r.need)] })),
      note: `Saldo di akhir tahun. Hasil investasi bersih = harapan hasil investasi syariah ${pctId(waqfReturn)} dikurangi inflasi ${pctId(waqfInflation)}. Tahapan bulanan dihitung terpisah dengan hasil bersih per bulan, jadi tidak sama dengan tahunan dibagi 12. Wakaf bersifat sukarela, tidak termasuk kewajiban zakat.` },
  };
  const waqfReport = griReport(zTables.key, zTables.summary, zTables.detail);
  const tabButton = (key, label) => <button type="button" aria-pressed={tab === key} onClick={() => setTab(key)} style={{ minWidth: 0, padding: "10px 5px", borderRadius: 10, border: tab === key ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: tab === key ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: tab === key ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700, lineHeight: 1.3, overflowWrap: "anywhere", cursor: "pointer" }}>{label}</button>;
  const infoButton = (open, toggle, label) => <button type="button" aria-label={label} aria-expanded={open} onClick={toggle} style={{ width: 20, height: 20, flex: "0 0 20px", borderRadius: 999, border: "1px solid rgb(var(--c-border))", background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", font: "inherit", fontSize: 12, fontWeight: 800, cursor: "pointer", padding: 0 }}>!</button>;
  const infoBoxStyle = { padding: "10px 12px", borderRadius: 10, background: "rgb(var(--c-cream))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-charcoal))", fontSize: 11, lineHeight: 1.5, overflowWrap: "anywhere" };
  const noteStyle = { padding: "10px 12px", borderRadius: 10, background: "rgb(var(--c-cream))", color: "rgb(var(--c-forest-800))", fontSize: 11, lineHeight: 1.5 };
  const summaryTitle = { margin: "0 0 8px", fontSize: 14, color: "rgb(var(--c-charcoal))" };
  const statusChip = (due) => <span style={{ display: "inline-flex", alignItems: "center", padding: "5px 9px", borderRadius: 999, background: "rgb(var(--c-forest-50))", border: "1px solid rgb(var(--c-border))", color: "rgb(var(--c-forest-800))", fontSize: 11, fontWeight: 700 }}>{due ? (isId ? "Wajib zakat" : "Zakat due") : (isId ? "Belum wajib" : "Not yet due")}</span>;
  const saveValue = tab === "income" ? `${fmt(monthlyZakat)}/bln` : tab === "maal" ? fmt(maalZakat) : `${fmt(waqfMonthly)} /bln · ${waqfN} ${isId ? "tahun" : "years"}`;

  return <CalcLayout
    inputs={<>
      <FormStep n={1} title={isId ? "Data diri" : "Personal details"}>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)", gap: 10 }}>
        <div className="wp-calc-field">
          <label htmlFor="zakat-person-name" className="wp-calc-label">{isId ? "Nama" : "Name"}</label>
          <input id="zakat-person-name" data-report-field="Nama" type="text" value={personName} maxLength={40} onChange={(e) => setPersonName(e.target.value)} placeholder={isId ? "Nama" : "Name"} style={{ width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 }} />
        </div>
        <div className="wp-calc-field">
          <label htmlFor="zakat-person-age" className="wp-calc-label">{isId ? "Usia" : "Age"}</label>
          <input id="zakat-person-age" data-report-field="Usia" data-report-suffix="tahun" type="text" inputMode="numeric" value={personAge} maxLength={3} onChange={(e) => setPersonAge(e.target.value.replace(/[^0-9]/g, ""))} placeholder={isId ? "tahun" : "years"} style={{ width: "100%", boxSizing: "border-box", padding: "0 13px", fontSize: 13 }} />
        </div>
      </div>
      </FormStep>
      <FormStep n={2} title={isId ? "Mau hitung apa?" : "What do you want to calculate?"}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,minmax(0,1fr))", gap: 6 }}>
        {tabButton("income", isId ? "Zakat Penghasilan" : "Income Zakat")}
        {tabButton("maal", isId ? "Zakat Maal" : "Wealth Zakat (Zakat Maal)")}
        {tabButton("waqf", isId ? "Wakaf" : "Waqf")}
      </div>
      </FormStep>
      <FormStep n={3} title={tab === "income" ? (isId ? "Penghasilan bulanan" : "Monthly income") : tab === "maal" ? (isId ? "Harta yang sudah tersimpan 1 tahun (haul)" : "Wealth held for one year (haul)") : (isId ? "Perhitungan perencanaan wakaf" : "Waqf planning")} help={tab === "maal" ? (isId ? "Haul: harta sudah dimiliki penuh selama satu tahun hijriah. Zakat maal wajib bila harta bersih mencapai nisab dan sudah haul." : "Haul: wealth fully owned for one lunar (hijri) year. Zakat maal is due once net wealth reaches the nisab and has completed a haul.") : tab === "waqf" ? (isId ? "Wakaf uang: menyerahkan uang untuk dikelola nazhir (pengelola wakaf) dan hasilnya dimanfaatkan untuk kepentingan umum, sementara pokoknya tetap terjaga." : "Cash waqf: money handed to a nazhir (waqf manager) to be managed so its proceeds serve the public while the principal is preserved.") : undefined}>
      {tab === "income" && <>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Penghasilan / bulan" : "Income / month"}</span>
            {infoButton(showIncomeInfo, () => setShowIncomeInfo(!showIncomeInfo), isId ? "Penjelasan bruto dan netto" : "Gross and net explanation")}
          </div>
          {showIncomeInfo && <div style={{ ...infoBoxStyle, marginBottom: 9 }}>{isId ? "Ulama berbeda pendapat. Bruto: dihitung dari seluruh penghasilan kotor sebelum dikurangi apa pun. Netto: dihitung dari penghasilan setelah dikurangi kebutuhan pokok. Isi sesuai pendapat yang kamu ikuti." : "Scholars differ in opinion. Gross: calculated from all income before any deductions. Net: calculated after deducting basic needs. Choose according to the opinion you follow."}</div>}
          <NumberInput label="" prefix="Rp" value={income} onChange={setIncome} step={500000} />
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", gap: 8 }}>
          <button type="button" aria-pressed={basis === "gross"} onClick={() => setBasis("gross")} style={{ padding: 9, borderRadius: 10, border: basis === "gross" ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: basis === "gross" ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: basis === "gross" ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700 }}>{isId ? "Bruto" : "Gross"}</button>
          <button type="button" aria-pressed={basis === "net"} onClick={() => setBasis("net")} style={{ padding: 9, borderRadius: 10, border: basis === "net" ? "1px solid rgb(var(--c-accent))" : "1px solid rgb(var(--c-border))", background: basis === "net" ? "rgb(var(--c-accent))" : "rgb(var(--c-surface))", color: basis === "net" ? "rgb(var(--c-accent-ink))" : "rgb(var(--c-charcoal))", font: "inherit", fontSize: 12, fontWeight: 700 }}>{isId ? "Netto" : "Net"}</button>
        </div>
        {basis === "net" && <NumberInput label={isId ? "Kebutuhan pokok / bulan" : "Basic needs / month"} prefix="Rp" value={basicNeeds} onChange={setBasicNeeds} step={500000} />}
      </>}
      {tab === "maal" && <>
        <NumberInput label={isId ? "Tabungan & kas" : "Savings & cash"} prefix="Rp" value={savings} onChange={setSavings} step={1000000} />
        <NumberInput label={isId ? "Investasi (reksa dana, saham, sukuk)" : "Investments (mutual funds, stocks, sukuk)"} prefix="Rp" value={investments} onChange={setInvestments} step={1000000} />
        <NumberInput label={isId ? "Emas & perak" : "Gold & silver"} prefix="Rp" value={goldSilver} onChange={setGoldSilver} step={1000000} />
        <NumberInput label={isId ? "Piutang lancar" : "Current receivables"} prefix="Rp" value={receivables} onChange={setReceivables} step={1000000} />
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 7 }}>
            <span style={{ fontSize: 12, fontWeight: 600, color: "rgb(var(--c-forest-800))" }}>{isId ? "Utang jatuh tempo" : "Debts due"}</span>
            {infoButton(showDebtInfo, () => setShowDebtInfo(!showDebtInfo), isId ? "Penjelasan utang jatuh tempo" : "Explanation of debts due")}
          </div>
          {showDebtInfo && <div style={{ ...infoBoxStyle, marginBottom: 9 }}>{isId ? "Utang yang harus dibayar dalam waktu dekat. Sebagian ulama membolehkannya dikurangkan dari total harta sebelum dihitung zakat." : "Debts payable in the near future. Some scholars allow these to be deducted from total assets before calculating zakat."}</div>}
          <NumberInput label="" prefix="Rp" value={debts} onChange={setDebts} step={1000000} />
        </div>
      </>}
      {tab === "waqf" && <>
        <NumberInput label={isId ? "Berniat wakaf uang Anda" : "Waqf target"} prefix="Rp" value={waqfTarget} onChange={setWaqfTarget} step={1000000} />
        <NumberInput label={isId ? "Berapa dana wakaf yang telah disiapkan saat ini?" : "Waqf funds already set aside"} prefix="Rp" value={waqfHave} onChange={setWaqfHave} step={1000000} />
        <div className="wp-calc-field" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", fontSize: 12 }}>
          <span style={{ color: "rgb(var(--c-forest-800))", fontWeight: 600 }}>{isId ? "Berapa selisih wakaf uang" : "Waqf shortfall"}</span>
          <b style={{ fontVariantNumeric: "tabular-nums" }}>Rp {fmt(waqfGap)}</b>
        </div>
        <Slider label={isId ? "Tenor tahapan wakaf uang tahunan" : "Saving period"} value={waqfYearsPlan} onChange={setWaqfYearsPlan} min={1} max={30} step={1} format={(v) => `${v} ${isId ? "tahun" : "years"}`} />
        <Slider label={isId ? "Perkiraan tingkat inflasi" : "Inflation per year"} value={waqfInflation} onChange={setWaqfInflation} min={0} max={15} step={0.5} format={pct} />
        <Slider label={isId ? "Harapan hasil investasi syariah" : "Expected sharia investment return"} value={waqfReturn} onChange={setWaqfReturn} min={0} max={15} step={0.5} format={pct} />
        {[[isId ? "Tahapan wakaf uang tahunan" : "Annual waqf instalment", waqfAnnual], [isId ? "Tahapan wakaf uang bulanan" : "Monthly waqf instalment", waqfMonthly], [isId ? "Manfaat asuransi* wakaf" : "Waqf insurance benefit*", waqfProtected], [isId ? "Warisan* wakaf uang" : "Cash waqf legacy*", waqfLegacy]].map(([l, v]) => <div key={l} className="wp-calc-field" style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "10px 12px", borderRadius: 12, background: "rgb(var(--c-cream))", fontSize: 12 }}>
          <span style={{ color: "rgb(var(--c-forest-800))", fontWeight: 600 }}>{l}</span>
          <b style={{ fontVariantNumeric: "tabular-nums" }}>Rp {fmt(v)}</b>
        </div>)}
        <div style={{ fontSize: 11, color: "rgb(var(--c-muted))" }}>{isId ? "*Ketentuan Fatwa DSN dan Hukum Waris." : "*Subject to DSN fatwa and Islamic inheritance law."}</div>
      </>}
      </FormStep>
      {tab !== "waqf" && <FormStep n={4} title={isId ? "Nisab" : "Nisab"} help={isId ? "Nisab = batas minimal harta yang wajib dizakati. Kalkulator ini memakai 85 gram emas × harga emas per gram (per tahun); untuk zakat penghasilan dibagi 12 per bulan. BAZNAS menetapkan angka nisab rupiah setiap tahun, cek di baznas.go.id." : "Nisab = the minimum wealth on which zakat is due. This calculator uses 85 grams of gold × the gold price per gram (per year); for income zakat it is divided by 12 per month. BAZNAS sets the rupiah nisab each year; check baznas.go.id."}>
      {tab === "income" && <>
        <NumberInput label={isId ? "Harga emas per gram" : "Gold price per gram"} prefix="Rp" value={goldPrice} onChange={setGoldPrice} step={50000} hint={isId ? "Contoh, isi harga emas terkini. Nisab = 85 gram emas." : "Example; enter the current gold price. Nisab = 85 grams of gold."} />
        <Slider label={isId ? "Tarif zakat" : "Zakat rate"} help={isId ? "Tarif zakat penghasilan yang umum dipakai adalah 2,5%." : "The commonly used income zakat rate is 2.5%."} value={rate} onChange={setRate} min={0} max={10} step={0.5} format={pct} />
      </>}
      {tab === "maal" && <>
        <NumberInput label={isId ? "Harga emas per gram" : "Gold price per gram"} prefix="Rp" value={goldPrice} onChange={setGoldPrice} step={50000} hint={isId ? "Nisab = 85 gram emas." : "Nisab = 85 grams of gold."} />
      </>}
      </FormStep>}
    </>}
    results={<GriReportTables summary={zTables.summary} detail={zTables.detail} />}
    onSave={() => onSaveResult({ id: "zakat", title: isId ? "Zakat dan Wakaf" : "Zakat and Waqf", value: saveValue, plan: null })}
    onNavigate={onNavigate}
    primaryResults={tab==="income"?([{label:isId?"ZAKAT PER TAHUN":"ANNUAL INCOME ZAKAT",value:fmt(annualZakat),sub:incomeBasis>=monthlyNisab?(isId?"Sudah mencapai nisab":"Above nisab"):(isId?"Belum mencapai nisab":"Below nisab")},{label:isId?"ZAKAT PER BULAN":"MONTHLY INCOME ZAKAT",value:fmt(monthlyZakat),sub:isId?"Dasar perhitungan penghasilan":"Based on income"}]):tab==="maal"?([{label:isId?"ZAKAT MAAL":"WEALTH ZAKAT",value:fmt(maalZakat),sub:netWealth>=maalNisab?(isId?"Sudah mencapai nisab":"Above nisab"):(isId?"Belum mencapai nisab":"Below nisab")},{label:isId?"SETARA PER BULAN":"MONTHLY EQUIVALENT",value:fmt(maalZakat/12),sub:isId?"Zakat maal dibayar setahun sekali":"Wealth zakat is paid annually"}]):([{label:isId?"TAHAPAN WAKAF UANG BULANAN":"MONTHLY WAQF INSTALMENT",value:fmt(waqfMonthly),sub:isId?`Selama ${waqfN} tahun · Rp ${fmt(waqfAnnual)}/tahun`:`For ${waqfN} years · Rp ${fmt(waqfAnnual)}/year`},{label:isId?"SELISIH WAKAF UANG":"WAQF SHORTFALL",value:fmt(waqfGap),sub:isId?`Hasil bersih ${pctId(waqfReturn - waqfInflation)} per tahun`:`Net return ${pctId(waqfReturn - waqfInflation)} per year`}])}
    nextSteps={tab === "income"
      ? (monthlyZakat > 0
        ? [isId ? <>Salurkan <b>Rp {fmt(monthlyZakat)}/bulan</b> lewat BAZNAS atau LAZ resmi supaya mendapat bukti setor zakat.</> : <>Pay <b>Rp {fmt(monthlyZakat)}/month</b> through BAZNAS or an official LAZ to get a zakat receipt.</>,
           isId ? "Simpan bukti setor: zakat yang dibayar ke lembaga zakat resmi dapat menjadi pengurang penghasilan bruto saat lapor SPT." : "Keep the receipts: zakat paid to an official zakat body can be deducted from gross income in your tax return."]
        : [isId ? <>Penghasilan belum mencapai nisab bulanan <b>Rp {fmt(monthlyNisab)}</b>, jadi belum wajib zakat penghasilan. Infak dan sedekah tetap bisa kapan saja.</> : <>Income is below the monthly nisab of <b>Rp {fmt(monthlyNisab)}</b>, so income zakat isn't due yet. You can still give charity anytime.</>])
      : tab === "maal"
        ? (maalZakat > 0
          ? [isId ? <>Bayar zakat maal <b>Rp {fmt(maalZakat)}</b> saat haul (1 tahun hijriah) tercapai, lewat BAZNAS atau LAZ resmi.</> : <>Pay <b>Rp {fmt(maalZakat)}</b> of zakat maal when the haul (one hijri year) is complete, through BAZNAS or an official LAZ.</>,
             isId ? "Catat tanggal haul-mu di Kalender supaya tidak terlewat tahun depan." : "Note your haul date in the Calendar so you don't miss it next year."]
          : [isId ? <>Harta bersih masih kurang <b>Rp {fmt(Math.max(0, maalNisab - netWealth))}</b> dari nisab, jadi belum wajib zakat maal.</> : <>Net wealth is <b>Rp {fmt(Math.max(0, maalNisab - netWealth))}</b> below the nisab, so zakat maal isn't due yet.</>])
        : (waqfAnnual > 0
          ? [isId ? <>Sisihkan <b>Rp {fmt(waqfMonthly)}/bulan</b> selama {waqfN} tahun supaya target wakaf tercapai.</> : <>Set aside <b>Rp {fmt(waqfMonthly)}/month</b> for {waqfN} years to reach your waqf target.</>,
             isId ? "Salurkan lewat nazhir wakaf uang yang terdaftar di Badan Wakaf Indonesia (BWI)." : "Give through a cash-waqf nazhir registered with Badan Wakaf Indonesia (BWI)."]
          : [isId ? "Dana wakaf yang terkumpul sudah memenuhi target." : "Your waqf funds already meet the target."])}
      reportOverride={waqfReport}
      calcId="zakat"
    relatedId={null}
  />;
}


function PrimaryResultCard({ slides = [] }) {
  const [active, setActive] = React.useState(0);
  const ref = React.useRef(null);
  React.useEffect(() => { const el = ref.current; if (!el) return; el.scrollLeft = 0; setActive(0); }, [slides.length, slides.map((s) => s.label).join("|")]);
  const onScroll = (event) => { const el = event.currentTarget; const step = el.clientWidth + 12; setActive(Math.max(0, Math.min(slides.length - 1, Math.round(el.scrollLeft / step)))); };
  if (!slides.length) return null;
  return <div className="wp-calc-primary-wrap"><div ref={ref} className="wp-calc-primary-scroller" onScroll={onScroll} aria-label="Hasil utama">
    {slides.map((slide,index)=><div className="wp-calc-primary-slide" key={index}><div className="wp-calc-primary-head"><span>{slide.label}</span>{slides.length>1&&<span>{index+1}/{slides.length}</span>}</div><div className="wp-calc-primary-value">{slide.value}</div>{slide.sub&&<div className="wp-calc-primary-sub">{slide.sub}</div>}</div>)}
  </div>{slides.length>1&&<div className="wp-calc-primary-dots" aria-hidden="true">{slides.map((_,index)=><span key={index} className={index===active?"on":""}/>)}</div>}</div>;
}

// Label hasil lama ditulis KAPITAL; tampilkan dalam huruf kalimat tanpa mengubah singkatan.
const KEEP_UPPER = new Set(["KPR", "PPR", "DSR", "DP", "UP", "BPIH", "PRO", "AI"]);
function resultLabel(label) {
  const text = String(label || "");
  if (text !== text.toUpperCase()) return text;
  return text.toLowerCase().split(" ").map((word, index) => {
    const bare = word.replace(/[^a-z]/gi, "").toUpperCase();
    if (KEEP_UPPER.has(bare)) return word.toUpperCase();
    return index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word;
  }).join(" ");
}

function CalcLayout({ inputs, results, primaryResults = [], onSave, onNavigate, calcId, nextSteps = [], heroVariant = "default", reportOverride = undefined }) {
  const [saved, setSaved] = React.useState(false);
  const [language, setLanguage] = React.useState(getAppLanguage());

  React.useEffect(() => {
    const updateLanguage = () => {
      setLanguage(getAppLanguage());
    };

    window.addEventListener("wealthplanner:language-changed", updateLanguage);

    return () => {
      window.removeEventListener(
        "wealthplanner:language-changed",
        updateLanguage
      );
    };
  }, []);

  const isId = language === "id";

  const copy = isId
    ? {
        input: "Input",
        autoUpdate: "auto-update",
        results: "Hasil Perhitungan",
        save: "Simpan Hasil",
        saved: "Tersimpan",
        protect: "Lindungi Rencana",
        live: "Ikut berubah",
        detail: "Rincian hasil",
        seeResult: "Lihat hasil",
        next: "Langkah berikutnya",
        disclaimer: "Hasil adalah simulasi edukatif berdasarkan angka yang kamu isi, bukan penawaran produk.",
      }
    : {
        input: "Input",
        autoUpdate: "auto-update",
        results: "Calculation Results",
        save: "Save Result",
        saved: "Saved",
        protect: "Protect Plan",
        live: "Updates live",
        detail: "Result details",
        seeResult: "See result",
        next: "Next steps",
        disclaimer: "Results are educational estimates based on the numbers you enter, not a product offer.",
      };

  const save = () => {
    if (!saved) {
      onSave();
      setSaved(true);
      setTimeout(() => setSaved(false), 1800);
    }
  };

  const goProtection = () => {
    save();
    onNavigate({ name: "protection", calculatorId: calcId });
  };

  const [first, ...rest] = primaryResults;
  const resultsRef = React.useRef(null);
  const layoutRef = React.useRef(null);
  const [reportOpen, setReportOpen] = React.useState(false);
  const meta = CALCULATOR_META.find((x) => x.id === calcId);
  const getReport = React.useCallback(() => {
    const base = collectReportFromDom(layoutRef.current, {
      calculatorId: calcId,
      calculatorTitle: calcId === "rumah" ? "Rumah & KPR" : (meta?.title || "Kalkulator"),
    });
    return reportOverride ? { ...base, ...reportOverride() } : base;
  }, [calcId, meta, reportOverride]);
  const scrollToResults = () => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="wp-calc-layout" ref={layoutRef}>
      <div className="wp-calc-grid">
        <div className="wp-calc-input-card">
          <div className="wp-calc-input-head">
            <h3>{copy.input}</h3>
            <Tag>{copy.autoUpdate}</Tag>
          </div>
          <div className="wp-calc-input-body">{inputs}</div>
        </div>

        <div className="wp-calc-results-column" ref={resultsRef}>
          {first && heroVariant === "list" && <section className="wp-calc-hero wp-calc-hero--list" aria-live="polite">
            <div className="wp-calc-hero-title">{first.label}</div>
            <div className="wp-calc-hero-value">{first.value}</div>
            {rest.length > 0 && <div className="wp-calc-hero-list">
              {rest.map((row, index) => <div key={index} className={"wp-calc-hero-li" + (row.strong ? " strong" : "")}>
                <span>{row.label}</span>
                <b>{row.value}</b>
              </div>)}
            </div>}
          </section>}
          {first && heroVariant !== "list" && <section className="wp-calc-hero" aria-live="polite">
            <div className="wp-calc-hero-top"><span>{resultLabel(first.label)}</span><span className="wp-calc-live">{copy.live}</span></div>
            <div className="wp-calc-hero-value">{first.value}</div>
            {first.sub && <p className="wp-calc-hero-sub">{first.sub}</p>}
            {first.extra}
            {rest.length > 0 && <div className="wp-calc-hero-rows">
              {rest.map((slide, index) => <div key={index} className="wp-calc-hero-row">
                <span>{resultLabel(slide.label)}{slide.sub && <small>{slide.sub}</small>}</span>
                <b>{slide.value}</b>
              </div>)}
            </div>}
          </section>}
          {first && <button type="button" className="gri-report-btn" onClick={() => setReportOpen(true)}>
            <Download size={17} />
            <span><b>{isId ? "Unduh Laporan PDF" : "Download PDF Report"}</b><small>{isId ? "Ringkasan hitungan + langkah berikutnya" : "Calculation summary + next steps"}</small></span>
          </button>}
          {nextSteps.filter(Boolean).length > 0 && <section className="wp-calc-next" aria-label={copy.next}>
            <h4>{copy.next}</h4>
            <ol>{nextSteps.filter(Boolean).map((step, index) => <li key={index}><i>{index + 1}</i><span>{step}</span></li>)}</ol>
          </section>}
          <div className="wp-calc-actions">
            <Button variant="secondary" size="sm" onClick={save} icon={saved ? <Check size={14} /> : <Plus size={14} />}>
              {saved ? copy.saved : copy.save}
            </Button>
            {calcId !== "insurance" && <Button variant="primary" size="sm" onClick={goProtection} iconRight={<ArrowRight size={14} />}>{copy.protect}</Button>}
          </div>
          <p className="wp-calc-disclaimer">{copy.disclaimer}</p>
        </div>
      </div>
      <div className="wp-calc-output-card">
        <h3>{copy.detail}</h3>
        <div className="wp-calc-output-detail">{results}</div>
      </div>
      <LeadReportModal open={reportOpen} onClose={() => setReportOpen(false)} getReport={getReport} />
      {first && <div className="wp-calc-mobile-bar">
        <div className="min-w-0"><span>{resultLabel(first.label)}</span><b>{first.value}</b></div>
        <button type="button" className="gri-mobile-pdf" onClick={() => setReportOpen(true)}><Download size={14} /> PDF</button>
        <button type="button" onClick={scrollToResults}>{copy.seeResult}</button>
      </div>}

      <style>{`
.wp-calculator{--calc-bg:#F4F5F7;--calc-card:#FFFFFF;--calc-border:#E5E7EB;--calc-surface:#ECEEF2;--calc-text:#111827;--calc-muted:#6B7280;--calc-emerald:#0E9F6E;--calc-blue:#2563EB;--calc-positive:#047857;--calc-warning:#B45309;--calc-danger:#DC2626;--calc-result:linear-gradient(150deg,#FFFFFF 0%,#EEF2F7 55%,#DCEFE6 100%);--calc-primary:linear-gradient(145deg,#374151,#111827);--calc-primary-ink:#FFFFFF;--calc-progress:linear-gradient(90deg,#4ADE9F,#0E9F6E);color:var(--calc-text);font-family:Inter,system-ui,sans-serif}
.dark .wp-calculator{--calc-bg:#0A0B0E;--calc-card:#14161B;--calc-border:#24272F;--calc-surface:#1D2027;--calc-text:#F3F4F6;--calc-muted:#9CA3AF;--calc-emerald:#34D399;--calc-blue:#60A5FA;--calc-positive:#34D399;--calc-warning:#FBBF24;--calc-danger:#F87171;--calc-result:linear-gradient(150deg,#1A1D24 0%,#14161B 55%,#0F2219 100%);--calc-primary:linear-gradient(145deg,#FFFFFF,#C9CED8);--calc-primary-ink:#111827;--calc-progress:linear-gradient(90deg,#6EE7B7,#34D399)}
.wp-calc-grid{display:grid!important;grid-template-columns:1fr!important;gap:14px!important;align-items:start}.wp-calc-results-column{display:flex;flex-direction:column;gap:12px;min-width:0;scroll-margin-top:16px}
.wp-calc-input-card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:22px;padding:20px;min-width:0;color:var(--calc-text)}.wp-calc-input-head{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:18px;flex-wrap:wrap}.wp-calc-input-head h3{margin:0;font-size:16px;font-weight:700;color:var(--calc-text)}
.wp-calc-hero{background:linear-gradient(150deg,#2D3035,#16181B);color:#fff;border:1px solid transparent;border-radius:24px;padding:24px;display:flex;flex-direction:column;gap:10px;box-shadow:0 24px 48px -24px rgba(17,24,39,.45);min-width:0}
.dark .wp-calculator{--c-accent:63 207 149;--c-accent-ink:11 42 29;--c-accent-text:110 231 168}
.dark .wp-calc-hero{background:linear-gradient(150deg,#1F2124,#141516);border-color:#2B2D30;box-shadow:none}
.wp-calc-hero-top{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:rgba(255,255,255,.68)}.wp-calc-live{display:inline-flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:#4ADE9F;white-space:nowrap}.wp-calc-live:before{content:"";width:6px;height:6px;border-radius:50%;background:#4ADE9F}
.wp-calc-hero-value{font-size:clamp(28px,3.2vw,38px);line-height:1.08;font-weight:700;letter-spacing:-.03em;font-variant-numeric:tabular-nums;overflow-wrap:anywhere;color:#fff}.wp-calc-hero-sub{margin:0;font-size:13.5px;line-height:1.5;color:rgba(255,255,255,.8)}
.wp-calc-hero-rows{border-top:1px solid rgba(255,255,255,.12);padding-top:10px;margin-top:4px;display:grid;gap:10px}.wp-calc-hero-row{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;font-size:13px}.wp-calc-hero-row span{color:rgba(255,255,255,.66);min-width:0}.wp-calc-hero-row small{display:block;font-size:11.5px;color:rgba(255,255,255,.48);margin-top:2px}.wp-calc-hero-row b{font-weight:600;text-align:right;font-variant-numeric:tabular-nums;color:#fff;white-space:nowrap;flex-shrink:0}
.wp-calc-hero--list{gap:6px;padding:22px 22px 10px}.wp-calc-hero-title{font-size:13px;font-weight:700;color:#fff}.wp-calc-hero--list .wp-calc-hero-value{font-size:clamp(22px,2.1vw,27px);font-weight:800;letter-spacing:-.02em;margin-bottom:6px}
.wp-calc-hero-list{display:flex;flex-direction:column}.wp-calc-hero-li{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:11px 0;border-top:1px solid rgba(255,255,255,.12);font-size:13px}.wp-calc-hero-li span{color:rgba(255,255,255,.78);min-width:0}.wp-calc-hero-li b{font-weight:700;color:#fff;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}.wp-calc-hero-li.strong b{font-size:16px;font-weight:800}
.wp-kpr-detail-grid{display:grid;grid-template-columns:1fr;gap:14px;align-items:start}.wp-calculator .wp-kpr-card{padding:16px;min-width:0;margin:0}@media(min-width:1024px){.wp-kpr-detail-grid{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}.wp-kpr-table-wrap{max-height:700px}}@media(max-width:640px){.wp-kpr-table td,.wp-kpr-table th{padding:7px 7px;font-size:11px}}
.wp-kpr-table-wrap{max-height:560px;overflow:auto;border:1px solid var(--calc-border);border-radius:12px}.wp-kpr-table{width:100%;border-collapse:collapse;font-size:11.5px;font-variant-numeric:tabular-nums}.wp-kpr-table th{position:sticky;top:0;background:var(--calc-surface);color:var(--calc-muted);font-weight:700;text-align:right;padding:8px 10px;white-space:nowrap}.wp-kpr-table td{padding:7px 10px;text-align:right;white-space:nowrap;color:var(--calc-text);border-top:1px solid var(--calc-border)}.wp-kpr-table th:first-child,.wp-kpr-table td:first-child{text-align:center;font-weight:700}.wp-kpr-table td:nth-child(2){font-weight:700}.wp-kpr-table-short{max-height:none!important}.wp-kpr-table-short .wp-kpr-table td,.wp-kpr-table-short .wp-kpr-table th{padding-left:8px;padding-right:8px}.wp-kpr-table td.wp-kpr-win{color:var(--calc-emerald);font-weight:700}.wp-kpr-table tr.wp-kpr-sep td{text-align:left;font-weight:700;font-size:11px;color:var(--calc-emerald);background:var(--calc-surface)}
.wp-edu-costs{display:grid;gap:8px;container-type:inline-size}
.wp-edu-list{background:var(--calc-surface);border:1px solid var(--calc-border);border-radius:16px;overflow:hidden}
.wp-edu-list-head{display:none}
.wp-edu-cost{display:grid;grid-template-columns:minmax(0,1fr) 104px 32px;grid-template-areas:"name name del" "amount freq freq" "hint hint hint";gap:6px 8px;align-items:center;padding:10px 12px;min-width:0}
.wp-edu-cost+.wp-edu-cost{border-top:1px solid var(--calc-border)}
.wp-edu-name{grid-area:name}.wp-edu-amount{grid-area:amount;min-width:0}.wp-edu-freq{grid-area:freq}.wp-edu-delcell{grid-area:del;display:flex;justify-content:center}.wp-edu-cost-hint{grid-area:hint}
@container (min-width:520px){.wp-edu-list-head{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(112px,.75fr) 32px;gap:8px;padding:9px 12px 0;font-size:11px;font-weight:600;color:var(--calc-muted)}.wp-edu-cost{grid-template-columns:minmax(0,1fr) minmax(0,1.15fr) minmax(112px,.75fr) 32px;grid-template-areas:"name amount freq del" "hint hint hint hint";padding:8px 12px}.wp-edu-list-head+.wp-edu-cost{padding-top:6px}}
@container (max-width:260px){.wp-edu-cost{grid-template-columns:minmax(0,1fr) 32px;grid-template-areas:"name del" "amount amount" "freq freq" "hint hint"}}
.wp-calculator .wp-edu-cost .wp-edu-input{height:40px;min-height:40px;width:100%;min-width:0;box-sizing:border-box;border-radius:12px;padding:0 12px;font-size:13px;font-weight:600;font-family:Inter,system-ui,sans-serif;background:var(--calc-card)!important;color:var(--calc-text)!important;-webkit-text-fill-color:var(--calc-text);border:1px solid var(--calc-border)!important;outline:none}
.wp-calculator .wp-edu-cost .wp-edu-input:focus{border-color:var(--calc-emerald)!important}.wp-calculator .wp-edu-cost select.wp-edu-input{font-weight:500;cursor:pointer}
.wp-edu-amount .wp-calc-field>label{display:none}.wp-calculator .wp-edu-cost .wp-calc-affix{height:40px;box-sizing:border-box;padding:0 4px 0 12px;background:var(--calc-card)!important;border-color:var(--calc-border)!important;color:var(--calc-muted)}.wp-calculator .wp-edu-cost .wp-calc-field input[inputmode="numeric"]{height:40px;min-height:40px;font-size:14px;font-weight:800;padding-left:4px;background:var(--calc-card)!important;color:var(--calc-text)!important;-webkit-text-fill-color:var(--calc-text);border-color:var(--calc-border)!important;border-left:0!important}
.wp-edu-cost-hint{font-size:11px;line-height:1.4;color:var(--calc-muted);padding:0 2px}
.wp-edu-del{flex:none;width:32px;height:32px;display:inline-grid;place-items:center;border:0;border-radius:10px;background:transparent;color:var(--calc-muted);cursor:pointer}.wp-edu-del:hover{background:var(--calc-card);color:var(--calc-danger)}
.wp-edu-add{display:inline-flex;align-items:center;justify-content:center;gap:6px;width:100%;height:40px;border:1px dashed var(--calc-border);border-radius:14px;background:transparent;color:var(--calc-positive);font-size:12.5px;font-weight:700;cursor:pointer}.wp-edu-add:hover{border-color:var(--calc-emerald)}
.wp-edu-recap{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:20px;display:grid;gap:14px;color:var(--calc-text)}
.wp-edu-recap-top{display:flex;justify-content:space-between;align-items:flex-end;gap:16px;flex-wrap:wrap}.wp-edu-recap-top span{display:block;font-size:12.5px;font-weight:600;color:var(--calc-muted)}
.wp-edu-recap-top b{display:block;margin-top:4px;font-size:clamp(26px,3vw,34px);line-height:1.1;font-weight:800;letter-spacing:-.03em;color:var(--calc-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.wp-edu-recap-top small{display:block;margin-top:4px;font-size:12px;color:var(--calc-muted)}
.wp-edu-recap-side{text-align:right}.wp-edu-recap-side b{font-size:17px;letter-spacing:-.01em;color:var(--calc-positive)}
.wp-edu-bar{display:flex;gap:3px;height:10px;border-radius:999px;overflow:hidden;background:var(--calc-surface)}.wp-edu-bar i{display:block;flex-basis:0;min-width:6px}
.wp-edu-legend{display:flex;flex-wrap:wrap;gap:6px 14px;font-size:12px;color:var(--calc-muted)}.wp-edu-legend span{display:inline-flex;align-items:center;gap:6px}.wp-edu-legend i,.wp-edu-stage-name>i{width:9px;height:9px;border-radius:50%;flex:none}
.wp-edu-stages{display:grid;gap:10px;margin-top:12px}.wp-edu-stage{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:18px;min-width:0;overflow:hidden}
.wp-edu-stage>summary{list-style:none;display:grid;grid-template-columns:minmax(130px,.8fr) minmax(0,2.4fr) 18px;align-items:center;gap:14px;padding:14px 16px;cursor:pointer}.wp-edu-stage>summary::-webkit-details-marker{display:none}
.wp-edu-stage-name{display:flex;align-items:center;gap:10px;min-width:0}.wp-edu-stage-name b{font-size:15px;font-weight:700;color:var(--calc-text)}.wp-edu-stage-name em{font-style:normal;margin-left:7px;font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:var(--calc-surface);color:var(--calc-positive);vertical-align:2px}.wp-edu-stage-name small{display:block;margin-top:2px;font-size:11.5px;color:var(--calc-muted)}
.wp-edu-stage-nums{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px}.wp-edu-stage-nums>div{min-width:0;text-align:right}.wp-edu-stage-nums span{display:block;font-size:11px;font-weight:600;color:var(--calc-muted);margin-bottom:3px}.wp-edu-stage-nums span.wp-calc-label-row{display:flex;justify-content:flex-end}
.wp-edu-stage-nums b{display:block;font-size:14px;font-weight:800;color:var(--calc-text);font-variant-numeric:tabular-nums;white-space:nowrap}.wp-edu-stage-nums b.is-accent{color:var(--calc-positive)}
.wp-edu-chev{color:var(--calc-muted);transition:transform .15s}.wp-edu-stage[open] .wp-edu-chev{transform:rotate(90deg)}
.wp-edu-stage-body{border-top:1px solid var(--calc-border);padding:14px 16px 16px}.wp-edu-sub{min-width:0}.wp-edu-sub h5{margin:0 0 8px;font-size:12.5px;font-weight:700;color:var(--calc-text)}
.wp-edu-p{margin:8px 0 0;font-size:11.5px;line-height:1.5;color:var(--calc-muted)}
.wp-edu-table-wrap{overflow:auto;border:1px solid var(--calc-border);border-radius:12px}.wp-edu-table{width:100%;border-collapse:collapse;font-size:12px;font-variant-numeric:tabular-nums}
.wp-calculator .wp-edu-table th{background:var(--calc-surface);color:var(--calc-muted);font-size:11px;font-weight:700;text-align:right;padding:8px 10px;white-space:nowrap}.wp-calculator .wp-edu-table td{padding:8px 10px;text-align:right;white-space:nowrap;color:var(--calc-text);border-top:1px solid var(--calc-border)}
.wp-calculator .wp-edu-table th:first-child,.wp-calculator .wp-edu-table td:first-child{text-align:left}.wp-edu-table td:first-child{white-space:normal;font-weight:600}.wp-edu-table td small{display:block;margin-top:1px;font-size:10.5px;font-weight:500;color:var(--calc-muted)}
.wp-calculator .wp-edu-table td.is-strong{font-weight:700}.wp-calculator .wp-edu-table td.is-muted{color:var(--calc-muted)}.wp-calculator .wp-edu-table td.is-accent{color:var(--calc-positive);font-weight:800}.wp-calculator .wp-edu-table tfoot td{background:var(--calc-surface);font-weight:800}
.wp-edu-stage-actions{display:flex;justify-content:flex-end;margin-top:10px}.wp-edu-remove{display:inline-flex;align-items:center;gap:5px;border:0;background:transparent;color:var(--calc-danger);font-size:12px;font-weight:600;cursor:pointer;padding:4px 2px}
.wp-edu-sim{background:var(--calc-surface);border:1px solid var(--calc-border);border-radius:16px;padding:14px}
.wp-edu-note{margin-top:12px;padding:12px 14px;background:var(--calc-surface);border-radius:14px;font-size:11.5px;line-height:1.55;color:var(--calc-muted)}
.wp-calculator a.wp-edu-cta{display:block;margin-top:12px;text-align:center;padding:14px 16px;border-radius:14px;background:var(--calc-primary);color:var(--calc-primary-ink)!important;font-weight:700;text-decoration:none}
@media(max-width:760px){.wp-edu-stage>summary{grid-template-columns:minmax(0,1fr) 18px;gap:10px;padding:14px}.wp-edu-stage-nums{grid-column:1/-1;grid-row:2;grid-template-columns:1fr;gap:6px;padding-top:10px;border-top:1px solid var(--calc-border)}.wp-edu-stage-nums>div{display:flex;justify-content:space-between;align-items:center;gap:10px}.wp-edu-stage-nums span{margin:0}.wp-edu-stage-body{padding:12px 14px 14px}.wp-edu-recap{padding:16px}.wp-edu-recap-side{text-align:left}}
@media(max-width:640px){.wp-calculator .wp-edu-table td,.wp-calculator .wp-edu-table th{padding:7px 8px;font-size:11px}.wp-edu-table td:first-child{min-width:108px}}
.wp-calc-disclaimer{margin:0;font-size:11.5px;line-height:1.5;color:var(--calc-muted)}
.wp-calc-mobile-bar{display:none}
.wp-calc-label-row{display:inline-flex;align-items:center;gap:6px;min-width:0}.wp-calc-label-row .wp-calc-label{margin-bottom:0}div.wp-calc-label-row{display:flex;margin-bottom:7px}
.wp-calc-tip-wrap{position:relative;display:inline-flex}.wp-calc-tip{width:18px;height:18px;flex:none;border-radius:50%;border:1px solid var(--calc-border);background:var(--calc-surface);color:var(--calc-muted);font-size:11px;font-weight:700;line-height:1;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:0}.wp-calc-tip:hover,.wp-calc-tip[aria-expanded="true"]{border-color:var(--calc-emerald);color:var(--calc-text)}
.wp-calculator .wp-calc-tip-pop{position:fixed;z-index:60;padding:10px 12px;border-radius:12px;background:#16181B;color:#fff!important;font-size:12px!important;font-weight:500!important;line-height:1.5;letter-spacing:0;text-transform:none;font-variant-numeric:normal;box-shadow:0 12px 28px -10px rgba(0,0,0,.45);white-space:normal;text-align:left}.dark .wp-calculator .wp-calc-tip-pop{background:#F3F4F6;color:#111827!important}
.wp-calc-step{display:grid;gap:12px;padding-bottom:16px;border-bottom:1px solid var(--calc-border)}.wp-calc-step:last-child{border-bottom:0;padding-bottom:0}.wp-calc-step-head{display:flex;gap:10px;align-items:flex-start}.wp-calc-step-n{flex:none;width:24px;height:24px;border-radius:50%;background:var(--calc-text);color:var(--calc-card);font-size:12px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}.wp-calc-step-head h4{margin:0;font-size:14px;font-weight:700;color:var(--calc-text);display:flex;align-items:center;gap:6px;flex-wrap:wrap}.wp-calc-step-head p{margin:3px 0 0;font-size:12px;line-height:1.5;color:var(--calc-muted)}.wp-calc-step-body{display:grid;gap:14px;min-width:0}
.wp-calc-chips{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}.wp-calc-chip{border:1px solid var(--calc-border);background:var(--calc-surface);color:var(--calc-text);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600;cursor:pointer}.wp-calc-chip:hover{border-color:var(--calc-emerald)}.wp-calc-chip.on{background:var(--calc-text);color:var(--calc-card);border-color:var(--calc-text)}
.wp-calc-next{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:16px 18px}.wp-calc-next h4{margin:0 0 10px;font-size:14px;font-weight:700;color:var(--calc-text)}.wp-calc-next ol{list-style:none;margin:0;padding:0;display:grid;gap:10px}.wp-calc-next li{display:flex;gap:10px;align-items:flex-start;font-size:13px;line-height:1.5;color:var(--calc-text)}.wp-calc-next li i{font-style:normal;flex:none;width:20px;height:20px;border-radius:50%;background:var(--calc-surface);border:1px solid var(--calc-border);font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;margin-top:1px}.wp-calc-next li b{font-weight:700}
@media(max-width:1023px){.wp-calc-mobile-bar{display:flex;position:fixed;left:12px;right:12px;bottom:calc(74px + env(safe-area-inset-bottom));z-index:35;align-items:center;justify-content:space-between;gap:10px;background:#16181B;color:#fff;border-radius:18px;padding:10px 10px 10px 16px;box-shadow:0 16px 32px -12px rgba(0,0,0,.5)}.wp-calc-mobile-bar span{display:block;font-size:11px;color:rgba(255,255,255,.62);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wp-calc-mobile-bar b{display:block;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}.wp-calc-mobile-bar button{flex:none;border:0;border-radius:99px;background:#4ADE9F;color:#0B2A1D;font-weight:700;font-size:12.5px;padding:10px 14px}.wp-calc-layout{padding-bottom:72px}}.wp-calc-field{display:flex;flex-direction:column}
.wp-calc-label{display:block;font-size:13px;font-weight:600;letter-spacing:-.005em;color:var(--calc-text);margin-bottom:7px}.wp-calc-affix{height:46px;padding:0 11px;display:flex;align-items:center;background:var(--calc-surface);border:1px solid var(--calc-border);color:var(--calc-muted);font-size:12px}
.wp-calc-slider-head{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px}.wp-calc-slider-head label{font-size:12px;font-weight:600;color:var(--calc-text)}.wp-calc-slider-head span{font-size:12px;font-weight:800;color:var(--calc-text);font-variant-numeric:tabular-nums}.wp-calc-range{width:100%;height:6px;accent-color:var(--calc-emerald);margin:4px 0 10px}
.wp-calc-range::-webkit-slider-thumb{appearance:none;width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--calc-emerald)}.wp-calc-range::-moz-range-thumb{width:20px;height:20px;border-radius:50%;background:#fff;border:2px solid var(--calc-emerald)}
.wp-calc-primary-scroller{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;-ms-overflow-style:none;border-radius:20px}.wp-calc-primary-scroller::-webkit-scrollbar{display:none}.wp-calc-primary-slide{flex:0 0 100%;min-width:0;scroll-snap-align:start;background:var(--calc-result);border:1px solid var(--calc-border);border-radius:20px;padding:20px}
.wp-calc-primary-head{display:flex;justify-content:space-between;gap:12px;color:var(--calc-muted);font-size:12px;font-weight:700;letter-spacing:.06em}.wp-calc-primary-value{margin-top:10px;font-size:34px;line-height:1.05;font-weight:800;letter-spacing:-.03em;color:var(--calc-text);font-variant-numeric:tabular-nums;overflow-wrap:anywhere}.wp-calc-primary-sub{margin-top:7px;font-size:12px;line-height:1.45;color:var(--calc-muted)}
.wp-calc-primary-dots{display:flex;justify-content:center;gap:6px;margin-top:9px;height:6px}.wp-calc-primary-dots span{width:6px;height:6px;border-radius:999px;background:var(--calc-border)}.wp-calc-primary-dots span.on{width:18px;background:var(--calc-text)}
.wp-calc-actions{display:flex;gap:10px}.wp-calc-actions>button{flex:1 1 0;min-width:0}.wp-calc-input-body{display:grid;gap:16px}.wp-calc-output-card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:18px;color:var(--calc-text)}.wp-calc-output-card>h3{font-size:16px;font-weight:700;margin:0 0 12px}.wp-calc-output-detail{min-width:0}.wp-calc-output-detail .wp-calc-legacy-result{display:none}
.wp-calculator .card{background:var(--calc-card);border:1px solid var(--calc-border);border-radius:20px;padding:18px}.wp-calculator .card-tight{padding:12px 14px}.wp-calculator .row{display:flex;align-items:center}.wp-calculator .row-between{display:flex;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;gap:8px 12px}.wp-calculator .row-between>*{min-width:0}.wp-calculator .row-between>*:last-child{margin-left:auto;text-align:right;overflow-wrap:anywhere;word-break:break-word}.wp-calculator .stack{display:flex;flex-direction:column}.wp-calculator .muted{color:var(--calc-muted)}.wp-calculator .mono{font-variant-numeric:tabular-nums}.wp-calculator .divider{height:1px;background:var(--calc-border)}
.wp-calculator input[type="text"],.wp-calculator input[inputmode],.wp-calculator input[type="number"]{min-height:46px;border-radius:14px;border:1px solid var(--calc-border);background:var(--calc-bg);color:var(--calc-text);font-family:Inter,system-ui,sans-serif}.wp-calculator .wp-calc-field input[inputmode="numeric"]{height:46px;font-size:15px;font-weight:800;text-align:right;font-variant-numeric:tabular-nums}
@media(min-width:1024px){.wp-calculator .wp-calc-grid{grid-template-columns:minmax(0,1fr) minmax(340px,400px)!important;gap:20px!important}.wp-calc-results-column{position:sticky;top:16px}}@media(max-width:420px){.wp-calc-actions{gap:8px}.wp-calc-actions button{font-size:12px}.wp-calc-primary-value{font-size:32px}}
      `}</style>
    </div>
  );
}

const HUB_ORDER = ["debt-payoff", "insurance", "invest", "nikah", "rumah", "edu", "pension", "zakat", "haji", "warisan"];
const PLAN_TYPE_LABEL = { cashflow: "Cashflow", home: "Rumah", education: "Dana Pendidikan", retirement: "Dana Pensiun", hajj: "Haji", investment: "Investasi", income_protection: "Asuransi", inheritance: "Warisan" };

export function FinancialCalculator({ onOpen }: { onOpen: (id: string) => void }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  React.useEffect(() => {
    const update = () => setLanguage(getAppLanguage());
    window.addEventListener("wealthplanner:language-changed", update);
    return () => window.removeEventListener("wealthplanner:language-changed", update);
  }, []);

  const isId = language === "id";
  const allItems = HUB_SECTIONS.flatMap((section) => section.items);
  const items = HUB_ORDER.map((key) => allItems.find((item) => item.id === key)).filter(Boolean);
  const plans = loadFinancialPlans().slice().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  const fmt = (n) => "Rp " + Number(n || 0).toLocaleString("id-ID");

  return (
    <div data-tour="calculator-header" className="wp-calculator-hub wpm-page mx-auto flex w-full max-w-[1120px] flex-col gap-5 pb-4 lg:gap-6">

      <section className="wpm-hero flex items-center justify-between gap-6 p-6 lg:p-9">
        <div className="min-w-0">
          <h2 className="text-[24px] font-bold leading-tight tracking-[-0.03em] text-white lg:text-[32px]">Financial Check-Up</h2>
          <p className="mt-3 max-w-[520px] text-[14px] leading-relaxed text-white/70 lg:text-[15px]">{isId ? "Cek cashflow, utang, dana darurat, dan likuiditas dalam satu kali jalan." : "Check cash flow, debt, emergency fund, and liquidity in one go."}</p>
          <button type="button" onClick={() => onOpen("checkup")} className="mt-6 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#3FCF95] px-5 text-[14px] font-semibold text-[#0B3B28]">{isId ? "Mulai check-up" : "Start check-up"} <ArrowRight size={16}/></button>
        </div>
        <span aria-hidden="true" className="hidden h-[132px] w-[132px] shrink-0 items-center justify-center rounded-full border-[10px] border-white/10 text-[#3FCF95] sm:flex"><Activity size={40} strokeWidth={1.8}/></span>
      </section>


      <section data-tour="calculator-list" className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between"><h2 className="wpm-section">{isId ? "Pilih impian yang mau kamu hitung" : "Pick the goal you want to calculate"}</h2></div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {items.map((item, index) => {
            const Icon = item.icon;
            const text = item.text[isId ? "id" : "en"];
            return (
              <button key={item.id} type="button" data-tour={index === 0 ? "calculator-first-item" : undefined} onClick={() => onOpen(item.id)} className="wpm-card flex min-w-0 items-center gap-4 p-4 text-left transition hover:-translate-y-0.5 sm:flex-col sm:items-start sm:p-6">
                <span className="wpm-icon-tile"><Icon size={18} strokeWidth={1.9}/></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug wpm-ink sm:text-[17px]">{item.id === "rumah" ? (isId ? "Rumah & KPR" : "Home & Mortgage") : text.title}</span>
                  <span className="mt-1 block text-[12.5px] wpm-mut sm:mt-2">{text.desc}</span>
                </span>
                <ChevronRight size={18} className="shrink-0 wpm-mut sm:hidden" aria-hidden="true"/>
              </button>
            );
          })}
        </div>
      </section>

      <a href={getKonsultasiUrl()} id="konsultasi-asuransi" className="gri-konsultasi-card flex min-w-0 items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 sm:p-7">
        <span className="wpm-icon-tile"><Shield size={18} strokeWidth={1.9}/></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold leading-snug wpm-ink sm:text-[17px]">{isId ? "Lindungi rencanamu: Konsultasi Asuransi" : "Protect your plan: Insurance Consultation"}</span>
          <span className="mt-1 block text-[12.5px] wpm-mut">{isId ? "Setelah tahu kebutuhanmu, cek berapa proteksi yang ideal supaya impian di atas tetap tercapai walau terjadi risiko. Pilihan Syariah atau Konvensional." : "Work out your ideal coverage, premium budget, and Sharia or conventional protection options."}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 wpm-mut" aria-hidden="true"/>
      </a>

      <section className="min-w-0">
        <div className="mb-3 flex items-baseline justify-between"><h2 className="wpm-section">{isId ? "Rencana tersimpan" : "Saved plans"}</h2></div>
        {plans.length ? <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 lg:gap-5">
          {plans.slice(0, 4).map((plan) => {
            const target = plan.targetAmount ?? plan.obligationAmount ?? plan.homePrice ?? plan.loanAmount ?? 0;
            const saved = plan.createdAt ? new Date(plan.createdAt).toLocaleDateString(isId ? "id-ID" : "en-US", { day: "numeric", month: "short" }) : "";
            return <div key={plan.id} className="wpm-card block p-5">
              <p className="text-[12px] wpm-mut">{PLAN_TYPE_LABEL[plan.type] || plan.type}{saved ? ` · ${isId ? "disimpan" : "saved"} ${saved}` : ""}</p>
              <p className="mt-1 truncate text-[15px] font-semibold wpm-ink">{plan.name}</p>
              {target > 0 && <p className="mt-1 text-[13px] wpm-mut">{isId ? "Butuh" : "Needs"} {fmt(target)}{plan.monthlyAmount ? ` · ${isId ? "setor" : "save"} ${fmt(plan.monthlyAmount)}/${isId ? "bln" : "mo"}` : ""}</p>}
            </div>;
          })}
        </div> : <p className="wpm-card-dash p-5 text-[13.5px]">{isId ? "Belum ada rencana tersimpan. Pilih kalkulator di atas, lalu simpan hasilnya." : "No saved plans yet. Pick a calculator above and save the result."}</p>}
      </section>
    </div>
  );
}

export function CalculatorDetail({ id, onBack, onSaveResult, onNavigate }) {
  const [language, setLanguage] = React.useState(getAppLanguage());
  const [showHint, setShowHint] = React.useState(false);
  React.useEffect(() => { const update = () => setLanguage(getAppLanguage()); window.addEventListener("wealthplanner:language-changed", update); return () => window.removeEventListener("wealthplanner:language-changed", update); }, []);
  const isId = language === "id";
  const meta=CALCULATOR_META.find(x=>x.id===id)||CALCULATOR_META[0];
  return <div className="wp-calculator" style={{display:"grid",gap:8}}>
    <style>{`
      .wp-calculator .calc-detail-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
      .wp-calculator .calc-back{min-height:38px;border:0;background:transparent;color:var(--calc-muted);font-size:13.5px;font-weight:600;padding:0;text-align:left}
      .wp-calculator .calc-detail-head{display:grid;gap:4px;margin-bottom:10px;min-width:0}
      .wp-calculator .calc-detail-eyebrow{margin:0;font-size:13px;font-weight:600;color:var(--calc-positive)}
      .wp-calculator .calc-detail-title{margin:0;font-size:clamp(24px,3vw,32px);line-height:1.15;font-weight:700;letter-spacing:-.03em;color:var(--calc-text);overflow-wrap:anywhere;text-wrap:balance}
      .wp-calculator .calc-hint-button{width:30px;height:30px;flex:0 0 30px;border:1px solid var(--calc-border);border-radius:50%;background:var(--calc-card);color:var(--calc-muted);display:flex;align-items:center;justify-content:center}
      .wp-calculator .calc-detail-subtitle{margin:6px 0 0;padding:9px 11px;border:1px solid var(--calc-border);border-radius:12px;background:var(--calc-card);font-size:12px;line-height:1.45;color:var(--calc-muted)}
    `}</style>
    <div className="calc-detail-top">
      <button type="button" className="calc-back" onClick={onBack}>{isId ? "← Semua kalkulator" : "← All calculators"}</button>
      <button type="button" className="calc-hint-button" onClick={() => setShowHint(v => !v)} aria-label={isId ? "Info kalkulator" : "Calculator information"} aria-expanded={showHint}><Info size={17} strokeWidth={2.2}/></button>
    </div>
    <header className="calc-detail-head">
            <h1 className="calc-detail-title">{id === "rumah" ? (isId ? "Rumah & KPR" : "Home & Mortgage") : (isId ? meta.title : (meta.titleEn || meta.title))}</h1>
      {showHint && <p className="calc-detail-subtitle">{!isId && meta.descEn ? meta.descEn : meta.desc}</p>}
    </header>
    <CalculatorBody id={id} onSaveResult={onSaveResult} onNavigate={onNavigate}/>
  </div>;
}
