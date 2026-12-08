-- Profil agen GRI (tampil di portal /<slug>) dan lead dari form "Unduh Laporan".

create table if not exists public.gri_agents (
  slug text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{0,62}$'),
  name text not null,
  nickname text,
  title text not null default 'Financial Consultant',
  photo_url text,
  whatsapp text,
  consult_url text,
  notify_email text,            -- privat: hanya dibaca edge function
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.gri_agents enable row level security;

-- Publik hanya boleh membaca kolom profil agen yang aktif (tanpa notify_email).
revoke all on public.gri_agents from anon, authenticated;
grant select (slug, name, nickname, title, photo_url, whatsapp, consult_url, active) on public.gri_agents to anon, authenticated;
drop policy if exists "agen aktif bisa dibaca publik" on public.gri_agents;
create policy "agen aktif bisa dibaca publik" on public.gri_agents
  for select to anon, authenticated using (active);

create table if not exists public.gri_leads (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  agent_slug text references public.gri_agents(slug) on update cascade on delete set null,
  name text not null,
  whatsapp text not null,
  email text not null,
  consent boolean not null check (consent),
  consent_text text not null,
  calculator_id text,
  calculator_title text,
  summary jsonb not null default '{}'::jsonb,
  page_url text,
  user_agent text,
  email_status text not null default 'pending'
);

create index if not exists gri_leads_agent_created_idx on public.gri_leads (agent_slug, created_at desc);

-- Lead hanya ditulis/dibaca lewat service role (edge function gri-submit-lead) dan dashboard.
alter table public.gri_leads enable row level security;
revoke all on public.gri_leads from anon, authenticated;
