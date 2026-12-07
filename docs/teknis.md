# Dokumentasi teknis

Untuk tim Synetica. Prototype adalah situs statis tanpa build dan tanpa backend. Semua logika berjalan di browser, dan data disimpan di localStorage. Arsitektur ini dipilih agar mudah dibagikan dan cepat diubah, bukan untuk produksi.

- [Stack & struktur file](#stack--struktur-file)
- [Pola data](#pola-data)
- [Onboarding: cara kerja & menambah langkah](#onboarding-cara-kerja--menambah-langkah)
- [Data demo](#data-demo)
- [Deploy ke Vercel](#deploy-ke-vercel)
- [Menguji perubahan](#menguji-perubahan)
- [Batasan & rekomendasi menuju produksi](#batasan--rekomendasi-menuju-produksi)

## Stack & struktur file

React 18.3.1 (UMD) dan htm 3.1.1 disimpan di `vendor/` (tidak bergantung CDN) dan dipakai untuk JSX tanpa compiler, di atas Asthara Design System (CSS foundation, sidebar, kpi-card, button, tabs, stepper). Tidak ada `npm install`.

| File | Isi |
| --- | --- |
| `asthara-sis-prototype-synetica.html` | Shell yang memuat CSS dan script secara berurutan |
| `stage-catalog.js` | Library 21 tahap contoh: item WBS & volume, checklist quality, butir HSE, jenis permit |
| `sis-seed.js` | Generator data demo deterministik (schema 5) |
| `sis-photos.js` | Penyimpanan foto di IndexedDB (Blob + metadata GPS), migrasi data-URL lama, pembersihan foto yatim |
| `sis-core.js` | Store, aturan bisnis (gate, progres, HSE, termin, ST1), semua aksi, job harian, audit & notifikasi |
| `sis-ui.js` | Komponen bersama: ikon, chip status, kartu, modal, drawer, toast undo, foto + kompresi + GPS, `Select` (dropdown kustom pengganti `<select>` native: anak `<option>` dan `onChange(e.target.value)` sama, daftar dirender lewat portal, bisa dicari bila > 8 pilihan, navigasi keyboard), `Pills` (chip filter, opsional `tone` untuk dot warna status), loader Asthara (`Eight`, `Linear`, `Trio`, `MarkLoader`, `BootScreen`, hook `useBusy`) |
| `sis-pages-ops.js` | Dashboard, Units, Unit detail, Review queue, Temuan |
| `sis-pages-field.js` | Inspeksi lapangan progres & quality, inspeksi HSE, mode offline |
| `sis-pages-docs.js` | Permit vault, SPK, Status termin, HSE kontraktor, Laporan, Notifikasi, cetak defect |
| `sis-pages-admin.js` | Template, Sinkronisasi, Assignment & parameter, Users, Audit, Panduan demo |
| `sis-tour.js` | Onboarding interaktif per persona & Pusat panduan |
| `app-sis.js` | Login persona, sidebar per permission, topbar, pencarian Ctrl K, antrean offline, router, pemicu onboarding |
| `sis.css` | Gaya aplikasi di atas design system, responsif hingga ponsel |
| `vendor/` | React, ReactDOM, htm (sumber & lisensi di `vendor/README.md`) |
| `tests/` | Uji end-to-end Playwright: `cd tests && npm install && npm test` |
| `sw.js`, `manifest.webmanifest`, `assets/pwa/` | PWA: service worker (cache offline), manifest aplikasi, ikon 192/512 & maskable |
| `vercel.json`, `.vercelignore` | Konfigurasi deploy statis |
| `docs/` | Dokumentasi ini |

Urutan script penting: `vendor/*` → `stage-catalog` → `sis-seed` → `sis-photos` → `sis-core` → `sis-ui` → halaman → `sis-tour` → `app-sis`. Semua modul menempel ke namespace global `window.SIS` (`SIS.core`, `SIS.ui`, `SIS.pages`, `SIS.modals`, `SIS.tour`).

## Pola data

- **Aksi.** Semua perubahan lewat `SIS.core.act.*`, misalnya `submitInspection`, `approveInspection`, `verifyPermit`, `submitHseInspection`, `recordCertificate`, dan `setParam`. Setiap aksi:
    1. memeriksa izin (paket `sis.*` per persona) dan aturan bisnis;
    2. mengubah data;
    3. mencatat audit dan mengirim notifikasi;
    4. menaikkan versi data dan menyimpannya (debounce).
- **Nilai turunan.** Progres, status unit, skor HSE, status termin, dan kesiapan ST1 dihitung oleh `SIS.core.derive()` dan di-cache per versi data. Komponen tidak menyimpan angka turunan sendiri.
- **Menuju backend.** Pola ini mudah dipindahkan: setiap aksi menjadi endpoint API, dan `derive()` menjadi query atau view di server.
- **Routing.** Memakai hash URL, misalnya `#/unit/BGV-C05`, `#/inspect/BGV-C04`, atau `#/permits?tab=gate`, sehingga link ke layar tertentu bisa dibagikan.
- **Offline.** Saat offline (simulasi atau sinyal benar-benar hilang), kiriman masuk antrean outbox dan otomatis dikirim saat online kembali.

### Model permission (RBAC + ABAC)

Model permission-nya hybrid:

- **RBAC menentukan aksi.** Setiap persona mendapat paket permission `sis.*` di `PACKS` (`sis-core.js`), dicek dengan `can(perm)`. Super Admin = `Object.keys(PERM_LABEL)`, jadi permission baru otomatis ikut masuk. Paket yang diubah Super Admin disimpan di `db.packs[persona]` dan dibaca lewat `packOf(persona)`; `permsOf(u)` = `u.perms` (permission kustom per pengguna) atau `packOf(u.persona)`, dan Super Admin selalu semua permission.
- **ABAC menentukan data.** Atribut pengguna (`blocks`, `contractorId`) membatasi blok dan kontraktor yang terlihat, lewat `inScope`, `visibleUnit`, `findingVisible`, dan `spkVisible`.
- **Pemisahan tugas dan status data.** Reviewer ≠ inspector, verifikator ≠ pengunggah, dan gate permit dicek di dalam aksi, termasuk untuk Super Admin.

Di produksi:

- role atau composite role Keycloak memetakan ke `sis.*`;
- `blocks` dan `contractor_id` menjadi user attribute di token;
- semua pengecekan diulang di backend.

Kunci localStorage:

| Kunci | Isi |
| --- | --- |
| `sis_asthara_db_v5` | Seluruh data demo |
| `sis_asthara_session_v4` | Sesi login (persona aktif) |
| `sis_outbox_v5` | Antrean kiriman offline |
| `sis_offline_sim` | Saklar simulasi offline |
| `sis_draft_v5_<user>` | Draft form inspeksi |
| `sis_recent_v5_<user>` | Unit yang terakhir dibuka |
| `sis_onboarding_v1` | Status tur per pengguna & pilihan tur otomatis |
| `sis_sidebar_collapsed` | Sidebar diciutkan (`1`) atau lebar (`0`) |

Profil pengguna disimpan di `db.users` dengan field tambahan `email`, `phone`, dan `avatar` (data URL JPEG 256 px). Aksi terkait di `SIS.core.act`:

- `updateProfile`;
- `changePassword` dan `requestPasswordReset`: hanya validasi & audit, password tidak disimpan;
- `adminResetPassword`: butuh `sis.admin`.

Akses pengguna (`SIS.core.act`), semuanya tercatat di audit log:

- `updateUserAccess(uid, { persona, title, company, contractorId, scope: 'all' | 'blocks', blocks, permMode: 'pack' | 'custom', perms })`: butuh `sis.admin`. Akun atau role Admin/Super Admin dan `permMode: 'custom'` hanya untuk Super Admin. Role/permission akun sendiri tidak bisa diubah, dan Super Admin terakhir tidak bisa diturunkan. Permission kustom yang sama dengan paket disimpan sebagai `null` (ikut paket).
- `setPackPerm(persona, perm, on)` dan `resetPacks()`: hanya Super Admin, kolom Super Admin terkunci.
- `inviteUser` menolak role Admin/Super Admin bila pemanggil bukan Super Admin.
- Helper: `canEditAccess(u)`, `accessBlockReason(u)` (alasan tombol dinonaktifkan), `packOf`, `packChanged`, `allBlockIds`.

Pesan reset password dibuat sama untuk email terdaftar maupun tidak, supaya daftar akun tidak bisa ditebak.

## Onboarding: cara kerja & menambah langkah

`sis-tour.js` berisi tiga bagian:

- `TOURS`: isi tur per persona.
- `Tour`: mesin tur yang menyorot elemen, memposisikan kartu, dan berpindah halaman.
- `HelpCenter`: modal Pusat panduan.

`app-sis.js` memicu tur otomatis saat `SIS.tour.shouldAuto(userId)` bernilai benar, dan merender tombol **?**.

**Alur satu langkah:**

1. Pindah ke `route` bila halaman sekarang berbeda.
2. Cari elemen `sel` yang terlihat. Bila `up` diisi, yang disorot adalah leluhur terdekatnya.
3. Gulir elemen ke tengah layar, lalu sorot dengan spotlight.
4. Untuk langkah `click`, tunggu pengguna mengklik elemen lalu lanjut otomatis.

Bila elemen tidak ditemukan (misalnya hanya ada di laptop), kartu tampil di tengah dengan catatan, dan tur tetap bisa dilanjutkan.

**Format langkah:**

```js
{
  route: ['inspect', 'BGV-C04', { tab: 'x' }], // atau fungsi () => [...] untuk data dinamis
  sel: ['[data-tour=qty]', '.alternatif-di-ponsel'], // selector pertama yang terlihat dipakai
  up: '.card',          // opsional: sorot kartu pembungkusnya
  click: true,          // opsional: langkah interaktif
  title: 'Isi volume terpasang',
  body: ['Paragraf 1', 'Paragraf 2'] // string, array, atau fungsi (user) => ...
}
```

**Menambah langkah baru:**

1. Beri elemen target atribut stabil, misalnya `data-tour="nama"`. Komponen `Card` menerima prop `tour="nama"`.
2. Tambahkan objek langkah ke `TOURS.<persona>.steps` di `sis-tour.js`.
3. Jalankan tur dari Pusat panduan dan pastikan semua langkah menemukan targetnya, juga di lebar ponsel (390 px).

Gunakan selector `data-tour` daripada nama kelas CSS, supaya tur tidak rusak saat tampilan diubah.

## Data demo

`sis-seed.js` membuat data yang sama setiap kali di-reset. Tanggal simulasinya 3 Desember 2026.

**Skala data:**

- 300 unit di 8 blok: BGV-A..D masing-masing 40 unit, JSM-A..D masing-masing 35 unit.
- 8 SPK dan 4 kontraktor.
- 2 tipe rumah (T2L, T1L). Draft template T2L v2 sengaja dibuat dengan total bobot 101% agar tombol Publish terkunci.
- 16 inspector dengan 17–20 unit masing-masing.

**Kondisi awal yang sengaja disiapkan:**

| SPK | Blok | Kontraktor | Progres diakui | Status termin awal |
| --- | --- | --- | --- | --- |
| SPK-2026-014 | BGV-A | PT Arunika Bangun Persada | 84,8% | Termin 3 siap ditagih |
| SPK-2026-017 | BGV-B | PT Sagara Karya Konstruksi | 75,2% | Menuju termin 4 |
| SPK-2026-020 | BGV-C | PT Arunika Bangun Persada | 55,5% | Termin 2 tertahan: 3 Critical |
| SPK-2026-023 | BGV-D | PT Bumi Mandiri Utama | 27,7% | Menuju termin 2, HSE 67 |
| SPK-2026-026 | JSM-A | PT Cahaya Struktur Indo | 70,7% | Termin 2 siap ditagih |
| SPK-2026-029 | JSM-B | PT Sagara Karya Konstruksi | 48,6% | Menuju termin 2 |
| SPK-2026-032 | JSM-C | PT Bumi Mandiri Utama | 30,3% | Termin 1 tertahan: 2 Critical, HSE 67 |
| SPK-2026-035 | JSM-D | PT Cahaya Struktur Indo | 10,0% | Menuju termin 1 |

**Kondisi lain di data awal:**

- Skor HSE awal: Arunika 97, Sagara 91, Cahaya 90, Bumi Mandiri 67 (di bawah ambang 75).
- Status unit: 144 in progress, 51 menunggu permit, 50 defect terbuka, 27 menunggu review, 20 not started, 8 siap ST1. Secara total 75 unit tertahan gate permit pada tahap berjalannya.
- 70 temuan terbuka, 32 inspeksi menunggu review, 61 inspeksi HSE dalam 6 minggu terakhir, dan 253 dokumen permit.

Bila seed atau schema diubah, naikkan versi kunci `sis_asthara_db_v*` di `sis-core.js` agar browser yang sudah menyimpan data lama memuat ulang data baru.

## Deploy ke Vercel

1. Import repo di Vercel dengan Framework Preset **Other**. Kosongkan Build Command dan Output Directory.
2. `vercel.json` mengarahkan `/` ke halaman prototype dan mematikan cache lama untuk file JS/CSS/HTML, sehingga pembaruan langsung terlihat.
3. `vercel.json` juga menyajikan `sw.js` tanpa cache (supaya versi baru service worker cepat terbaca) dan `manifest.webmanifest` dengan content-type yang benar.
4. `.vercelignore` membuang materi sumber (zip design system, xlsx, prototype lama, `_legacy/`) dan `docs/` dari deploy.

Lewat CLI: `vercel` untuk preview, atau `vercel --prod`.

> Deploy Vercel hanya membagikan **aplikasi**, bukan data. Setiap pengunjung punya data sendiri di browsernya. Data bersama real-time membutuhkan backend.

## Menguji perubahan

Uji end-to-end otomatis ada di [`tests/`](../tests/README.md): 7 spec, ±140 pengecekan, ±5 menit, memakai Chrome/Edge yang terpasang dan server statis bawaan.

```bash
cd tests
npm install
npm test            # atau: node run.js photos pwa
```

Cakupannya: semua persona × halaman, alur utama end-to-end, semua tur onboarding (laptop & ponsel), role & akses, kontrol UI/akun/loader, foto & GPS, dan PWA/offline. Jalankan sebelum membuka PR. Untuk skrip uji manual, matikan tur otomatis lebih dulu:

```js
localStorage.setItem('sis_onboarding_v1', JSON.stringify({ auto: false, users: {} }));
```

## Batasan & rekomendasi menuju produksi

| Area | Di prototype | Yang dibutuhkan di produksi |
| --- | --- | --- |
| Data bersama | Per browser (localStorage) | Backend & database bersama dengan API, data real-time untuk semua pengguna |
| Login | Pilih persona tanpa password | SSO Asthara (Keycloak) dengan paket permission per peran |
| SPK & unit | Sync & import CSV disimulasikan | Job malam ke sistem SPK/master unit Asthara, template import Excel resmi |
| Foto | Dikompres, disimpan sebagai Blob di IndexedDB (ratusan MB); GPS asli perangkat dicocokkan dengan titik proyek | Object storage (mis. S3), unggah bertahap di latar belakang, koordinat patok per unit dari master data, kompresi yang menjaga retak rambut & beda warna |
| Offline | PWA: aplikasi bisa dibuka & dipakai tanpa sinyal, antrean kiriman di localStorage, deteksi koneksi asli + saklar simulasi | Antrean di IndexedDB dengan background sync, unggah foto bertahap, penanganan konflik sinkron; Android companion bila tablet butuh fitur native |
| Notifikasi | Kotak notifikasi di aplikasi | Email dan/atau WhatsApp sesuai keputusan, PDF defect list |
| Job harian | Dipicu manual (majukan tanggal) | Scheduler server pukul 06.00 |
| Onboarding | Status tur di localStorage | Status tur di profil pengguna (server), analitik langkah yang sering dilewati |
| Skala | 300 unit, ±860 KB data di browser | 1000+ unit dengan paginasi & query server. Data offline per inspector cukup 10–20 unit. |
| Handovery ST1 | Hanya ditandai siap | Integrasi otomatis (Phase 2) |

**Urutan yang disarankan:**

1. Asthara memutuskan poin di [Keputusan yang dibutuhkan](aturan-bisnis.md#keputusan-yang-dibutuhkan-dari-asthara).
2. Sepakati sumber data SPK/unit dan library tahap per tipe rumah.
3. Bangun backend (API, database, penyimpanan foto) dan SSO.
4. Uji lapangan di tablet 7" dengan sinyal lemah, termasuk kecepatan sinkron foto.
5. Pilot di satu cluster (300 unit), lalu bertahap ke 600 dan 1000 unit.

## Loader & App boot

Diambil dari Asthara Design System (`components/loader/loader.css`, `components/app-boot/app-boot.css`, gambar `components/loader/asthara-mark.png`), dimuat langsung di `asthara-sis-prototype-synetica.html`. Satu loader per permukaan, teks status muncul setelah 400 ms, dan semua animasi berhenti pada `prefers-reduced-motion`.

| Loader | Dipakai di |
|---|---|
| App boot (Mark 104 px) | `#sis-boot` statis di HTML selama React dimuat dari CDN (dilepas `releaseBoot()` minimal 0,9 dtk; pesan error bila belum termuat setelah 15 dtk) dan `BootScreen` selama ±1 dtk setelah klik **Masuk dengan SSO Asthara** |
| Inline trio | Tombol SSO, **Sync sekarang**, **Proses import**, chip **Sinkronkan** antrean offline |
| Linear | Tepi bawah header ±0,7 dtk setiap pindah halaman |
| Eightcellent | Kartu Status sinkronisasi selama sync berjalan |

Di prototype, jeda loader adalah simulasi (aksi berjalan instan di browser). Di produksi, loader yang sama dipasang pada request API yang sebenarnya.

## PWA & mode offline

Prototype adalah Progressive Web App: setelah dibuka sekali saat online, aplikasi tersimpan di perangkat dan bisa dibuka tanpa sinyal, termasuk dipasang ke layar utama tablet.

- **Pendaftaran.** Skrip di akhir `asthara-sis-prototype-synetica.html` mendaftarkan `sw.js` (tidak berjalan di `file://`) dan meneruskan status ke aplikasi lewat `window.__sisPwa` serta event `sis:pwa`, `sis:pwa-ready`, `sis:pwa-update`.
- **Cache (`sw.js`).** Saat install, semua file aplikasi, React/htm (`vendor/`), CSS + file font Google, ikon, dan 12 foto demo di-precache. HTML/JS/CSS memakai *network-first* (timeout 4 dtk), jadi saat online selalu versi terbaru dan saat offline dari cache. Gambar dan font memakai *cache-first*. Request ber-`?ping` tidak disentuh service worker.
- **Menambah file baru.** Tambahkan path-nya ke `SHELL` di `sw.js` dan naikkan `VERSION`. Cache lama otomatis dibersihkan saat versi baru aktif.
- **Update.** Saat `sw.js` berubah, pengguna mendapat toast *Versi baru prototype tersedia → Muat ulang*. Tombol itu mengirim `SKIP_WAITING` lalu memuat ulang halaman. Browser juga memeriksa update setiap 30 menit.
- **Deteksi koneksi** (`app-sis.js`). `offline = simOff || netOff`. `simOff` adalah saklar *Simulasi offline* (disimpan di `sis_offline_sim`). `netOff` adalah koneksi asli dan tidak disimpan: dibaca dari event `online`/`offline`, dicek ulang tiap 4 dtk, dan diverifikasi dengan probe `HEAD ./manifest.webmanifest?ping=…` tiap 15 dtk. Probe ini menangani kasus `navigator.onLine` bernilai `true` padahal tidak ada internet (sinyal lemah, WiFi tanpa akses). Saat koneksi kembali, antrean kiriman dikirim otomatis (kecuali simulasi masih aktif).
- **Pasang aplikasi.** Bila browser mengirim `beforeinstallprompt`, menu akun (header & sidebar) dan Pusat panduan menampilkan **Pasang aplikasi**. Di iPad/iPhone, pemasangan lewat Safari → Bagikan → *Tambahkan ke Layar Utama* (dijelaskan di Pusat panduan).
- **Menguji.** Buka lewat `http://` (server lokal atau Vercel), bukan `file://`. Di Chrome DevTools: tab *Application → Service workers / Manifest*, lalu centang *Offline* di tab *Network* dan muat ulang halaman.

## Foto & GPS

- **Penyimpanan (`sis-photos.js`).** Foto kamera dikompres (`photoMaxPx`, `photoQuality`) menjadi Blob JPEG dan disimpan di IndexedDB `sis-asthara` → store `photos` bersama metadata GPS. Data aplikasi, draft, dan antrean offline hanya memegang referensi `idb:<id>`, jadi localStorage tetap kecil (±0,9 MB) berapa pun jumlah fotonya. Saat boot, semua foto dimuat sebagai object URL sebelum aplikasi dirender (batas 4 dtk). Selain itu, foto data-URL lama dipindahkan otomatis dan foto yang tidak lagi dirujuk dihapus. Reset data demo mengosongkan store. Aplikasi meminta `navigator.storage.persist()` agar browser tidak menghapus foto saat disk menipis.
- **Tanpa IndexedDB** (mis. mode privat tertentu), foto kembali ke data-URL. Bila localStorage penuh, pengguna mendapat peringatan, tidak lagi diganti diam-diam.
- **GPS.** Saat foto diambil, `getPosition()` meminta lokasi perangkat (akurasi tinggi, timeout 10 dtk, posisi boleh dipakai ulang maks. 5 dtk). Butuh HTTPS atau localhost dan izin lokasi. Penilaian (`photoGps` di `sis-ui.js`):
  - **titik proyek belum diatur** → info biru "GPS tercatat ±x m · titik proyek belum diatur";
  - **jarak ke titik proyek − akurasi ≤ `siteRadiusM`** → hijau "Di area proyek";
  - **lebih jauh** → merah "x km dari area proyek · ditandai", dan Review menampilkan catatan untuk QC Supervisor;
  - **izin ditolak / tidak tersedia** → kuning "ditandai".
- **Titik proyek.** Admin mengaturnya di *Assignment & parameter → Titik lokasi proyek*: tombol **Pakai lokasi saya** (sekali di gerbang proyek) atau isi lat/lng, plus radius area (default 500 m). Nilainya disimpan sebagai parameter `site` dan `siteRadiusM` dan tercatat di audit log. Koordinat patok per unit (`gpsRadiusM`) menyusul dari master data produksi.
- **Foto contoh** (`assets/site-photos`) tetap memakai GPS simulasi (foto 07 tanpa GPS, foto 11 jauh dari patok) supaya alur "ditandai" bisa didemokan di kantor.

