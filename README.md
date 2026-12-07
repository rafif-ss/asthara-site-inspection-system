# Asthara Site Inspection System · prototype Synetica

Prototype interaktif Asthara SIS sesuai **blueprint SIS** dan **user flow Phase 1** (24 langkah, dari SPK terbit sampai unit siap ST1). Semua aksi benar-benar mengubah data: progress, status 4 pilar, skor HSE, status permit, sinyal termin, dan kriteria siap ST1 dihitung ulang dari data yang sudah di-approve. Data tersimpan di localStorage browser, jadi tetap ada setelah refresh sampai di-reset.

## Cara membuka

Folder harus dilayani lewat HTTP (bukan `file://`):

```bash
npx --yes serve -l 5178 "C:\laragon\www\Synetica\Asthara\SIS-asthara"
```

Buka http://127.0.0.1:5178/asthara-sis-prototype-synetica.html. Butuh internet untuk React/htm dari CDN dan font Google. Design system, data, dan foto lokal.

## Jalur demo

Klik chip **tanggal · DEMO** di topbar untuk membuka **Panduan demo**. Panduan ini berisi 24 langkah user flow. Setiap langkah otomatis berganti persona dan membuka layar yang tepat. Dari panel yang sama Anda bisa memajukan tanggal simulasi (memicu job 06.00: pengingat H-30/14/7, permit expired, temuan lewat due, eskalasi review) dan me-reset data demo.

Ringkasnya:

1. **Admin (Putri)** · Tipe rumah & template: ubah bobot draft v2 sampai Σ = 100%, lalu Publish. Sinkronisasi: *Sync sekarang* menarik SPK baru (24 unit Cempaka), atau import CSV. Assignment: tugaskan QC Supervisor ke blok baru.
2. **Inspector (Bayu)** · Inspeksi lapangan: pilih unit, isi progress WBS, checklist quality (defect + severity), foto wajib dengan cek GPS, lalu Kirim. Konfirmasi unit sebelum kirim, lalu *Batalkan* dalam 10 detik bila salah unit. Data form tetap tersimpan.
3. **HSE Officer (Dimas)** · inspeksi HSE: temuan menurunkan skor dan langsung berlaku.
4. **QC Supervisor (Sari)** · Review queue per blok: approve (progress resmi naik, defect jadi temuan Open) atau tolak dengan alasan. Pintasan J/K/A/R, approve massal untuk inspeksi tanpa temuan, dan koreksi salah unit.
5. **Temuan**: Open → Assigned (due date wajib untuk Critical) → Rectified (dicatat inspector atas nama kontraktor, foto wajib) → Re-inspeksi Pass/Fail. Fail menambah percobaan, 3x gagal dieskalasi ke Management.
6. **Permit Verifier (Lestari)** · Permit vault: verifikasi dokumen dan isi tanggal expiry. Pengunggah tidak bisa memverifikasi dokumennya sendiri.
7. **QS/Finance (Maya)** · Status termin: unit siap diajukan vs tertahan beserta penghambatnya. Catat sertifikat QS (diterbitkan di luar SIS).
8. **Kontraktor (Wahyu)** · hanya melihat unit, temuan, dan notifikasi dari SPK miliknya.

## Aturan bisnis yang diterapkan (blueprint 3.3)

- **Progress unit** = Σ(progress tahapan × bobot) / Σ bobot. Progress tahapan = rata-rata berbobot item WBS. Hanya inspeksi yang sudah di-approve yang dihitung, dan progress approved tidak bisa diturunkan dari lapangan.
- **Quality per tahapan**: Critical bila ada temuan Critical terbuka, Warning bila ada Major/Minor terbuka, Pass bila sudah dicek tanpa temuan terbuka. Progress 100% dengan temuan terbuka berstatus *100% · temuan terbuka*.
- **Skor HSE**: rumus A (kontrol Aman ÷ diperiksa × 100) atau B (100 − penalti temuan terbuka), bisa dipilih Admin. Ambang default 75.
- **Permit per tahapan**: Complete / Pending / Expired dari dokumen blok. PTW untuk tahapan yang sudah selesai dianggap Closed.
- **Sinyal termin** = progress ≥ batas termin SPK, skor HSE ≥ ambang, dan permit tahapan berjalan Complete. Temuan quality terbuka tidak menahan termin, tetapi menahan siap ST1.
- **Siap ST1** = progress 100%, nol temuan quality & HSE terbuka, permit semua tahapan Complete, SLF Parsial blok terverifikasi. Push otomatis ke Handovery = Phase 2.
- **Pemisahan tugas**: reviewer ≠ inspector, verifikator ≠ pengunggah. Scope per blok untuk Inspector dan QC Supervisor. Audit log mencatat setiap aksi.

## Struktur file

| File | Isi |
|---|---|
| `asthara-sis-prototype-synetica.html` | Shell, memuat CSS & script |
| `sis.css` | Gaya aplikasi di atas Asthara Design System (status 4 pilar selalu teks + warna, responsif, bottom nav di ponsel) |
| `stage-catalog.js` | 21 tahapan, item WBS, checklist quality, kontrol HSE, permit (dari Materi SIS / prototype Asthara) |
| `sis-seed.js` | Data awal deterministik: 2 cluster aktif (392 unit), 8 SPK, template T2L/T1L berversi, temuan, inspeksi, dokumen |
| `sis-core.js` | Store, aturan bisnis, semua aksi, job harian, sinkronisasi/import, audit & notifikasi |
| `sis-ui.js` | Komponen UI bersama (chip status, sel matrix, modal, drawer, toast undo, foto + GPS, stepper) |
| `sis-pages-ops.js` | Dashboard, Units, Unit detail + panel tahapan, Review queue, Temuan |
| `sis-pages-field.js` | Inspeksi lapangan (mobile web) |
| `sis-pages-docs.js` | Permit vault, SPK, Status termin, Laporan & export, Notifikasi |
| `sis-pages-admin.js` | Template & bobot, Sinkronisasi & unit, Assignment & parameter, Users & akses, Audit log, Panduan demo |
| `app-sis.js` | Login SSO (preview persona), sidebar sesuai permission, topbar, pencarian Ctrl K, router |
| `_legacy/` | Versi prototype sebelumnya |

## Asumsi & hal yang masih Pending (ditandai di UI)

Nilai bobot tahapan, ambang/rumus HSE, aturan termin SPK, SLA review dan due date, jadwal pengingat, nama sistem/API SPK & master unit, serta akses input kontraktor masih menunggu keputusan Asthara. Semua nilai itu bisa diubah di **Admin · Assignment & parameter** dan **Tipe rumah & template**. Foto yang diunggah dari perangkat diperkecil lalu disimpan di browser, dan hasil cek GPS-nya masih disimulasikan.
