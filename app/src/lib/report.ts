import type { jsPDF } from "jspdf";
import type { Agent } from "./agents";
import { konsultasiHref, whatsappLink } from "./agents";

export interface ReportRow { label: string; value: string; sub?: string }
export type DetailBlock =
  | { type: "heading"; text: string }
  | { type: "kv"; label: string; value: string; sub?: string }
  | { type: "text"; text: string }
  | { type: "table"; head: string[]; rows: string[][]; foot?: string[]; note?: string };

export interface ReportData {
  calculatorId: string;
  calculatorTitle: string;
  question?: string;
  headline?: ReportRow;
  rows: ReportRow[];
  inputs: ReportRow[];
  nextSteps: string[];
  details: DetailBlock[];
}
export interface ReportLead { name: string; whatsapp: string; email: string }

/**
 * Ambil isi hasil kalkulator langsung dari tampilan (kartu hasil, langkah berikutnya, dan input),
 * supaya PDF selalu sama dengan yang dilihat nasabah tanpa mengubah mesin hitung tiap kalkulator.
 */
export function collectReportFromDom(root: HTMLElement | null, base: Pick<ReportData, "calculatorId" | "calculatorTitle" | "question">): ReportData {
  const text = (el: Element | null | undefined) => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const data: ReportData = { ...base, rows: [], inputs: [], nextSteps: [], details: [] };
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

  data.details = collectDetails(root.querySelector(".wp-calc-output-detail"));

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
    // Tahun ikut terformat ribuan di input ("2.027"); tampilkan apa adanya.
    const raw = /tahun/i.test(label) && /^\d\.\d{3}$/.test(input.value) ? input.value.replace(".", "") : input.value;
    data.inputs.push({ label, value: [prefix, raw, text(suffix)].filter(Boolean).join(" ") });
  });
  return data;
}

const SKIP_TAGS = new Set(["A", "BUTTON", "SVG", "STYLE", "INPUT", "SELECT", "TEXTAREA", "IMG", "CANVAS"]);
const SKIP_CLASSES = ["wp-calc-legacy-result", "wp-edu-bar", "wp-calc-tip-wrap", "wp-edu-stage-actions", "wp-edu-chev", "wp-edu-legend"];
const BLOCK_TAGS = new Set(["DIV", "P", "TABLE", "SECTION", "UL", "OL", "LI", "H1", "H2", "H3", "H4", "H5", "H6", "DETAILS", "SUMMARY", "HEADER", "FOOTER", "ARTICLE"]);
const MAX_TABLE_ROWS = 40;

/** Ubah kartu "Rincian hasil" menjadi blok laporan (judul, pasangan label-nilai, paragraf, tabel). */
export function collectDetails(container: Element | null): DetailBlock[] {
  const blocks: DetailBlock[] = [];
  if (!container) return blocks;
  const clean = (v: string | null | undefined) => String(v || "").replace(/\s+/g, " ").replace(/\s+([,.%)])/g, "$1").replace(/\(\s+/g, "(").trim();
  const text = (el: Element | null | undefined) => {
    if (!el) return "";
    const copy = el.cloneNode(true) as Element;
    copy.querySelectorAll(".wp-calc-tip-wrap, button, svg, style").forEach((n) => n.remove());
    return clean(copy.textContent);
  };
  const skip = (el: Element) =>
    SKIP_TAGS.has(el.tagName.toUpperCase()) ||
    SKIP_CLASSES.some((c) => el.classList.contains(c)) ||
    (el instanceof HTMLElement && getComputedStyle(el).display === "none" && el.tagName !== "DETAILS" && !el.closest("details:not([open])"));
  const kids = (el: Element) => Array.from(el.children).filter((c) => !skip(c));
  const isLeaf = (el: Element) => !Array.from(el.querySelectorAll("*")).some((c) => BLOCK_TAGS.has(c.tagName) && !skip(c));
  const hasDigit = (v: string) => /[0-9]/.test(v);
  // Pola: label (span/div) + nilai (b/strong) + keterangan (small), mis. kartu ringkasan pendidikan.
  const labelValue = (el: Element): DetailBlock | null => {
    const c = kids(el);
    if (c.length < 2 || c.length > 3) return null;
    const [l, v, sub] = c;
    if (!["SPAN", "DIV"].includes(l.tagName) || !["B", "STRONG"].includes(v.tagName) || (sub && sub.tagName !== "SMALL")) return null;
    if (!isLeaf(l)) return null;
    return { type: "kv", label: text(l), value: text(v), sub: sub ? text(sub) : undefined };
  };
  // Pola baris: [label (+ keterangan)] [nilai], mis. "Total dana yang dibutuhkan ... 9.089.022.555".
  const row = (el: Element): DetailBlock | null => {
    const c = kids(el);
    if (c.length !== 2 || el.querySelector("table")) return null;
    const [l, v] = c;
    if (labelValue(l) || labelValue(v) || l.querySelector("b, strong")) return null;
    const value = kids(v).length ? kids(v).map(text).filter(Boolean).join(" · ") : text(v);
    if (!value || value.length > 70 || !hasDigit(value) && value.length > 30) return null;
    const lk = kids(l);
    const label = lk.length > 1 && lk.every(isLeaf) ? text(lk[0]) : text(l);
    const sub = lk.length > 1 && lk.every(isLeaf) ? lk.slice(1).map(text).join(" ") : undefined;
    if (!label || label.length > 160) return null;
    return { type: "kv", label, value, sub: sub || undefined };
  };
  const table = (el: HTMLTableElement): DetailBlock => {
    const cells = (tr: Element) => Array.from(tr.children).map((td) => {
      const small = td.querySelector("small");
      const main = small ? text(td).replace(text(small), "").trim() : text(td);
      return small && text(small) ? `${main} (${text(small)})` : main;
    });
    const head = el.tHead?.rows[0] ? cells(el.tHead.rows[0]) : [];
    let rows = Array.from(el.tBodies).flatMap((b) => Array.from(b.rows)).map(cells);
    let note: string | undefined;
    if (rows.length > MAX_TABLE_ROWS) {
      // Tabel panjang (mis. angsuran KPR bulanan) diringkas jadi tiap 12 baris + baris terakhir.
      const total = rows.length;
      rows = rows.filter((_, i) => i % 12 === 0 || i === total - 1);
      note = `Ditampilkan setiap 12 baris dari ${total} baris.`;
    }
    const foot = el.tFoot?.rows[0] ? cells(el.tFoot.rows[0]) : undefined;
    return { type: "table", head, rows, foot, note };
  };
  const visit = (el: Element, isFirst: boolean) => {
    if (skip(el)) return;
    const tag = el.tagName;
    if (tag === "TABLE") { blocks.push(table(el as HTMLTableElement)); return; }
    if (/^H[1-6]$/.test(tag)) { const t = text(el); if (t) blocks.push({ type: "heading", text: t }); return; }
    if (tag === "SUMMARY") {
      const name = el.querySelector(".wp-edu-stage-name");
      if (name) {
        const b = text(name.querySelector("b"));
        const small = text(name.querySelector("small"));
        blocks.push({ type: "heading", text: [b, small].filter(Boolean).join(" · ") });
        const nums = el.querySelector(".wp-edu-stage-nums");
        if (nums) kids(nums).forEach((c) => { const kv = labelValue(c); if (kv) blocks.push(kv); });
        return;
      }
    }
    const lv = labelValue(el);
    if (lv) { blocks.push(lv); return; }
    const r = row(el);
    if (r) { blocks.push(r); return; }
    if (isLeaf(el)) {
      const t = text(el);
      if (!t) return;
      if (isFirst && t.length <= 40 && !hasDigit(t)) blocks.push({ type: "heading", text: t });
      else blocks.push({ type: "text", text: tag === "LI" ? `• ${t}` : t });
      return;
    }
    kids(el).forEach((c, i) => visit(c, i === 0));
  };
  kids(container).forEach((c, i) => visit(c, i === 0 && false));
  return blocks;
}

// Font standar PDF hanya mengenal Latin-1/WinAnsi: ganti simbol yang tidak didukung.
function pdfText(value: string): string {
  return String(value || "")
    .replace(/→/g, "->").replace(/←/g, "<-").replace(/≈/g, "~").replace(/≥/g, ">=").replace(/≤/g, "<=")
    .replace(/[‐‑‒–−]/g, "-").replace(/×/g, "x").replace(/[“”]/g, '"').replace(/[‘’]/g, "'")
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
  ink2: [55, 65, 81] as const,
};

/** Kalimat penghubung ke proteksi, per kalkulator. */
const PROTECTION_BRIDGE: Record<string, string> = {
  edu: "Dana pendidikan adalah perencanaan keuangan jangka panjang. Pastikan tujuan finansial ini terlindungi agar sekolah anak aman sesuai rencana, walau terjadi risiko pada orang tua sebagai pencari nafkah.",
  rumah: "Rumah adalah komitmen jangka panjang dengan cicilan bertahun-tahun. Pastikan keluarga tetap bisa tinggal di rumah impian walau terjadi risiko pada pencari nafkah.",
  pension: "Dana pensiun dibangun selama puluhan tahun. Pastikan rencana menabung tetap berjalan walau terjadi sakit kritis atau risiko lain di tengah jalan.",
  haji: "Ibadah haji adalah impian yang butuh persiapan panjang. Pastikan tabungan haji tetap aman sampai tiba waktunya berangkat.",
  invest: "Investasi butuh waktu untuk tumbuh. Pastikan setoran rutin tidak terhenti dan target tetap tercapai walau terjadi risiko.",
  warisan: "Warisan adalah cara menjaga keluarga setelah kita tiada. Pastikan ada dana tunai yang siap dipakai agar pembagian berjalan lancar tanpa harus menjual aset.",
  zakat: "Zakat dan wakaf adalah amal yang ingin terus kamu jalankan. Pastikan niat berbagi tetap terjaga walau kondisi keuangan berubah.",
  insurance: "Hasil di atas menunjukkan berapa proteksi yang idealnya kamu miliki. Langkah berikutnya adalah memilih proteksi yang sesuai kebutuhan dan kemampuan.",
  "debt-payoff": "Rencana pelunasan utang bergantung pada penghasilan yang stabil. Pastikan keluarga tidak menanggung sisa utang jika terjadi risiko pada pencari nafkah.",
  checkup: "Keuangan yang sehat perlu dijaga. Pastikan satu risiko kesehatan atau kehilangan penghasilan tidak menghapus semua yang sudah kamu bangun.",
};

const isNumericCell = (v: string) => /^[-–+]?\s*(Rp\s?)?[\d.,]+\s*(%|jt|rb|M|miliar|juta|\/bln|\/thn|tahun|bulan)?\*?$/i.test(v.trim());

export async function buildReportPdf(report: ReportData, lead: ReportLead, agent: Agent | null, origin = window.location.origin): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf"); // dimuat saat dibutuhkan saja
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 16;
  const contentW = W - M * 2;
  const footerH = 24;
  const bottom = H - footerH - 4;
  let y = 0;

  const firstName = lead.name.trim().split(/\s+/)[0] || lead.name;
  const consultant = agent ? (agent.nickname || agent.name) : "konsultan GRI";
  const wa = whatsappLink(agent, `Halo ${agent?.nickname || agent?.name || ""}, saya ${lead.name}. Saya sudah membaca laporan ${report.calculatorTitle} dan ingin Konsultasi Proteksi Impian.`);
  const konsultasi = origin + konsultasiHref(agent);
  const lineH = (size: number) => size * 0.42;

  const newPage = () => { doc.addPage(); y = M + 2; };
  const ensure = (h: number) => { if (y + h > bottom) newPage(); };

  const sectionTitle = (title: string, keepWith = 24) => {
    ensure(14 + keepWith);
    y += 5;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...C.ink);
    doc.text(pdfText(title), M, y);
    y += 2.4;
    doc.setDrawColor(...C.green); doc.setLineWidth(0.7); doc.line(M, y, M + 14, y); doc.setLineWidth(0.2);
    y += 6;
  };

  const subTitle = (title: string) => {
    ensure(16);
    y += 2;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...C.ink);
    const lines = doc.splitTextToSize(pdfText(title), contentW);
    doc.text(lines, M, y);
    y += lines.length * lineH(10.5) + 2.5;
  };

  const paragraph = (value: string, size = 9.5, color: readonly [number, number, number] = C.ink, style: "normal" | "bold" | "italic" = "normal") => {
    doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = doc.splitTextToSize(pdfText(value), contentW);
    lines.forEach((line: string) => { ensure(lineH(size) + 1); doc.text(line, M, y); y += lineH(size); });
    y += 2;
  };

  const kvTable = (rows: ReportRow[]) => {
    rows.forEach((row, i) => {
      doc.setFontSize(9.5);
      const labelLines = doc.splitTextToSize(pdfText(row.label), contentW * 0.6);
      doc.setFontSize(8);
      const subLines = row.sub ? doc.splitTextToSize(pdfText(row.sub), contentW * 0.6) : [];
      doc.setFontSize(9.5);
      const valueLines = doc.splitTextToSize(pdfText(row.value), contentW * 0.36);
      const h = Math.max(labelLines.length * 4.1 + subLines.length * 3.5, valueLines.length * 4.1) + 3.6;
      ensure(h);
      if (i % 2 === 0) { doc.setFillColor(...C.soft); doc.rect(M, y - 3.4, contentW, h, "F"); }
      doc.setFont("helvetica", "normal"); doc.setTextColor(...C.ink); doc.setFontSize(9.5);
      doc.text(labelLines, M + 3, y + 0.6);
      if (subLines.length) { doc.setFontSize(8); doc.setTextColor(...C.muted); doc.text(subLines, M + 3, y + 0.6 + labelLines.length * 4.1); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(9.5); doc.setTextColor(...C.ink);
      doc.text(valueLines, W - M - 3, y + 0.6, { align: "right" });
      y += h;
    });
    y += 2;
  };

  const gridTable = (block: Extract<DetailBlock, { type: "table" }>) => {
    const cols = Math.max(block.head.length, ...block.rows.map((r) => r.length), 1);
    const weights = Array.from({ length: cols }, (_, i) => (i === 0 ? 1.5 : 1));
    const sum = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => (w / sum) * contentW);
    const xs = widths.map((_, i) => M + widths.slice(0, i).reduce((a, b) => a + b, 0));
    const size = cols >= 5 ? 7.6 : 8.4;
    const pad = 1.8;
    const drawRow = (cells: string[], kind: "head" | "body" | "foot", shade: boolean) => {
      doc.setFont("helvetica", kind === "body" ? "normal" : "bold"); doc.setFontSize(size);
      const wrapped = Array.from({ length: cols }, (_, i) => doc.splitTextToSize(pdfText(cells[i] || ""), widths[i] - pad * 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH(size) + 2.8;
      if (y + h > bottom) { newPage(); if (kind === "body" && block.head.length) drawRow(block.head, "head", false); }
      if (kind === "head") { doc.setFillColor(...C.dark); doc.rect(M, y, contentW, h, "F"); }
      else if (kind === "foot") { doc.setFillColor(220, 239, 230); doc.rect(M, y, contentW, h, "F"); }
      else if (shade) { doc.setFillColor(...C.soft); doc.rect(M, y, contentW, h, "F"); }
      if (kind === "head") doc.setTextColor(255, 255, 255); else doc.setTextColor(...C.ink);
      wrapped.forEach((lines, i) => {
        const raw = cells[i] || "";
        const right = i > 0 && (kind === "head" ? block.rows.some((r) => isNumericCell(r[i] || "")) : isNumericCell(raw));
        doc.text(lines, right ? xs[i] + widths[i] - pad : xs[i] + pad, y + 1.6 + lineH(size) * 0.8, right ? { align: "right" } : undefined);
      });
      y += h;
    };
    ensure(20);
    if (block.head.length) drawRow(block.head, "head", false);
    block.rows.forEach((r, i) => drawRow(r, "body", i % 2 === 1));
    if (block.foot) drawRow(block.foot, "foot", false);
    doc.setDrawColor(...C.line); doc.line(M, y, W - M, y);
    y += 3;
    if (block.note) paragraph(block.note, 7.8, C.muted, "italic");
    y += 1;
  };

  const footer = () => {
    const fy = H - footerH;
    doc.setDrawColor(...C.line); doc.line(M, fy, W - M, fy);
    doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C.ink);
    doc.text(pdfText(agent ? `${agent.name} · ${agent.title} · GRI` : "Gemah Ripah Indonesia (GRI)"), M, fy + 6);
    if (agent?.whatsapp) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C.green);
      doc.textWithLink(`WhatsApp: +${String(agent.whatsapp).replace(/[^0-9]/g, "")} (klik untuk chat)`, M, fy + 11, { url: wa || "" });
    }
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.3); doc.setTextColor(...C.muted);
    doc.text(doc.splitTextToSize("Laporan ini adalah simulasi edukatif berdasarkan angka yang diisi, bukan penawaran produk, jaminan imbal hasil, atau ilustrasi resmi.", contentW - 12), M, fy + 16);
  };

  // ===== Pembuka: sapaan dari financial planner =====
  doc.setFillColor(...C.dark); doc.rect(0, 0, W, 64, "F");
  doc.setTextColor(74, 222, 159); doc.setFont("helvetica", "bold"); doc.setFontSize(8.5);
  doc.text("GRI · GEMAH RIPAH INDONESIA · LAPORAN SIMULASI KEUANGAN", M, 15);
  doc.setTextColor(255, 255, 255); doc.setFontSize(24);
  doc.text(pdfText(`Hi, ${firstName}!`), M, 30);
  doc.setFont("helvetica", "normal"); doc.setFontSize(12.5); doc.setTextColor(226, 230, 235);
  doc.text(doc.splitTextToSize(pdfText(`Berikut hasil perhitungan kalkulator ${report.calculatorTitle}.`), contentW), M, 39);
  const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  doc.setFontSize(9); doc.setTextColor(180, 186, 194);
  doc.text(pdfText(`Disusun ${date}${agent ? ` oleh ${agent.name}, ${agent.title}` : ""}`), M, 54);
  y = 74;
  paragraph(`Laporan ini aku susun dari angka yang kamu isi di kalkulator. Di dalamnya ada ringkasan hasil, rincian perhitungan, dan asumsi yang dipakai, supaya kamu bisa melihat dengan jelas berapa yang dibutuhkan dan apa langkah berikutnya.`, 9.8, C.ink2);

  // ===== Ringkasan =====
  sectionTitle("Ringkasan hasil", 30);
  if (report.headline?.value) {
    doc.setFontSize(9);
    const subLines = report.headline.sub ? doc.splitTextToSize(pdfText(report.headline.sub), contentW - 12) : [];
    const boxH = 22 + subLines.length * 3.8;
    ensure(boxH + 4);
    doc.setFillColor(236, 248, 242); doc.setDrawColor(190, 230, 210);
    doc.roundedRect(M, y, contentW, boxH, 3, 3, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C.muted);
    doc.text(pdfText(report.headline.label), M + 6, y + 7.5);
    doc.setFont("helvetica", "bold"); doc.setFontSize(19); doc.setTextColor(...C.ink);
    doc.text(pdfText(report.headline.value), M + 6, y + 16, { maxWidth: contentW - 12 });
    if (subLines.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted); doc.text(subLines, M + 6, y + 21.5); }
    y += boxH + 5;
  }
  if (report.rows.length) kvTable(report.rows);

  // ===== Rincian perhitungan =====
  if (report.details.length) {
    sectionTitle("Rincian perhitungan", 30);
    let pendingKv: ReportRow[] = [];
    const flush = () => { if (pendingKv.length) { kvTable(pendingKv); pendingKv = []; } };
    report.details.forEach((b) => {
      if (b.type === "kv") { pendingKv.push({ label: b.label, value: b.value, sub: b.sub }); return; }
      flush();
      if (b.type === "heading") subTitle(b.text);
      else if (b.type === "text") paragraph(b.text, 8.6, C.muted);
      else gridTable(b);
    });
    flush();
  }

  if (report.inputs.length) { sectionTitle("Data dan asumsi yang kamu isi"); kvTable(report.inputs); }
  if (report.nextSteps.length) {
    sectionTitle("Langkah berikutnya");
    report.nextSteps.forEach((step, i) => paragraph(`${i + 1}. ${step}`));
  }

  // ===== Bridging proteksi impian + CTA (dijaga satu halaman) =====
  sectionTitle("Lindungi impianmu", 58);
  paragraph(PROTECTION_BRIDGE[report.calculatorId] || "Rencana finansial bisa terhenti kalau terjadi risiko di tengah jalan. Pastikan tujuan finansial ini terlindungi agar tetap tercapai sesuai rencana.", 10.2, C.ink);
  paragraph(`Yuk, diskusikan bersama ${consultant} proteksi yang pas untuk menjaga rencana ini, disesuaikan dengan kebutuhan dan kemampuanmu.`, 9.5, C.ink2);
  ensure(18);
  y += 2;
  doc.setFillColor(...C.green); doc.roundedRect(M, y, 92, 12, 2.5, 2.5, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(255, 255, 255);
  doc.textWithLink("Konsultasi Proteksi Impian  >", M + 7, y + 7.8, { url: wa || konsultasi });
  doc.setFillColor(...C.dark); doc.roundedRect(M + 98, y, 70, 12, 2.5, 2.5, "F");
  doc.setFontSize(10);
  doc.textWithLink("Hitung kebutuhan proteksi", M + 104, y + 7.6, { url: konsultasi });
  y += 18;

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
