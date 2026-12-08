import React from "react";
import { Download, X, ShieldCheck } from "lucide-react";
import { useAgent, agentNickname, hasBackend, SUPABASE_URL, SUPABASE_ANON_KEY, whatsappLink } from "../lib/agents";
import { buildReportPdf, reportFileName, type ReportData } from "../lib/report";

const LEAD_KEY = "gri_lead_contact_v1";
export const CONSENT_TEXT =
  "Saya setuju data saya (nama, nomor WhatsApp, email, dan hasil perhitungan) disimpan dan digunakan oleh GRI serta agen yang membagikan halaman ini untuk mengirim laporan dan menghubungi saya terkait perencanaan keuangan, sesuai UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi. Saya dapat meminta penghapusan data kapan saja.";

function loadSaved() {
  try { return JSON.parse(localStorage.getItem(LEAD_KEY) || "null") || {}; } catch { return {}; }
}

function normalizeWa(value: string) {
  let d = value.replace(/[^0-9]/g, "");
  if (d.startsWith("0")) d = "62" + d.slice(1);
  if (d.startsWith("8")) d = "62" + d;
  return d;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] || "");
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

type Status = { kind: "idle" | "sending" | "done" | "error"; message?: string };

export function LeadReportModal({ open, onClose, getReport }: { open: boolean; onClose: () => void; getReport: () => ReportData }) {
  const agent = useAgent();
  const saved = React.useMemo(loadSaved, [open]);
  const [name, setName] = React.useState(saved.name || "");
  const [wa, setWa] = React.useState(saved.whatsapp || "");
  const [email, setEmail] = React.useState(saved.email || "");
  const [consent, setConsent] = React.useState(false);
  const [website, setWebsite] = React.useState(""); // honeypot anti-bot
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [status, setStatus] = React.useState<Status>({ kind: "idle" });

  React.useEffect(() => {
    if (!open) return;
    setStatus({ kind: "idle" });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [open, onClose]);

  if (!open) return null;

  const validate = () => {
    const next: Record<string, string> = {};
    if (name.trim().length < 2) next.name = "Isi nama kamu.";
    const waDigits = normalizeWa(wa);
    if (!/^62[0-9]{8,13}$/.test(waDigits)) next.wa = "Isi nomor WhatsApp yang valid, mis. 0812xxxxxxx.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = "Isi alamat email yang valid.";
    if (!consent) next.consent = "Centang persetujuan untuk melanjutkan.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate() || status.kind === "sending") return;
    setStatus({ kind: "sending" });
    const lead = { name: name.trim(), whatsapp: normalizeWa(wa), email: email.trim().toLowerCase() };
    try { localStorage.setItem(LEAD_KEY, JSON.stringify(lead)); } catch { /* abaikan */ }

    const report = getReport();
    const doc = await buildReportPdf(report, lead, agent);
    const fileName = reportFileName(report, lead);
    const blob = doc.output("blob");

    // Unduh langsung, lalu kirim lead di belakang layar.
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = fileName; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);

    if (!hasBackend) {
      setStatus({ kind: "done", message: "Laporan sudah diunduh. (Mode demo: data belum tersimpan karena database belum disambungkan.)" });
      return;
    }
    try {
      const pdfBase64 = blob.size < 3_000_000 ? await blobToBase64(blob) : null;
      const res = await fetch(`${SUPABASE_URL}/functions/v1/gri-submit-lead`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
        body: JSON.stringify({
          agentSlug: agent?.slug || null,
          lead: { ...lead, consent: true, consentText: CONSENT_TEXT },
          report: { calculatorId: report.calculatorId, calculatorTitle: report.calculatorTitle, question: report.question, headline: report.headline, rows: report.rows, inputs: report.inputs, nextSteps: report.nextSteps },
          pdf: pdfBase64 ? { fileName, base64: pdfBase64 } : null,
          pageUrl: window.location.href,
          website,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.ok) throw new Error(body.error || `HTTP ${res.status}`);
      setStatus({
        kind: "done",
        message: body.emailedClient
          ? `Laporan sudah diunduh dan juga dikirim ke ${lead.email}.`
          : "Laporan sudah diunduh. Data kamu sudah kami terima dan agen akan menghubungimu.",
      });
    } catch {
      setStatus({ kind: "done", message: "Laporan sudah diunduh, tapi data belum terkirim karena gangguan jaringan. Kamu bisa langsung chat agen lewat WhatsApp." });
    }
  };

  const waAgent = whatsappLink(agent, `Halo ${agent?.name || ""}, saya ${name || "..."}. Saya sudah mengunduh laporan finansial dan ingin konsultasi.`);
  const field = (id: string, label: string, input: React.ReactNode, error?: string) => (
    <label htmlFor={id} className="gri-lead-field">
      <span>{label}</span>
      {input}
      {error && <em role="alert">{error}</em>}
    </label>
  );

  return (
    <div className="gri-lead-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="gri-lead-modal" role="dialog" aria-modal="true" aria-labelledby="gri-lead-title">
        <button type="button" className="gri-lead-close" onClick={onClose} aria-label="Tutup"><X size={18} /></button>
        {status.kind === "done" ? (
          <div className="gri-lead-done">
            <ShieldCheck size={34} />
            <h3 id="gri-lead-title">Laporanmu siap!</h3>
            <p>{status.message}</p>
            {waAgent && <a className="gri-lead-primary" href={waAgent} target="_blank" rel="noopener">Diskusikan dengan {agentNickname(agent)} via WhatsApp</a>}
            <button type="button" className="gri-lead-secondary" onClick={onClose}>Kembali ke hasil</button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className="gri-lead-eyebrow">Unduh Laporan PDF</p>
            <h3 id="gri-lead-title">Ke mana laporannya kami kirim?</h3>
            <p className="gri-lead-sub">Laporan berisi ringkasan hitunganmu, data yang kamu isi, dan langkah berikutnya{agent ? `, plus kontak ${agent.name}` : ""}.</p>
            {field("lead-name", "Nama", <input id="lead-name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" />, errors.name)}
            {field("lead-wa", "Nomor WhatsApp", <input id="lead-wa" inputMode="tel" autoComplete="tel" value={wa} onChange={(e) => setWa(e.target.value)} placeholder="0812xxxxxxx" />, errors.wa)}
            {field("lead-email", "Email", <input id="lead-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" />, errors.email)}
            <input className="gri-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
            <label className="gri-lead-consent">
              <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
              <span>{CONSENT_TEXT}</span>
            </label>
            {errors.consent && <em className="gri-lead-err" role="alert">{errors.consent}</em>}
            <button type="submit" className="gri-lead-primary" disabled={status.kind === "sending"}>
              <Download size={16} /> {status.kind === "sending" ? "Menyiapkan laporan..." : "Unduh Laporan"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
