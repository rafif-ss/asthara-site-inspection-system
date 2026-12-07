/* Asthara SIS · seed data (deterministic)
   Skala blueprint: 2 cluster aktif (~400 unit), 8 SPK, template per tipe rumah,
   21 tahapan dari workbook Materi SIS (stage-catalog.js).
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

  function buildSeed() {
    const C = g.SIS_STAGE_CATALOG;
    const rnd = mulberry32(20261203);
    const pick = (a) => a[Math.floor(rnd() * a.length)];
    const chance = (p) => rnd() < p;
    const randInt = (a, b) => a + Math.floor(rnd() * (b - a + 1));
    const photoSet = (n) => { const s = randInt(0, 11); return Array.from({ length: n }, (_, i) => PHOTOS[(s + i * 5) % 12]); };

    /* ——— Tipe rumah & template berversi ——— */
    const houseTypes = [
      { id: 'T2L', name: 'Rumah 2 lantai · tipe 90/120', floors: 2 },
      { id: 'T1L', name: 'Rumah 1 lantai · tipe 45/90', floors: 1 }
    ];
    const allCodes = C.stages.map(s => s.code);
    const t2lStages = C.stages.map(s => ({ code: s.code, active: true, bobot: s.bobot }));
    const t1lActive = allCodes.filter(c => c !== '05' && c !== '17');
    const t1lBase = C.stages.filter(s => t1lActive.indexOf(s.code) >= 0);
    const t1lSum = t1lBase.reduce((a, s) => a + s.bobot, 0);
    let t1lStages = C.stages.map(s => ({
      code: s.code,
      active: t1lActive.indexOf(s.code) >= 0,
      bobot: t1lActive.indexOf(s.code) >= 0 ? Math.round(s.bobot * 100 / t1lSum * 10) / 10 : 0
    }));
    const t1lTot = t1lStages.reduce((a, s) => a + s.bobot, 0);
    t1lStages.find(s => s.code === '04').bobot = Math.round((t1lStages.find(s => s.code === '04').bobot + (100 - t1lTot)) * 10) / 10;

    const templates = [
      { id: 'TPL-T2L-1', houseTypeId: 'T2L', version: 1, status: 'Published', createdBy: 'Putri Ramadhani', publishedBy: 'Putri Ramadhani', publishedAt: '2026-10-02T09:12', note: 'Template awal dari Materi SIS', stages: t2lStages },
      { id: 'TPL-T1L-1', houseTypeId: 'T1L', version: 1, status: 'Published', createdBy: 'Putri Ramadhani', publishedBy: 'Putri Ramadhani', publishedAt: '2026-10-02T09:20', note: 'Tanpa Struktur Lantai 2 dan Railing & Tangga', stages: t1lStages },
      { id: 'TPL-T2L-2', houseTypeId: 'T2L', version: 2, status: 'Draft', createdBy: 'Putri Ramadhani', publishedBy: null, publishedAt: null, note: 'Usulan: bobot Pondasi naik jadi 11%',
        stages: t2lStages.map(s => ({ ...s, bobot: s.code === '03' ? 11 : s.bobot })) }
    ];

    /* ——— Lokasi, kontraktor, SPK ——— */
    const clusters = [
      { id: 'BGV', name: 'Bougenville', status: 'active', blocks: ['A', 'B', 'C', 'D'] },
      { id: 'JSM', name: 'Jasmine', status: 'active', blocks: ['A', 'B', 'C', 'D'] },
      { id: 'CPK', name: 'Cempaka', status: 'planned', blocks: [] }
    ];
    const contractors = [
      { id: 'CTR-01', name: 'PT Arunika Bangun Persada', pic: 'Wahyu Nugroho' },
      { id: 'CTR-02', name: 'PT Sagara Karya Konstruksi', pic: 'Dedi Kurniawan' },
      { id: 'CTR-03', name: 'PT Bumi Mandiri Utama', pic: 'Yusuf Hidayat' },
      { id: 'CTR-04', name: 'PT Cahaya Struktur Indo', pic: 'Lina Marlina' }
    ];
    const BLOCKS = [
      { id: 'BGV-A', cl: 'BGV', b: 'A', n: 50, ctr: 'CTR-01', mat: 0.86, type: 'T2L', issued: '2026-03-02' },
      { id: 'BGV-B', cl: 'BGV', b: 'B', n: 50, ctr: 'CTR-02', mat: 0.74, type: 'T2L', issued: '2026-04-06' },
      { id: 'BGV-C', cl: 'BGV', b: 'C', n: 50, ctr: 'CTR-01', mat: 0.52, type: 'T2L', issued: '2026-05-18' },
      { id: 'BGV-D', cl: 'BGV', b: 'D', n: 50, ctr: 'CTR-03', mat: 0.30, type: 'T2L', issued: '2026-07-01' },
      { id: 'JSM-A', cl: 'JSM', b: 'A', n: 48, ctr: 'CTR-04', mat: 0.68, type: 'T2L', issued: '2026-04-20' },
      { id: 'JSM-B', cl: 'JSM', b: 'B', n: 48, ctr: 'CTR-02', mat: 0.48, type: 'T2L', issued: '2026-06-08' },
      { id: 'JSM-C', cl: 'JSM', b: 'C', n: 48, ctr: 'CTR-03', mat: 0.26, type: 'T1L', issued: '2026-08-03' },
      { id: 'JSM-D', cl: 'JSM', b: 'D', n: 48, ctr: 'CTR-04', mat: 0.08, type: 'T1L', issued: '2026-09-14' }
    ];
    const TERMINS = [{ no: 1, pct: 25 }, { no: 2, pct: 50 }, { no: 3, pct: 75 }, { no: 4, pct: 100 }];

    const users = [
      { id: 'u1', name: 'Bayu Pratama', title: 'Inspector · tim Project', persona: 'inspector', company: 'Asthara', blocks: ['BGV-A', 'BGV-B', 'BGV-C', 'BGV-D', 'JSM-A', 'JSM-B'] },
      { id: 'u2', name: 'Sari Wulandari', title: 'QC Supervisor · Bougenville', persona: 'supervisor', company: 'Asthara', blocks: ['BGV-A', 'BGV-B', 'BGV-C', 'BGV-D'] },
      { id: 'u3', name: 'Agus Setiawan', title: 'QC Supervisor · Jasmine', persona: 'supervisor', company: 'Asthara', blocks: ['JSM-A', 'JSM-B', 'JSM-C', 'JSM-D'] },
      { id: 'u4', name: 'Dimas Saputra', title: 'HSE Officer', persona: 'hse', company: 'Asthara', blocks: ['*'] },
      { id: 'u5', name: 'Lestari Handayani', title: 'Permit Verifier', persona: 'permit', company: 'Asthara', blocks: ['*'] },
      { id: 'u6', name: 'Hendra Gunawan', title: 'Project Director · Management', persona: 'management', company: 'Asthara', blocks: ['*'] },
      { id: 'u7', name: 'Maya Anggraini', title: 'Quantity Surveyor · QS/Finance', persona: 'finance', company: 'Asthara', blocks: ['*'] },
      { id: 'u8', name: 'Wahyu Nugroho', title: 'Site Manager · Kontraktor', persona: 'contractor', company: 'PT Arunika Bangun Persada', contractorId: 'CTR-01', blocks: [] },
      { id: 'u9', name: 'Putri Ramadhani', title: 'Admin tim Project', persona: 'admin', company: 'Asthara', blocks: ['*'] },
      { id: 'u10', name: 'Rina Kartika', title: 'Inspector · tim Project', persona: 'inspector', company: 'Asthara', blocks: ['JSM-A', 'JSM-B', 'JSM-C', 'JSM-D', 'BGV-D'] }
    ];
    const inspectorFor = (blockId) => (['JSM-C', 'JSM-D'].indexOf(blockId) >= 0 || (blockId === 'BGV-D' && chance(0.4))) ? users[9] : users[0];
    const supervisorFor = (blockId) => blockId.indexOf('BGV') === 0 ? users[1] : users[2];

    const tplFor = (type) => templates.find(t => t.houseTypeId === type && t.status === 'Published');

    const units = [];
    const spks = [];
    const findings = [];
    const inspections = [];
    const permits = [];
    const notifs = [];
    const audit = [];
    let fSeq = 1, iSeq = 1, pSeq = 1;
    const fid = () => 'F-2026-' + pad(fSeq++, 4);
    const iid = () => 'INS-' + pad(iSeq++, 5);
    const pid = () => 'PMT-' + pad(pSeq++, 4);

    const BASE_LAT = -6.2915, BASE_LNG = 106.6390;

    BLOCKS.forEach((blk, bi) => {
      const ctr = contractors.find(c => c.id === blk.ctr);
      const spkId = 'SPK-2026-' + pad(14 + bi * 3, 3);
      const unitIds = [];
      for (let n = 1; n <= blk.n; n++) {
        const id = blk.cl + '-' + blk.b + pad(n);
        const type = blk.type === 'T2L' && n > blk.n - 6 && blk.cl === 'JSM' ? 'T1L' : blk.type;
        const tpl = tplFor(type);
        let t = blk.mat + (rnd() - 0.5) * 0.5;
        if (blk.id === 'JSM-D' && n > 30) t = 0;
        t = Math.max(0, Math.min(1, t));
        if (t < 0.03) t = 0;
        if (t > 0.97) t = 1;

        const wbs = {}, qa = {}, hse = {};
        let acc = 0;
        C.stages.forEach(s => {
          const ts = tpl.stages.find(x => x.code === s.code);
          if (!ts.active) { wbs[s.code] = s.wbs.map(() => 0); qa[s.code] = '-'.repeat(s.qa.length); hse[s.code] = '-'.repeat(s.hse.length); return; }
          const from = acc / 100, to = (acc + ts.bobot) / 100;
          acc += ts.bobot;
          let pct;
          if (t >= to) pct = 100;
          else if (t <= from) pct = 0;
          else pct = Math.round(((t - from) / (to - from)) * 100 / 5) * 5;
          if (pct >= 100) {
            wbs[s.code] = s.wbs.map(() => 100);
            qa[s.code] = 'P'.repeat(s.qa.length);
            hse[s.code] = 'S'.repeat(s.hse.length);
          } else if (pct > 0) {
            wbs[s.code] = s.wbs.map((w, i) => Math.max(0, Math.min(100, Math.round((pct + (i % 3 - 1) * 10) / 5) * 5)));
            const k = Math.floor(s.qa.length * pct / 100);
            qa[s.code] = 'P'.repeat(k) + '-'.repeat(s.qa.length - k);
            hse[s.code] = 'S'.repeat(s.hse.length);
          } else {
            wbs[s.code] = s.wbs.map(() => 0);
            qa[s.code] = '-'.repeat(s.qa.length);
            hse[s.code] = '-'.repeat(s.hse.length);
          }
        });

        const u = {
          id, clusterId: blk.cl, block: blk.b, blockId: blk.id, no: pad(n),
          houseTypeId: type, templateId: tpl.id, spkId, contractorId: ctr.id,
          sold: chance(0.58),
          gps: { lat: +(BASE_LAT + bi * 0.0011 + Math.floor((n - 1) / 10) * 0.00018).toFixed(6), lng: +(BASE_LNG + ((n - 1) % 10) * 0.00016 + (blk.cl === 'JSM' ? 0.004 : 0)).toFixed(6) },
          wbs, qa, hse, terminClaimed: 0, source: chance(0.7) ? 'master+click' : 'master', syncedAt: '2026-12-03T02:00'
        };
        units.push(u);
        unitIds.push(id);

        /* stage aktif (parsial) */
        const activeStages = C.stages.filter(s => tpl.stages.find(x => x.code === s.code).active);
        const partial = activeStages.find(s => { const p = wbs[s.code]; return p.some(v => v > 0) && p.some(v => v < 100); });
        const lastDone = activeStages.slice().reverse().find(s => wbs[s.code].every(v => v === 100));

        const mkFinding = (kind, stage, ref, severity, status, title) => {
          const created = addDays(TODAY, -randInt(1, 12));
          const f = {
            id: fid(), unitId: id, stage: stage.code, kind, severity, title, desc: '',
            status, attempt: 0, contractorId: ctr.id, dueDate: null,
            createdBy: kind === 'hse' ? 'Dimas Saputra' : inspectorFor(blk.id).name, createdAt: stamp(created, randInt(8, 15), randInt(0, 59)),
            ref, photos: photoSet(1), rectPhotos: [], reinspectPhotos: [], closedAt: null,
            events: [{ at: stamp(created, 9, 10), who: kind === 'hse' ? 'Dimas Saputra' : supervisorFor(blk.id).name, from: null, to: 'Open', note: 'Dibuat dari inspeksi yang di-approve' }]
          };
          if (status !== 'Open') {
            const sla = severity === 'Critical' ? 2 : severity === 'Major' ? 5 : 7;
            f.dueDate = addDays(created, sla);
            f.events.push({ at: stamp(addDays(created, 0), 10, 30), who: kind === 'hse' ? 'Dimas Saputra' : supervisorFor(blk.id).name, from: 'Open', to: 'Assigned', note: 'Ditugaskan ke ' + ctr.name + ' · due ' + f.dueDate });
          }
          if (status === 'Rectified') {
            f.rectPhotos = photoSet(1);
            f.events.push({ at: stamp(addDays(created, Math.min(randInt(1, 4), 11)), 14, 5), who: inspectorFor(blk.id).name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama ' + ctr.name });
          }
          if (chance(0.15) && status !== 'Open') f.attempt = 1;
          findings.push(f);
          return f;
        };

        const QDEF = ['tidak sesuai toleransi', 'retak rambut terlihat', 'permukaan keropos', 'pemasangan belum rapi', 'dimensi kurang', 'kemiringan tidak sesuai'];
        if (partial && chance(0.2)) {
          const s = partial;
          let idx = qa[s.code].indexOf('-');
          if (idx < 0) idx = 0;
          qa[s.code] = qa[s.code].slice(0, idx) + 'X' + qa[s.code].slice(idx + 1);
          const sev = rnd() < 0.2 ? 'Critical' : rnd() < 0.55 ? 'Major' : 'Minor';
          const st = rnd() < 0.28 ? 'Open' : rnd() < 0.62 ? 'Assigned' : 'Rectified';
          mkFinding('quality', s, { type: 'qa', idx }, sev, st, s.qa[idx].name + ' · ' + pick(QDEF));
        }
        if (partial && chance(0.08)) {
          const s = partial;
          const idx = randInt(0, s.hse.length - 1);
          hse[s.code] = hse[s.code].slice(0, idx) + 'F' + hse[s.code].slice(idx + 1);
          const H = C.hse[s.hse[idx]] || [s.hse[idx]];
          const sev = rnd() < 0.3 ? 'Critical' : rnd() < 0.6 ? 'Major' : 'Minor';
          const st = rnd() < 0.3 ? 'Open' : rnd() < 0.7 ? 'Assigned' : 'Rectified';
          mkFinding('hse', s, { type: 'hse', idx }, sev, st, H[0] + ' · tidak terpenuhi di lapangan');
        }
        if (!partial && lastDone && t === 1 && chance(0.14)) {
          const s = C.byCode['21'];
          const idx = 1;
          qa[s.code] = qa[s.code].slice(0, idx) + 'X' + qa[s.code].slice(idx + 1);
          mkFinding('quality', s, { type: 'qa', idx }, 'Minor', chance(0.5) ? 'Assigned' : 'Rectified', s.qa[idx].name + ' · masih ada defect kecil');
        }
        /* Riwayat temuan yang sudah ditutup (untuk tren & riwayat) */
        if (lastDone && chance(0.4)) {
          const s = pick(activeStages.filter(x => wbs[x.code].every(v => v === 100)));
          const created = addDays(TODAY, -randInt(6, 56));
          const closed = addDays(created, randInt(2, 9));
          const qi = randInt(0, s.qa.length - 1);
          findings.push({
            id: fid(), unitId: id, stage: s.code, kind: chance(0.8) ? 'quality' : 'hse', severity: pick(['Major', 'Minor', 'Minor', 'Critical']),
            title: s.qa[qi].name + ' · ' + pick(QDEF), desc: '', status: 'Closed', attempt: chance(0.2) ? 1 : 0, contractorId: ctr.id,
            dueDate: addDays(created, 5), createdBy: inspectorFor(blk.id).name, createdAt: stamp(created, 9, 30),
            ref: { type: 'qa', idx: qi }, photos: photoSet(1), rectPhotos: photoSet(1), reinspectPhotos: photoSet(1), closedAt: stamp(closed, 15, 0),
            events: [
              { at: stamp(created, 9, 30), who: supervisorFor(blk.id).name, from: null, to: 'Open', note: 'Dibuat dari inspeksi yang di-approve' },
              { at: stamp(created, 11, 0), who: supervisorFor(blk.id).name, from: 'Open', to: 'Assigned', note: 'Ditugaskan ke ' + ctr.name },
              { at: stamp(addDays(closed, -1), 13, 0), who: inspectorFor(blk.id).name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama kontraktor' },
              { at: stamp(closed, 15, 0), who: supervisorFor(blk.id).name, from: 'Rectified', to: 'Closed', note: 'Re-inspeksi Pass' }
            ]
          });
        }

        /* Inspeksi: riwayat approved + antrean review */
        const histStage = partial || lastDone;
        if (histStage) {
          const day = addDays(TODAY, -randInt(2, 14));
          inspections.push({
            id: iid(), unitId: id, stage: histStage.code, pillar: 'pq', status: 'Approved',
            inspectorId: inspectorFor(blk.id).id, inspectorName: inspectorFor(blk.id).name,
            submittedAt: stamp(day, randInt(8, 11), randInt(0, 59)), reviewerName: supervisorFor(blk.id).name, decidedAt: stamp(day, randInt(13, 17), randInt(0, 59)),
            comment: '', photos: photoSet(2), gps: { distM: randInt(4, 28), ok: true },
            progress: [], quality: [], hseItems: [], note: 'Inspeksi rutin tahap ' + histStage.name, source: 'field'
          });
        }
        if (partial && chance(0.11)) {
          const s = partial;
          const items = [];
          wbs[s.code].forEach((v, i) => { if (v < 100 && items.length < 3 && chance(0.7)) items.push({ i, from: v, to: Math.min(100, v + randInt(2, 6) * 5) }); });
          if (!items.length) { const i = wbs[s.code].findIndex(v => v < 100); if (i >= 0) items.push({ i, from: wbs[s.code][i], to: Math.min(100, wbs[s.code][i] + 15) }); }
          const quality = [];
          const pend = qa[s.code].indexOf('-');
          if (pend >= 0) {
            const defect = chance(0.22);
            quality.push(defect ? { i: pend, res: 'defect', sev: pick(['Major', 'Minor', 'Critical']), note: pick(QDEF) } : { i: pend, res: 'pass' });
          }
          const ins = inspectorFor(blk.id);
          const ageH = randInt(1, 40);
          const roll = rnd();
          const sub = new Date(TODAY + 'T16:00:00'); sub.setHours(sub.getHours() - ageH);
          inspections.push({
            id: iid(), unitId: id, stage: s.code, pillar: 'pq', status: 'Submitted',
            inspectorId: ins.id, inspectorName: ins.name,
            submittedAt: sub.getFullYear() + '-' + pad(sub.getMonth() + 1) + '-' + pad(sub.getDate()) + 'T' + pad(sub.getHours()) + ':' + pad(sub.getMinutes()),
            reviewerName: null, decidedAt: null, comment: '',
            photos: photoSet(randInt(2, 3)),
            gps: roll < 0.84 ? { distM: randInt(3, 32), ok: true } : roll < 0.93 ? { distM: randInt(140, 320), ok: false } : { distM: null, ok: false, missing: true },
            progress: items, quality, hseItems: [], note: '', source: 'field'
          });
        }
        /* Termin yang sudah diproses QS */
        const prog = (() => {
          let a = 0, b = 0;
          C.stages.forEach(s => {
            const ts = tpl.stages.find(x => x.code === s.code);
            if (!ts.active) return;
            const p = wbs[s.code];
            let x = 0, y = 0; s.wbs.forEach((w, i) => { x += w.share * p[i]; y += w.share; });
            a += ts.bobot * (x / y); b += ts.bobot;
          });
          return a / b;
        })();
        const reached = TERMINS.filter(tm => prog >= tm.pct - 1e-9).length;
        u.terminClaimed = Math.max(0, reached - (chance(0.45) ? 1 : 0));
        if (u.terminClaimed === 4 && chance(0.5)) u.terminClaimed = 3;
      }

      spks.push({
        id: spkId, contractorId: ctr.id, blockId: blk.id, clusterId: blk.cl, block: blk.b,
        unitIds, issuedAt: blk.issued, valuePerUnit: blk.type === 'T2L' ? 685 : 410,
        termins: TERMINS.map(t => ({ ...t })), source: 'SPK API (simulasi)', syncedAt: '2026-12-03T02:00'
      });
    });

    /* Ditolak (dikembalikan) — supaya inspector punya contoh */
    ['BGV-B07', 'BGV-C12'].forEach((uid2, k) => {
      const u = units.find(x => x.id === uid2);
      if (!u) return;
      const tpl = templates.find(t => t.id === u.templateId);
      const s = C.stages.find(st => tpl.stages.find(x => x.code === st.code).active && u.wbs[st.code].some(v => v < 100)) || C.stages[0];
      inspections.push({
        id: iid(), unitId: u.id, stage: s.code, pillar: 'pq', status: 'Rejected',
        inspectorId: 'u1', inspectorName: 'Bayu Pratama',
        submittedAt: stamp(addDays(TODAY, -1), 9 + k, 15), reviewerName: 'Sari Wulandari', decidedAt: stamp(addDays(TODAY, -1), 15, 40),
        comment: k === 0 ? 'Foto tidak menunjukkan item 2. Tolong ambil ulang dari sisi carport.' : 'Progress 80% terlalu tinggi, bekisting belum dibongkar.',
        photos: photoSet(2), gps: { distM: 14, ok: true },
        progress: [{ i: 0, from: u.wbs[s.code][0], to: Math.min(100, u.wbs[s.code][0] + 20) }], quality: [], hseItems: [], note: '', source: 'field'
      });
    });

    /* ——— Permit vault: dokumen per blok × tahapan (PTW) + perizinan warisan ——— */
    BLOCKS.forEach(blk => {
      const bu = units.filter(u => u.blockId === blk.id);
      C.stages.forEach(s => {
        const pcts = bu.map(u => {
          const p = u.wbs[s.code]; let x = 0, y = 0; s.wbs.forEach((w, i) => { x += w.share * p[i]; y += w.share; }); return x / y;
        });
        const maxP = Math.max.apply(null, pcts);
        if (maxP <= 0) return;
        const anyDone = pcts.some(p => p >= 99.95);
        const anyProg = pcts.some(p => p > 0.05 && p < 99.95);
        const relevantDone = bu.every((u, i) => { const tp = templates.find(t => t.id === u.templateId).stages.find(x => x.code === s.code); return !tp.active || pcts[i] >= 99.95; });
        s.ptw.forEach(key => {
          const P = C.ptw[key];
          const validity = P ? P[4] : 0;
          const base = { id: '', scope: 'block', blockId: blk.id, clusterId: blk.cl, stage: s.code, key, version: 1, no: key + '/' + blk.id + '/' + s.code, uploadedBy: pick(['Bayu Pratama', 'Rina Kartika', 'Lestari Handayani']), uploaderId: 'u1', fileName: key.toLowerCase() + '-' + blk.id.toLowerCase() + '-' + s.code + '.pdf', note: '', reminded: [] };
          if (relevantDone) {
            const iss = addDays(TODAY, -randInt(30, 160));
            permits.push({ ...base, id: pid(), status: 'Verified', issuedAt: iss, uploadedAt: stamp(iss, 9, 0), verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: stamp(addDays(iss, 1), 10, 0), expiresAt: validity ? addDays(iss, validity) : null, noExpiry: !validity });
            return;
          }
          const r = rnd();
          if (r < 0.03 && !anyDone) return; /* missing → Pending di matrix */
          if (r < 0.11 && anyDone) {
            const iss0 = addDays(TODAY, -randInt(20, 60));
            permits.push({ ...base, id: pid(), status: 'Superseded', issuedAt: iss0, uploadedAt: stamp(iss0, 9, 0), verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: stamp(iss0, 11, 0), expiresAt: validity ? addDays(iss0, validity) : null, noExpiry: !validity });
            base.version = 2;
          }
          if (r < 0.11) {
            const up = addDays(TODAY, -randInt(0, 3));
            const uploader = pick([users[0], users[9]]);
            permits.push({ ...base, id: pid(), status: 'Pending', issuedAt: up, uploadedAt: stamp(up, randInt(8, 16), 10), uploadedBy: uploader.name, uploaderId: uploader.id, verifiedBy: null, verifierId: null, verifiedAt: null, expiresAt: null, noExpiry: false });
            return;
          }
          let exp = null;
          if (validity) {
            const left = r < 0.26 && anyProg ? -randInt(1, 3) : randInt(1, validity);
            exp = addDays(TODAY, left);
          }
          const iss = validity ? addDays(exp, -validity) : addDays(TODAY, -randInt(5, 40));
          if (validity && chance(0.35)) {
            permits.push({ ...base, id: pid(), status: 'Superseded', issuedAt: addDays(iss, -validity), uploadedAt: stamp(addDays(iss, -validity), 9, 0), verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: stamp(addDays(iss, -validity), 11, 0), expiresAt: iss, noExpiry: false });
            base.version = 2;
          }
          permits.push({ ...base, id: pid(), status: 'Verified', issuedAt: iss, uploadedAt: stamp(iss, 9, 0), verifiedBy: 'Lestari Handayani', verifierId: 'u5', verifiedAt: stamp(iss, 13, 0), expiresAt: exp, noExpiry: !validity, reminded: exp && exp < addDays(TODAY, 7) ? [30, 14] : [] });
        });
      });
      /* SLF Parsial per blok (syarat ST1) */
      const slfVerified = ['BGV-A', 'BGV-B', 'JSM-A'].indexOf(blk.id) >= 0;
      const slfPending = blk.id === 'BGV-C';
      if (slfVerified || slfPending) {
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

    notifs.push(
      { id: 'N-0001', at: stamp(TODAY, 6, 0), title: 'Ringkasan harian SIS', body: 'Job 06.00 WIB: pengingat permit dan temuan jatuh tempo sudah dikirim.', aud: ['supervisor', 'permit', 'hse', 'management'], link: { route: 'permits' }, channel: 'email' },
      { id: 'N-0002', at: stamp(TODAY, 7, 40), title: 'Sinkronisasi SPK & master unit selesai', body: '392 unit, 8 SPK diterima. 0 baris ditolak.', aud: ['admin', 'management'], link: { route: 'admin-sync' }, channel: 'in-app' }
    );
    audit.push(
      { id: 'A-0001', at: '2026-10-02T09:12', who: 'Putri Ramadhani', action: 'template_publish', entity: 'TPL-T2L-1', detail: 'Template Rumah 2 lantai v1 dipublikasikan (Σ bobot 100%)' },
      { id: 'A-0002', at: '2026-10-02T09:20', who: 'Putri Ramadhani', action: 'template_publish', entity: 'TPL-T1L-1', detail: 'Template Rumah 1 lantai v1 dipublikasikan (Σ bobot 100%)' },
      { id: 'A-0003', at: stamp(TODAY, 2, 0), who: 'Sistem', action: 'sync_run', entity: 'SPK+master', detail: '392 unit · 8 SPK diterima · 0 ditolak' }
    );

    return {
      schema: 4,
      meta: {
        project: 'Asthara Skyfront City', city: 'Tangerang, Indonesia',
        lastSync: stamp(TODAY, 2, 0), lastSyncResult: { accepted: 392, rejected: 0, spk: 8 },
        lastJob: stamp(TODAY, 6, 0)
      },
      today: TODAY,
      clock: '09:00',
      params: {
        hseThreshold: 75, hseFormula: 'A', hsePenalty: { Critical: 30, Major: 15, Minor: 5 },
        reminderDays: [30, 14, 7], undoSeconds: 10, gpsRadiusM: 50, reviewSlaHours: 24,
        dueDays: { Critical: 2, Major: 5, Minor: 7 }, escalateAttempts: 3
      },
      houseTypes, templates, clusters, contractors, users, units, spks, findings, inspections, permits,
      notifs, audit, read: {}, rejectedRows: [],
      seq: { f: fSeq, i: iSeq, p: pSeq, n: 3, a: 4, s: 1 }
    };
  }

  g.SIS_buildSeed = buildSeed;
  g.SIS_PHOTOS = PHOTOS;
})(typeof window !== 'undefined' ? window : globalThis);
