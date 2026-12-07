/* Asthara SIS · seed data (deterministic)
   Masukan meeting Asthara 4 Des 2026:
   - Peluncuran pertama ±300 unit; inspector memegang 10–20 unit.
   - Permit tiap tahap harus valid sebelum inspeksi & pencatatan progres (gate).
   - HSE berjalan paralel (terjadwal & mendadak), skor berbobot per KONTRAKTOR.
   - Termin/penagihan melekat pada SPK, bukan unit.
   SIS_buildSeed() mengembalikan db baru, dipakai juga saat "Reset data demo". */
(function (g) {
  'use strict';

  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function addDays(iso, n) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function stamp(iso, h, m) { return iso + 'T' + pad(h) + ':' + pad(m || 0); }

  const TODAY = '2026-12-03';
  const PHOTOS = Array.from({ length: 12 }, (_, i) => './assets/site-photos/site-' + pad(i + 1) + '.jpg');

  /* Contoh bobot & kelompok checklist HSE — menunggu contoh form HSE dari Asthara */
  const HSE_GROUPS = [
    ['APD', ['PPE']],
    ['Kerja di ketinggian', ['WAH', 'FBH', 'SCF', 'EDG']],
    ['Fasilitas & listrik kerja', ['HK', 'ELEC']],
    ['Alat berat & galian', ['EXC', 'LIFT']],
    ['Kebakaran & bahan kimia', ['HW', 'CHEM']],
    ['Lingkungan', ['DUST', 'WASTE']]
  ];
  const HSE_WEIGHTS = { PPE: 2, WAH: 3, FBH: 3, SCF: 2, EDG: 3, HK: 1, ELEC: 2, EXC: 3, LIFT: 3, HW: 2, CHEM: 1, DUST: 1, WASTE: 1 };

  function stagePct(s, arr) {
    let x = 0, y = 0;
    s.wbs.forEach((w, i) => { x += w.share * (arr[i] || 0); y += w.share; });
    return y ? x / y : 0;
  }

  function buildSeed() {
    const C = g.SIS_STAGE_CATALOG;
    const rnd = mulberry32(20261204);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const chance = (p) => rnd() < p;
    const randInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const photoSet = (n) => { const s = randInt(0, 11); return Array.from({ length: n }, (_, i) => PHOTOS[(s + i * 5) % 12]); };

    /* ——— Tipe rumah & template berversi (tahapan bisa berbeda per desain) ——— */
    const houseTypes = [
      { id: 'T2L', name: 'Rumah 2 lantai · tipe 90/120', floors: 2 },
      { id: 'T1L', name: 'Rumah 1 lantai · tipe 45/90', floors: 1 }
    ];
    const t2lStages = C.stages.map(s => ({ code: s.code, active: true, bobot: s.bobot }));
    const t1lActive = C.stages.map(s => s.code).filter(c => c !== '05' && c !== '17');
    const t1lSum = C.stages.filter(s => t1lActive.indexOf(s.code) >= 0).reduce((a, s) => a + s.bobot, 0);
    const t1lStages = C.stages.map(s => ({ code: s.code, active: t1lActive.indexOf(s.code) >= 0, bobot: t1lActive.indexOf(s.code) >= 0 ? Math.round(s.bobot * 100 / t1lSum * 10) / 10 : 0 }));
    const t1lTot = t1lStages.reduce((a, s) => a + s.bobot, 0);
    t1lStages.find(s => s.code === '04').bobot = Math.round((t1lStages.find(s => s.code === '04').bobot + (100 - t1lTot)) * 10) / 10;
    const templates = [
      { id: 'TPL-T2L-1', houseTypeId: 'T2L', version: 1, status: 'Published', createdBy: 'Putri Ramadhani', publishedBy: 'Putri Ramadhani', publishedAt: '2026-10-02T09:12', note: 'Template awal dari Materi SIS (library 21 tahapan sebagai contoh)', stages: t2lStages },
      { id: 'TPL-T1L-1', houseTypeId: 'T1L', version: 1, status: 'Published', createdBy: 'Putri Ramadhani', publishedBy: 'Putri Ramadhani', publishedAt: '2026-10-02T09:20', note: 'Tanpa Struktur Lantai 2 dan Railing & Tangga', stages: t1lStages },
      { id: 'TPL-T2L-2', houseTypeId: 'T2L', version: 2, status: 'Draft', createdBy: 'Putri Ramadhani', publishedBy: null, publishedAt: null, note: 'Usulan: bobot Pondasi naik jadi 11%', stages: t2lStages.map(s => ({ ...s, bobot: s.code === '03' ? 11 : s.bobot })) }
    ];
    const tplFor = (type) => templates.find(t => t.houseTypeId === type && t.status === 'Published');

    /* ——— Lokasi, kontraktor, SPK ——— */
    const clusters = [
      { id: 'BGV', name: 'Bougenville', status: 'active', blocks: ['A', 'B', 'C', 'D'] },
      { id: 'JSM', name: 'Jasmine', status: 'active', blocks: ['A', 'B', 'C', 'D'] },
      { id: 'CPK', name: 'Cempaka', status: 'planned', blocks: [] }
    ];
    const contractors = [
      { id: 'CTR-01', name: 'PT Arunika Bangun Persada', pic: 'Wahyu Nugroho', hseBase: 0.94, printList: false },
      { id: 'CTR-02', name: 'PT Sagara Karya Konstruksi', pic: 'Dedi Kurniawan', hseBase: 0.88, printList: true },
      { id: 'CTR-03', name: 'PT Bumi Mandiri Utama', pic: 'Yusuf Hidayat', hseBase: 0.64, printList: true },
      { id: 'CTR-04', name: 'PT Cahaya Struktur Indo', pic: 'Lina Marlina', hseBase: 0.9, printList: false }
    ];
    const BLOCKS = [
      { id: 'BGV-A', cl: 'BGV', b: 'A', n: 40, ctr: 'CTR-01', mat: 0.86, type: 'T2L', issued: '2026-03-02' },
      { id: 'BGV-B', cl: 'BGV', b: 'B', n: 40, ctr: 'CTR-02', mat: 0.72, type: 'T2L', issued: '2026-04-06' },
      { id: 'BGV-C', cl: 'BGV', b: 'C', n: 40, ctr: 'CTR-01', mat: 0.52, type: 'T2L', issued: '2026-05-18' },
      { id: 'BGV-D', cl: 'BGV', b: 'D', n: 40, ctr: 'CTR-03', mat: 0.32, type: 'T2L', issued: '2026-07-01' },
      { id: 'JSM-A', cl: 'JSM', b: 'A', n: 35, ctr: 'CTR-04', mat: 0.68, type: 'T2L', issued: '2026-04-20' },
      { id: 'JSM-B', cl: 'JSM', b: 'B', n: 35, ctr: 'CTR-02', mat: 0.46, type: 'T2L', issued: '2026-06-08' },
      { id: 'JSM-C', cl: 'JSM', b: 'C', n: 35, ctr: 'CTR-03', mat: 0.33, type: 'T1L', issued: '2026-08-03' },
      { id: 'JSM-D', cl: 'JSM', b: 'D', n: 35, ctr: 'CTR-04', mat: 0.1, type: 'T1L', issued: '2026-09-14' }
    ];
    const TERMINS = [{ no: 1, pct: 25 }, { no: 2, pct: 50 }, { no: 3, pct: 75 }, { no: 4, pct: 100 }];

    const users = [
      { id: 'u1', name: 'Bayu Pratama', title: 'Inspector · tim Project', persona: 'inspector', company: 'Asthara', blocks: ['BGV-C', 'BGV-D'] },
      { id: 'u2', name: 'Sari Wulandari', title: 'QC Supervisor · Bougenville', persona: 'supervisor', company: 'Asthara', blocks: ['BGV-A', 'BGV-B', 'BGV-C', 'BGV-D'] },
      { id: 'u3', name: 'Agus Setiawan', title: 'QC Supervisor · Jasmine', persona: 'supervisor', company: 'Asthara', blocks: ['JSM-A', 'JSM-B', 'JSM-C', 'JSM-D'] },
      { id: 'u4', name: 'Dimas Saputra', title: 'HSE Officer', persona: 'hse', company: 'Asthara', blocks: ['*'] },
      { id: 'u5', name: 'Lestari Handayani', title: 'Permit Verifier', persona: 'permit', company: 'Asthara', blocks: ['*'] },
      { id: 'u6', name: 'Hendra Gunawan', title: 'Project Director · Management', persona: 'management', company: 'Asthara', blocks: ['*'] },
      { id: 'u7', name: 'Maya Anggraini', title: 'Quantity Surveyor · QS/Finance', persona: 'finance', company: 'Asthara', blocks: ['*'] },
      { id: 'u8', name: 'Wahyu Nugroho', title: 'Site Manager · Kontraktor', persona: 'contractor', company: 'PT Arunika Bangun Persada', contractorId: 'CTR-01', blocks: [] },
      { id: 'u9', name: 'Putri Ramadhani', title: 'Admin tim Project', persona: 'admin', company: 'Asthara', blocks: ['*'] },
      { id: 'u10', name: 'Rina Kartika', title: 'Inspector · tim Project', persona: 'inspector', company: 'Asthara', blocks: ['JSM-B', 'JSM-C'] },
      { id: 'u11', name: 'Raka Aditya', title: 'Super Admin · IT Asthara', persona: 'superadmin', company: 'Asthara', blocks: ['*'] }
    ];
    /* Inspector lain (tanpa akun demo) — tiap inspector memegang 17–20 unit */
    const POOL = ['Fajar Nugraha', 'Dian Safitri', 'Galih Prakoso', 'Indah Permata', 'Joko Susilo', 'Kurnia Sari', 'Lukman Hakim', 'Nina Oktavia', 'Omar Fadli', 'Putra Wijaya', 'Rudi Hartono', 'Sinta Maharani', 'Teguh Santoso', 'Wulan Dari']
      .map((n, i) => ({ id: 'x' + (i + 1), name: n }));
    let poolIx = 0;
    const assignInspector = (blk, n) => {
      const half = Math.ceil(blk.n / 2);
      if (blk.id === 'BGV-C' && n <= 20) return { id: 'u1', name: 'Bayu Pratama' };
      if (blk.id === 'JSM-B' && n <= 18) return { id: 'u10', name: 'Rina Kartika' };
      return null; /* diisi per potongan di bawah */
    };
    const supervisorFor = (blockId) => blockId.indexOf('BGV') === 0 ? users[1] : users[2];

    const units = [], spks = [], findings = [], inspections = [], permits = [], hseInspections = [], notifs = [], audit = [];
    let fSeq = 1, iSeq = 1, pSeq = 1, hSeq = 1;
    const fid = () => 'F-2026-' + pad(fSeq++, 4);
    const iid = () => 'INS-' + pad(iSeq++, 5);
    const pid = () => 'PMT-' + pad(pSeq++, 4);
    const hid = () => 'HSE-' + pad(hSeq++, 4);
    const BASE_LAT = -6.2915, BASE_LNG = 106.6390;
    const QDEF = ['tidak sesuai toleransi', 'retak rambut terlihat', 'permukaan keropos', 'pemasangan belum rapi', 'dimensi kurang', 'kemiringan tidak sesuai'];
    const sevRoll = () => { const r = rnd(); return r < 0.07 ? 'Critical' : r < 0.45 ? 'Major' : 'Minor'; };

    BLOCKS.forEach((blk, bi) => {
      const ctr = contractors.find(c => c.id === blk.ctr);
      const spkId = 'SPK-2026-' + pad(14 + bi * 3, 3);
      const unitIds = [];
      const half = Math.ceil(blk.n / 2);
      const chunkInsp = [null, null];
      for (let n = 1; n <= blk.n; n++) {
        const id = blk.cl + '-' + blk.b + pad(n);
        const type = blk.type === 'T2L' && n > blk.n - 5 && blk.cl === 'JSM' ? 'T1L' : blk.type;
        const tpl = tplFor(type);
        let insp = assignInspector(blk, n);
        if (!insp) { const k = n <= half ? 0 : 1; if (!chunkInsp[k]) chunkInsp[k] = POOL[poolIx++ % POOL.length]; insp = chunkInsp[k]; }
        let t = blk.mat + (rnd() - 0.5) * 0.5;
        if (blk.id === 'JSM-D' && n > 22) t = 0;
        t = Math.max(0, Math.min(1, t));
        if (t < 0.03) t = 0;
        if (t > 0.97) t = 1;

        const wbs = {}, qa = {};
        let acc = 0;
        C.stages.forEach(s => {
          const ts = tpl.stages.find(x => x.code === s.code);
          if (!ts.active) { wbs[s.code] = s.wbs.map(() => 0); qa[s.code] = '-'.repeat(s.qa.length); return; }
          const from = acc / 100, to = (acc + ts.bobot) / 100;
          acc += ts.bobot;
          let pct;
          if (t >= to) pct = 100;
          else if (t <= from) pct = 0;
          else pct = Math.round(((t - from) / (to - from)) * 100 / 5) * 5;
          if (pct >= 100) { wbs[s.code] = s.wbs.map(() => 100); qa[s.code] = 'P'.repeat(s.qa.length); }
          else if (pct > 0) {
            wbs[s.code] = s.wbs.map((w, i) => Math.max(0, Math.min(100, Math.round((pct + (i % 3 - 1) * 10) / 5) * 5)));
            const k = Math.floor(s.qa.length * pct / 100);
            qa[s.code] = 'P'.repeat(k) + '-'.repeat(s.qa.length - k);
          } else { wbs[s.code] = s.wbs.map(() => 0); qa[s.code] = '-'.repeat(s.qa.length); }
        });

        const u = {
          id, clusterId: blk.cl, block: blk.b, blockId: blk.id, no: pad(n),
          houseTypeId: type, templateId: tpl.id, spkId, contractorId: ctr.id,
          inspectorId: insp.id, inspectorName: insp.name,
          sold: chance(0.58),
          gps: { lat: +(BASE_LAT + bi * 0.0011 + Math.floor((n - 1) / 10) * 0.00018).toFixed(6), lng: +(BASE_LNG + ((n - 1) % 10) * 0.00016 + (blk.cl === 'JSM' ? 0.004 : 0)).toFixed(6) },
          wbs, qa, source: chance(0.7) ? 'master+click' : 'master', syncedAt: '2026-12-03T02:00'
        };
        units.push(u);
        unitIds.push(id);

        const activeStages = C.stages.filter(s => tpl.stages.find(x => x.code === s.code).active);
        const partial = activeStages.find(s => { const p = wbs[s.code]; return p.some(v => v > 0) && p.some(v => v < 100); });
        const lastDone = activeStages.slice().reverse().find(s => wbs[s.code].every(v => v === 100));
        const sup = supervisorFor(blk.id);

        const mkFinding = (stage, idx, severity, status, title) => {
          const created = addDays(TODAY, -randInt(1, 12));
          const f = {
            id: fid(), unitId: id, blockId: blk.id, stage: stage.code, kind: 'quality', severity, title, desc: '',
            status, attempt: 0, contractorId: ctr.id, dueDate: null,
            createdBy: insp.name, createdAt: stamp(created, randInt(8, 15), randInt(0, 59)),
            ref: { type: 'qa', idx }, photos: photoSet(1), rectPhotos: [], reinspectPhotos: [], closedAt: null,
            events: [{ at: stamp(created, 9, 10), who: sup.name, from: null, to: 'Open', note: 'Dibuat dari inspeksi yang di-approve' }]
          };
          if (status !== 'Open') {
            f.dueDate = addDays(created, severity === 'Critical' ? 2 : severity === 'Major' ? 5 : 7);
            f.events.push({ at: stamp(created, 10, 30), who: sup.name, from: 'Open', to: 'Assigned', note: 'Ditugaskan ke ' + ctr.name + ' · due ' + f.dueDate });
          }
          if (status === 'Rectified') {
            f.rectPhotos = photoSet(1);
            f.events.push({ at: stamp(addDays(created, Math.min(randInt(1, 4), 11)), 14, 5), who: insp.name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama ' + ctr.name });
          }
          if (chance(0.15) && status !== 'Open') f.attempt = 1;
          findings.push(f);
        };
        if (partial && chance(0.2)) {
          let idx = qa[partial.code].indexOf('-'); if (idx < 0) idx = 0;
          qa[partial.code] = qa[partial.code].slice(0, idx) + 'X' + qa[partial.code].slice(idx + 1);
          const st = rnd() < 0.28 ? 'Open' : rnd() < 0.62 ? 'Assigned' : 'Rectified';
          mkFinding(partial, idx, sevRoll(), st, partial.qa[idx].name + ' · ' + pick(QDEF));
        }
        if (!partial && t === 1 && chance(0.14)) {
          const s = C.byCode['21'];
          qa[s.code] = qa[s.code].slice(0, 1) + 'X' + qa[s.code].slice(2);
          mkFinding(s, 1, 'Minor', chance(0.5) ? 'Assigned' : 'Rectified', s.qa[1].name + ' · masih ada defect kecil');
        }
        if (lastDone && chance(0.4)) {
          const s = pick(activeStages.filter(x => wbs[x.code].every(v => v === 100)));
          const created = addDays(TODAY, -randInt(6, 56));
          const closed = addDays(created, randInt(2, 9));
          const qi = randInt(0, s.qa.length - 1);
          findings.push({
            id: fid(), unitId: id, blockId: blk.id, stage: s.code, kind: 'quality', severity: pick(['Major', 'Minor', 'Minor', 'Critical']),
            title: s.qa[qi].name + ' · ' + pick(QDEF), desc: '', status: 'Closed', attempt: chance(0.2) ? 1 : 0, contractorId: ctr.id,
            dueDate: addDays(created, 5), createdBy: insp.name, createdAt: stamp(created, 9, 30),
            ref: { type: 'qa', idx: qi }, photos: photoSet(1), rectPhotos: photoSet(1), reinspectPhotos: photoSet(1), closedAt: stamp(closed, 15, 0),
            events: [
              { at: stamp(created, 9, 30), who: sup.name, from: null, to: 'Open', note: 'Dibuat dari inspeksi yang di-approve' },
              { at: stamp(created, 11, 0), who: sup.name, from: 'Open', to: 'Assigned', note: 'Ditugaskan ke ' + ctr.name },
              { at: stamp(addDays(closed, -1), 13, 0), who: insp.name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama kontraktor' },
              { at: stamp(closed, 15, 0), who: sup.name, from: 'Rectified', to: 'Closed', note: 'Re-inspeksi Pass' }
            ]
          });
        }

        const histStage = partial || lastDone;
        if (histStage) {
          const day = addDays(TODAY, -randInt(2, 14));
          inspections.push({
            id: iid(), unitId: id, stage: histStage.code, pillar: 'pq', status: 'Approved', inspectorId: insp.id, inspectorName: insp.name,
            submittedAt: stamp(day, randInt(8, 11), randInt(0, 59)), reviewerName: sup.name, decidedAt: stamp(day, randInt(13, 17), randInt(0, 59)),
            comment: '', photos: photoSet(2), gps: { distM: randInt(4, 28), ok: true }, progress: [], quality: [], note: 'Inspeksi rutin tahap ' + histStage.name, source: 'field'
          });
        }
        if (partial && chance(0.11)) {
          const s = partial;
          const items = [];
          wbs[s.code].forEach((v, i) => { if (v < 100 && items.length < 3 && chance(0.7)) items.push({ i, from: v, to: Math.min(100, v + randInt(2, 6) * 5) }); });
          if (!items.length) { const i = wbs[s.code].findIndex(v => v < 100); if (i >= 0) items.push({ i, from: wbs[s.code][i], to: Math.min(100, wbs[s.code][i] + 15) }); }
          const quality = [];
          const pend = qa[s.code].indexOf('-');
          if (pend >= 0) quality.push(chance(0.22) ? { i: pend, res: 'defect', sev: sevRoll(), note: pick(QDEF) } : { i: pend, res: 'pass' });
          const ageH = randInt(1, 40);
          const roll = rnd();
          const sub = new Date(TODAY + 'T16:00:00'); sub.setHours(sub.getHours() - ageH);
          inspections.push({
            id: iid(), unitId: id, stage: s.code, pillar: 'pq', status: 'Submitted', inspectorId: insp.id, inspectorName: insp.name,
            submittedAt: sub.getFullYear() + '-' + pad(sub.getMonth() + 1) + '-' + pad(sub.getDate()) + 'T' + pad(sub.getHours()) + ':' + pad(sub.getMinutes()),
            reviewerName: null, decidedAt: null, comment: '', photos: photoSet(randInt(2, 3)),
            gps: roll < 0.84 ? { distM: randInt(3, 32), ok: true } : roll < 0.93 ? { distM: randInt(140, 320), ok: false } : { distM: null, ok: false, missing: true },
            progress: items, quality, note: '', source: 'field'
          });
        }
      }
      spks.push({
        id: spkId, contractorId: ctr.id, blockId: blk.id, clusterId: blk.cl, block: blk.b,
        unitIds, issuedAt: blk.issued, valuePerUnit: blk.type === 'T2L' ? 685 : 410,
        termins: TERMINS.map(t => ({ ...t })), terminClaimed: 0, certificates: [], source: 'SPK API (simulasi)', syncedAt: '2026-12-03T02:00'
      });
    });

    /* Ditolak (dikembalikan) — contoh untuk inspector Bayu */
    ['BGV-C07', 'BGV-C12'].forEach((uid2, k) => {
      const u = units.find(x => x.id === uid2);
      const tpl = templates.find(t => t.id === u.templateId);
      const s = C.stages.find(st => tpl.stages.find(x => x.code === st.code).active && u.wbs[st.code].some(v => v < 100)) || C.stages[0];
      inspections.push({
        id: iid(), unitId: u.id, stage: s.code, pillar: 'pq', status: 'Rejected', inspectorId: 'u1', inspectorName: 'Bayu Pratama',
        submittedAt: stamp(addDays(TODAY, -1), 9 + k, 15), reviewerName: 'Sari Wulandari', decidedAt: stamp(addDays(TODAY, -1), 15, 40),
        comment: k === 0 ? 'Foto tidak menunjukkan item 2. Tolong ambil ulang dari sisi carport.' : 'Volume terpasang terlalu tinggi, bekisting belum dibongkar.',
        photos: photoSet(2), gps: { distM: 14, ok: true }, progress: [{ i: 0, from: u.wbs[s.code][0], to: Math.min(100, u.wbs[s.code][0] + 20) }], quality: [], note: '', source: 'field'
      });
    });

    /* ——— Permit: dokumen per blok × tahap. Gate: tahap hanya bisa diinspeksi bila permitnya valid. ——— */
    BLOCKS.forEach(blk => {
      const bu = units.filter(u => u.blockId === blk.id);
      const nextStages = {};
      bu.forEach(u => {
        const tpl = templates.find(t => t.id === u.templateId);
        const first = C.stages.find(s => tpl.stages.find(x => x.code === s.code).active && stagePct(s, u.wbs[s.code]) < 99.95);
        if (first && stagePct(first, u.wbs[first.code]) <= 0.05) nextStages[first.code] = true;
      });
      C.stages.forEach(s => {
        const rel = bu.filter(u => templates.find(t => t.id === u.templateId).stages.find(x => x.code === s.code).active);
        const pcts = rel.map(u => stagePct(s, u.wbs[s.code]));
        const maxP = Math.max.apply(null, pcts.concat([0]));
        const allDone = pcts.length && pcts.every(p => p >= 99.95);
        if (maxP <= 0.05 && !nextStages[s.code]) return;
        s.ptw.forEach(key => {
          const P = C.ptw[key];
          const validity = P ? P[4] : 0;
          const base = { scope: 'block', blockId: blk.id, clusterId: blk.cl, stage: s.code, key, version: 1, no: key + '/' + blk.id + '/' + s.code, fileName: key.toLowerCase() + '-' + blk.id.toLowerCase() + '-' + s.code + '.pdf', note: '', reminded: [] };
          const verified = (iss, exp, extra) => Object.assign({}, base, { id: pid(), status: 'Verified', issuedAt: iss, uploadedAt: stamp(iss, 9, 0), uploadedBy: pick(['Bayu Pratama', 'Rina Kartika']), uploaderId: pick(['u1', 'u10']), verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: stamp(iss, 13, 0), expiresAt: exp, noExpiry: !validity }, extra || {});
          const pending = (up) => { const upl = pick([users[0], users[9]]); return Object.assign({}, base, { id: pid(), status: 'Pending', issuedAt: up, uploadedAt: stamp(up, randInt(8, 16), 10), uploadedBy: upl.name, uploaderId: upl.id, verifiedBy: null, verifierId: null, verifiedAt: null, expiresAt: null, noExpiry: false }); };
          if (allDone) {
            const iss = addDays(TODAY, -randInt(30, 160));
            permits.push(verified(iss, validity ? addDays(iss, validity) : null));
            return;
          }
          const r = rnd();
          if (maxP <= 0.05) {
            /* tahap berikutnya: belum ada unit yang mulai → permit disiapkan semi-paralel */
            if (r < 0.25) return;
            if (r < 0.55) { permits.push(pending(addDays(TODAY, -randInt(0, 2)))); return; }
            const iss = addDays(TODAY, -randInt(0, 3));
            permits.push(verified(iss, validity ? addDays(iss, validity) : null));
            return;
          }
          /* tahap sedang berjalan: permit pernah valid (progres sudah tercatat) */
          if (r < 0.1 && validity) {
            const old = addDays(TODAY, -validity - randInt(1, 3));
            permits.push(verified(old, addDays(old, validity), { status: 'Superseded' }));
            base.version = 2;
            permits.push(pending(addDays(TODAY, -randInt(0, 1))));
            return;
          }
          let exp = null;
          if (validity) exp = addDays(TODAY, r < 0.18 ? -randInt(1, 3) : randInt(1, validity));
          const iss = validity ? addDays(exp, -validity) : addDays(TODAY, -randInt(5, 40));
          permits.push(verified(iss, exp, { reminded: exp && exp < addDays(TODAY, 7) ? [30, 14] : [] }));
        });
      });
      const slfVerified = ['BGV-A', 'BGV-B', 'JSM-A'].indexOf(blk.id) >= 0;
      if (slfVerified || blk.id === 'BGV-C') {
        permits.push({ id: pid(), scope: 'block', blockId: blk.id, clusterId: blk.cl, stage: null, key: 'SLF', version: 1, no: 'SLF-P/' + blk.id + '/2026', fileName: 'slf-parsial-' + blk.id.toLowerCase() + '.pdf', note: '',
          status: slfVerified ? 'Verified' : 'Pending', issuedAt: '2026-11-20', uploadedAt: '2026-11-20T10:00', uploadedBy: 'Bayu Pratama', uploaderId: 'u1',
          verifiedBy: slfVerified ? 'Lestari Handayani' : null, verifierId: slfVerified ? 'u5' : null, verifiedAt: slfVerified ? '2026-11-21T09:00' : null, expiresAt: null, noExpiry: true, reminded: [] });
      }
    });
    clusters.filter(c => c.status === 'active').forEach(cl => {
      [['PKKPR', 'PKKPR-2024-0187'], ['AMDAL', 'SKKL-2024-0042'], ['PBG', 'PBG-2025-' + (cl.id === 'BGV' ? '1128' : '1311')]].forEach(([key, no]) => {
        permits.push({ id: pid(), scope: 'cluster', blockId: null, clusterId: cl.id, stage: null, key, version: 1, no, fileName: key.toLowerCase() + '-' + cl.id.toLowerCase() + '.pdf', note: '',
          status: 'Verified', issuedAt: '2025-06-14', uploadedAt: '2025-06-14T09:00', uploadedBy: 'Putri Ramadhani', uploaderId: 'u9', verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: '2025-06-15T09:00', expiresAt: null, noExpiry: true, reminded: [] });
      });
    });

    /* ——— HSE: inspeksi paralel per kontraktor & area, checklist berbobot ——— */
    const codes = Object.keys(HSE_WEIGHTS);
    BLOCKS.forEach((blk, bi) => {
      const ctr = contractors.find(c => c.id === blk.ctr);
      const days = [];
      for (let d = 42; d >= 0; d -= 7) days.push({ d: d - (bi % 3), type: 'Terjadwal' });
      if (chance(0.8)) days.push({ d: randInt(1, 20), type: 'Mendadak' });
      if (chance(0.5)) days.push({ d: randInt(21, 40), type: 'Mendadak' });
      days.filter(x => x.d >= 0).sort((a, b) => b.d - a.d).forEach(x => {
        const day = addDays(TODAY, -x.d);
        const items = codes.map(code => {
          if (blk.mat < 0.15 && ['WAH', 'FBH', 'SCF', 'EDG', 'LIFT'].indexOf(code) >= 0) return { code, res: 'na' };
          const safe = rnd() < ctr.hseBase + (x.type === 'Mendadak' ? -0.05 : 0);
          return safe ? { code, res: 'safe' } : { code, res: 'finding', sev: rnd() < 0.15 ? 'Critical' : rnd() < 0.6 ? 'Major' : 'Minor', note: pick(['tidak terpasang', 'tidak lengkap', 'kondisi rusak', 'tidak sesuai prosedur']) };
        });
        const insp = items.filter(i => i.res !== 'na');
        const tw = insp.reduce((a, i) => a + HSE_WEIGHTS[i.code], 0);
        const sw = insp.filter(i => i.res === 'safe').reduce((a, i) => a + HSE_WEIGHTS[i.code], 0);
        const rec = { id: hid(), contractorId: ctr.id, blockId: blk.id, type: x.type, at: stamp(day, randInt(8, 15), randInt(0, 59)), inspectorId: 'u4', inspectorName: 'Dimas Saputra', items, score: tw ? Math.round(sw / tw * 100) : null, photos: photoSet(2), note: '', status: 'Recorded', findingIds: [] };
        hseInspections.push(rec);
        items.filter(i => i.res === 'finding').forEach(i => {
          const H = C.hse[i.code] || [i.code];
          const age = x.d;
          const status = age > 9 ? 'Closed' : age <= 1 ? 'Open' : chance(0.55) ? 'Assigned' : 'Rectified';
          const f = {
            id: fid(), unitId: null, blockId: blk.id, stage: null, kind: 'hse', severity: i.sev, title: H[0] + ' · ' + i.note, desc: '',
            status, attempt: 0, contractorId: ctr.id, dueDate: status === 'Open' ? null : addDays(day, i.sev === 'Critical' ? 1 : 3),
            createdBy: 'Dimas Saputra', createdAt: rec.at, ref: { type: 'hse', code: i.code }, photos: photoSet(1), rectPhotos: status === 'Rectified' || status === 'Closed' ? photoSet(1) : [], reinspectPhotos: status === 'Closed' ? photoSet(1) : [],
            closedAt: status === 'Closed' ? stamp(addDays(day, randInt(1, 4)), 15, 0) : null, hseInspectionId: rec.id,
            events: [{ at: rec.at, who: 'Dimas Saputra', from: null, to: 'Open', note: 'Dari inspeksi HSE ' + x.type.toLowerCase() + ' ' + rec.id }]
          };
          if (status !== 'Open') f.events.push({ at: stamp(day, 16, 0), who: 'Dimas Saputra', from: 'Open', to: 'Assigned', note: 'Ditugaskan ke ' + ctr.name });
          if (status === 'Rectified' || status === 'Closed') f.events.push({ at: stamp(addDays(day, 1), 10, 0), who: pick(['Bayu Pratama', 'Rina Kartika']), from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama kontraktor' });
          if (status === 'Closed') f.events.push({ at: f.closedAt, who: 'Dimas Saputra', from: 'Rectified', to: 'Closed', note: 'Re-inspeksi Pass' });
          findings.push(f);
          rec.findingIds.push(f.id);
        });
      });
    });

    /* Termin yang sudah diproses QS per SPK */
    spks.forEach((s, k) => {
      const us = units.filter(u => s.unitIds.indexOf(u.id) >= 0);
      const prog = us.reduce((a, u) => {
        const tpl = templates.find(t => t.id === u.templateId);
        let x = 0, y = 0;
        C.stages.forEach(st => { const ts = tpl.stages.find(z => z.code === st.code); if (!ts.active) return; x += ts.bobot * stagePct(st, u.wbs[st.code]); y += ts.bobot; });
        return a + x / y;
      }, 0) / us.length;
      const reached = TERMINS.filter(t => prog >= t.pct).length;
      s.terminClaimed = Math.max(0, reached - (k % 2 === 0 ? 1 : 0));
      for (let i = 0; i < s.terminClaimed; i++) s.certificates.push({ no: i + 1, at: addDays(TODAY, -(s.terminClaimed - i) * 30), by: 'Maya Anggraini' });
    });

    notifs.push(
      { id: 'N-0001', at: stamp(TODAY, 6, 0), title: 'Ringkasan harian SIS', body: 'Job 06.00 WIB: pengingat permit dan temuan jatuh tempo sudah dikirim.', aud: ['supervisor', 'permit', 'hse', 'management'], link: { route: 'permits' }, channel: 'push' },
      { id: 'N-0002', at: stamp(TODAY, 7, 40), title: 'Sinkronisasi SPK & master unit selesai', body: units.length + ' unit, ' + spks.length + ' SPK diterima. 0 baris ditolak.', aud: ['admin', 'management'], link: { route: 'admin-sync' }, channel: 'in-app' }
    );
    audit.push(
      { id: 'A-0001', at: '2026-10-02T09:12', who: 'Putri Ramadhani', action: 'template_publish', entity: 'TPL-T2L-1', detail: 'Template Rumah 2 lantai v1 dipublikasikan (Σ bobot 100%)' },
      { id: 'A-0002', at: '2026-10-02T09:20', who: 'Putri Ramadhani', action: 'template_publish', entity: 'TPL-T1L-1', detail: 'Template Rumah 1 lantai v1 dipublikasikan (Σ bobot 100%)' },
      { id: 'A-0003', at: stamp(TODAY, 2, 0), who: 'Sistem', action: 'sync_run', entity: 'SPK+master', detail: units.length + ' unit · ' + spks.length + ' SPK diterima · 0 ditolak' }
    );

    return {
      schema: 5,
      meta: { project: 'Asthara Skyfront City', city: 'Tangerang, Indonesia', lastSync: stamp(TODAY, 2, 0), lastSyncResult: { accepted: units.length, rejected: 0, spk: spks.length }, lastJob: stamp(TODAY, 6, 0) },
      today: TODAY,
      params: {
        hseThreshold: 75, hseFormula: 'A', hsePenalty: { Critical: 30, Major: 15, Minor: 5 }, hseWindowDays: 30, hseWeights: Object.assign({}, HSE_WEIGHTS),
        defectProgress: 'hold', holdSeverities: ['Critical', 'Major'],
        billing: { maxCritical: 0, maxMajor: 6, needHse: true },
        reminderDays: [30, 14, 7], undoSeconds: 10, gpsRadiusM: 50, siteRadiusM: 500, site: null, reviewSlaHours: 24,
        dueDays: { Critical: 2, Major: 5, Minor: 7 }, escalateAttempts: 3, notifChannel: 'undecided',
        photoMaxPx: 1600, photoQuality: 0.85
      },
      hseGroups: HSE_GROUPS,
      houseTypes, templates, clusters, contractors, users, inspectorsPool: POOL, units, spks, findings, inspections, permits, hseInspections,
      notifs, audit, read: {}, rejectedRows: [],
      seq: { f: fSeq, i: iSeq, p: pSeq, h: hSeq, n: 3, a: 4, s: 1 }
    };
  }

  g.SIS_buildSeed = buildSeed;
  g.SIS_PHOTOS = PHOTOS;
})(typeof window !== 'undefined' ? window : globalThis);
