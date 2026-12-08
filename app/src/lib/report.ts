import type { jsPDF } from "jspdf";
import type { Agent } from "./agents";
import { konsultasiHref, whatsappLink } from "./agents";

export interface ReportRow { label: string; value: string; sub?: string }
export type DetailBlock =
  | { type: "heading"; text: string }
  | { type: "kv"; label: string; value: string; sub?: string }
  | { type: "text"; text: string }
  | { type: "table"; head: string[]; rows: string[][]; foot?: string[]; note?: string; win?: boolean[][] }
  | { type: "summary"; head?: string[]; rows: SummaryRow[]; note?: string; weights?: number[] };

export interface ReportData {
  calculatorId: string;
  calculatorTitle: string;
  question?: string;
  headline?: ReportRow;
  rows: ReportRow[];
  inputs: ReportRow[];
  nextSteps: string[];
  details: DetailBlock[];
  identity: ReportRow[]; // mis. Nama anak, Usia (dari input bertanda data-report-field)
  templateKey?: string; // mis. "zakat-waqf" untuk tab wakaf di kalkulator zakat
  /** Ringkasan hasil dalam SATU tabel (format baru untuk semua kalkulator). */
  summary?: { head?: string[]; rows: SummaryRow[]; note?: string; weights?: number[] };
}
/**
 * Baris tabel ringkasan. Bentuk sederhana: label + value (2 kolom).
 * Bentuk lebar: cells (sesuai summary.head). kind "group" = judul kelompok selebar tabel,
 * "subtotal"/"total" = baris jumlah (tebal).
 */
export interface SummaryRow { label: string; value?: string; cells?: string[]; strong?: boolean; kind?: "group" | "subtotal" | "total"; sub?: string; win?: number[] }
export interface ReportLead { name: string; whatsapp: string; email: string }

/**
 * Ambil isi hasil kalkulator langsung dari tampilan (kartu hasil, langkah berikutnya, dan input),
 * supaya PDF selalu sama dengan yang dilihat nasabah tanpa mengubah mesin hitung tiap kalkulator.
 */
export function collectReportFromDom(root: HTMLElement | null, base: Pick<ReportData, "calculatorId" | "calculatorTitle" | "question">): ReportData {
  const text = (el: Element | null | undefined) => (el?.textContent || "").replace(/\s+/g, " ").trim();
  const data: ReportData = { ...base, rows: [], inputs: [], nextSteps: [], details: [], identity: [] };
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

  root.querySelectorAll<HTMLInputElement>("[data-report-field]").forEach((el) => {
    const value = (el.value || "").trim();
    if (value) data.identity.push({ label: el.dataset.reportField || "", value: value + (el.dataset.reportSuffix ? ` ${el.dataset.reportSuffix}` : "") });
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
    if (!label || !input || !input.value || input.hasAttribute("data-report-field")) return;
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
const SKIP_CLASSES = ["wp-calc-legacy-result", "gri-report-skip", "wp-edu-bar", "wp-calc-tip-wrap", "wp-edu-stage-actions", "wp-edu-chev", "wp-edu-legend"];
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
    const trs = Array.from(el.tBodies).flatMap((b) => Array.from(b.rows));
    let rows = trs.map(cells);
    // Sel yang ditandai hijau di web (mis. nilai yang lebih besar di tabel KPR vs Sewa).
    let win: boolean[][] | undefined = trs.some((tr) => tr.querySelector(".wp-kpr-win"))
      ? trs.map((tr) => Array.from(tr.children).map((td) => td.classList.contains("wp-kpr-win")))
      : undefined;
    let note: string | undefined;
    if (rows.length > MAX_TABLE_ROWS) {
      // Tabel panjang (mis. angsuran KPR bulanan) diringkas jadi tiap 12 baris + baris terakhir.
      const total = rows.length;
      const keep = (_: unknown, i: number) => i % 12 === 0 || i === total - 1;
      rows = rows.filter(keep);
      if (win) win = win.filter(keep);
      note = `Ditampilkan setiap 12 baris dari ${total} baris.`;
    }
    const foot = el.tFoot?.rows[0] ? cells(el.tFoot.rows[0]) : undefined;
    return { type: "table", head, rows, foot, note, win };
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
      if (isFirst && tag !== "LI" && t.length <= 40 && !hasDigit(t)) blocks.push({ type: "heading", text: t });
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

// Warna diambil dari logo GRI: biru, teal tua, hijau daun, kuning emas.
const C = {
  ink: [17, 24, 39] as const,
  ink2: [55, 65, 81] as const,
  muted: [107, 114, 128] as const,
  line: [226, 232, 240] as const,
  soft: [244, 248, 251] as const,
  blue: [0, 144, 207] as const,
  teal: [12, 123, 168] as const,
  green: [39, 190, 130] as const,
  gold: [227, 190, 60] as const,
  goldSoft: [253, 248, 231] as const,
  tealSoft: [234, 246, 251] as const,
  mint: [63, 207, 149] as const, // hijau tombol "Unduh Laporan PDF", untuk header tabel
  mintInk: [11, 59, 40] as const,
  win: [22, 150, 95] as const, // angka hijau "lebih besar" di tabel KPR vs Sewa
};

/** Isi laporan per kalkulator: judul, kata mutiara, kalimat pembuka, dan penghubung ke proteksi. */
interface ReportTemplate { title: string; quote: string; intro: string; bridge: string }
const REPORT_TEMPLATES: Record<string, ReportTemplate> = {
  edu: {
    title: "Perencanaan Dana Pendidikan Anak",
    quote: "Pendidikan adalah bekal terbaik yang bisa kita berikan untuk anak. Karena biayanya naik setiap tahun, dana pendidikan perlu direncanakan dengan matang agar impian anak bisa terwujud.",
    intro: "Berikut perhitungan perencanaan dana pendidikan sesuai data yang telah diisi.",
    bridge: "Dana pendidikan adalah perencanaan keuangan jangka panjang. Pastikan tujuan finansial ini terlindungi agar sekolah anak tetap aman sesuai rencana, walau terjadi risiko pada orang tua sebagai pencari nafkah.",
  },
  rumah: {
    title: "Perencanaan Rumah dan KPR",
    quote: "Punya rumah sendiri adalah impian banyak keluarga. Agar cicilan terasa ringan dan tidak mengganggu kebutuhan lain, perhitungannya perlu disiapkan sejak awal.",
    intro: "Berikut perhitungan perencanaan rumah dan KPR sesuai data yang telah diisi.",
    bridge: "KPR adalah komitmen jangka panjang. Pastikan cicilan tetap terbayar dan rumah tetap menjadi milik keluarga, walau terjadi risiko pada pencari nafkah.",
  },
  checkup: {
    title: "Hasil Check-Up Keuanganmu",
    quote: "Seperti kesehatan, kondisi keuangan juga perlu diperiksa secara rutin. Dengan mengetahui posisi saat ini, kamu bisa menentukan langkah yang tepat untuk ke depannya.",
    intro: "Berikut hasil check-up keuanganmu sesuai data yang telah diisi.",
    bridge: "Keuangan yang sehat perlu dijaga dari risiko yang tidak terduga. Pastikan penghasilan dan aset keluarga terlindungi, agar rencana yang sudah disusun tetap berjalan.",
  },
  pension: {
    title: "Perencanaan Dana Pensiun",
    quote: "Masa pensiun yang nyaman tidak datang begitu saja. Semakin awal dipersiapkan, semakin ringan langkahnya dan semakin tenang menjalani hari tua.",
    intro: "Berikut perhitungan perencanaan dana pensiun sesuai data yang telah diisi.",
    bridge: "Dana pensiun dibangun bertahun-tahun dan butuh konsistensi. Pastikan rencana ini tetap berjalan, walau terjadi risiko kesehatan atau kehilangan penghasilan di tengah jalan.",
  },
  haji: {
    title: "Perencanaan Ibadah Haji",
    quote: "Menunaikan ibadah haji adalah impian setiap muslim. Dengan perencanaan yang baik, niat ini bisa terwujud tanpa membebani keuangan keluarga.",
    intro: "Berikut perhitungan perencanaan biaya haji sesuai data yang telah diisi.",
    bridge: "Masa tunggu dan masa menabung untuk haji cukup panjang. Pastikan dana ibadah ini tetap tersedia, walau terjadi risiko di tengah perjalanan.",
  },
  warisan: {
    title: "Perencanaan Warisan Keluarga",
    quote: "Warisan yang direncanakan dengan baik memberi ketenangan bagi keluarga. Selain pembagiannya jelas, keluarga juga terhindar dari beban di kemudian hari.",
    intro: "Berikut perhitungan perencanaan warisan sesuai data yang telah diisi.",
    bridge: "Saat waktunya tiba, keluarga membutuhkan dana yang siap digunakan. Pastikan warisan dapat diterima dengan adil tanpa harus menjual aset secara terburu-buru.",
  },
  invest: {
    title: "Perencanaan Investasi",
    quote: "Menabung saja sering kali kalah cepat dengan inflasi. Investasi yang terencana membantu dana kamu bertumbuh sesuai tujuan yang ingin dicapai.",
    intro: "Berikut perhitungan perencanaan investasi sesuai data yang telah diisi.",
    bridge: "Investasi butuh waktu untuk bertumbuh. Pastikan rencana ini tidak terhenti karena risiko kesehatan atau kehilangan penghasilan, sehingga target tetap tercapai.",
  },
  insurance: {
    title: "Perencanaan Kebutuhan Proteksi",
    quote: "Risiko bisa datang kapan saja dan tidak bisa kita prediksi. Mengetahui kebutuhan proteksi sejak awal membantu keluarga tetap terjaga dalam kondisi apa pun.",
    intro: "Berikut perhitungan kebutuhan proteksi sesuai data yang telah diisi.",
    bridge: "Angka di atas adalah perlindungan yang dibutuhkan keluargamu. Yuk, konsultasikan pilihan proteksi yang sesuai dengan kebutuhan dan kemampuan.",
  },
  "debt-payoff": {
    title: "Perencanaan Manajemen Utang",
    quote: "Utang yang terkelola dengan baik membuat keuangan lebih sehat dan pikiran lebih tenang. Dengan strategi yang tepat, pelunasan bisa dilakukan secara bertahap dan terarah.",
    intro: "Berikut strategi pelunasan utang sesuai data yang telah diisi.",
    bridge: "Sisa utang dapat menjadi beban bagi keluarga jika terjadi risiko. Pastikan utang tetap terlunasi tanpa membebani orang-orang tercinta.",
  },
  "zakat-income": {
    title: "Perhitungan Zakat Penghasilan",
    quote: "Zakat membersihkan harta, dan wakaf menjadikannya amal yang terus bermanfaat. Dengan perhitungan yang jelas, kewajiban dan niat berbagi bisa dijalankan dengan tenang.",
    intro: "Berikut perhitungan zakat penghasilan sesuai data yang telah diisi.",
    bridge: "Wakaf adalah amal yang manfaatnya terus berjalan. Rencanakan agar niat baik ini tetap terlaksana melalui solusi wakaf dan proteksi syariah.",
  },
  "zakat-maal": {
    title: "Perhitungan Zakat Maal",
    quote: "Zakat membersihkan harta, dan wakaf menjadikannya amal yang terus bermanfaat. Dengan perhitungan yang jelas, kewajiban dan niat berbagi bisa dijalankan dengan tenang.",
    intro: "Berikut perhitungan zakat maal sesuai data yang telah diisi.",
    bridge: "Wakaf adalah amal yang manfaatnya terus berjalan. Rencanakan agar niat baik ini tetap terlaksana melalui solusi wakaf dan proteksi syariah.",
  },
  nikah: {
    title: "Perencanaan Dana Pernikahan",
    quote: "Hari pernikahan adalah awal perjalanan baru bersama pasangan. Supaya momen ini berjalan sesuai harapan tanpa meninggalkan beban utang, biayanya perlu direncanakan sejak sekarang.",
    intro: "Berikut perhitungan perencanaan dana pernikahan sesuai data yang telah diisi.",
    bridge: "Dana pernikahan disiapkan sedikit demi sedikit dari penghasilanmu. Pastikan rencana ini tetap berjalan walau terjadi risiko kesehatan atau kehilangan penghasilan, agar hari bahagia tetap terwujud sesuai rencana.",
  },
  "zakat-waqf": {
    title: "Perencanaan Wakaf",
    quote: "Zakat membersihkan harta, dan wakaf menjadikannya amal yang terus bermanfaat. Dengan perhitungan yang jelas, kewajiban dan niat berbagi bisa dijalankan dengan tenang.",
    intro: "Berikut perhitungan perencanaan wakaf sesuai data yang telah diisi.",
    bridge: "Wakaf adalah amal yang manfaatnya terus berjalan. Rencanakan agar niat baik ini tetap terlaksana melalui solusi wakaf dan proteksi syariah.",
  },
};
function templateFor(report: ReportData): ReportTemplate {
  return REPORT_TEMPLATES[report.templateKey || report.calculatorId] || {
    title: `Perencanaan ${report.calculatorTitle}`,
    quote: "Setiap impian besar dimulai dari rencana yang matang. Hitung kebutuhanmu hari ini agar langkah ke depan lebih pasti.",
    intro: `Berikut ini adalah perhitungan ${report.calculatorTitle.toLowerCase()} sesuai data yang telah diisi.`,
    bridge: "Rencana finansial bisa terhenti kalau terjadi risiko di tengah jalan. Pastikan tujuan finansial ini terlindungi agar tetap tercapai sesuai rencana.",
  };
}

const isNumericCell = (v: string) => /^[-–+]?\s*(Rp\s?)?[\d.,]+\s*(%|jt|rb|M|miliar|juta|\/bln|\/thn|tahun|bulan)?\*?$/i.test(v.trim());

async function loadImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => resolve(null); r.readAsDataURL(blob); });
  } catch { return null; }
}

export async function buildReportPdf(report: ReportData, lead: ReportLead, agent: Agent | null, origin = window.location.origin): Promise<jsPDF> {
  const { jsPDF: JsPDF } = await import("jspdf"); // dimuat saat dibutuhkan saja
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const tpl = templateFor(report);
  const logo = await loadImage(`${origin}/assets/logo-gri.jpg`);
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 20;
  const contentW = W - M * 2;
  const footerH = 22;
  const top = 22;
  const bottom = H - footerH - 6;
  let y = 0;

  const wa = whatsappLink(agent, `Halo ${agent?.nickname || agent?.name || ""}, saya ${lead.name}. Saya sudah membaca laporan ${tpl.title} dan ingin konsultasi proteksi.`);
  const konsultasi = origin + konsultasiHref(agent);
  const lineH = (size: number) => size * 0.42;

  // ===== Hiasan pinggir: lengkung lembut warna logo di sudut, tidak menutupi isi =====
  const decorate = () => {
    const G = (doc as any).GState;
    const withOpacity = (o: number, fn: () => void) => { doc.saveGraphicsState(); doc.setGState(new G({ opacity: o })); fn(); doc.restoreGraphicsState(); };
    withOpacity(0.10, () => { doc.setFillColor(...C.blue); doc.circle(W + 6, -8, 46, "F"); });
    withOpacity(0.12, () => { doc.setFillColor(...C.green); doc.circle(W - 4, 6, 26, "F"); });
    withOpacity(0.16, () => { doc.setFillColor(...C.gold); doc.circle(W - 30, -6, 12, "F"); });
    withOpacity(0.08, () => { doc.setFillColor(...C.teal); doc.circle(-14, H + 10, 44, "F"); });
    withOpacity(0.12, () => { doc.setFillColor(...C.gold); doc.circle(10, H + 4, 18, "F"); });
    // Garis warna tipis di tepi kiri
    const seg = H / 3;
    doc.setFillColor(...C.blue); doc.rect(0, 0, 2.2, seg, "F");
    doc.setFillColor(...C.green); doc.rect(0, seg, 2.2, seg, "F");
    doc.setFillColor(...C.gold); doc.rect(0, seg * 2, 2.2, seg, "F");
  };

  const newPage = () => { doc.addPage(); decorate(); y = top; };
  const ensure = (h: number) => { if (y + h > bottom) newPage(); };

  const sectionTitle = (title: string, keepWith = 24) => {
    ensure(14 + keepWith);
    y += 4;
    doc.setFont("helvetica", "bold"); doc.setFontSize(13.5); doc.setTextColor(...C.teal);
    doc.text(pdfText(title), M, y);
    y += 2.6;
    doc.setDrawColor(...C.gold); doc.setLineWidth(0.8); doc.line(M, y, M + 12, y); doc.setLineWidth(0.2);
    y += 6.5;
  };

  const subTitle = (title: string) => {
    ensure(34); // jangan biarkan judul kecil sendirian di bawah halaman
    y += 2;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); doc.setTextColor(...C.ink);
    const lines = doc.splitTextToSize(pdfText(title), contentW);
    doc.text(lines, M, y);
    y += lines.length * lineH(10.5) + 2.5;
  };

  const paragraph = (value: string, size = 9.5, color: readonly [number, number, number] = C.ink, style: "normal" | "bold" | "italic" = "normal", width = contentW, x = M) => {
    doc.setFont("helvetica", style); doc.setFontSize(size); doc.setTextColor(...color);
    const lines = String(value).split("\n").flatMap((part) => doc.splitTextToSize(pdfText(part), width));
    lines.forEach((line: string) => { ensure(lineH(size) + 1); doc.text(line, x, y); y += lineH(size) + 0.6; });
    y += 1.6;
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
    const drawRow = (cells: string[], kind: "head" | "body" | "foot", shade: boolean, winRow?: boolean[]) => {
      doc.setFont("helvetica", kind === "body" ? "normal" : "bold"); doc.setFontSize(size);
      const wrapped = Array.from({ length: cols }, (_, i) => doc.splitTextToSize(pdfText(cells[i] || ""), widths[i] - pad * 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH(size) + 2.8;
      if (y + h > bottom) {
        newPage();
        if (kind === "body" && block.head.length) drawRow(block.head, "head", false);
        doc.setFont("helvetica", kind === "body" ? "normal" : "bold"); doc.setFontSize(size);
      }
      if (kind === "head") { doc.setFillColor(...C.mint); doc.rect(M, y, contentW, h, "F"); }
      else if (kind === "foot") { doc.setDrawColor(...C.ink2); doc.line(M, y, W - M, y); }
      else if (shade) { /* polos */ }
      if (kind === "body") { doc.setDrawColor(...C.line); doc.line(M, y + h, W - M, y + h); }
      if (kind === "head") doc.setTextColor(...C.mintInk); else doc.setTextColor(...C.ink);
      wrapped.forEach((lines, i) => {
        const raw = cells[i] || "";
        const right = i > 0 && (kind === "head" ? block.rows.some((r) => isNumericCell(r[i] || "")) : isNumericCell(raw));
        const won = kind === "body" && !!winRow?.[i];
        if (won) { doc.setFont("helvetica", "bold"); doc.setTextColor(...C.win); }
        else if (kind === "body") { doc.setFont("helvetica", "normal"); doc.setTextColor(...C.ink); }
        doc.text(lines, right ? xs[i] + widths[i] - pad : xs[i] + pad, y + 1.6 + lineH(size) * 0.8, right ? { align: "right" } : undefined);
      });
      y += h;
    };
    // Tabel pendek dijaga utuh di satu halaman.
    const estimate = (block.rows.length + (block.foot ? 2 : 1)) * (lineH(size) + 3.2) + 6;
    ensure(estimate < 120 ? estimate : 20);
    if (block.head.length) drawRow(block.head, "head", false);
    block.rows.forEach((r, i) => drawRow(r, "body", i % 2 === 1, block.win?.[i]));
    if (block.foot) drawRow(block.foot, "foot", false);
    doc.setDrawColor(...C.line); doc.line(M, y, W - M, y);
    y += 3;
    if (block.note) paragraph(block.note, 7.8, C.muted, "italic");
    y += 1;
  };

  // Tabel polos (tanpa warna-warni): header abu muda, zebra netral, angka rata kanan, baris penting tebal.
  const tableGeom = (head: string[] | undefined, colWeights?: number[], dense: boolean | number = false) => {
    const header = head && head.length ? head : ["Keterangan", "Nilai"];
    const cols = header.length;
    const weights = colWeights && colWeights.length === cols ? colWeights : cols === 2 ? [64, 36] : [40, ...Array.from({ length: cols - 1 }, () => 60 / (cols - 1))];
    const wsum = weights.reduce((a, b) => a + b, 0);
    const widths = weights.map((w) => (w / wsum) * contentW);
    const xs = widths.map((_, i) => M + widths.slice(0, i).reduce((a, b) => a + b, 0));
    const level = Number(dense) || 0; // 0 normal, 1 rapat, 2 padat (tabel panjang)
    const size = (cols >= 6 ? 7.8 : cols >= 5 ? 8.4 : 9.4) - (level >= 2 ? 0.9 : 0);
    const pad = cols >= 6 ? 2.2 : 3;
    const vpad = level >= 2 ? 0.9 : level === 1 ? 1.5 : 2.6;
    return { header, cols, widths, xs, size, pad, vpad };
  };
  // Tinggi tabel (tanpa menggambar), supaya tabel bisa dijaga utuh dalam satu halaman.
  const measureTable = (head: string[] | undefined, rows: SummaryRow[], note?: string, colWeights?: number[], dense: boolean | number = false) => {
    const { header, widths, size, pad, vpad } = tableGeom(head, colWeights, dense);
    doc.setFont("helvetica", "bold"); doc.setFontSize(size - 0.6);
    const hw = header.map((h, i) => doc.splitTextToSize(pdfText(h).toUpperCase(), widths[i] - pad * 2));
    let t = Math.max(...hw.map((l) => l.length)) * lineH(size - 0.6) + vpad * 2 + 0.6;
    rows.forEach((row) => {
      if (row.kind === "group") {
        doc.setFont("helvetica", "normal"); doc.setFontSize(size - 0.8);
        const sub = row.sub ? doc.splitTextToSize(pdfText(row.sub), contentW - pad * 2) : [];
        t += 2.5 + vpad * 2 + lineH(size + 0.8) + (sub.length ? sub.length * lineH(size - 0.8) + 1.6 : 0) + 0.6;
        return;
      }
      const cells = row.cells || [row.label, row.value || ""];
      const bold = row.strong || row.kind === "subtotal" || row.kind === "total";
      const fs = row.strong ? size + 0.8 : size;
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(fs);
      const wrapped = cells.map((c, i) => doc.splitTextToSize(String(c || "").split("\n").map(pdfText).join("\n"), widths[i] - pad * 2));
      t += Math.max(...wrapped.map((l) => l.length)) * lineH(fs) + vpad * 2;
    });
    t += 4;
    if (note) {
      doc.setFont("helvetica", "italic"); doc.setFontSize(8);
      const lines = String(note).split("\n").flatMap((part) => doc.splitTextToSize(pdfText(part), contentW));
      t += lines.length * (lineH(8) + 0.6) + 1.6;
    }
    return t;
  };
  // Judul bagian + tabel dijaga satu halaman. Tabel yang terlalu panjang dirapatkan dulu;
  // kalau tetap lebih dari satu halaman, mulai di halaman baru (judul kolom diulang).
  const fullPage = () => bottom - top;
  const placeTable = (titleH: number, head: string[] | undefined, rows: SummaryRow[], note?: string, colWeights?: number[]) => {
    const hs = [0, 1, 2].map((lv) => titleH + measureTable(head, rows, note, colWeights, lv));
    for (const lv of [0, 1, 2]) if (y + hs[lv] <= bottom) return lv; // muat di sisa halaman
    for (const lv of [0, 1, 2]) if (hs[lv] <= fullPage()) { newPage(); return lv; } // pindah utuh ke halaman baru
    if (y > top + 30) newPage();
    return 2;
  };
  const summaryTable = (head: string[] | undefined, rows: SummaryRow[], note?: string, colWeights?: number[], dense: boolean | number = false) => {
    const { header, cols, widths, xs, size, pad, vpad } = tableGeom(head, colWeights, dense);
    const drawHead = () => {
      doc.setFont("helvetica", "bold"); doc.setFontSize(size - 0.6); doc.setTextColor(...C.mintInk);
      const wrapped = header.map((h, i) => doc.splitTextToSize(pdfText(h).toUpperCase(), widths[i] - pad * 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH(size - 0.6) + vpad * 2 + 0.6;
      doc.setFillColor(...C.mint); doc.rect(M, y, contentW, h, "F");
      wrapped.forEach((l, i) => doc.text(l, i === 0 ? xs[i] + pad : xs[i] + widths[i] - pad, y + vpad + lineH(size - 0.6) * 0.85, i === 0 ? undefined : { align: "right" }));
      y += h;
    };
    drawHead();
    let zebra = 0;
    rows.forEach((row) => {
      if (row.kind === "group") {
        zebra = 0;
        doc.setFont("helvetica", "normal"); doc.setFontSize(size - 0.8);
        const sub = row.sub ? doc.splitTextToSize(pdfText(row.sub), contentW - pad * 2) : [];
        const h = vpad * 2 + lineH(size + 0.8) + (sub.length ? sub.length * lineH(size - 0.8) + 1.6 : 0) + 0.6;
        if (y + h + 10 > bottom) { newPage(); drawHead(); }
        y += 2.5;
        doc.setDrawColor(...C.line); doc.line(M, y, W - M, y);
        doc.setTextColor(...C.teal); doc.setFont("helvetica", "bold"); doc.setFontSize(size + 0.8);
        doc.text(pdfText(row.label), M + pad, y + vpad + lineH(size + 0.8) * 0.85);
        if (sub.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(size - 0.8); doc.setTextColor(...C.muted); doc.text(sub, M + pad, y + vpad + lineH(size + 0.8) * 0.85 + lineH(size - 0.8) + 1.4); }
        y += h;
        doc.setDrawColor(...C.line); doc.line(M, y, W - M, y);
        return;
      }
      const cells = row.cells || [row.label, row.value || ""];
      const bold = row.strong || row.kind === "subtotal" || row.kind === "total";
      const fs = row.strong ? size + 0.8 : size;
      doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(fs);
      const wrapped = cells.map((c, i) => doc.splitTextToSize(String(c || "").split("\n").map(pdfText).join("\n"), widths[i] - pad * 2));
      const h = Math.max(...wrapped.map((l) => l.length)) * lineH(fs) + vpad * 2;
      if (y + h > bottom) { newPage(); drawHead(); doc.setFont("helvetica", bold ? "bold" : "normal"); doc.setFontSize(fs); }
      if (row.kind === "total") { doc.setDrawColor(...C.ink2); doc.setLineWidth(0.3); doc.line(M, y, W - M, y); doc.setLineWidth(0.2); }
      if (row.strong) { doc.setFillColor(...C.soft); doc.rect(M, y, contentW, h, "F"); doc.setFillColor(...C.teal); doc.rect(M, y, 1, h, "F"); }
      else if (!bold && zebra++ % 2 === 1) { doc.setFillColor(250, 251, 252); doc.rect(M, y, contentW, h, "F"); }
      wrapped.forEach((l, i) => {
        if (row.win?.includes(i)) { doc.setFont("helvetica", "bold"); doc.setTextColor(...C.win); }
        else { doc.setFont("helvetica", bold ? "bold" : "normal"); if (row.strong && i > 0) doc.setTextColor(...C.teal); else if (i === 0 && !bold) doc.setTextColor(...C.ink2); else doc.setTextColor(...C.ink); }
        doc.text(l, i > 0 ? xs[i] + widths[i] - pad : xs[i] + pad, y + vpad + lineH(fs) * 0.85, i > 0 ? { align: "right" } : undefined);
      });
      y += h;
      doc.setDrawColor(...C.line); doc.line(M, y, W - M, y);
    });
    y += 3;
    if (note) paragraph(note, 8, C.muted, "italic");
    y += 1;
  };

  const footer = (p: number, pages: number) => {
    const fy = H - footerH;
    doc.setDrawColor(...C.line); doc.line(M, fy, W - M, fy);
    doc.setFont("helvetica", "bold"); doc.setFontSize(8.8); doc.setTextColor(...C.teal);
    doc.text(pdfText(agent ? `${agent.name} · ${agent.title} · Gemah Ripah Indonesia` : "Gemah Ripah Indonesia (GRI)"), M, fy + 5.5);
    if (agent?.whatsapp) {
      doc.setFont("helvetica", "normal"); doc.setFontSize(8.3); doc.setTextColor(...C.green);
      doc.textWithLink(`WhatsApp +${String(agent.whatsapp).replace(/[^0-9]/g, "")}`, M, fy + 10, { url: wa || "" });
    }
    doc.setFont("helvetica", "normal"); doc.setFontSize(7); doc.setTextColor(...C.muted);
    doc.text("Simulasi edukatif berdasarkan data yang diisi, bukan penawaran produk, jaminan imbal hasil, atau ilustrasi resmi.", M, fy + 14.5);
    doc.text(`${p}/${pages}`, W - M, fy + 5.5, { align: "right" });
  };

  // ===== Halaman 1: kop =====
  decorate();
  y = 16;
  if (logo) doc.addImage(logo, "JPEG", M - 3, y - 3, 30, 30);
  else { doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(...C.teal); doc.text("Gemah Ripah Indonesia", M, y + 8); }
  const date = new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); doc.setTextColor(...C.muted);
  doc.text(pdfText(`Disiapkan untuk ${lead.name}`), W - M, y + 6, { align: "right" });
  doc.text(pdfText(date), W - M, y + 10.5, { align: "right" });
  if (agent) doc.text(pdfText(`oleh ${agent.name}`), W - M, y + 15, { align: "right" });
  y += 34;

  doc.setFont("helvetica", "bold"); doc.setFontSize(21); doc.setTextColor(...C.teal);
  const titleLines = doc.splitTextToSize(pdfText(tpl.title), contentW);
  doc.text(titleLines, M, y);
  y += titleLines.length * 8.2 + 3;

  // Kata mutiara: kotak lembut dengan aksen emas
  doc.setFont("helvetica", "italic"); doc.setFontSize(10.5);
  const quoteLines = doc.splitTextToSize(pdfText(`"${tpl.quote}"`), contentW - 14);
  const qh = quoteLines.length * (lineH(10.5) + 0.8) + 8;
  doc.setFillColor(...C.goldSoft); doc.rect(M, y, contentW, qh, "F");
  doc.setFillColor(...C.gold); doc.rect(M, y, 1.4, qh, "F");
  doc.setTextColor(...C.ink2);
  quoteLines.forEach((line: string, i: number) => doc.text(line, M + 7, y + 6.2 + i * (lineH(10.5) + 0.8)));
  y += qh + 7;

  paragraph(tpl.intro, 10, C.ink);
  if (report.identity.length) {
    y += 1;
    report.identity.forEach((row) => {
      doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C.muted);
      doc.text(pdfText(row.label), M, y);
      doc.setTextColor(...C.ink);
      doc.text(":", M + 32, y);
      doc.setFont("helvetica", "bold");
      doc.text(pdfText(row.value), M + 35, y);
      y += 5.6;
    });
  }
  y += 2;
  doc.setDrawColor(...C.teal); doc.setLineWidth(0.4); doc.line(M, y, W - M, y); doc.setLineWidth(0.2);
  y += 4;

  // ===== Ringkasan =====
  let sumDense: number = 0;
  if (report.summary?.rows.length) sumDense = placeTable(14, report.summary.head, report.summary.rows, report.summary.note, report.summary.weights);
  sectionTitle("Ringkasan hasil", 30);
  if (report.summary?.rows.length) summaryTable(report.summary.head, report.summary.rows, report.summary.note, report.summary.weights, sumDense);
  else if (report.headline?.value) {
    doc.setFontSize(9);
    const subLines = report.headline.sub ? doc.splitTextToSize(pdfText(report.headline.sub), contentW - 12) : [];
    const boxH = 22 + subLines.length * 3.8;
    ensure(boxH + 4);
    doc.setFillColor(...C.tealSoft); doc.setDrawColor(190, 224, 240);
    doc.roundedRect(M, y, contentW, boxH, 3, 3, "FD");
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(...C.muted);
    doc.text(pdfText(report.headline.label), M + 6, y + 7.5);
    doc.setFont("helvetica", "bold"); doc.setFontSize(19); doc.setTextColor(...C.teal);
    doc.text(pdfText(report.headline.value), M + 6, y + 16, { maxWidth: contentW - 12 });
    if (subLines.length) { doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.muted); doc.text(subLines, M + 6, y + 21.5); }
    y += boxH + 5;
  }
  if (!report.summary?.rows.length && report.rows.length) kvTable(report.rows);

  // ===== Rincian perhitungan =====
  if (report.details.length || report.inputs.length) {
    const first = report.details[0];
    let detDense: number = 0;
    if (first?.type === "summary") detDense = placeTable(14, first.head, first.rows, first.note, first.weights);
    sectionTitle("Rincian perhitungan", first?.type === "summary" ? 24 : 30);
    let pendingKv: ReportRow[] = [];
    const flush = () => { if (pendingKv.length) { kvTable(pendingKv); pendingKv = []; } };
    report.details.forEach((b) => {
      if (b.type === "kv") { pendingKv.push({ label: b.label, value: b.value, sub: b.sub }); return; }
      flush();
      if (b.type === "heading") subTitle(b.text);
      else if (b.type === "text") paragraph(b.text, 8.6, C.muted);
      else if (b.type === "summary") summaryTable(b.head, b.rows, b.note, b.weights, b === first ? detDense : placeTable(0, b.head, b.rows, b.note, b.weights));
      else gridTable(b);
    });
    flush();
    if (report.inputs.length) { subTitle("Asumsi yang dipakai"); kvTable(report.inputs); }
  }

  // ===== Lindungi impianmu + CTA (dijaga satu halaman) =====
  sectionTitle("Lindungi Impianmu", 46);
  paragraph(tpl.bridge, 10.2, C.ink);
  ensure(18);
  y += 3;
  const bw = (contentW - 6) / 2;
  doc.setFillColor(...C.teal); doc.roundedRect(M, y, bw, 12, 2.5, 2.5, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(255, 255, 255);
  doc.text("Konsultasi Proteksi", M + bw / 2, y + 7.8, { align: "center" });
  doc.link(M, y, bw, 12, { url: wa || konsultasi });
  doc.setFillColor(...C.gold); doc.roundedRect(M + bw + 6, y, bw, 12, 2.5, 2.5, "F");
  doc.setTextColor(60, 45, 0);
  doc.text("Hitung Kebutuhan Proteksi", M + bw + 6 + bw / 2, y + 7.8, { align: "center" });
  doc.link(M + bw + 6, y, bw, 12, { url: konsultasi });
  y += 18;

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) { doc.setPage(p); footer(p, pages); }
  return doc;
}

export function reportFileName(report: ReportData, lead: ReportLead): string {
  const clean = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `laporan-${clean(report.calculatorTitle) || "gri"}-${clean(lead.name) || "nasabah"}.pdf`;
}
