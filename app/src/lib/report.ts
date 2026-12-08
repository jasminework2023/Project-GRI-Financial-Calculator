import type { jsPDF } from "jspdf";
import type { Agent } from "./agents";
import { konsultasiHref, whatsappLink } from "./agents";

export interface ReportRow { label: string; value: string; sub?: string }
export interface ReportData {
  calculatorId: string;
  calculatorTitle: string;
  question?: string;
  headline?: ReportRow;
  rows: ReportRow[];
  inputs: ReportRow[];
  nextSteps: string[];
}
export interface ReportLead { name: string; whatsapp: string; email: string }

/**
 * Ambil isi hasil kalkulator langsung dari tampilan (kartu hasil, langkah berikutnya, dan input),
 * supaya PDF selalu sama dengan yang dilihat nasabah tanpa mengubah mesin hitung tiap kalkulator.
 */
export function collectReportFromDom(root: HTMLElement | null, base: Pick<ReportData, "calculatorId" | "calculatorTitle" | "question">): ReportData {
  const text = (el: Element | null | undefined) => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const data: ReportData = { ...base, rows: [], inputs: [], nextSteps: [] };
  if (!root) return data;

  const hero = root.querySelector(".wp-calc-hero");
  if (hero) {
    const label = text(hero.querySelector(".wp-calc-hero-top > span:first-child")) || text(hero.querySelector(".wp-calc-hero-title"));
    data.headline = { label, value: text(hero.querySelector(".wp-calc-hero-value")), sub: text(hero.querySelector(".wp-calc-hero-sub")) || undefined };
    hero.querySelectorAll(".wp-calc-hero-row, .wp-calc-hero-li").forEach((row) => {
      const span = row.querySelector("span");
      const small = span?.querySelector("small");
      const label = span ? text(span).replace(text(small), "").trim() : "";
      const value = text(row.querySelector("b"));
      if (label || value) data.rows.push({ label, value, sub: text(small) || undefined });
    });
  }

  root.querySelectorAll(".wp-calc-next li span").forEach((el) => {
    const step = text(el);
    if (step) data.nextSteps.push(step);
  });

  const inputCard = root.querySelector(".wp-calc-input-body");
  inputCard?.querySelectorAll(".wp-calc-field").forEach((field) => {
    if (field.closest(".wp-edu-amount")) return; // baris biaya pendidikan dibaca di bawah
    const slider = field.querySelector(".wp-calc-slider-head");
    if (slider) {
      const label = text(slider.querySelector("label"));
      const value = text(slider.querySelector(":scope > span:last-child"));
      if (label && value) data.inputs.push({ label, value });
      return;
    }
    const label = text(field.querySelector("label"));
    const input = field.querySelector("input") as HTMLInputElement | null;
    if (!label || !input || !input.value) return;
    const affixes = field.querySelectorAll(".wp-calc-affix");
    const prefix = affixes.length && affixes[0].previousElementSibling === null && affixes[0].nextElementSibling === input ? text(affixes[0]) : "";
    const suffix = Array.from(affixes).find((a) => a.previousElementSibling === input);
    data.inputs.push({ label, value: [prefix, input.value, text(suffix)].filter(Boolean).join(" ") });
  });
  return data;
}

// Font standar PDF hanya mengenal Latin-1/WinAnsi: ganti simbol yang tidak didukung.
function pdfText(value: string): string {
  return String(value || "")
    .replace(/→/g, "->").replace(/←/g, "<-").replace(/≈/g, "~").replace(/≥/g, ">=").replace(/≤/g, "<=")
    .replace(/[‐‑‒–]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF—•…]/g, "")
    .trim();
}

const C = {
  ink: [17, 24, 39] as const,
  muted: [107, 114, 128] as const,
  line: [229, 231, 235] as const,
  green: [14, 159, 110] as const,
  dark: [22, 24, 27] as const,
  soft: [244, 245, 247] as const,
};

export async function buildReportPdf(report: ReportData, lead: ReportLead, agent: Agent | null, origin = window.location.origin): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf"); // dimuat saat dibutuhkan saja
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const contentW = W - M * 2;
  const footerH = 26;
  let y = 0;

  const wa = whatsappLink(agent, `Halo ${agent?.name || ""}, saya ${lead.name}. Saya sudah mengunduh laporan ${report.calculatorTitle} dan ingin konsultasi.`);
  const konsultasi = origin + konsultasiHref(agent);

  const footer = () => {
    const fy = H - footerH;
    doc.setDrawColor(...C.line); doc.line(M, fy, W - M, fy);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C.ink);
    doc.text(pdfText(agent ? `${agent.name} · ${agent.title}` : "Gemah Ripah Indonesia (GRI)"), M, fy + 6);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
    if (agent?.whatsapp) {
      doc.setTextColor(...C.green);
      doc.textWithLink(`WhatsApp: +${String(agent.whatsapp).replace(/[^0-9]/g, "")} (klik untuk chat)`, M, fy + 11, { url: wa || "" });
      doc.setTextColor(...C.muted);
    }
    doc.setFontSize(7.5);
    const disc = doc.splitTextToSize("Laporan ini adalah simulasi edukatif berdasarkan angka yang diisi, bukan penawaran produk, jaminan imbal hasil, atau ilustrasi resmi.", contentW);
    doc.text(disc, M, fy + 16);
  };

  const newPage = () => { doc.addPage(); y = M; };
  const ensure = (h: number) => { if (y + h > H - footerH - 4) newPage(); };

  const heading = (title: string) => {
    ensure(14);
    y += 4;
    doc.setFont("helvetica", "bold"); doc.setFontSize(12.5); doc.setTextColor(...C.ink);
    doc.text(pdfText(title), M, y);
    y += 2.5;
    doc.setDrawColor(...C.green); doc.setLineWidth(0.6); doc.line(M, y, M + 14, y); doc.setLineWidth(0.2);
    y += 6;
  };

  const table = (rows: ReportRow[]) => {
    rows.forEach((row, i) => {
      doc.setFontSize(9.5);
      const labelLines = doc.splitTextToSize(pdfText(row.label), contentW * 0.58);
      const subLines = row.sub ? doc.splitTextToSize(pdfText(row.sub), contentW * 0.58) : [];
      const valueLines = doc.splitTextToSize(pdfText(row.value), contentW * 0.38);
      const h = Math.max(labelLines.length * 4.4 + subLines.length * 3.8, valueLines.length * 4.4) + 4;
      ensure(h);
      if (i % 2 === 0) { doc.setFillColor(...C.soft); doc.rect(M, y - 3.6, contentW, h, "F"); }
      doc.setFont("helvetica", "normal"); doc.setTextColor(...C.ink); doc.setFontSize(9.5);
      doc.text(labelLines, M + 3, y + 0.6);
      if (subLines.length) { doc.setFontSize(8); doc.setTextColor(...C.muted); doc.text(subLines, M + 3, y + 0.6 + labelLines.length * 4.4); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...C.ink);
      doc.text(valueLines, W - M - 3, y + 0.6, { align: "right" });
      y += h;
    });
  };

  const paragraph = (value: string, size = 9.5, color: readonly [number, number, number] = C.ink) => {
    doc.setFont("helvetica", "normal"); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(pdfText(value), contentW);
    ensure(lines.length * (size * 0.45) + 2);
    doc.text(lines, M, y);
    y += lines.length * (size * 0.45) + 2;
  };

  // ===== Sampul =====
  doc.setFillColor(...C.dark); doc.rect(0, 0, W, 58, "F");
  doc.setTextColor(74, 222, 159); doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text("GRI · GEMAH RIPAH INDONESIA", M, 16);
  doc.setTextColor(255, 255, 255); doc.setFontSize(20);
  doc.text("Laporan Impian & Tujuan Finansial", M, 28);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10.5); doc.setTextColor(210, 214, 220);
  doc.text(pdfText(`${report.calculatorTitle}${report.question ? ` — ${report.question}` : ""}`), M, 36, { maxWidth: contentW });
  const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  doc.setFontSize(9.5);
  doc.text(pdfText(`Disiapkan untuk ${lead.name} · ${date}`), M, 47);
  if (agent) doc.text(pdfText(`Konsultan: ${agent.name}, ${agent.title}`), M, 52.5);
  y = 70;

  // ===== Hasil utama =====
  if (report.headline?.value) {
    doc.setFillColor(...C.soft); doc.setDrawColor(...C.line);
    const subLines = report.headline.sub ? doc.setFontSize(9).splitTextToSize(pdfText(report.headline.sub), contentW - 12) : [];
    const boxH = 24 + subLines.length * 4;
    doc.roundedRect(M, y, contentW, boxH, 3, 3, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C.muted);
    doc.text(pdfText(report.headline.label), M + 6, y + 8);
    doc.setFont("helvetica", "bold"); doc.setFontSize(19); doc.setTextColor(...C.ink);
    doc.text(pdfText(report.headline.value), M + 6, y + 17, { maxWidth: contentW - 12 });
    if (subLines.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted); doc.text(subLines, M + 6, y + 23); }
    y += boxH + 4;
  }

  if (report.rows.length) { heading("Ringkasan hasil perhitungan"); table(report.rows); }
  if (report.inputs.length) { heading("Data dan asumsi yang kamu isi"); table(report.inputs); }
  if (report.nextSteps.length) {
    heading("Langkah berikutnya");
    report.nextSteps.forEach((step, i) => paragraph(`${i + 1}. ${step}`));
  }

  // ===== Ajakan proteksi (dijaga tetap satu halaman dengan tombolnya) =====
  ensure(64);
  heading("Bagaimana melindungi rencana ini?");
  paragraph("Rencana finansial bisa terhenti kalau terjadi risiko di tengah jalan, misalnya sakit kritis, kecelakaan, atau pencari nafkah meninggal dunia. Proteksi yang tepat menjaga supaya tujuan di atas tetap tercapai untuk keluarga.");
  paragraph(`Hitung kebutuhan proteksimu di Konsultasi Asuransi, atau diskusikan langsung dengan ${agent ? agent.name : "konsultan GRI"} agar solusinya disesuaikan dengan kebutuhan dan kemampuanmu.`);
  ensure(16);
  y += 2;
  doc.setFillColor(...C.green); doc.roundedRect(M, y, 84, 10, 2, 2, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(255, 255, 255);
  doc.textWithLink("Buka Konsultasi Asuransi", M + 6, y + 6.6, { url: konsultasi });
  if (wa) {
    doc.setFillColor(...C.dark); doc.roundedRect(M + 90, y, 70, 10, 2, 2, "F");
    doc.textWithLink("Chat WhatsApp Agen", M + 96, y + 6.6, { url: wa });
  }
  y += 16;

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    footer();
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...C.muted);
    doc.text(`${p}/${pages}`, W - M, H - 6, { align: "right" });
  }
  return doc;
}

export function reportFileName(report: ReportData, lead: ReportLead): string {
  const clean = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `laporan-${clean(report.calculatorTitle) || "gri"}-${clean(lead.name) || "nasabah"}.pdf`;
}
