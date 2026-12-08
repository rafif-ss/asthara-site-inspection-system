# Panduan pengguna

Panduan ini menjelaskan cara membuka prototype, peran yang tersedia, tur onboarding, alur kerja dari awal sampai akhir, dan isi setiap layar.

- [Cara membuka](#cara-membuka)
- [Persona & hak akses](#persona--hak-akses)
- [Onboarding interaktif](#onboarding-interaktif)
- [Alur end-to-end](#alur-end-to-end)
- [Panduan per layar](#panduan-per-layar)

## Cara membuka

Tidak ada proses build. Yang dibutuhkan hanya browser modern dan koneksi internet, karena React dan font dimuat dari CDN.

**Lewat link Vercel (klien & tim).** Buka link preview yang dibagikan tim Synetica. Halaman utama langsung menampilkan layar login.

**Lokal (tim Synetica).** Jalankan dari folder project:

```bash
npx --yes serve -l 5178
```

Lalu buka http://localhost:5178/asthara-sis-prototype-synetica.html.

**Masuk.** Pilih persona di layar login, lalu klik **Masuk dengan SSO Asthara**. SSO masih disimulasikan dan tidak ada password. Untuk berganti persona, klik nama pengguna di kanan atas.

**Panduan demo.** Chip tanggal bertanda **DEMO** di topbar membuka panel yang berisi:

- 21 langkah demo berurutan. Tiap langkah otomatis berganti persona dan membuka layar yang tepat.
- Tombol untuk memajukan tanggal simulasi. Ini menjalankan job harian 06.00, misalnya pengingat permit, permit kedaluwarsa, dan temuan lewat due.
- Tombol **Reset data demo**.

**Pencarian cepat.** Tekan Ctrl K (⌘K di Mac) untuk mencari unit, temuan, SPK, dokumen, atau inspeksi dari layar mana pun.

**Navigasi.**

- Sidebar diawali logo, lalu kartu **project / township**. Klik kartu ini untuk melihat project dan cluster yang bisa Anda akses.
- Tombol di kiri header **menciutkan sidebar** menjadi ikon saja. Nama menu muncul saat ikon disorot, dan pilihan ini diingat browser. Di ponsel, tombol yang sama membuka menu.

**Akun saya.** Klik nama Anda di bagian bawah sidebar (atau avatar di kanan atas, lalu **Akun saya**). Menunya berisi:

- **Edit profil**: nama, jabatan, email, no. HP/WhatsApp, serta unggah atau hapus foto profil (dipotong persegi 256 px).
- **Keamanan & password**: ubah password (dengan indikator kekuatan dan syarat minimal 8 karakter, huruf besar & kecil, dan angka) dan kirim tautan reset password lewat email.
- **Pusat panduan** dan **Keluar**.

Di layar login ada tautan **Lupa password?**. Admin bisa mengirim reset password untuk pengguna lain dari **Users & akses** (ikon kunci).

Di produksi, password dikelola SSO Keycloak Asthara. Prototype hanya memvalidasi dan mencatat audit, tanpa menyimpan password.

> Data tersimpan di browser masing-masing (localStorage). Reset juga hanya berlaku di browser Anda. Bila aplikasi terlihat aneh setelah pembaruan versi, lakukan **Reset data demo**.

## Persona & hak akses

Prototype menyediakan 11 akun contoh untuk 9 peran. Menu dan tombol yang muncul mengikuti paket permission tiap peran. Di produksi, paket ini dipetakan ke role SSO (Keycloak) Asthara.

| Persona (akun demo) | Peran | Tugas utama | Scope data |
| --- | --- | --- | --- |
| Bayu Pratama, Rina Kartika | Inspector | Inspeksi progres & quality, unggah permit dari lapangan, catat perbaikan kontraktor | Blok tugasnya (Bayu: BGV-C/D, Rina: JSM-B/C), masing-masing 18–20 unit |
| Sari Wulandari, Agus Setiawan | QC Supervisor | Review & approve inspeksi, koreksi salah unit, tugaskan temuan, re-inspeksi, cetak defect list | Cluster masing-masing (Sari: Bougenville, Agus: Jasmine) |
| Dimas Saputra | HSE Officer | Inspeksi HSE per kontraktor, kelola temuan HSE | Semua blok |
| Lestari Handayani | Permit Verifier | Verifikasi atau tolak dokumen permit, isi tanggal expiry | Semua blok |
| Maya Anggraini | QS / Finance | Pantau status termin per SPK, catat sertifikat QS | Semua SPK |
| Hendra Gunawan | Management | Dashboard, laporan, audit log. Tujuan eskalasi. | Semua, hanya baca |
| Wahyu Nugroho | Kontraktor (PT Arunika) | Lihat unit, temuan, skor HSE, dan termin miliknya | Hanya SPK kontraktornya |
| Putri Ramadhani | Admin | Tipe rumah & template, sinkronisasi, assignment, parameter, users | Semua |
| Raka Aditya | Super Admin | Semua modul: inspeksi P&Q dan HSE, review, permit, termin, administrasi | Semua blok, semua permission |

**Admin vs Super Admin.** Admin adalah admin konfigurasi: master data, sinkronisasi, parameter, dan users. Admin tidak ikut meng-approve inspeksi, memverifikasi permit, atau mencatat sertifikat, supaya orang yang mengatur aturan tidak sekaligus menjalankannya.

Super Admin memegang semua permission dan dimaksudkan untuk 1–2 orang (IT atau pimpinan proyek), bukan untuk pekerjaan harian. Karena punya izin inspeksi P&Q sekaligus HSE, halaman Inspeksi lapangan menampilkan pemilih **Progres & quality / HSE kontraktor**.

**Mengatur role, cakupan, dan permission.** Di **Users & akses**, klik ikon pensil pada baris pengguna. Modal Edit akses berisi tiga bagian:

1. **Role**: role, jabatan, dan perusahaan (atau kontraktor untuk role Kontraktor). Saat role diganti, awalan jabatan ikut berganti.
2. **Cakupan (ABAC)**: *Semua blok* atau *Blok tertentu* (pilih per blok atau per cluster). Kontraktor otomatis hanya melihat unit dan SPK miliknya, Super Admin selalu semua blok.
3. **Permission (RBAC)**: ikut paket role (disarankan) atau kustom untuk pengguna ini. Permission yang ditambah atau dicabut dari paket diberi tanda.

Di kartu **Paket permission per role**, Super Admin bisa klik **Edit paket** lalu klik sel untuk memberi atau mencabut permission sebuah role. Perubahan langsung berlaku untuk semua pengguna role itu (kecuali yang memakai permission kustom), kolom yang diubah diberi titik emas, dan **Reset default** mengembalikan semuanya.

| Aturan | Admin | Super Admin |
|---|---|---|
| Ubah role, jabatan, cakupan pengguna operasional | Ya | Ya |
| Ubah akun Admin / Super Admin, atau memberi role itu | Tidak | Ya |
| Permission kustom per pengguna | Tidak | Ya |
| Edit paket permission per role | Tidak | Ya |
| Ubah role / permission akun sendiri | Tidak | Tidak |
| Menurunkan Super Admin terakhir | Tidak | Tidak |

Setiap perubahan tercatat di Audit log (`user_access`, `pack_change`). Di produksi, perubahan ini disinkronkan ke Keycloak Asthara.

**Pemisahan tugas** dikunci oleh sistem dan juga berlaku untuk Super Admin:

- Inspeksi tidak bisa di-approve oleh inspector yang membuatnya.
- Dokumen permit tidak bisa diverifikasi oleh orang yang mengunggahnya.
- Setiap aksi tercatat di Audit log.

Kontraktor belum punya akses input di tahap ini. Perbaikan dicatat oleh inspector atas nama kontraktor.

## Di ponsel & tablet

- **Beranda Inspector & HSE Officer** langsung menampilkan pekerjaan hari ini: tombol besar **Mulai inspeksi** (atau **Lanjutkan** bila ada isian yang belum dikirim), Tugas Anda, dan unit/kontraktor berikutnya. Dashboard proyek tetap bisa dibuka lewat **Lihat ringkasan proyek**.
- **Menu bawah**: Beranda · Inspeksi · Temuan (atau Review untuk QC) · Notifikasi · Menu. Angka merah hanya menghitung yang menunggu tindakan Anda; total temuan tetap terlihat di sidebar.
- **Mode fokus**: selama mengisi form inspeksi, menu bawah disembunyikan. Kode unit tetap terlihat di atas dan bar **Kirim** di bawah. Menu lengkap tetap bisa dibuka lewat ☰ di kiri atas.
- Teks, tombol, dan kolom isian diperbesar agar mudah dibaca di bawah matahari dan mudah ditekan dengan sarung tangan. Penjelasan panjang di atas halaman dipotong 2 baris; ketuk **Selengkapnya** untuk membaca.

## Pakai offline & pasang di tablet

Buka prototype sekali saat ada internet. Setelah muncul pesan **Aplikasi siap dipakai offline**, SIS tersimpan di perangkat dan bisa dibuka lagi tanpa sinyal.

- **Saat sinyal hilang**, chip **Offline** muncul di header dan bar di halaman Inspeksi menampilkan *Tidak ada sinyal*. Inspeksi tetap bisa diisi lengkap dengan foto; kiriman masuk antrean di perangkat.
- **Saat sinyal kembali**, antrean dikirim otomatis dan muncul pesan jumlah kiriman yang terkirim.
- **Pasang ke layar utama.** Android/Chrome/Edge: menu akun → **Pasang aplikasi** (atau menu browser ⋮ → *Instal aplikasi*). iPad/iPhone: Safari → Bagikan → **Tambahkan ke Layar Utama**.
- **Versi baru.** Bila prototype diperbarui, muncul pesan **Versi baru prototype tersedia**; klik **Muat ulang**.
- Saklar **Simulasi offline** tetap tersedia untuk demo tanpa harus mematikan internet.

## Foto & lokasi GPS

- Saat **Ambil foto**, aplikasi mencatat lokasi GPS perangkat. Izinkan akses lokasi saat browser memintanya.
- Foto disimpan di perangkat (bukan di memori browser yang kecil), jadi puluhan foto per hari aman, termasuk saat offline.
- Tanda di pojok foto: **hijau** = di area proyek, **merah** = jauh dari area proyek, **kuning** = lokasi tidak tersedia atau izin ditolak, **biru** = lokasi tercatat tapi titik proyek belum diatur. Foto merah dan kuning ditandai untuk QC Supervisor di Review queue.
- Klik foto untuk melihat koordinat dan tombol **Buka di peta**.
- **Admin, sekali saja:** buka *Assignment & parameter → Titik lokasi proyek*, klik **Pakai lokasi saya** saat berada di proyek (atau isi koordinat), atur radius area, lalu **Simpan parameter**.
- **Foto contoh** di prototype memakai lokasi simulasi untuk demo di kantor.

## Onboarding interaktif

Setiap pengguna yang pertama kali masuk langsung mendapat tur sesuai perannya. Tur menyorot elemen asli di layar dan berpindah halaman sendiri, sehingga pengguna melihat alur kerjanya secara langsung. Data tidak berubah selama tur.

### Cara kerja

- **Muncul otomatis** saat sebuah akun pertama kali masuk di browser itu, termasuk saat berganti ke persona yang belum pernah dibuka. Tur tidak muncul saat persona diganti dari Panduan demo, supaya alur demo tidak terganggu.
- **Langkah demi langkah**: tombol **Lanjut**, **Kembali**, dan **Lewati panduan**. Ada progress bar dan penanda langkah (mis. 5 / 14).
- **Interaktif**: di beberapa langkah pengguna diminta mengklik elemen yang disorot, misalnya tombol *Inspeksi* atau menu *Review queue*. Tur lanjut otomatis setelah diklik. Tombol *Lewati langkah ini* tetap tersedia.
- **Keyboard**: → lanjut, ← kembali, Esc menutup. Pintasan halaman lain (mis. A = approve di Review queue) dinonaktifkan selama tur agar tidak terpicu tanpa sengaja.
- **Ponsel**: kartu panduan menempel di atas atau bawah layar. Elemen yang hanya ada di laptop diganti padanannya di ponsel, misalnya sidebar diganti bar bawah.

### Mengulang tur

Tur bisa diulang kapan saja lewat tiga cara:

1. Tombol **?** di topbar.
2. Tombol **?** di keyboard.
3. Menu pengguna (kanan atas), lalu **Ulangi tur**.

Tombol ? dan tombol keyboard ? membuka **Pusat panduan**, yang berisi:

- **Tur untuk peran Anda**, dengan status *Belum dimulai*, *Selesai*, atau *Dilewati*, dan tombol **Mulai / Ulangi tur**.
- **Tur peran lain**. Prototype berganti ke persona tersebut lalu memulai turnya. Berguna saat demo ke klien.
- Pilihan **Tampilkan tur otomatis saat pengguna pertama kali masuk**.
- **Reset status panduan**, supaya tur muncul lagi untuk semua persona di browser ini.
- Pintasan ke **Panduan demo** (21 langkah).

### Isi tur per peran

| Peran | Langkah | Yang ditunjukkan |
| --- | --- | --- |
| Inspector | 14 | Menu, Pekerjaan saya, klik tombol Inspeksi, pilih unit, tahap terkunci permit & unggah dokumen, pindah unit ‹ ›, pilih tahap, isi volume, checklist quality, foto bukti, mode offline, kirim & undo, catat perbaikan di Temuan |
| QC Supervisor | 12 | Menu, KPI, peta blok, klik Review queue, antrean, approve/tolak, pintasan keyboard, matrix tahap & progres diakui, cetak defect list, siklus temuan, pencarian |
| HSE Officer | 8 | Klik Inspeksi lapangan, kontraktor/area/jenis, checklist berbobot & skor live, skor kontraktor, kirim, halaman HSE kontraktor, notifikasi |
| Permit Verifier | 7 | KPI menunggu permit, klik Permit vault, tab Menahan inspeksi, antrean verifikasi, segera expired, simulasi waktu |
| QS / Finance | 7 | Kartu termin per SPK, klik Status termin, alasan tertahan, catat sertifikat QS, detail syarat SPK, export |
| Management | 8 | KPI, peta blok, termin per SPK, HSE kontraktor, daftar unit, laporan, audit log |
| Kontraktor | 6 | Kondisi SPK, temuan untuk kontraktor, skor HSE, status termin, notifikasi |
| Admin | 9 | Tipe rumah, publish bobot 100%, sinkronisasi, import, beban inspector, parameter aturan, users, panduan demo |
| Super Admin | 9 | Menu, ringkasan lintas peran, dua jenis inspeksi, review semua blok, verifikasi permit, catat sertifikat, parameter, matrix permission |

Setiap tur diawali kartu sambutan dan diakhiri penjelasan cara mengulang panduan. Status tur disimpan per akun di browser (`sis_onboarding_v1`). Di produksi, status ini sebaiknya disimpan di profil pengguna di server.

## Alur end-to-end

Alurnya bergerak dari persiapan master data, ke permit, lalu inspeksi dan review, dan berakhir di termin SPK serta kesiapan ST1. Inspeksi HSE berjalan paralel dan memberi skor ke kontraktor.

```mermaid
flowchart LR
  A[Template tipe rumah<br/>bobot = 100%] --> B[SPK & unit masuk<br/>sync malam / Excel]
  B --> C[Unit dibagi ke inspector<br/>10–20 unit]
  C --> D{Permit tahap<br/>valid?}
  D -- tidak --> E[Unggah & verifikasi permit<br/>per blok × tahap]
  E --> D
  D -- ya --> F[Inspeksi progres & quality<br/>volume → %, foto]
  F --> G[Review QC Supervisor]
  G -- ditolak --> F
  G -- defect --> H[Perbaikan defect<br/>tugaskan → rectify → re-inspeksi]
  G -- progres diakui --> I[[Termin per SPK]]
  H -- defect terbuka --> I
  H -- semua ditutup --> J[Siap ST1 per unit]
  K[Inspeksi HSE paralel<br/>skor per kontraktor] -- skor --> I
```

Gate permit adalah satu-satunya pintu masuk ke inspeksi. Defect menahan progres diakui dan ST1, sedangkan skor HSE hanya memengaruhi termin.

Panduan demo di aplikasi mengikuti 7 fase dan 21 langkah berikut:

1. **Siapkan** (Admin, Management)
    1. Tipe rumah & template, total bobot 100%.
    2. SPK & unit masuk SIS lewat tarikan malam atau import Excel.
    3. Unit muncul di dashboard dan dibagi ke inspector, 10–20 unit per orang.
2. **Permit tahap / gate** (Inspector, Permit Verifier)
    1. Serahkan & unggah permit, semi-paralel dengan persiapan.
    2. Verifikasi dan isi tanggal expiry. Tahap terbuka untuk inspeksi.
    3. Pengingat H-30/14/7. Permit expired mengunci tahap.
3. **Inspeksi progres & quality** (Inspector)
    1. Pilih unit saya. Gate permit terlihat per unit.
    2. Checklist kuantitas & quality, foto bukti, undo 10 detik.
    3. Mode offline: antrean di perangkat, sinkron saat online.
4. **Review** (QC Supervisor)
    1. Review inspeksi. Approve hanya bila permit valid.
    2. Matrix unit dan progres diakui. Defect menahan pengakuan progres.
5. **Perbaikan defect** (QC Supervisor, Kontraktor, Inspector)
    1. Cetak daftar defect untuk kontraktor.
    2. Kontraktor menerima temuan (kanal email/WA belum diputuskan).
    3. Inspector mencatat perbaikan atas nama kontraktor.
    4. Re-inspeksi: Pass menutup temuan, Fail membuka ulang.
6. **HSE paralel** (HSE Officer)
    1. Inspeksi HSE terjadwal atau mendadak, checklist berbobot.
    2. Skor HSE kontraktor: rata-rata 30 hari, dibanding ambang.
7. **Termin SPK & ST1** (QS/Finance, Management)
    1. Status termin per SPK: progres, defect, skor HSE.
    2. Catat sertifikat QS yang terbit di luar SIS.
    3. Unit siap ST1: 100%, nol defect, permit lengkap, SLF.
    4. Kirim ke Handovery ST1 (otomatis di Phase 2).

## Panduan per layar

Persona yang tidak berwenang tidak melihat menunya.

### Pemantauan

| Layar | Isi & fungsi | Persona utama |
| --- | --- | --- |
| Dashboard | Lima KPI (Unit aktif, Menunggu permit, SPK siap ditagih, Critical terbuka, Siap ST1), peta blok, kartu termin per SPK, kartu skor HSE kontraktor, dan daftar pekerjaan saya | Semua |
| Units | Daftar unit dengan filter blok, status, inspector, dan *Hanya unit saya*. Progres fisik vs diakui serta chip gate permit. | Semua |
| Unit detail | Banner gate permit, tab Matrix (1·Permit, 2·Progres, 3·Quality per tahap), Riwayat, Temuan, Permit, Termin & siap ST1. Klik baris tahap untuk membuka panel tahap. | Semua |

### Alur inspeksi

| Layar | Isi & fungsi | Persona utama |
| --- | --- | --- |
| Inspeksi lapangan (progres & quality) | Form untuk tablet 7". Isinya: pilih unit (*Unit saya* / *Semua di blok*), tombol ‹ › untuk unit dan tahap, panel gate bila tahap terkunci, volume terpasang, checklist quality dengan severity, foto bukti dengan cek GPS, konfirmasi unit, undo 10 detik, dan saklar *Simulasi offline*. | Inspector, QC |
| Inspeksi lapangan (HSE) | Untuk HSE Officer: kontraktor, area, Terjadwal/Mendadak, checklist berbobot per grup (Aman / Temuan / N/A), skor live, foto, riwayat | HSE Officer |
| Review queue | Antrean per blok. Approve hanya aktif bila gate valid. Tolak wajib alasan, approve massal, koreksi salah unit, pintasan J/K/A/R. Tab Re-inspeksi untuk temuan Rectified. | QC Supervisor |
| Temuan | Defect quality & temuan HSE dengan filter. Drawer untuk tugaskan, rectify, dan re-inspeksi. Tombol *Cetak daftar defect*. | QC, Inspector, HSE, Kontraktor |
| HSE kontraktor | Skor per kontraktor vs ambang, tren, riwayat inspeksi | HSE, QS, Management, Kontraktor |
| Permit vault | Tab Menahan inspeksi, Antrean verifikasi, Segera expired, Semua dokumen. Unggah, verifikasi, tolak, riwayat versi. | Permit Verifier, Inspector |

### Kontrak & laporan

| Layar | Isi & fungsi | Persona utama |
| --- | --- | --- |
| SPK | Daftar SPK dan detailnya: unit, tangga termin, syarat termin berikutnya, sertifikat | QS, Management |
| Status termin | SPK siap ditagih vs tertahan beserta penghambatnya. *Catat sertifikat QS terbit*. | QS / Finance |
| Laporan & export | 6 export CSV: Ringkasan unit, Matrix tahapan, Defect & temuan HSE, Permit vault, Inspeksi HSE, Termin per SPK | Yang berwenang |
| Notifikasi | Notifikasi per pengguna. Label kanal mengikuti parameter Email/WhatsApp. | Semua |

### Administrasi

| Layar | Isi & fungsi |
| --- | --- |
| Tipe rumah & template | Tambah tipe rumah, susun tahap & bobot di Draft, Publish bila total bobot = 100% |
| Sinkronisasi & unit | *Sync sekarang* (simulasi tarikan malam), import CSV/Excel, baris yang ditolak |
| Assignment & parameter | Beban unit per inspector, tugaskan rentang unit, QC per blok, semua parameter aturan |
| Users & akses | Tambah pengguna; ikon pensil untuk mengubah role, cakupan blok, dan permission; Super Admin bisa mengedit paket permission per role |
| Audit log | Jejak semua aksi |
