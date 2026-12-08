import React from "react";

/** Profil publik agen GRI yang tampil di portal `/<slug-agen>`. */
export interface Agent {
  slug: string;
  name: string;
  nickname?: string | null; // nama panggilan, mis. "Jasmine"
  title: string;
  photoUrl?: string | null;
  whatsapp?: string | null; // format internasional tanpa "+", mis. 6285890065850
  consultUrl?: string | null; // link konsultasi/form agen di luar portal (opsional)
}

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(/\/$/, "") || "";
export const SUPABASE_ANON_KEY = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || "";
export const hasBackend = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Agen cadangan saat Supabase belum disambungkan (development / preview).
 * Setelah tabel gri_agents aktif, data di tabel itulah yang dipakai.
 */
const FALLBACK_AGENTS: Agent[] = [
  {
    slug: "jasmine",
    name: "Jannatul Jasmine",
    nickname: "Jasmine",
    title: "Financial Consultant",
    photoUrl: "/assets/jasmine-profile.jpeg",
    whatsapp: "6285890065850",
    consultUrl: "https://gri.my.id/f1/GJ5115",
  },
];

/** Path yang dipakai aplikasi sendiri, jadi tidak boleh menjadi slug agen. */
export const RESERVED_SLUGS = new Set(["kalkulator", "konsultasi-asuransi", "assets", "api", "admin", "index.html"]);

export function normalizeSlug(value: string | undefined | null): string {
  return String(value || "").trim().toLowerCase();
}

const cache = new Map<string, Promise<Agent | null>>();

export function fetchAgent(slugInput: string): Promise<Agent | null> {
  const slug = normalizeSlug(slugInput);
  if (!slug || RESERVED_SLUGS.has(slug) || !/^[a-z0-9][a-z0-9-]{0,62}$/.test(slug)) return Promise.resolve(null);
  if (!cache.has(slug)) cache.set(slug, loadAgent(slug));
  return cache.get(slug)!;
}

async function loadAgent(slug: string): Promise<Agent | null> {
  if (!hasBackend) return FALLBACK_AGENTS.find((a) => a.slug === slug) || null;
  try {
    const url = `${SUPABASE_URL}/rest/v1/gri_agents?select=slug,name,nickname,title,photo_url,whatsapp,consult_url&active=eq.true&slug=eq.${encodeURIComponent(slug)}&limit=1`;
    const res = await fetch(url, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    const row = rows?.[0];
    if (!row) return null;
    return { slug: row.slug, name: row.name, nickname: row.nickname, title: row.title || "Financial Consultant", photoUrl: row.photo_url, whatsapp: row.whatsapp, consultUrl: row.consult_url };
  } catch {
    cache.delete(slug);
    return FALLBACK_AGENTS.find((a) => a.slug === slug) || null;
  }
}

export function agentNickname(agent: Agent | null | undefined): string {
  return agent?.nickname || agent?.name.split(/\s+/)[0] || "";
}

export function whatsappLink(agent: Agent | null | undefined, text?: string): string | null {
  const number = String(agent?.whatsapp || "").replace(/[^0-9]/g, "");
  if (!number) return null;
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** Link Konsultasi Asuransi yang membawa agen asal, supaya tombol WhatsApp di sana menuju agen yang sama. */
export function konsultasiHref(agent: Agent | null | undefined): string {
  return agent ? `/konsultasi-asuransi.html?agen=${encodeURIComponent(agent.slug)}` : "/konsultasi-asuransi.html";
}

export function agentBasePath(agent: Agent | null | undefined): string {
  return agent ? `/${agent.slug}` : "";
}

export const AgentContext = React.createContext<Agent | null>(null);
export const useAgent = () => React.useContext(AgentContext);
