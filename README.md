# GRI Financial Calculator

Aplikasi web kalkulator finansial dan konsultasi asuransi. Isi, rumus, dan tampilannya mengikuti
**Kalkulator** di [Personal Wealth Planner](https://github.com/jasminework2023/personal-wealthplanner),
ditambah halaman **Konsultasi Asuransi** dari [wealthplanner.id](https://github.com/jasminework2023/wealthplanner.id-website).

## Isi

| Halaman | Sumber |
| --- | --- |
| `/` daftar kalkulator | `personal-wealthplanner/src/pages/FinancialCalculator.tsx` |
| `/kalkulator/:id` (checkup, rumah, edu, pension, warisan, haji, zakat, invest, insurance, debt-payoff) | file yang sama |
| `/konsultasi-asuransi.html` | `wealthplanner.id-website/konsultasi-asuransi.html` + `flexi-product-rates.json`, `mdla-rates.json` |

Perbedaan dari Personal Wealth Planner:
- Tidak ada login atau Google Sheet. Financial Check-Up diisi manual (`src/lib/useFinanceData.ts` mengembalikan data kosong).
- Rencana yang disimpan hanya tersimpan di browser (localStorage).
- Tombol "Lindungi Rencana" dan "Konsultasikan Rencana" membuka halaman Konsultasi Asuransi di aplikasi ini.

## Portal agen GRI

GRI (Gemah Ripah Indonesia) adalah komunitas agen asuransi yang berperan sebagai financial consultant.
Setiap agen punya link sendiri:

| Link | Isi |
| --- | --- |
| `/<slug-agen>` (mis. `/jasmine`) | Judul "Hitung Impian dan Tujuan Finansialmu!", kartu agen (nama, foto, WhatsApp), kalkulator, lalu Konsultasi Asuransi |
| `/<slug-agen>/kalkulator/:id` | Kalkulator dengan tombol **Unduh Laporan PDF** |
| `/konsultasi-asuransi.html?agen=<slug>` | Konsultasi Asuransi dengan nama & WhatsApp agen asal |

Slug yang tidak dikenal kembali ke `/` (halaman umum tanpa agen).

**Unduh Laporan PDF:** nasabah mengisi nama, WhatsApp, email, dan persetujuan UU PDP. PDF dibuat di browser
(`app/src/lib/report.ts`, jsPDF) dari hasil yang tampil, lalu data dikirim ke edge function Supabase
`gri-submit-lead` yang menyimpan lead ke tabel `gri_leads` beserta agen asalnya.

### Backend (Supabase, project "GRI Portal Agen")

- Skema: `supabase/migrations/20261208000000_gri_agents_leads.sql`
  - `gri_agents`: profil agen. Publik hanya bisa membaca kolom profil agen aktif; `notify_email` privat.
  - `gri_leads`: lead, hanya bisa diakses service role / dashboard.
- Edge function: `supabase/functions/gri-submit-lead` (deploy dengan `verify_jwt = false`, validasi sendiri + honeypot + batas 5 lead/jam per nomor).
- Tambah agen: isi baris baru di tabel `gri_agents` (slug, name, nickname, title, photo_url, whatsapp, notify_email).
- Env frontend (Vercel): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Tanpa env ini aplikasi jalan dalam mode demo
  (agen `jasmine` bawaan, lead tidak disimpan).
- Secret edge function untuk email (opsional, Resend paket gratis): `RESEND_API_KEY`, `EMAIL_FROM`
  (mis. `GRI <laporan@gri.my.id>`, domain harus terverifikasi di Resend), `LEAD_NOTIFY_EMAIL` (cadangan bila agen belum punya email),
  `ALLOWED_ORIGINS` (opsional, daftar origin dipisah koma).

## Jalankan

Butuh Node.js 18+. Aplikasi ada di folder `app/` (Root Directory di Vercel).

```bash
cd app
npm install
npm run dev      # development
npm run build    # build produksi ke dist/
```

## Sinkronisasi dengan Personal Wealth Planner

`app/src/pages/FinancialCalculator.tsx`, `app/src/lib/{financialPlans,format,kprTiered}.ts`, `app/src/index.css`,
`app/src/styles/mockup.css` dan `app/tailwind.config.js` disalin dari Personal Wealth Planner. Kalau rumus di sana
berubah, salin ulang file tersebut, lalu terapkan lagi penyesuaian kecil yang ditandai di commit ini
(teks Check-Up tanpa akun, link konsultasi ke `KONSULTASI_URL`, kartu Konsultasi Asuransi di hub).

`docs/`, `copywriting/` dan `calculator-excel/` adalah dokumen handoff lama dan belum diperbarui.
