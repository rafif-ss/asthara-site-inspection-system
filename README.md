# Asthara Site Inspection System · prototype Synetica

Prototype interaktif Asthara SIS. Dasarnya **blueprint SIS** dan **user flow Phase 1**, lalu disesuaikan dengan **hasil meeting klien** (v5). Semua aksi benar-benar mengubah data. Progress fisik, progress diakui, status permit, skor HSE per kontraktor, status termin per SPK, dan kesiapan ST1 dihitung ulang dari data yang sudah di-approve. Data disimpan di localStorage browser dan bertahan setelah refresh sampai di-reset.

## Cara membuka

Folder harus dilayani lewat HTTP, bukan `file://`. Jalankan dari folder project:

```bash
npx --yes serve -l 5178
```

Lalu buka http://localhost:5178/asthara-sis-prototype-synetica.html. React/htm dan font Google dimuat dari CDN, jadi perlu koneksi internet. Design system, data, dan foto ada di folder lokal.

## Dokumentasi lengkap

Ada di folder [`docs/`](docs/README.md):

- [Panduan pengguna](docs/panduan-pengguna.md): cara membuka, persona, onboarding, alur end-to-end, panduan per layar.
- [Aturan bisnis](docs/aturan-bisnis.md): glosarium, perhitungan, hasil meeting, parameter, keputusan terbuka.
- [Teknis](docs/teknis.md): arsitektur, data demo, deploy, cara menambah langkah onboarding, rekomendasi produksi.

## Onboarding interaktif

Saat sebuah akun pertama kali masuk, tur sesuai perannya muncul otomatis. Tur menyorot elemen asli di layar dengan tombol Lanjut / Kembali / Lewati, dan sebagian langkah meminta pengguna mengklik elemen yang disorot.

Tur bisa diulang kapan saja lewat tombol **?** di topbar, tombol `?` di keyboard, atau menu pengguna › **Ulangi tur**. Pusat panduan juga bisa menjalankan tur peran lain dan me-reset status tur.

## Deploy ke Vercel (preview)

Project ini statis dan tidak perlu build. `vercel.json` mengarahkan `/` ke `asthara-sis-prototype-synetica.html`. `.vercelignore` dan `.gitignore` membuang materi sumber (zip, xlsx, prototype lama, `_legacy/`).

- Lewat Git: import repo di Vercel dengan Framework Preset **Other**, Build Command dan Output Directory dikosongkan.
- Lewat CLI: jalankan `vercel` di folder ini (preview) atau `vercel --prod`.

> **Penting:** data demo tersimpan di localStorage **masing-masing browser**. Klien dan tim akan melihat aplikasi yang sama, tetapi datanya tidak tersinkron real-time. Aksi satu orang tidak terlihat oleh orang lain. Data bersama memerlukan backend, misalnya Supabase/Firebase atau API sendiri. Tombol **Reset data demo** ada di Panduan demo.

## Penyesuaian hasil meeting (v5)

| Hasil meeting | Di prototype |
|---|---|
| Tipe rumah menjadi prasyarat master inspeksi. Tahapan beda per desain, 21 tahap hanya contoh. | Admin › Tipe rumah & template: *Tambah tipe rumah* (dari template dasar), template berversi per tipe. Penempatan library desain menunggu koordinasi dengan Firman. |
| SPK & unit ditarik tiap malam atau import Excel. | Admin › Sinkronisasi: *Sync sekarang* (simulasi job malam) dan import CSV/Excel. |
| Permit semi-paralel dan **wajib beres sebelum inspeksi & pencatatan progres**. | Gate per blok × tahap. Tahap terkunci 🔒 di form inspeksi, Review, dan koreksi unit. Dokumen bisa diunggah langsung dari form. Setelah diverifikasi, semua unit yang tertahan terbuka. Ada tab *Menahan inspeksi* di Permit vault. Dokumen lama tetap berlaku selama penggantinya masih menunggu verifikasi. |
| HSE paralel, terjadwal/mendadak, checklist berbobot, **skor per kontraktor**. | Inspeksi HSE terpisah: pilih kontraktor + area, Terjadwal/Mendadak, checklist berbobot per grup, skor live. Halaman *HSE kontraktor* menampilkan tren dan riwayat. |
| Checklist kuantitas → % progres. Checklist quality + foto sebagai bukti. | Isi volume terpasang (m², m³, titik, dst.) lalu dihitung menjadi % per item WBS. Quality dan foto menjadi bukti. |
| Penagihan **per SPK**, bergantung pada progres, defect, dan HSE. | Status termin per SPK beserta checklist syaratnya: progres diakui, batas Critical/Major, skor HSE kontraktor. Sertifikat QS dicatat per SPK. |
| Defect list dari QC ke kontraktor, sebagian perlu dicetak. Email/WA belum diputuskan. | *Cetak daftar defect* per kontraktor/blok di halaman Temuan. Kanal notifikasi menjadi parameter (default: belum diputuskan). |
| Pindah unit & tahap harus mudah. | Tombol ‹ › untuk unit (urut unit milik inspector) dan untuk tahap. Ada pilihan *Unit saya / Semua di blok* dan *Unit saya berikutnya* setelah kirim. |
| Skala 300 → 600 → 1000 unit, inspector pegang 10–20 unit. | Seed berisi 300 unit (8 blok, 8 SPK). Admin › Assignment menampilkan beban per inspector dan bisa menugaskan rentang unit. |
| Offline, tablet 7", foto cepat tapi detail tetap terlihat. | Mode offline (simulasi): kiriman masuk antrean perangkat dan otomatis tersinkron saat online. Kompresi foto bisa diatur (default 1600 px, kualitas 85%). |

### Masih terbuka (dibuat bisa diatur, nilainya contoh)

Semua nilai di bawah ada di **Admin › Assignment & parameter**:

- **Pengaruh defect ke progres diakui.** Mode *hold* (default): tahap dengan defect Critical/Major terbuka diakui 0% sampai ditutup (severity yang menahan bisa dipilih). Mode lain: tetap diakui penuh. Progres fisik dan progres diakui selalu ditampilkan berdampingan.
- **Syarat penagihan.** Maks Critical (0), maks Major (6), wajib lolos HSE (ya). Penagihan tidak mensyaratkan semua defect tertutup.
- **HSE.** Ambang 75, jendela 30 hari, rumus A (rata-rata skor berbobot) atau B (100 − penalti temuan terbuka), bobot per item checklist, penalti per severity. Skala 0–100 dipakai sementara karena skala di meeting belum konsisten. Form HSE akan disesuaikan setelah contoh form dari klien diterima.
- Due date temuan, SLA review, kanal notifikasi, kompresi foto, radius GPS, durasi undo.

## Jalur demo

Klik chip **tanggal · DEMO** di topbar untuk membuka **Panduan demo** (7 fase, 21 langkah). Tiap langkah otomatis berganti persona dan membuka layar yang tepat. Dari panel yang sama tanggal simulasi bisa dimajukan (memicu job 06.00: pengingat permit H-30/14/7, permit expired yang mengunci tahap, temuan lewat due, SLA review, jadwal HSE) dan data demo bisa di-reset.

Persona: Bayu & Rina (Inspector), Sari & Agus (QC Supervisor), Dimas (HSE Officer), Lestari (Permit Verifier), Hendra (Management), Maya (QS/Finance), Wahyu (Kontraktor), Putri (Admin).

## Aturan bisnis

- **Gate permit**: tahap X di blok Y hanya bisa diinspeksi dan di-approve bila semua permit wajib tahap itu *Valid / Akan expired / Closed*.
- **Progres fisik** = Σ(progres tahap × bobot) / Σ bobot, hanya dari inspeksi yang sudah di-approve. Progres approved tidak bisa diturunkan dari lapangan. **Progres diakui** mengikuti aturan defect di atas.
- **Skor HSE** dihitung per kontraktor, dari semua inspeksi HSE di blok/SPK miliknya.
- **Termin SPK** siap bila progres diakui ≥ batas termin berikutnya, Critical/Major ≤ batas, dan HSE ≥ ambang.
- **Siap ST1** = progres 100%, nol defect quality terbuka, semua permit lengkap, SLF terverifikasi.
- **Pemisahan tugas**: reviewer ≠ inspector, verifikator ≠ pengunggah. Scope per blok untuk Inspector/QC, scope SPK untuk kontraktor. Setiap aksi tercatat di audit log.

## Struktur file

| File | Isi |
|---|---|
| `asthara-sis-prototype-synetica.html` | Shell yang memuat CSS & script |
| `sis.css` | Gaya aplikasi di atas Asthara Design System |
| `stage-catalog.js` | Library 21 tahap contoh: item WBS, checklist quality, kontrol HSE, permit |
| `sis-seed.js` | Data awal deterministik: 300 unit, 8 SPK, 4 kontraktor, tipe rumah T2L/T1L, permit, inspeksi HSE |
| `sis-photos.js` | Penyimpanan foto di IndexedDB & metadata GPS |
| `sis-core.js` | Store, aturan bisnis, gate permit, skor HSE, termin SPK, semua aksi, job harian |
| `sis-ui.js` | Komponen UI bersama |
| `sis-pages-ops.js` | Dashboard, Units, Unit detail, Review queue, Temuan |
| `sis-pages-field.js` | Inspeksi lapangan progres & quality, inspeksi HSE, mode offline |
| `sis-pages-docs.js` | Permit vault, SPK, Status termin, HSE kontraktor, Laporan, Notifikasi, cetak defect |
| `sis-pages-admin.js` | Tipe rumah & template, Sinkronisasi, Assignment & parameter, Users, Audit, Panduan demo |
| `sis-tour.js` | Onboarding interaktif per persona & Pusat panduan |
| `sw.js`, `manifest.webmanifest`, `assets/pwa/` | PWA: cache offline, manifest & ikon aplikasi |
| `vendor/` | React, ReactDOM, htm disimpan di repo (tanpa CDN) |
| `tests/` | Uji end-to-end: `cd tests && npm install && npm test` |
| `app-sis.js` | Login (preview persona), sidebar, topbar, pencarian Ctrl K, antrean offline, router, pemicu onboarding |
| `vercel.json`, `.vercelignore` | Konfigurasi deploy statis Vercel |
