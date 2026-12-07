# Aturan bisnis

Dokumen ini menjelaskan istilah yang dipakai SIS, cara setiap angka dihitung, bagaimana hasil meeting klien diterapkan, dan keputusan yang masih ditunggu dari Asthara.

- [Konsep inti & glosarium](#konsep-inti--glosarium)
- [Aturan & perhitungan](#aturan--perhitungan)
- [Penyesuaian hasil meeting klien](#penyesuaian-hasil-meeting-klien)
- [Parameter yang bisa diatur](#parameter-yang-bisa-diatur)
- [Keputusan yang dibutuhkan dari Asthara](#keputusan-yang-dibutuhkan-dari-asthara)

## Konsep inti & glosarium

Setiap unit rumah berada di satu blok, dibangun oleh satu kontraktor lewat satu SPK, dan mengikuti satu template tahap sesuai tipe rumahnya.

| Istilah | Arti di SIS | Contoh di prototype |
| --- | --- | --- |
| Cluster | Kawasan perumahan dalam township | Bougenville (BGV), Jasmine (JSM), Cempaka (CPK, rencana) |
| Blok | Kelompok unit dalam cluster. Permit tahap berlaku per blok. | BGV-C, JSM-B |
| Unit | Satu rumah, kode unik sesuai patok | BGV-C05 |
| Tipe rumah | Desain rumah. Prasyarat template inspeksi. | T2L (2 lantai), T1L (1 lantai) |
| Template | Daftar tahap & bobot untuk satu tipe rumah, berversi Draft lalu Published | TPL-T2L-1, draft TPL-T2L-2 |
| Tahap | Satu fase pekerjaan dengan bobot (%). 21 tahap di library hanya contoh. | 06 · Struktur Atap, bobot 7,5% |
| Item WBS | Pekerjaan terukur di dalam tahap, berisi volume & satuan | Rangka atap baja ringan, 118 m² |
| Checklist quality | Butir pemeriksaan mutu per tahap beserta kriterianya | Overlap penutup atap: tidak bocor saat uji siram |
| SPK | Surat Perintah Kerja ke kontraktor untuk sekumpulan unit, berisi tangga termin | SPK-2026-014: 40 unit, termin 25/50/75/100% |
| Kontraktor | Pelaksana pekerjaan. Skor HSE melekat di sini. | PT Arunika Bangun Persada (CTR-01) |
| Permit | Dokumen izin yang wajib valid sebelum tahap diinspeksi: izin kerja per tahap dan dokumen warisan blok | Work at Height Permit, Lifting Plan; PKKPR, AMDAL, PBG, SLF |
| Gate permit | Kunci per blok × tahap. Tahap terbuka bila semua permit wajibnya valid. | BGV-C · 06 terkunci karena WAH expired |
| Inspeksi P&Q | Inspeksi progres & quality per unit per tahap | Volume terpasang, checklist, foto |
| Inspeksi HSE | Inspeksi keselamatan per kontraktor per area | Checklist berbobot 6 grup |
| Temuan (defect) | Ketidaksesuaian dengan severity Critical / Major / Minor | Retak rambut di sudut dinding, Major |
| Progres fisik | Progres dari inspeksi yang sudah di-approve | 61,8% |
| Progres diakui | Progres fisik dikurangi tahap yang tertahan defect | 58,0% |
| Termin | Tahap penagihan SPK. Sertifikat QS terbit di luar SIS dan dicatat di SIS. | Termin 3 (75%) siap ditagih |
| ST1 | Serah terima pertama unit ke Asthara | Unit siap ST1 |
| SLF | Sertifikat Laik Fungsi blok, syarat ST1 | SLF BGV-A terverifikasi |

## Aturan & perhitungan

Semua angka dihitung ulang setiap kali data berubah. Yang dihitung hanya inspeksi yang sudah di-approve dan dokumen yang sudah diverifikasi. Nilai bertanda *(parameter)* bisa diubah Admin.

### 1. Gate permit

Tahap X di blok Y terbuka bila **semua** permit wajib tahap itu berstatus Valid, Segera expired (sisa ≤ 7 hari), atau Closed. Bila ada yang Belum diajukan, Menunggu verifikasi, Ditolak, atau Expired, tahap itu terkunci untuk semua unit di blok tersebut.

- Selama terkunci, form inspeksi tidak bisa dikirim, Review tidak bisa approve, dan koreksi unit ke tahap itu ditolak.
- Permit tahap yang sudah 100% dianggap **Closed** dan tidak perlu diperpanjang.
- Saat dokumen diperbarui, versi lama yang sudah Verified tetap berlaku sampai penggantinya diverifikasi.
- Permit yang lewat expiry otomatis mengunci tahapnya lewat job harian.

### 2. Progres

Inspector mengisi volume terpasang, lalu sistem mengubahnya menjadi persen per item WBS. Progres tahap adalah rata-rata berbobot item WBS. Progres unit adalah rata-rata berbobot tahap sesuai template:

```
Progres unit = Σ (bobot tahap × progres tahap) / Σ bobot tahap
```

- **Progres fisik** memakai progres tahap apa adanya.
- **Progres diakui** memakai rumus yang sama. Bedanya, tahap yang punya defect terbuka dengan severity penahan dihitung 0%. Mode ini disebut *hold*, dengan severity default Critical & Major *(parameter)*.
- Progres baru berubah setelah QC Supervisor meng-approve inspeksi. Progres yang sudah approved menjadi batas bawah dan tidak bisa diturunkan dari lapangan.

### 3. Quality & temuan

Status quality per tahap:

- **Critical**: ada temuan Critical terbuka.
- **Warning**: ada temuan Major/Minor terbuka.
- **Pass**: sudah dicek tanpa temuan terbuka.

Siklus temuan:

1. **Open**: dibuat saat inspeksi berisi defect di-approve.
2. **Assigned**: ditugaskan ke kontraktor dengan due date (Critical 2, Major 5, Minor 7 hari *(parameter)*).
3. **Rectified**: perbaikan dicatat, wajib foto.
4. **Re-inspeksi**: Pass menutup temuan. Fail membuka ulang dan menambah hitungan percobaan. Setelah 3 kali gagal *(parameter)*, temuan dieskalasi ke Management.

### 4. Skor HSE kontraktor

Skor satu inspeksi HSE dihitung sebagai berikut. Butir N/A tidak dihitung.

```
Skor inspeksi = Σ bobot butir Aman / Σ bobot butir yang diperiksa × 100
```

Bobot per butir 1–3 *(parameter)*, misalnya Work at Height 3 dan Housekeeping 1.

- **Rumus A (default):** rata-rata skor semua inspeksi HSE kontraktor dalam 30 hari terakhir *(parameter)*.
- **Rumus B:** 100 − penalti temuan HSE terbuka (Critical 30, Major 15, Minor 5 *(parameter)*).
- **Status kontraktor:**
    - *Di bawah ambang*: skor < 75 *(parameter)*.
    - *Perhatian*: lolos ambang, tetapi masih ada temuan terbuka.
    - *Lolos*: lolos ambang tanpa temuan terbuka.

### 5. Termin per SPK

Termin berikutnya pada tangga SPK (misalnya 25/50/75/100%) **siap ditagih** bila semua syarat berikut terpenuhi:

| Syarat | Default *(parameter)* |
| --- | --- |
| Rata-rata progres diakui unit di SPK ≥ persen termin | sesuai tangga SPK |
| Defect Critical terbuka di SPK | ≤ 0 |
| Defect Major terbuka di SPK | ≤ 6 |
| Skor HSE kontraktor ≥ ambang | wajib, ambang 75 |

Status termin ada tiga:

- *Menuju termin N*: progres belum cukup.
- *Tertahan*: progres cukup, tetapi ada syarat lain yang gagal.
- *Siap ditagih*: semua syarat lolos.

Penagihan **tidak** mensyaratkan semua defect tertutup. Setelah QS mencatat sertifikat, SPK pindah ke termin berikutnya.

### 6. Siap ST1 (per unit)

Unit siap ST1 bila semua syarat ini terpenuhi:

- progres fisik 100%;
- nol defect quality terbuka;
- permit semua tahap yang berjalan lengkap;
- SLF Parsial blok terverifikasi.

Pengiriman otomatis ke Handovery termasuk Phase 2.

### 7. Status unit

Status dipilih dari yang paling menentukan, dengan urutan prioritas:

1. **Siap ST1**: semua syarat ST1 lolos.
2. **Defect terbuka**: ada temuan quality terbuka.
3. **Menunggu review**: ada inspeksi yang belum di-approve.
4. **Menunggu permit**: tahap berjalan terkunci gate.
5. **Tahapan selesai**: progres 100%.
6. **In progress**: progres di atas 0%.
7. **Not started**: belum ada progres.

### 8. Job harian 06.00

Setiap pagi (di prototype dipicu dengan memajukan tanggal lewat chip DEMO), sistem:

- mengirim pengingat permit H-30/14/7 *(parameter)*;
- menandai permit expired dan mengunci tahapnya;
- menandai temuan lewat due date;
- memberi tahu QC bila review melewati SLA 24 jam *(parameter)*;
- mengingatkan jadwal HSE bila kontraktor belum diinspeksi ≥ 7 hari.

## Penyesuaian hasil meeting klien

| Poin meeting | Implementasi di prototype | Di mana melihatnya |
| --- | --- | --- |
| Tipe rumah menjadi prasyarat master inspeksi. Tahap berbeda per desain, 21 tahap hanya contoh. | Tambah tipe rumah dari template dasar. Template berversi per tipe, publish wajib total bobot 100%. Penempatan library desain menunggu koordinasi dengan Firman. | Admin › Tipe rumah & template |
| SPK & unit ditarik tiap malam atau import Excel | *Sync sekarang* (simulasi tarikan malam, menambah 24 unit Cempaka) dan import CSV/Excel dengan daftar baris yang ditolak | Admin › Sinkronisasi & unit |
| Permit semi-paralel, wajib beres sebelum inspeksi & pencatatan progres | Gate per blok × tahap. Tahap terkunci di form, Review, dan koreksi. Permit bisa diunggah dari form, dan setelah diverifikasi semua unit yang tertahan terbuka. | Inspeksi lapangan, Permit vault › Menahan inspeksi |
| HSE paralel, terjadwal/mendadak, checklist berbobot, skor untuk kontraktor | Form HSE terpisah per kontraktor & area, 6 grup checklist berbobot, skor live, rata-rata 30 hari | Inspeksi lapangan (persona HSE), HSE kontraktor |
| Checklist kuantitas menjadi % progres; quality & foto sebagai bukti | Volume terpasang per item WBS dikonversi ke persen. Quality dengan severity, foto wajib dengan cek GPS. | Inspeksi lapangan |
| Penagihan melekat ke SPK, bergantung pada progres, defect, dan HSE | Status termin per SPK dengan checklist syarat. Sertifikat QS dicatat per SPK. | Status termin, SPK |
| QC memberi defect list ke kontraktor, sebagian perlu dicetak. Email vs WA belum diputuskan. | *Cetak daftar defect* per kontraktor/blok. Kanal notifikasi menjadi parameter. | Temuan, Admin › parameter |
| Pindah unit & tahap harus mudah | Tombol ‹ › untuk unit dan tahap, *Unit saya / Semua di blok*, *Unit saya berikutnya* setelah kirim | Inspeksi lapangan |
| Skala 300 unit saat launch, ±600 akhir tahun, ±1000 Q1–Q2; inspector memegang 10–20 unit | Data demo 300 unit, 17–20 unit per inspector. Tabel beban inspector & penugasan rentang unit. | Admin › Assignment |
| Offline perlu; tablet Android 7" bisa dijajaki; sinkron foto dulu lambat; kompresi harus menjaga detail | Mode offline dengan antrean perangkat & sinkron otomatis. Form dirancang untuk 7". Kompresi foto 1600 px / 85% *(parameter)*. | Inspeksi lapangan, Admin › parameter |

## Parameter yang bisa diatur

Semua nilai di bawah adalah contoh dan bisa diubah di **Admin › Assignment & parameter**. Perubahan langsung menghitung ulang status termin, progres diakui, dan skor HSE, sehingga dampaknya bisa didemokan di depan klien.

| Parameter | Default | Pilihan / rentang |
| --- | --- | --- |
| Pengaruh defect ke progres diakui | Hold: tahap dihitung 0% selama ada defect terbuka | Hold atau Tetap diakui penuh |
| Severity yang menahan progres | Critical, Major | Kombinasi Critical / Major / Minor |
| Maks defect Critical terbuka untuk menagih | 0 | Angka |
| Maks defect Major terbuka untuk menagih | 6 | Angka |
| Wajib lolos HSE untuk menagih | Ya | Ya / Tidak |
| Ambang skor HSE | 75 (skala 0–100) | 0–100 |
| Rumus skor HSE | A: rata-rata skor checklist berbobot | A atau B |
| Jendela skor HSE | 30 hari | Hari |
| Bobot butir checklist HSE | 1–3 per butir (13 butir) | 0–10 |
| Penalti rumus B | Critical 30, Major 15, Minor 5 | Angka |
| Due date temuan | Critical 2, Major 5, Minor 7 hari | Hari |
| Eskalasi setelah gagal re-inspeksi | 3 kali | Angka |
| SLA review | 24 jam | Jam |
| Pengingat permit | H-30, H-14, H-7 | Hari |
| Kanal notifikasi | Belum diputuskan | Email, WhatsApp, keduanya |
| Kompresi foto | Sisi terpanjang 1600 px, kualitas 85% | px & kualitas |
| Radius cek GPS foto | 50 m | Meter |
| Jendela undo kiriman | 10 detik | Detik |

## Keputusan yang dibutuhkan dari Asthara

- [ ] Bagaimana defect terbuka memengaruhi progres yang diakui: ditahan seluruh tahap, sebagian, atau tidak sama sekali?
- [ ] Batas defect Critical/Major per SPK agar termin bisa ditagih.
- [ ] Skala dan ambang skor HSE. Angka di meeting masih contoh dan skalanya belum konsisten.
- [ ] Contoh form HSE dari klien, untuk menyesuaikan butir, grup, dan bobot checklist.
- [ ] Kanal pengiriman defect list dan notifikasi ke kontraktor: email, WhatsApp, atau cetak.
- [ ] Penempatan library desain dan tahap per tipe rumah (koordinasi dengan Firman).
- [ ] Akses input untuk kontraktor: hanya lihat, atau bisa mencatat perbaikan sendiri.
- [ ] Sumber & format tarikan SPK/unit malam hari (nama sistem, API, atau template Excel).
- [ ] Perlu tidaknya aplikasi Android companion untuk tablet 7", atau cukup web yang bisa offline.
