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
