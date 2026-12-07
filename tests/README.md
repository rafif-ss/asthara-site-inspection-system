# Uji end-to-end

Uji otomatis prototype dengan Playwright. Browser yang dipakai adalah Chrome atau Edge yang sudah terpasang, jadi tidak perlu mengunduh browser. Server statis sudah disediakan oleh runner, sehingga tidak perlu menjalankan Laragon.

```bash
cd tests
npm install        # sekali saja (playwright-core, ±8 MB, tanpa browser)
npm test           # semua spec, ±5 menit
node run.js flow   # hanya spec yang namanya mengandung "flow"
```

Hasil ditampilkan per pengecekan (✓ / ✗) beserta ringkasan per spec. Kode keluar `1` bila ada yang gagal, sehingga bisa dipakai di CI. Screenshot dari langkah yang gagal disimpan di `tests/output/` (diabaikan git).

| Spec | Yang diuji |
| --- | --- |
| `01-smoke` | 10 persona × 19 halaman tanpa crash dan tanpa error JS |
| `02-flow` | Gate permit → unggah & verifikasi → volume → progres → antrean offline → approve → progres fisik vs diakui → cetak defect → HSE → termin → admin → kontraktor → ponsel |
| `03-tours` | Tur otomatis saat pertama masuk; ulangi dan lewati; semua langkah semua peran menemukan targetnya, termasuk di ponsel; pintasan halaman diblokir selama tur |
| `04-access` | Migrasi Super Admin, pemisahan tugas, edit role/cakupan/permission, paket per role, batasan Admin, audit log |
| `05-ui` | App boot dan loader, dropdown kustom (cari, keyboard, Esc, klik luar), chip filter, menu user, profil dan password, sidebar ciut, ponsel |
| `06-photos` | Foto di IndexedDB, migrasi data lama, GPS saat memotret, titik proyek, foto jauh ditandai, izin lokasi ditolak, 40 foto tanpa kuota penuh, reload, pembersihan, reset |
| `07-pwa` | Service worker dan cache, manifest dan syarat pasang, buka ulang tanpa jaringan, probe koneksi, update versi, tombol Pasang aplikasi, `file://` |

**Opsi**

| Variabel | Fungsi |
| --- | --- |
| `HEADED=1` | Tampilkan jendela browser (atau `npm run test:headed`) |
| `CHROME_PATH=/path/ke/chrome` | Pakai browser tertentu |
| `BROWSER_CHANNEL=msedge` | Pakai Edge, bukan Chrome |

Kalau Chrome maupun Edge tidak terpasang, jalankan `npx playwright-core install chromium` sekali.

**Catatan**
- `07-pwa` mengubah `VERSION` di `sw.js` sementara untuk menguji alur update, lalu mengembalikannya (juga saat gagal). Jangan mengedit `sw.js` selama spec ini berjalan.
- Setiap spec memulai dengan data bersih (localStorage dan foto IndexedDB dihapus) dan tur otomatis dimatikan, kecuali `03-tours`.
- Menambah pengecekan: `t.check('deskripsi', kondisi, detail)` di file `specs/`. Helper ada di `lib.js` (`H.fresh`, `H.login`, `H.asUser`, `H.goto`, `H.toast`, `H.jpeg`, `H.shot`).
