/* Asthara SIS · Onboarding interaktif per persona
   - Tur langkah demi langkah (Lanjut / Kembali / Lewati) yang menyorot elemen asli di layar.
   - Beberapa langkah interaktif: pengguna diminta mengklik elemen yang disorot untuk lanjut.
   - Muncul otomatis saat pengguna pertama kali masuk, dan bisa diulang dari Pusat panduan (tombol ? di topbar). */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, Modal, Chip } = SIS.ui;
  const { useState, useEffect, useRef, useLayoutEffect, Fragment } = React;
  const KEY = 'sis_onboarding_v1';

  /* ——————————————————— status onboarding (per pengguna, di browser ini) ——————————————————— */
  function load() {
    try { const s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; return { auto: s.auto !== false, users: s.users || {} }; } catch (e) { return { auto: true, users: {} }; }
  }
  function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* abaikan */ } }
  function statusOf(uid) { return load().users[uid] || null; }
  function mark(uid, status, step) { const s = load(); s.users[uid] = { status, step: step || 0, at: new Date().toISOString() }; save(s); }
  function shouldAuto(uid) { const s = load(); return s.auto && !s.users[uid]; }
  function setAuto(v) { const s = load(); s.auto = !!v; save(s); }
  function resetAll() { const s = load(); s.users = {}; save(s); }

  /* ——————————————————— data untuk langkah dinamis ——————————————————— */
  const dv = () => core.derive();
  const first = (name) => String(name || '').split(' ')[0];
  function myUnits() { const me = core.user(); return Object.values(dv().units).filter(x => x.u.inspectorId === me.id); }
  function myOpenUnit() {
    const xs = myUnits();
    const x = xs.find(y => y.curGate && y.cur && y.cur.pct > 5 && y.cur.pct < 95 && !y.pending && !y.openN) || xs.find(y => y.curGate) || xs[0];
    return x ? x.u.id : null;
  }
  function myGatedUnit() { const x = myUnits().find(y => !y.curGate); return x ? x.u.id : null; }
  function reviewId() { const i = core.db.inspections.find(y => y.status === 'Submitted' && !core.canReview(y)); return i ? i.id : null; }
  function heldUnit() {
    const xs = Object.values(dv().units).filter(x => core.visibleUnit(x.u));
    const x = xs.find(y => y.stages.some(s => s.held)) || xs.find(y => y.openN) || xs[0];
    return x ? x.u.id : null;
  }
  function blockedSpk() {
    const xs = Object.values(dv().spks).filter(x => core.spkVisible(x.s));
    const x = xs.find(y => y.termin.state === 'blocked') || xs[0];
    return x ? x.s.id : null;
  }

  /* ——————————————————— isi tur ———————————————————
     Setiap langkah: sel (selector, boleh array), up (sorot leluhur terdekat), route ([route, id, opsi] atau fungsi),
     title, body (string / array paragraf / fungsi), click (langkah interaktif: klik elemen untuk lanjut). */
  const NAV = { sel: ['.as-sidebar__scroll', '.bottomnav'], title: 'Menu mengikuti peran Anda', body: 'Menu (sidebar di laptop, bar bawah di ponsel) hanya menampilkan modul yang boleh Anda buka. Angka di samping menu adalah pekerjaan yang menunggu Anda.' };
  const SEARCH = { sel: '.top-search', title: 'Cari dari mana saja', body: 'Tekan Ctrl K untuk mencari unit, temuan, SPK, dokumen, atau inspeksi tanpa berpindah menu.' };
  const BELL = { sel: '[data-tour=bell]', title: 'Notifikasi', body: 'Pengingat permit, temuan baru, review yang lewat SLA, dan status termin masuk ke sini sesuai peran Anda.' };
  const END = {
    sel: '[data-tour=help]', end: true, title: 'Panduan bisa diulang kapan saja',
    body: ['Klik tombol ? ini atau tekan tombol ? di keyboard untuk membuka Pusat panduan. Dari sana Anda bisa mengulang tur ini atau mencoba tur peran lain.', 'Alur demo lengkap 21 langkah ada di chip tanggal bertanda DEMO.']
  };
  const welcome = (role, text) => ({ welcome: true, route: ['dashboard'], title: (u) => 'Selamat datang, ' + first(u.name), body: text, role });

  const TOURS = {
    inspector: {
      label: 'Inspector', icon: 'camera', minutes: 3,
      desc: 'Pilih unit, cek permit tahap, isi volume & quality, kirim inspeksi, termasuk saat offline.',
      steps: [
        welcome('Inspector', ['Anda memegang 10–20 unit di lapangan. Tur ini menunjukkan alur kerja harian: memilih unit, memeriksa permit tahap, mengisi volume dan quality, lalu mengirim inspeksi.', 'Butuh sekitar 3 menit. Data tidak akan berubah selama tur.']),
        NAV,
        { route: ['dashboard'], sel: '.mywork', up: '.card', title: 'Pekerjaan saya', body: 'Ringkasan tugas hari ini: unit yang siap diinspeksi, kiriman yang dikembalikan supervisor, dan temuan yang perlu dicatat perbaikannya.' },
        { route: ['dashboard'], sel: ['.top-cta', '.bottomnav__i[data-k=inspect]'], click: true, title: 'Mulai inspeksi', body: 'Coba klik tombol Inspeksi. Tombol ini selalu ada di topbar, jadi Anda bisa mulai inspeksi dari layar mana pun.' },
        { route: ['inspect'], sel: '[data-tour=pick]', title: 'Pilih unit Anda', body: ['Tab Unit saya berisi unit yang ditugaskan ke Anda. Semua di blok tugas dipakai bila perlu membantu rekan.', 'Unit yang siap diinspeksi muncul paling atas, lengkap dengan status permit tahapnya.'] },
        { route: () => (myGatedUnit() ? ['inspect', myGatedUnit()] : null), sel: '.ph-form .gate--bad', up: '.ph-sec', title: 'Permit dulu, baru inspeksi', body: ['Tahap yang permit-nya belum valid terkunci. Form tidak bisa dikirim sampai semua permit tahap itu Valid.', 'Dokumen dari kontraktor bisa langsung diunggah di sini. Setelah diverifikasi Permit Verifier, tahap terbuka untuk semua unit di blok itu.'] },
        { route: () => ['inspect', myOpenUnit()], sel: '.ph-unit', title: 'Cocokkan unit & pindah cepat', body: 'Pastikan kode unit sama dengan patok. Tombol ‹ › berpindah ke unit Anda berikutnya tanpa kembali ke daftar.' },
        { sel: '[data-tour=stage]', title: 'Pilih tahap kerja', body: 'Chip menampilkan tahap yang sedang berjalan. Tombol ‹ › kecil di kanan berpindah antar tahap. Tahap bergembok berarti permit-nya belum valid.' },
        { sel: '[data-tour=qty]', title: 'Isi volume terpasang', body: ['Masukkan volume yang terpasang, misalnya m² atau titik. Sistem mengubahnya menjadi persen progres.', 'Progres yang sudah di-approve menjadi batas bawah dan tidak bisa diturunkan.'] },
        { sel: '[data-tour=quality]', title: 'Checklist quality', body: 'Tandai Sesuai atau Tidak sesuai. Setiap defect wajib diberi severity Critical, Major, atau Minor dan menjadi temuan setelah di-approve supervisor.' },
        { sel: '[data-tour=photo]', title: 'Foto bukti', body: 'Minimal 1 foto. Foto dikompres di perangkat dengan tetap menjaga detail seperti retak rambut, dan lokasi GPS-nya dicocokkan dengan patok.' },
        { sel: '.offbar', title: 'Tetap bisa bekerja offline', body: 'Saat sinyal hilang, kiriman disimpan di perangkat dan otomatis terkirim begitu online. Saklar ini mensimulasikan kondisi offline di prototype.' },
        { sel: '.ph-bar', title: 'Kirim ke Review', body: 'Sebelum terkirim, Anda diminta mengonfirmasi kode unit. Ada 10 detik untuk membatalkan bila ternyata salah unit, dan isian tidak hilang.' },
        { route: ['findings'], sel: ['[data-tour=nav-findings]', '.bottomnav__i[data-k=findings]'], title: 'Catat perbaikan kontraktor', body: 'Di menu Temuan Anda mencatat perbaikan atas nama kontraktor (wajib foto). Setelah itu QC Supervisor melakukan re-inspeksi.' },
        END
      ]
    },
    supervisor: {
      label: 'QC Supervisor', icon: 'clipboard', minutes: 3,
      desc: 'Review & approve inspeksi, pantau matrix unit, kelola dan cetak daftar defect.',
      steps: [
        welcome('QC Supervisor', ['Anda memastikan setiap progres yang diakui didukung bukti. Tur ini menunjukkan cara review inspeksi, membaca matrix unit, dan mengelola defect bersama kontraktor.', 'Butuh sekitar 3 menit. Data tidak akan berubah selama tur.']),
        { route: ['dashboard'], sel: '.as-kpi-grid', title: 'Ringkasan proyek', body: 'Unit aktif, unit yang menunggu permit, SPK yang siap ditagih, defect Critical terbuka, dan unit siap ST1. Klik kartu untuk membuka daftarnya.' },
        { route: ['dashboard'], sel: '.blockmap', up: '.card', title: 'Peta blok', body: 'Setiap kotak adalah satu unit, warnanya mengikuti status. Kode P menandai unit yang tertahan permit tahap.' },
        { route: ['dashboard'], sel: ['[data-tour=nav-review]', '.bottomnav__i[data-k=review]'], click: true, title: 'Buka Review queue', body: 'Coba klik Review queue. Di sini semua inspeksi dari lapangan menunggu keputusan Anda.' },
        { route: ['review'], sel: '.qlist', title: 'Antrean per blok', body: 'Inspeksi diurutkan dari yang paling lama menunggu. Pilih satu untuk melihat volume, checklist, dan foto buktinya.' },
        { route: () => (reviewId() ? ['review', reviewId()] : ['review']), sel: '.rv__act', title: 'Approve atau tolak', body: ['Approve hanya aktif bila permit tahap valid. Progres resmi naik dan defect menjadi temuan Open.', 'Menolak wajib disertai alasan. Inspeksi yang Anda buat sendiri tidak bisa Anda approve.'] },
        { sel: '.kbd-hint', title: 'Pintasan keyboard', body: 'J/K berpindah inspeksi, A approve, R tolak. Ada juga approve massal untuk inspeksi tanpa temuan.' },
        { route: () => ['unit', heldUnit()], sel: 'table.matrix', up: '.card', title: 'Matrix tahap per unit', body: ['Setiap tahap punya tiga kolom: 1 Permit, 2 Progres, 3 Quality. Klik baris untuk membuka detail tahap.', 'Progres fisik dan progres diakui bisa berbeda: tahap dengan defect Critical/Major terbuka belum diakui.'] },
        { route: ['findings'], sel: '[data-tour=print]', title: 'Cetak daftar defect', body: 'Sebagian kontraktor butuh daftar defect tercetak. Pilih kontraktor atau blok, lalu cetak.' },
        { route: ['findings'], sel: '.filter-bar', up: '.card', title: 'Siklus temuan', body: 'Open, lalu ditugaskan dengan due date, lalu Rectified, lalu re-inspeksi. Pass menutup temuan. Setelah 3 kali gagal, temuan dieskalasi ke Management.' },
        SEARCH,
        END
      ]
    },
    hse: {
      label: 'HSE Officer', icon: 'shield', minutes: 2,
      desc: 'Inspeksi HSE terjadwal atau mendadak dengan checklist berbobot, skor per kontraktor.',
      steps: [
        welcome('HSE Officer', ['Inspeksi HSE berjalan paralel dan tidak menunggu permit tahap. Skornya dinilai per kontraktor, bukan per unit, dan ikut menentukan apakah termin SPK bisa ditagih.', 'Butuh sekitar 2 menit.']),
        { route: ['dashboard'], sel: ['[data-tour=nav-inspect]', '.top-cta', '.bottomnav__i[data-k=inspect]'], click: true, title: 'Mulai inspeksi HSE', body: 'Coba klik Inspeksi lapangan. Untuk peran HSE, layar ini langsung menampilkan form HSE.' },
        { route: ['inspect'], sel: '.phone .form-grid', up: '.ph-sec', title: 'Kontraktor, area, dan jenis', body: 'Pilih kontraktor yang dinilai dan area atau bloknya, lalu tentukan inspeksi Terjadwal atau Mendadak.' },
        { route: ['inspect'], sel: '.hsegrp', up: '.ph-sec', title: 'Checklist berbobot', body: ['Setiap butir dinilai Aman, Temuan, atau N/A. Butir penting seperti Work at Height punya bobot lebih besar.', 'Skor inspeksi (kanan atas) dihitung langsung saat Anda mengisi. Butir dan bobot masih contoh, menunggu form HSE dari Asthara.'] },
        { route: ['inspect'], sel: '.field-aside .card', title: 'Skor kontraktor saat ini', body: 'Rata-rata skor 30 hari terakhir dibanding ambang 75. Kontraktor yang belum diinspeksi 7 hari ditandai jatuh tempo.' },
        { route: ['inspect'], sel: '.ph-bar', title: 'Kirim inspeksi', body: 'Wajib minimal 1 foto. Skor kontraktor langsung diperbarui, dan temuan HSE masuk ke daftar Temuan untuk ditindaklanjuti.' },
        { route: ['hse'], sel: '.tbl-wrap', up: '.card', title: 'HSE kontraktor', body: 'Tabel skor semua kontraktor, tren delapan inspeksi terakhir, dan riwayat yang bisa dibuka. Skor di bawah ambang menahan termin SPK kontraktor itu.' },
        BELL,
        END
      ]
    },
    permit: {
      label: 'Permit Verifier', icon: 'file', minutes: 2,
      desc: 'Lihat tahap yang tertahan permit, verifikasi dokumen, pantau expiry.',
      steps: [
        welcome('Permit Verifier', ['Tahap kerja di sebuah blok baru bisa diinspeksi setelah semua permit-nya valid. Verifikasi Anda yang membuka kunci itu.', 'Butuh sekitar 2 menit.']),
        { route: ['dashboard'], sel: '.as-kpi-grid .as-kpi:nth-child(2)', title: 'Unit menunggu permit', body: 'Jumlah unit yang tahap berjalannya terkunci karena permit belum lengkap. Angka ini turun setiap kali Anda memverifikasi dokumen.' },
        { route: ['dashboard'], sel: ['[data-tour=nav-permits]'], click: true, title: 'Buka Permit vault', body: 'Coba klik Permit vault.' },
        { route: ['permits', null, { tab: 'gate' }], sel: '.tbl-wrap', up: '.card', title: 'Menahan inspeksi', body: 'Daftar blok × tahap yang terkunci, berapa unit tertahan, dan dokumen apa yang kurang. Mulailah dari baris dengan unit terbanyak.' },
        { route: ['permits', null, { tab: 'queue' }], sel: '.as-tabs', title: 'Antrean verifikasi', body: ['Periksa dokumen, isi nomor dan tanggal expiry, lalu Verifikasi atau Tolak dengan alasan.', 'Anda tidak bisa memverifikasi dokumen yang Anda unggah sendiri. Versi lama tetap berlaku selama perpanjangannya diperiksa.'] },
        { route: ['permits', null, { tab: 'soon' }], sel: '.as-tabs', title: 'Segera expired', body: 'Sistem mengirim pengingat H-30, H-14, dan H-7. Permit yang lewat expiry otomatis mengunci tahapnya lagi.' },
        { sel: '.simchip', title: 'Simulasikan waktu', body: 'Di prototype, majukan tanggal lewat chip DEMO untuk melihat pengingat dan penguncian otomatis bekerja.' },
        END
      ]
    },
    finance: {
      label: 'QS / Finance', icon: 'coins', minutes: 2,
      desc: 'Pantau status termin per SPK beserta penghambatnya, catat sertifikat QS.',
      steps: [
        welcome('QS / Finance', ['Penagihan melekat pada SPK, bukan unit. SIS memberi sinyal kapan termin SPK siap ditagih, dan Anda mencatat sertifikat QS yang terbit.', 'Butuh sekitar 2 menit.']),
        { route: ['dashboard'], sel: '[data-tour=dash-termin]', title: 'Termin per SPK', body: 'Ringkasan semua SPK: siap ditagih, tertahan, atau masih menuju termin berikutnya.' },
        { route: ['dashboard'], sel: ['[data-tour=nav-termin]'], click: true, title: 'Buka Status termin', body: 'Coba klik Status termin.' },
        { route: ['termin', null, { tab: 'blocked' }], sel: '.tbl-wrap', title: 'Kenapa tertahan', body: 'Setiap SPK menampilkan syarat yang gagal: progres diakui belum cukup, defect Critical/Major melebihi batas, atau skor HSE kontraktor di bawah ambang.' },
        { route: ['termin', null, { tab: 'ready' }], sel: '[data-tour=record-cert]', title: 'Catat sertifikat QS', body: 'Pilih SPK yang siap, lalu catat sertifikat yang sudah terbit di luar SIS. SPK otomatis pindah ke termin berikutnya.' },
        { route: () => ['spk', blockedSpk()], sel: '[data-tour=spk-checks]', title: 'Detail syarat per SPK', body: 'Checklist syarat termin berikutnya beserta angka aktualnya. Batasnya masih contoh dan bisa diubah Admin.' },
        { route: ['reports'], sel: '.exports', title: 'Export', body: 'Unduh CSV termin per SPK, ringkasan unit, defect, permit, dan HSE untuk diolah lebih lanjut.' },
        END
      ]
    },
    management: {
      label: 'Management', icon: 'chart', minutes: 2,
      desc: 'Pantau kondisi proyek, termin, HSE kontraktor, laporan, dan audit.',
      steps: [
        welcome('Management', ['Semua angka di SIS dihitung dari inspeksi yang sudah di-approve dan dokumen yang sudah diverifikasi. Tur singkat ini menunjukkan di mana membaca kondisi proyek.', 'Butuh sekitar 2 menit.']),
        { route: ['dashboard'], sel: '.as-kpi-grid', title: 'Lima angka utama', body: 'Unit aktif, menunggu permit, SPK siap ditagih, Critical terbuka, dan siap ST1. Klik kartu untuk membuka daftarnya.' },
        { route: ['dashboard'], sel: '.blockmap', up: '.card', title: 'Peta blok', body: 'Sebaran status unit per blok dalam satu pandangan.' },
        { route: ['dashboard'], sel: '[data-tour=dash-termin]', title: 'Termin per SPK', body: 'Status penagihan tiap SPK beserta penghambatnya.' },
        { route: ['dashboard'], sel: '[data-tour=dash-hse]', title: 'HSE kontraktor', body: 'Skor HSE per kontraktor dibanding ambang. Kontraktor di bawah ambang tertahan termin-nya.' },
        { route: ['units'], sel: '.filter-bar', up: '.card', title: 'Semua unit', body: 'Saring per blok, status, atau inspector. Kolom progres menampilkan progres fisik dan progres yang diakui.' },
        { route: ['reports'], sel: '.exports', title: 'Laporan & export', body: 'Enam export CSV untuk rapat atau olah data lanjutan.' },
        { route: ['audit'], sel: '.tbl-wrap', up: '.card', title: 'Audit log', body: 'Siapa melakukan apa dan kapan. Setiap approve, verifikasi, dan perubahan parameter tercatat.' },
        END
      ]
    },
    contractor: {
      label: 'Kontraktor', icon: 'hardhat', minutes: 2,
      desc: 'Lihat temuan, skor HSE, dan status termin SPK milik perusahaan Anda.',
      steps: [
        welcome('Kontraktor', ['Anda hanya melihat unit, temuan, skor HSE, dan termin dari SPK perusahaan Anda. Di tahap ini akses kontraktor masih lihat-saja.', 'Butuh sekitar 2 menit.']),
        { route: ['dashboard'], sel: '.as-kpi-grid', title: 'Kondisi SPK Anda', body: 'Ringkasan unit, defect Critical terbuka, dan SPK yang siap ditagih.' },
        { route: ['findings'], sel: '.filter-bar', up: '.card', title: 'Temuan untuk Anda', body: 'Defect quality dan temuan HSE yang perlu diperbaiki, lengkap dengan due date. Perbaikan dicatat oleh inspector setelah dicek di lapangan.' },
        { route: ['hse'], sel: '.tbl-wrap', up: '.card', title: 'Skor HSE perusahaan Anda', body: 'Skor di bawah ambang 75 menahan termin SPK. Buka riwayat untuk melihat butir yang menjadi temuan.' },
        { route: ['termin'], sel: ['.as-tabs', '.tbl-wrap'], up: '.card', title: 'Status termin', body: 'Lihat termin mana yang siap ditagih dan apa yang masih menahan.' },
        BELL,
        END
      ]
    },
    admin: {
      label: 'Admin', icon: 'settings', minutes: 3,
      desc: 'Tipe rumah & template, sinkronisasi SPK/unit, assignment, dan parameter aturan.',
      steps: [
        welcome('Admin', ['Anda menyiapkan master data dan aturan yang dipakai semua orang. Tur ini menunjukkan urutan persiapannya.', 'Butuh sekitar 3 menit.']),
        { route: ['admin-template'], sel: '[data-tour=add-housetype]', title: 'Tipe rumah dulu', body: 'Tipe rumah adalah prasyarat master inspeksi. Tahap berbeda per desain, jadi tiap tipe punya template sendiri.' },
        { route: ['admin-template'], sel: '[data-tour=tpl-publish]', title: 'Bobot harus 100%', body: 'Susun tahap dan bobot di versi Draft. Tombol Publish baru aktif bila total bobot tepat 100%. Unit lama tetap memakai versi yang berlaku saat itu.' },
        { route: ['admin-sync'], sel: '[data-tour=sync-now]', title: 'SPK & unit masuk otomatis', body: 'Di produksi, SPK dan unit ditarik setiap malam. Tombol ini mensimulasikannya.' },
        { route: ['admin-sync'], sel: '[data-tour=import]', title: 'Import Excel/CSV', body: 'Cadangan bila tarikan otomatis belum tersedia. Baris yang bermasalah ditolak dan muncul di daftar Baris perlu dicek.' },
        { route: ['admin-assign'], sel: '[data-tour=load]', title: 'Beban inspector', body: 'Inspector idealnya memegang 10–20 unit. Tugaskan rentang unit dari kartu di sebelahnya.' },
        { route: ['admin-assign'], sel: '[data-tour=params]', title: 'Parameter aturan', body: ['Aturan yang belum diputuskan Asthara dibuat bisa diatur: pengaruh defect ke progres, batas penagihan, ambang dan rumus HSE, due date, kanal notifikasi, kompresi foto.', 'Perubahan langsung menghitung ulang status termin dan skor.'] },
        { route: ['users'], sel: '[data-tour=users]', title: 'Users & akses', body: 'Tambah pengguna, lalu klik ikon pensil untuk mengubah role, jabatan, dan cakupan blok. Akun Admin dan Super Admin hanya bisa diubah Super Admin. Di produksi dipetakan ke role SSO Asthara.' },
        { sel: '.simchip', title: 'Panduan demo', body: 'Chip DEMO berisi alur demo 21 langkah, simulasi tanggal, dan reset data demo.' },
        END
      ]
    }
  };
  TOURS.superadmin = {
    label: 'Super Admin', icon: 'lock', minutes: 3,
    desc: 'Akses semua modul dan semua blok: inspeksi, review, permit, termin, dan administrasi.',
    steps: [
      welcome('Super Admin', ['Anda memegang semua permission dan semua blok. Peran ini untuk IT atau pimpinan proyek, bukan untuk pekerjaan harian.', 'Pemisahan tugas tetap berlaku: Anda tidak bisa meng-approve inspeksi atau memverifikasi dokumen buatan sendiri.']),
      NAV,
      { route: ['dashboard'], sel: '.mywork', up: '.card', title: 'Ringkasan lintas peran', body: 'Review yang menunggu, dokumen permit yang belum diverifikasi, termin siap ditagih, defect Critical, dan pekerjaan admin dalam satu daftar.' },
      { route: ['inspect'], sel: '[data-tour=inspect-mode]', title: 'Dua jenis inspeksi', body: 'Pilih Progres & quality untuk inspeksi per unit, atau HSE kontraktor untuk inspeksi keselamatan. Semua blok bisa dipilih.' },
      { route: ['review'], sel: '.qlist', title: 'Review semua blok', body: 'Anda bisa me-review inspeksi di blok mana pun, kecuali inspeksi yang Anda buat sendiri.' },
      { route: ['permits', null, { tab: 'queue' }], sel: '.as-tabs', title: 'Verifikasi permit', body: 'Verifikasi atau tolak dokumen permit. Dokumen yang Anda unggah sendiri tetap harus diverifikasi orang lain.' },
      { route: ['termin', null, { tab: 'ready' }], sel: '[data-tour=record-cert]', title: 'Catat sertifikat QS', body: 'Peran QS / Finance juga tersedia untuk Anda.' },
      { route: ['admin-assign'], sel: '[data-tour=params]', title: 'Parameter & assignment', body: 'Semua pengaturan Admin: parameter aturan, beban inspector, dan assignment blok.' },
      { route: ['users'], sel: '[data-tour=perm-matrix]', title: 'Paket permission', body: 'Klik Edit paket untuk memberi atau mencabut permission tiap role; perubahan langsung berlaku dan tercatat di audit log. Dari ikon pensil di daftar pengguna, Super Admin juga bisa memberi permission kustom per orang. Kolom Super Admin selalu berisi semua permission.' },
      END
    ]
  };
  TOURS.supervisor.steps.splice(1, 0, NAV);

  /* ——————————————————— mesin tur ——————————————————— */
  function resolveRoute(r) { if (!r) return null; const v = typeof r === 'function' ? r() : r; return v && v[0] ? v : null; }
  function txt(v, u) { return typeof v === 'function' ? v(u) : v; }
  function visible(el) {
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    if (r.right <= 0 || r.left >= window.innerWidth) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function findTarget(step) {
    if (!step.sel) return null;
    const sels = [].concat(step.sel);
    for (let k = 0; k < sels.length; k++) {
      const all = document.querySelectorAll(sels[k]);
      for (let j = 0; j < all.length; j++) {
        const el = step.up ? (all[j].closest(step.up) || all[j]) : all[j];
        if (visible(el)) return el;
      }
    }
    return null;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function Tour({ persona, go, loc, onEnd }) {
    const tour = TOURS[persona] || TOURS.inspector;
    const steps = tour.steps;
    const [i, setI] = useState(0);
    const [rect, setRect] = useState(null);
    const [ready, setReady] = useState(false);
    const [cardH, setCardH] = useState(230);
    const [, setTick] = useState(0);
    const elRef = useRef(null);
    const cardRef = useRef(null);
    const locRef = useRef(loc);
    locRef.current = loc;
    const step = steps[i];
    const user = core.user();
    const last = i === steps.length - 1;

    function measure() {
      let el = elRef.current;
      if (el && !document.body.contains(el)) { el = findTarget(step); elRef.current = el; }
      if (!el) { setRect(null); return; }
      const r = el.getBoundingClientRect();
      setRect(prev => (prev && Math.abs(prev.top - r.top) < 1 && Math.abs(prev.left - r.left) < 1 && Math.abs(prev.width - r.width) < 1 && Math.abs(prev.height - r.height) < 1) ? prev : { top: r.top, left: r.left, width: r.width, height: r.height });
    }

    /* pindah halaman bila perlu, lalu cari elemen target */
    useEffect(() => {
      setReady(false);
      elRef.current = null;
      const want = resolveRoute(step.route);
      const L = locRef.current;
      let moved = false;
      if (want) {
        const [r, rid, opts] = want;
        if (r !== L.route || (rid || null) !== (L.rid || null) || JSON.stringify(opts || null) !== JSON.stringify(L.ropts || null)) { go(r, rid || null, opts || null); moved = true; }
      }
      let alive = true, tries = 0;
      const seek = () => {
        if (!alive) return;
        const el = findTarget(step);
        if (el || tries >= (moved ? 18 : 4) || !step.sel) {
          elRef.current = el;
          if (el) {
            const r0 = el.getBoundingClientRect();
            el.scrollIntoView({ block: r0.height > window.innerHeight * 0.55 ? 'start' : 'center', inline: 'nearest' });
          }
          setTimeout(() => { if (alive) { measure(); setReady(true); } }, el ? 140 : 0);
          return;
        }
        tries++; setTimeout(seek, 60);
      };
      const t = setTimeout(seek, moved ? 120 : 20);
      return () => { alive = false; clearTimeout(t); };
    }, [i]);

    /* ikuti scroll, resize, dan render ulang */
    useEffect(() => {
      let raf = 0;
      const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { measure(); setTick(x => x + 1); }); };
      window.addEventListener('resize', on);
      window.addEventListener('scroll', on, true);
      const iv = setInterval(measure, 350);
      return () => { window.removeEventListener('resize', on); window.removeEventListener('scroll', on, true); clearInterval(iv); cancelAnimationFrame(raf); };
    }, [i]);

    /* langkah interaktif: lanjut otomatis setelah elemen diklik */
    useEffect(() => {
      if (!ready || !step.click || !elRef.current) return;
      const el = elRef.current;
      let done = false;
      const h = () => { if (done) return; done = true; setTimeout(() => setI(x => Math.min(steps.length - 1, x + 1)), 260); };
      el.addEventListener('click', h);
      return () => el.removeEventListener('click', h);
    }, [ready, i]);

    useLayoutEffect(() => {
      if (cardRef.current) { const h = cardRef.current.offsetHeight; if (Math.abs(h - cardH) > 2) setCardH(h); }
    });

    function next() { if (last) onEnd('done', i); else setI(i + 1); }
    function back() { if (i > 0) setI(i - 1); }
    function skip() { onEnd('skipped', i); }

    /* keyboard: tombol lain diblok agar pintasan halaman (mis. A = approve) tidak terpicu selama tur */
    useEffect(() => {
      const h = (e) => {
        e.stopPropagation();
        if (e.key === 'Escape') { e.preventDefault(); skip(); }
        else if (e.key === 'ArrowRight' || (e.key === 'Enter' && !(e.target && e.target.tagName === 'BUTTON'))) { e.preventDefault(); next(); }
        else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
        else if (e.key !== 'Tab' && e.key !== 'Enter' && e.key !== ' ') e.preventDefault();
      };
      window.addEventListener('keydown', h, true);
      return () => window.removeEventListener('keydown', h, true);
    });

    const vw = window.innerWidth, vh = window.innerHeight;
    const mobile = vw < 720;
    const P = 8;
    const hole = rect && ready ? (() => {
      const t = clamp(rect.top - P, 4, vh - 8), l = clamp(rect.left - P, 4, vw - 8);
      const b = clamp(rect.top + rect.height + P, t + 4, vh - 4), r = clamp(rect.left + rect.width + P, l + 4, vw - 4);
      return { top: t, left: l, width: r - l, height: b - t, bottom: b, right: r };
    })() : null;
    const W = mobile ? vw - 24 : Math.min(380, vw - 32);
    let pos;
    if (mobile) {
      const lower = hole && (hole.top + hole.height / 2) > vh * 0.55;
      pos = lower ? { left: 12, top: 12, width: W } : { left: 12, top: vh - cardH - 12, width: W };
    } else if (!hole) {
      pos = { left: (vw - W) / 2, top: Math.max(16, (vh - cardH) / 2), width: W };
    } else {
      const gap = 14, alignL = clamp(hole.left, 16, vw - W - 16);
      if (vh - hole.bottom >= cardH + gap + 12) pos = { left: alignL, top: hole.bottom + gap, width: W };
      else if (hole.top >= cardH + gap + 12) pos = { left: alignL, top: hole.top - gap - cardH, width: W };
      else if (vw - hole.right >= W + gap + 12) pos = { left: hole.right + gap, top: clamp(hole.top, 16, vh - cardH - 16), width: W };
      else if (hole.left >= W + gap + 12) pos = { left: hole.left - gap - W, top: clamp(hole.top, 16, vh - cardH - 16), width: W };
      else pos = { left: vw - W - 20, top: vh - cardH - 20, width: W };
    }
    const interactive = !!(step.click && hole);
    const body = [].concat(txt(step.body, user) || []);
    const blockers = interactive ? [
      { top: 0, left: 0, width: vw, height: hole.top },
      { top: hole.bottom, left: 0, width: vw, height: Math.max(0, vh - hole.bottom) },
      { top: hole.top, left: 0, width: hole.left, height: hole.height },
      { top: hole.top, left: hole.right, width: Math.max(0, vw - hole.right), height: hole.height }
    ] : [{ top: 0, left: 0, width: vw, height: vh }];

    return html`<div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      ${hole ? html`<div className=${'tour-hole' + (interactive ? ' is-try' : '')} style=${{ top: hole.top + 'px', left: hole.left + 'px', width: hole.width + 'px', height: hole.height + 'px' }}></div>` : html`<div className="tour-dim"></div>`}
      ${blockers.map((b, k) => html`<div key=${k} className="tour-block" style=${{ top: b.top + 'px', left: b.left + 'px', width: b.width + 'px', height: b.height + 'px' }}></div>`)}
      <div ref=${cardRef} className=${'tour-card' + (ready ? ' is-in' : '') + (step.welcome ? ' is-welcome' : '')} style=${{ left: pos.left + 'px', top: pos.top + 'px', width: pos.width + 'px' }}>
        <div className="tour-card__top">
          <span className="tour-eyebrow"><${Icon} n=${tour.icon} s=${13} /> Panduan · ${tour.label}</span>
          ${step.welcome ? html`<span className="tour-count">${steps.length - 1} langkah · ±${tour.minutes} menit</span>` : html`<span className="tour-count">${i} / ${steps.length - 1}</span>`}
        </div>
        <h3 id="tour-title" className="tour-title">${txt(step.title, user)}</h3>
        <div className="tour-body">${body.map((p, k) => html`<p key=${k}>${p}</p>`)}</div>
        ${interactive ? html`<div className="tour-try"><${Icon} n="arrowR" s=${14} /> Klik elemen yang disorot untuk lanjut.</div>` : null}
        ${step.sel && ready && !hole && !step.welcome ? html`<div className="tour-miss"><${Icon} n="info" s=${13} /> Elemen ini tidak tampil di layar sekarang, misalnya di ponsel. Lanjutkan saja.</div>` : null}
        ${!step.welcome ? html`<div className="tour-prog" aria-hidden="true"><i style=${{ width: (i / (steps.length - 1) * 100) + '%' }}></i></div>` : null}
        <div className="tour-foot">
          <button type="button" className="linkish tour-skip" onClick=${skip}>${step.welcome ? 'Nanti saja' : 'Lewati panduan'}</button>
          <span className="row" style=${{ gap: '8px' }}>
            ${i > 0 && !steps[i - 1].welcome ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${back}><${Icon} n="chevL" /> Kembali</button>` : null}
            <button type="button" className="as-btn as-btn--primary as-btn--sm" autoFocus onClick=${next}>
              ${step.welcome ? html`<${Fragment}><${Icon} n="play" /> Mulai tur<//>` : last ? html`<${Fragment}><${Icon} n="check" /> Selesai<//>` : interactive ? 'Lewati langkah ini' : html`<${Fragment}>Lanjut <${Icon} n="chevR" /><//>`}
            </button>
          </span>
        </div>
      </div>
    </div>`;
  }

  /* ——————————————————— Pusat panduan ——————————————————— */
  const STATUS_LABEL = { done: ['Selesai', 'ok'], skipped: ['Dilewati', 'wait'] };
  function HelpCenter({ onClose, onStart, switchUser, openDemo, toast, onInstall }) {
    const user = core.user();
    const [, force] = useState(0);
    const st = load();
    const mine = TOURS[user.persona];
    const myStatus = st.users[user.id];
    const others = Object.keys(TOURS).filter(p => p !== user.persona);
    const userOf = (p) => core.db.users.find(u => u.persona === p);
    return html`<${Modal} title="Pusat panduan" eyebrow="Onboarding" onClose=${onClose} wide>
      <div className="help-hero">
        <span className="help-hero__ic"><${Icon} n=${mine.icon} s=${22} /></span>
        <div className="stack" style=${{ gap: '4px', flex: 1, minWidth: 0 }}>
          <span className="cap">Tur untuk peran Anda</span>
          <b className="help-hero__t">${mine.label} · ${user.name}</b>
          <span className="muted">${mine.desc} ${mine.steps.length - 1} langkah, ±${mine.minutes} menit.</span>
          ${myStatus ? html`<span><${Chip} tone=${STATUS_LABEL[myStatus.status][1]} sm>${STATUS_LABEL[myStatus.status][0]}<//></span>` : html`<span><${Chip} tone="info" sm>Belum dimulai<//></span>`}
        </div>
        <button type="button" className="as-btn as-btn--primary" onClick=${() => onStart(user.persona)}><${Icon} n=${myStatus ? 'refresh' : 'play'} /> ${myStatus ? 'Ulangi tur' : 'Mulai tur'}</button>
      </div>
      <div className="help-sec">
        <span className="cap">Tur peran lain</span>
        <p className="muted" style=${{ margin: '2px 0 10px' }}>Berguna saat demo ke klien atau tim. Prototype akan berganti ke persona tersebut lalu memulai turnya.</p>
        <div className="help-grid">
          ${others.map(p => { const t = TOURS[p], u = userOf(p); const s = u && st.users[u.id]; return html`<button key=${p} type="button" className="help-card" disabled=${!u} onClick=${() => { switchUser(u.id, true); onStart(p); }}>
            <span className="help-card__ic"><${Icon} n=${t.icon} s=${16} /></span>
            <span className="stack" style=${{ gap: '2px', minWidth: 0, flex: 1 }}><b>${t.label}</b><span className="muted">${t.desc}</span><span className="help-card__who">${u ? 'sebagai ' + u.name : ''}${s ? ' · ' + STATUS_LABEL[s.status][0].toLowerCase() : ''}</span></span>
            <${Icon} n="play" s=${14} />
          </button>`; })}
        </div>
      </div>
      <div className="help-sec">
        <span className="cap">Pakai offline & pasang di tablet</span>
        <div className="help-pwa">
          <span className="help-card__ic"><${Icon} n="wifiOff" s=${16} /></span>
          <div className="stack" style=${{ gap: '6px', flex: 1, minWidth: 0 }}>
            <span>${(window.__sisPwa || {}).ready || (navigator.serviceWorker && navigator.serviceWorker.controller) ? 'Aplikasi sudah tersimpan di perangkat ini dan bisa dibuka tanpa sinyal.' : 'Buka prototype sekali saat online; setelah itu aplikasi tersimpan di perangkat dan bisa dibuka tanpa sinyal.'} Kiriman inspeksi saat offline masuk antrean dan dikirim otomatis begitu sinyal kembali.</span>
            ${SIS.photos && SIS.photos.available ? html`<span className="muted">Foto di perangkat ini: ${SIS.photos.stats().count} foto · ${(SIS.photos.stats().bytes / 1048576).toFixed(1).replace('.', ',')} MB (IndexedDB).</span>` : null}
            <ul className="help-pwa__l">
              <li><b>Android / Chrome / Edge:</b> menu akun → <b>Pasang aplikasi</b>, atau menu browser ⋮ → <b>Instal aplikasi</b>.</li>
              <li><b>iPad / iPhone (Safari):</b> tombol Bagikan → <b>Tambahkan ke Layar Utama</b>.</li>
            </ul>
          </div>
          ${onInstall ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${onInstall}><${Icon} n="download" /> Pasang aplikasi</button>` : null}
        </div>
      </div>
      <div className="help-sec help-opts">
        <label className="toggle"><input type="checkbox" checked=${st.auto} onChange=${e => { setAuto(e.target.checked); force(x => x + 1); }} /> Tampilkan tur otomatis saat pengguna pertama kali masuk</label>
        <div className="row" style=${{ gap: '8px', flexWrap: 'wrap' }}>
          <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { resetAll(); force(x => x + 1); toast('Status panduan semua persona di browser ini direset. Tur akan muncul lagi saat masuk pertama kali.', 'ok'); }}><${Icon} n="refresh" /> Reset status panduan</button>
          <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${openDemo}><${Icon} n="wand" /> Buka Panduan demo (21 langkah)</button>
        </div>
        <span className="muted help-tip"><kbd>?</kbd> membuka panel ini · <kbd>→</kbd> <kbd>←</kbd> berpindah langkah · <kbd>Esc</kbd> menutup tur</span>
      </div>
    <//>`;
  }

  SIS.tour = { TOURS, Tour, HelpCenter, load, statusOf, mark, shouldAuto, setAuto, resetAll };
})(typeof window !== 'undefined' ? window : globalThis);
