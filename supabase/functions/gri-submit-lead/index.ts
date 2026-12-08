// Menerima lead dari form "Unduh Laporan" di portal agen GRI:
// 1. validasi input + persetujuan UU PDP, 2. simpan ke tabel gri_leads,
// 3. (jika RESEND_API_KEY & EMAIL_FROM diset) kirim email notifikasi ke agen dan PDF ke nasabah.
import { createClient } from "npm:@supabase/supabase-js@2";

const ALLOWED_ORIGINS = (Deno.env.get("ALLOWED_ORIGINS") || "*").split(",").map((s) => s.trim()).filter(Boolean);

function cors(req: Request) {
  const origin = req.headers.get("origin") || "";
  const allow = ALLOWED_ORIGINS.includes("*") ? "*" : ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0] || "";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors(req), "Content-Type": "application/json" } });

const str = (v: unknown, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

type Row = { label: string; value: string; sub?: string };
const rows = (v: unknown, limit = 40): Row[] =>
  Array.isArray(v)
    ? v.slice(0, limit).map((r) => ({ label: str(r?.label, 200), value: str(r?.value, 200), sub: str(r?.sub, 200) || undefined })).filter((r) => r.label || r.value)
    : [];

async function sendEmail(payload: Record<string, unknown>) {
  const key = Deno.env.get("RESEND_API_KEY");
  if (!key) return { ok: false, skipped: true };
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) console.error("resend", res.status, await res.text());
  return { ok: res.ok, skipped: false };
}

function table(list: Row[]) {
  return `<table style="width:100%;border-collapse:collapse;font-size:14px">${list
    .map((r) => `<tr><td style="padding:6px 8px;border-bottom:1px solid #eee;color:#374151">${esc(r.label)}${r.sub ? `<br><small style="color:#6b7280">${esc(r.sub)}</small>` : ""}</td><td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:700">${esc(r.value)}</td></tr>`)
    .join("")}</table>`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(req) });
  if (req.method !== "POST") return json(req, 405, { ok: false, error: "method_not_allowed" });

  let body: any;
  try {
    const text = await req.text();
    if (text.length > 4_500_000) return json(req, 413, { ok: false, error: "payload_too_large" });
    body = JSON.parse(text);
  } catch {
    return json(req, 400, { ok: false, error: "invalid_json" });
  }

  // Honeypot: bot mengisi field tersembunyi. Balas sukses tanpa menyimpan.
  if (str(body?.website)) return json(req, 200, { ok: true });

  const lead = body?.lead || {};
  const name = str(lead.name, 120);
  const whatsapp = str(lead.whatsapp, 20).replace(/[^0-9]/g, "");
  const email = str(lead.email, 200).toLowerCase();
  const consentText = str(lead.consentText, 1000);
  if (name.length < 2) return json(req, 400, { ok: false, error: "invalid_name" });
  if (!/^62[0-9]{8,13}$/.test(whatsapp)) return json(req, 400, { ok: false, error: "invalid_whatsapp" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(req, 400, { ok: false, error: "invalid_email" });
  if (lead.consent !== true || !consentText) return json(req, 400, { ok: false, error: "consent_required" });

  const report = body?.report || {};
  const summary = {
    question: str(report.question, 200),
    headline: report.headline ? rows([report.headline], 1)[0] || null : null,
    rows: rows(report.rows),
    inputs: rows(report.inputs, 60),
    nextSteps: Array.isArray(report.nextSteps) ? report.nextSteps.slice(0, 10).map((s: unknown) => str(s, 500)).filter(Boolean) : [],
  };
  const calculatorId = str(report.calculatorId, 40);
  const calculatorTitle = str(report.calculatorTitle, 120);

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  const slug = str(body?.agentSlug, 63).toLowerCase();
  let agent: { slug: string; name: string; nickname: string | null; notify_email: string | null; whatsapp: string | null } | null = null;
  if (slug) {
    const { data } = await supabase.from("gri_agents").select("slug,name,nickname,notify_email,whatsapp").eq("slug", slug).eq("active", true).maybeSingle();
    agent = data;
  }

  // Batasi spam sederhana: maksimal 5 lead per nomor WA per jam.
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await supabase.from("gri_leads").select("id", { count: "exact", head: true }).eq("whatsapp", whatsapp).gte("created_at", since);
  if ((count || 0) >= 5) return json(req, 429, { ok: false, error: "too_many_requests" });

  const { data: inserted, error } = await supabase
    .from("gri_leads")
    .insert({
      agent_slug: agent?.slug || null,
      name,
      whatsapp,
      email,
      consent: true,
      consent_text: consentText,
      calculator_id: calculatorId || null,
      calculator_title: calculatorTitle || null,
      summary,
      page_url: str(body?.pageUrl, 500) || null,
      user_agent: str(req.headers.get("user-agent"), 300) || null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("insert", error);
    return json(req, 500, { ok: false, error: "db_error" });
  }

  // ===== Email (opsional) =====
  const from = Deno.env.get("EMAIL_FROM"); // mis. "GRI Financial <laporan@gri.my.id>"
  const fallbackNotify = Deno.env.get("LEAD_NOTIFY_EMAIL"); // admin GRI, dipakai bila agen belum punya email
  const pdf = body?.pdf && typeof body.pdf.base64 === "string" && body.pdf.base64.length < 4_000_000
    ? [{ filename: str(body.pdf.fileName, 120) || "laporan-gri.pdf", content: body.pdf.base64 }]
    : undefined;
  let emailedAgent = false;
  let emailedClient = false;

  if (from && Deno.env.get("RESEND_API_KEY")) {
    const agentTo = agent?.notify_email || fallbackNotify;
    const waLink = `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Halo ${name}, saya ${agent?.nickname || agent?.name || "konsultan GRI"}. Terima kasih sudah mengunduh laporan ${calculatorTitle}.`)}`;
    const resultHtml = `${summary.headline ? `<p style="margin:0;color:#6b7280">${esc(summary.headline.label)}</p><p style="margin:4px 0 12px;font-size:22px;font-weight:800">${esc(summary.headline.value)}</p>` : ""}${table(summary.rows)}`;

    if (agentTo) {
      const r = await sendEmail({
        from,
        to: [agentTo],
        reply_to: email,
        subject: `Lead baru: ${name} · ${calculatorTitle || "Kalkulator"}`,
        html: `<div style="font-family:Arial,sans-serif;max-width:560px">
          <h2 style="margin:0 0 8px">Lead baru dari portal ${esc(agent?.name || "GRI")}</h2>
          <p><b>${esc(name)}</b><br>WhatsApp: <a href="${waLink}">+${whatsapp}</a><br>Email: ${esc(email)}</p>
          <p>Kalkulator: <b>${esc(calculatorTitle)}</b></p>
          ${resultHtml}
          <p style="color:#6b7280;font-size:12px">PDF yang diunduh nasabah terlampir. Nasabah sudah menyetujui pemrosesan data sesuai UU PDP.</p>
        </div>`,
        attachments: pdf,
      });
      emailedAgent = r.ok;
    }

    const agentWa = agent?.whatsapp ? `https://wa.me/${agent.whatsapp.replace(/[^0-9]/g, "")}` : null;
    const r2 = await sendEmail({
      from,
      to: [email],
      reply_to: agent?.notify_email || undefined,
      subject: `Laporan ${calculatorTitle || "finansial"} kamu dari GRI`,
      html: `<div style="font-family:Arial,sans-serif;max-width:560px">
        <h2 style="margin:0 0 8px">Hai ${esc(name)}, ini laporanmu</h2>
        <p>Terima kasih sudah menghitung impian dan tujuan finansialmu. Laporan lengkapnya terlampir dalam PDF.</p>
        ${resultHtml}
        <p>Langkah berikutnya: pastikan rencana ini terlindungi.${agent ? ` ${esc(agent.nickname || agent.name)} siap membantu menyusun solusinya.` : ""}</p>
        ${agentWa ? `<p><a href="${agentWa}" style="display:inline-block;padding:10px 16px;background:#3FCF95;color:#0B3B28;border-radius:10px;text-decoration:none;font-weight:700">Chat WhatsApp ${esc(agent?.nickname || agent?.name || "")}</a></p>` : ""}
        <p style="color:#6b7280;font-size:12px">Hasil ini simulasi edukatif, bukan penawaran produk. Balas email ini jika ingin datamu dihapus.</p>
      </div>`,
      attachments: pdf,
    });
    emailedClient = r2.ok;
  }

  const emailStatus = !from || !Deno.env.get("RESEND_API_KEY") ? "not_configured" : emailedAgent || emailedClient ? `sent${emailedAgent ? ":agent" : ""}${emailedClient ? ":client" : ""}` : "failed";
  await supabase.from("gri_leads").update({ email_status: emailStatus }).eq("id", inserted.id);

  return json(req, 200, { ok: true, emailedAgent, emailedClient });
});
