# Dokumentasi Prototype Asthara SIS

Asthara Site Inspection System (SIS) mencatat inspeksi lapangan per unit rumah: progres fisik, quality, permit, dan HSE. Data itu menjadi dasar penagihan termin per SPK dan kesiapan serah terima (ST1).

Prototype ini (versi 5) sudah disesuaikan dengan hasil meeting klien. Semua layar bisa diklik, dan setiap aksi benar-benar mengubah data.

## Tiga aturan utama hasil meeting

1. **Permit dulu, baru inspeksi.** Tahap kerja di sebuah blok baru bisa diinspeksi dan dicatat progresnya bila semua permit wajibnya valid.
2. **HSE dinilai per kontraktor.** Inspeksi HSE berjalan paralel, terjadwal atau mendadak, dengan checklist berbobot. Skornya melekat pada kontraktor, bukan unit.
3. **Termin per SPK.** Kesiapan menagih dihitung per SPK dari progres diakui, jumlah defect terbuka, dan skor HSE kontraktor.

Angka ambang seperti batas defect, skor HSE, dan aturan progres saat ada defect masih contoh. Semuanya bisa diubah Admin di prototype.

## Daftar dokumen

| Dokumen | Isi | Untuk siapa |
| --- | --- | --- |
| [Panduan pengguna](panduan-pengguna.md) | Cara membuka, login persona, onboarding interaktif, alur end-to-end, panduan per layar | Semua (tim, Asthara, calon pengguna) |
| [Aturan bisnis](aturan-bisnis.md) | Konsep & glosarium, aturan perhitungan, hasil meeting, parameter, keputusan yang masih terbuka | Tim bisnis, Asthara, tim Synetica |
| [Teknis](teknis.md) | Arsitektur, struktur file, data demo, deploy Vercel, cara menambah langkah onboarding, batasan & rekomendasi produksi | Tim Synetica |

## Mulai cepat

```bash
# dari folder project
npx --yes serve -l 5178
```

Buka http://localhost:5178/asthara-sis-prototype-synetica.html, pilih persona, lalu klik **Masuk dengan SSO Asthara**.

- Saat pertama kali masuk, **tur onboarding** sesuai peran muncul otomatis. Tur bisa diulang kapan saja lewat tombol **?** di topbar.
- Klik chip tanggal bertanda **DEMO** untuk membuka alur demo 21 langkah, memajukan tanggal simulasi, atau me-reset data.

> **Penting:** data demo tersimpan di browser masing-masing orang (localStorage). Orang lain yang membuka link yang sama tidak melihat perubahan Anda.
