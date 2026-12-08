/* Asthara SIS · core: store, aturan bisnis, aksi, job terjadwal.
   Aturan setelah meeting Asthara (4 Des 2026):
   - Gate permit: inspeksi & pencatatan progres sebuah tahap hanya bisa bila permit tahap itu valid.
   - HSE paralel, skor checklist berbobot per KONTRAKTOR (bukan per unit).
   - Termin/penagihan per SPK: progres SPK (diakui) + batas defect + skor HSE kontraktor.
   - Progres diakui vs fisik: aturan defect menahan pengakuan progres bisa diatur (masih contoh).
   Semua angka resmi diturunkan dari data yang sudah di-approve. */
(function (g) {
  'use strict';
  const SIS = g.SIS = g.SIS || {};
  const C = () => g.SIS_STAGE_CATALOG;
  const DB_KEY = 'sis_asthara_db_v5';

  /* ——————————————————— util tanggal ——————————————————— */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function addDays(iso, n) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
  function fmtDate(iso) { if (!iso) return '—'; const p = iso.slice(0, 10).split('-'); return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0]; }
  function fmtDateShort(iso) { if (!iso) return '—'; const p = iso.slice(0, 10).split('-'); return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1]; }
  function fmtDT(st) { if (!st) return '—'; return fmtDateShort(st) + (st.length > 10 ? ', ' + st.slice(11, 16) : ''); }
  function clockNow() { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function nowStamp() { return db.today + 'T' + clockNow(); }
  function stampMs(st) { return new Date(st.length > 10 ? st + ':00' : st + 'T00:00:00').getTime(); }
  function ageHours(st) { return st ? Math.max(0, (stampMs(nowStamp()) - stampMs(st)) / 3600000) : 0; }
  function fmtAge(st) { const h = ageHours(st); if (h < 1) return 'baru saja'; if (h < 24) return Math.floor(h) + ' jam lalu'; return Math.floor(h / 24) + ' hari lalu'; }
  function fmtPct(x) { if (x == null || !isFinite(x)) return '—'; const r = Math.round(x); if (r === 100 && x < 99.95) return '99%'; return r + '%'; }

  /* ——————————————————— store ——————————————————— */
  let db = null, version = 0, cache = null, userId = null, saveTimer = null;
  const subs = new Set();
  function load() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) { stored = null; }
    db = stored && stored.schema === 5 ? stored : g.SIS_buildSeed();
    /* migrasi ringan: tambahkan akun demo baru (mis. Super Admin) ke data lama tanpa reset */
    if (stored && db === stored && !db.users.some(u => u.persona === 'superadmin')) {
      const su = g.SIS_buildSeed().users.find(u => u.persona === 'superadmin');
      if (su) db.users.push(su);
    }
    /* parameter titik proyek (GPS asli) untuk data lama */
    if (db.params && db.params.siteRadiusM == null) db.params.siteRadiusM = 500;
    if (db.params && !('site' in db.params)) db.params.site = null;
    version++; cache = null;
  }
  function persistNow() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
    catch (e) {
      /* Kuota penuh. Foto kamera kini di IndexedDB (sis-photos.js), jadi ini hanya terjadi bila IndexedDB tidak tersedia
         dan foto masih data-URL. Upaya terakhir: ganti foto data-URL dengan placeholder, dan beri tahu pengguna. */
      try { g.dispatchEvent(new Event('sis:storage-full')); } catch (e3) { /* abaikan */ }
      try {
        const swap = (arr) => (arr || []).map(p => (p.indexOf('data:') === 0 ? g.SIS_PHOTOS[0] : p));
        db.inspections.forEach(i => { i.photos = swap(i.photos); });
        db.hseInspections.forEach(i => { i.photos = swap(i.photos); });
        db.findings.forEach(f => { f.photos = swap(f.photos); f.rectPhotos = swap(f.rectPhotos); f.reinspectPhotos = swap(f.reinspectPhotos); });
        localStorage.setItem(DB_KEY, JSON.stringify(db));
      } catch (e2) { /* biarkan in-memory */ }
    }
  }
  function commit() {
    version++; cache = null;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 250);
    subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
  function resetDemo() {
    try { localStorage.removeItem(DB_KEY); } catch (e) { /* ignore */ }
    if (SIS.photos) SIS.photos.clear();
    db = g.SIS_buildSeed();
    commit();
  }

  /* ——————————————————— akses (ABAC preview) ——————————————————— */
  const PERM_LABEL = {
    'sis.unit.read': 'Lihat unit & matrix',
    'sis.inspection.pq': 'Inspeksi progres (kuantitas) & quality',
    'sis.inspection.hse': 'Inspeksi HSE kontraktor',
    'sis.inspection.undo': 'Batalkan kiriman sendiri',
    'sis.inspection.review': 'Review & approve inspeksi',
    'sis.inspection.correct': 'Koreksi salah unit',
    'sis.finding.assign': 'Tugaskan temuan',
    'sis.finding.rectify': 'Catat perbaikan (atas nama kontraktor)',
    'sis.finding.close': 'Re-inspeksi & tutup temuan',
    'sis.permit.upload': 'Unggah dokumen permit',
    'sis.permit.verify': 'Verifikasi permit & expiry',
    'sis.termin.read': 'Lihat status termin SPK',
    'sis.termin.record': 'Catat sertifikat QS',
    'sis.template.manage': 'Kelola tipe rumah, template & bobot',
    'sis.admin': 'Sinkronisasi, assignment, parameter',
    'sis.export': 'Export & cetak',
    'sis.audit.read': 'Lihat audit log'
  };
  const PACKS = {
    inspector: ['sis.unit.read', 'sis.inspection.pq', 'sis.inspection.undo', 'sis.finding.rectify', 'sis.permit.upload'],
    supervisor: ['sis.unit.read', 'sis.inspection.pq', 'sis.inspection.undo', 'sis.inspection.review', 'sis.inspection.correct', 'sis.finding.assign', 'sis.finding.rectify', 'sis.finding.close', 'sis.permit.upload', 'sis.termin.read', 'sis.export'],
    hse: ['sis.unit.read', 'sis.inspection.hse', 'sis.inspection.undo', 'sis.finding.assign', 'sis.finding.rectify', 'sis.finding.close', 'sis.termin.read', 'sis.export'],
    permit: ['sis.unit.read', 'sis.permit.upload', 'sis.permit.verify', 'sis.export'],
    contractor: ['sis.unit.read', 'sis.termin.read', 'sis.export'],
    management: ['sis.unit.read', 'sis.termin.read', 'sis.export', 'sis.audit.read'],
    finance: ['sis.unit.read', 'sis.termin.read', 'sis.termin.record', 'sis.export'],
    admin: ['sis.unit.read', 'sis.template.manage', 'sis.admin', 'sis.export', 'sis.audit.read', 'sis.termin.read', 'sis.permit.upload'],
    /* Super Admin: semua permission & semua blok. Pemisahan tugas tetap berlaku (tidak bisa approve/verifikasi buatan sendiri). */
    superadmin: Object.keys(PERM_LABEL)
  };
  const PERSONA_LABEL = { inspector: 'Inspector', supervisor: 'QC Supervisor', hse: 'HSE Officer', permit: 'Permit Verifier', contractor: 'Kontraktor', management: 'Management', finance: 'QS / Finance', admin: 'Admin', superadmin: 'Super Admin' };
  const CHANNEL_LABEL = { undecided: 'Email / WhatsApp (belum diputuskan)', email: 'Email', whatsapp: 'WhatsApp', both: 'Email + WhatsApp' };
  function user() { return db.users.find(u => u.id === userId) || db.users[0]; }
  function setUser(id) { userId = id; }
  /* Paket permission per role: default di PACKS, bisa diubah Super Admin (disimpan di db.packs). Super Admin selalu memegang semua. */
  function packOf(persona) { return persona === 'superadmin' ? PACKS.superadmin : ((db.packs && db.packs[persona]) || PACKS[persona] || []); }
  function permsOf(u) { return u.persona === 'superadmin' ? PACKS.superadmin : (u.perms || packOf(u.persona)); }
  function can(perm, u) { return permsOf(u || user()).indexOf(perm) >= 0; }
  function inScope(blockId, u) {
    u = u || user();
    if (u.persona === 'contractor') return db.units.some(x => x.blockId === blockId && x.contractorId === u.contractorId);
    return (u.blocks || []).indexOf('*') >= 0 || (u.blocks || []).indexOf(blockId) >= 0;
  }
  function visibleUnit(unit, u) { u = u || user(); return u.persona !== 'contractor' || unit.contractorId === u.contractorId; }
  function visibleUnits() { const u = user(); return db.units.filter(x => visibleUnit(x, u)); }
  function findingVisible(f, u) { u = u || user(); return f.status !== 'Voided' && (u.persona !== 'contractor' || f.contractorId === u.contractorId); }
  function spkVisible(s, u) { u = u || user(); return u.persona !== 'contractor' || s.contractorId === u.contractorId; }

  /* ——————————————————— lookup ——————————————————— */
  const unitById = (id) => db.units.find(u => u.id === id);
  const tplById = (id) => db.templates.find(t => t.id === id);
  const spkById = (id) => db.spks.find(s => s.id === id);
  const contractorById = (id) => db.contractors.find(c => c.id === id) || { id, name: id || '—' };
  const clusterById = (id) => db.clusters.find(c => c.id === id) || { id, name: id };
  const stageByCode = (code) => C().byCode[code];
  const fBlock = (f) => f.blockId || (f.unitId && unitById(f.unitId) ? unitById(f.unitId).blockId : null);
  function stagePctArr(s, arr) { let a = 0, b = 0; s.wbs.forEach((w, i) => { a += w.share * (arr[i] || 0); b += w.share; }); return b ? a / b : 0; }
  function publishedTpl(houseTypeId) { return db.templates.find(t => t.houseTypeId === houseTypeId && t.status === 'Published'); }
  function permitName(key) {
    const inh = { SLF: 'SLF Parsial (blok)', PKKPR: 'PKKPR Kawasan', AMDAL: 'Persetujuan Lingkungan (AMDAL Kawasan)', PBG: 'PBG Kolektif' };
    if (inh[key]) return inh[key];
    const P = C().ptw[key]; return P ? P[0] : key;
  }
  function permitMeta(key) {
    const inh = { SLF: ['PP 16/2021', 'Pengkaji teknis'], PKKPR: ['PP 21/2021', 'OSS-RBA'], AMDAL: ['PP 22/2021', 'SK Kelayakan Lingkungan'], PBG: ['PP 16/2021', 'SIMBG online check'] };
    if (inh[key]) return { basis: inh[key][0], method: inh[key][1], validity: 0 };
    const P = C().ptw[key]; return P ? { basis: P[2], method: P[3], validity: P[4] } : { basis: '—', method: '—', validity: 0 };
  }
  function hseName(code) { const H = C().hse[code]; return H ? H[0] : code; }
  function hseGroupOf(code) { const gp = (db.hseGroups || []).find(x => x[1].indexOf(code) >= 0); return gp ? gp[0] : 'Lainnya'; }
  function hseScoreOf(items) {
    const W = db.params.hseWeights || {};
    const ins = (items || []).filter(i => i.res === 'safe' || i.res === 'finding');
    const tw = ins.reduce((a, i) => a + (W[i.code] || 1), 0);
    const sw = ins.filter(i => i.res === 'safe').reduce((a, i) => a + (W[i.code] || 1), 0);
    return tw ? Math.round(sw / tw * 100) : null;
  }

  /* ——————————————————— turunan (derive) ——————————————————— */
  /* Dokumen yang berlaku: versi terbaru yang belum Superseded. Bila versi terbaru masih Pending
     sebagai pengganti dokumen Verified, dokumen lama tetap berlaku sampai pengganti diverifikasi. */
  function currentDoc(list) {
    const live = list.filter(p => p.status !== 'Superseded').sort((a, b) => b.version - a.version);
    if (!live.length) return null;
    const top = live[0];
    if (top.status === 'Pending' && top.replaces) { const old = live.find(x => x.id === top.replaces && x.status === 'Verified'); if (old) return old; }
    return top;
  }
  function docEff(doc, stageDone, everVerified) {
    if (stageDone && everVerified) return 'closed';
    if (!doc) return 'missing';
    if (doc.status === 'Pending') return 'pending';
    if (doc.status === 'Rejected') return 'rejected';
    if (doc.expiresAt && !doc.noExpiry) {
      const left = daysBetween(db.today, doc.expiresAt);
      if (left < 0) return 'expired';
      if (left <= 7) return 'expiring';
    }
    return 'valid';
  }
  const EFF_LABEL = {
    missing: ['Belum diajukan', 'bad'], pending: ['Menunggu verifikasi', 'wait'], rejected: ['Ditolak', 'bad'],
    closed: ['Closed', 'ok'], expired: ['Expired', 'bad'], expiring: ['Segera expired', 'wait'], valid: ['Valid', 'ok']
  };
  const GATE_OK = { valid: 1, expiring: 1, closed: 1 };

  function contractorHseCalc(cid, openHse) {
    const p = db.params;
    const since = addDays(db.today, -(p.hseWindowDays || 30));
    const all = db.hseInspections.filter(h => h.contractorId === cid && h.status !== 'Undone').sort((a, b) => a.at.localeCompare(b.at));
    const win = all.filter(h => h.at.slice(0, 10) >= since);
    const scores = win.map(h => hseScoreOf(h.items)).filter(x => x != null);
    let score = null;
    if (p.hseFormula === 'B') score = win.length ? Math.max(0, 100 - openHse.reduce((a, f) => a + (p.hsePenalty[f.severity] || 0), 0)) : null;
    else score = scores.length ? Math.round(scores.reduce((a, x) => a + x, 0) / scores.length) : null;
    const last = all[all.length - 1] || null;
    return {
      cid, score, count: win.length, last, lastScore: last ? hseScoreOf(last.items) : null,
      trend: all.slice(-8).map(h => ({ at: h.at, score: hseScoreOf(h.items), type: h.type })),
      open: openHse.length, openCrit: openHse.filter(f => f.severity === 'Critical').length,
      status: score == null ? 'none' : score < p.hseThreshold ? 'below' : openHse.length ? 'warn' : 'pass',
      daysSinceLast: last ? daysBetween(last.at.slice(0, 10), db.today) : null
    };
  }

  function derive() {
    if (cache && cache.v === version) return cache;
    const cat = C(), p = db.params;
    const fQ = {}, fOpenUnit = {}, fHseCtr = {}, pendByUS = {}, pendByUnit = {}, docsByKey = {}, slfByBlock = {};
    db.findings.forEach(f => {
      if (f.status === 'Closed' || f.status === 'Voided') return;
      if (f.kind === 'hse') { (fHseCtr[f.contractorId] = fHseCtr[f.contractorId] || []).push(f); return; }
      const k = f.unitId + '|' + f.stage;
      (fQ[k] = fQ[k] || []).push(f);
      (fOpenUnit[f.unitId] = fOpenUnit[f.unitId] || []).push(f);
    });
    db.inspections.forEach(i => {
      if (i.status !== 'Submitted') return;
      const k = i.unitId + '|' + i.stage;
      pendByUS[k] = (pendByUS[k] || 0) + 1;
      pendByUnit[i.unitId] = (pendByUnit[i.unitId] || 0) + 1;
    });
    db.permits.forEach(d => {
      if (d.key === 'SLF') { (slfByBlock[d.blockId] = slfByBlock[d.blockId] || []).push(d); return; }
      if (d.scope !== 'block') return;
      const k = d.blockId + '|' + d.stage + '|' + d.key;
      (docsByKey[k] = docsByKey[k] || []).push(d);
    });
    const hse = {};
    db.contractors.forEach(c => { hse[c.id] = contractorHseCalc(c.id, fHseCtr[c.id] || []); });
    const holdSev = p.defectProgress === 'hold' ? (p.holdSeverities || []) : [];
    const units = {};
    const counts = { status: {}, terminReady: 0, terminBlocked: 0, st1: 0, gated: 0 };

    db.units.forEach(u => {
      const tpl = tplById(u.templateId);
      const stages = [];
      let wsum = 0, psum = 0, rsum = 0;
      cat.stages.forEach(s => {
        const ts = tpl.stages.find(x => x.code === s.code) || { active: false, bobot: 0 };
        const pct = ts.active ? stagePctArr(s, u.wbs[s.code] || []) : 0;
        const oq = fQ[u.id + '|' + s.code] || [];
        const done = pct >= 99.95;
        let status = 'none';
        if (done) status = oq.length ? 'rect' : 'done';
        else if (pct > 0.05) status = 'prog';
        const held = ts.active && pct > 0.05 && oq.some(f => holdSev.indexOf(f.severity) >= 0);
        const rec = held ? 0 : pct;
        if (ts.active) { wsum += ts.bobot; psum += ts.bobot * pct; rsum += ts.bobot * rec; }
        const qs = u.qa[s.code] || '';
        const q = { open: oq.length, crit: oq.filter(f => f.severity === 'Critical').length, status: 'none' };
        if (q.crit) q.status = 'crit'; else if (q.open) q.status = 'warn'; else if (qs.indexOf('P') >= 0) q.status = 'pass';
        const items = [];
        let pst = 'none', gate = false;
        if (ts.active) {
          s.ptw.forEach(key => {
            const list = docsByKey[u.blockId + '|' + s.code + '|' + key] || [];
            const doc = currentDoc(list);
            const ever = list.some(x => !!x.verifiedAt && x.status !== 'Rejected');
            items.push({ key, name: permitName(key), doc, eff: docEff(doc, done, ever) });
          });
          gate = items.every(x => GATE_OK[x.eff]);
          if (gate) pst = done ? 'closed' : 'complete';
          else if (items.some(x => x.eff === 'expired' || x.eff === 'rejected')) pst = 'expired';
          else pst = 'pending';
        }
        stages.push({
          code: s.code, name: s.name, en: s.en, active: ts.active, bobot: ts.bobot, pct, rec, held, status,
          pending: pendByUS[u.id + '|' + s.code] || 0, q,
          p: { status: pst, gate, items, bad: items.filter(x => x.eff === 'expired' || x.eff === 'rejected').length, wait: items.filter(x => x.eff === 'missing' || x.eff === 'pending').length, anyDoc: items.some(x => x.doc) }
        });
      });
      const progress = wsum ? psum / wsum : 0;
      const progressRec = wsum ? rsum / wsum : 0;
      const act = stages.filter(s => s.active);
      const started = act.filter(s => s.pct > 0.05);
      const cur = act.find(s => s.pct > 0.05 && s.pct < 99.95) || act.find(s => s.pct < 99.95) || act[act.length - 1];
      const curGate = cur ? (cur.pct >= 99.95 || cur.p.gate) : true;
      const openQ = fOpenUnit[u.id] || [];
      const openN = openQ.length, critN = openQ.filter(f => f.severity === 'Critical').length;
      const slf = currentDoc(slfByBlock[u.blockId] || []);
      const slfEff = docEff(slf, false);
      const permitAllOk = act.every(s => s.p.status === 'closed' || s.p.status === 'complete' || s.pct <= 0.05);
      const checks = [
        { label: 'Progres fisik 100%', ok: progress >= 99.95, detail: fmtPct(progress) },
        { label: 'Nol defect quality terbuka', ok: openN === 0, detail: openN + ' terbuka' },
        { label: 'Permit semua tahapan lengkap', ok: permitAllOk, detail: permitAllOk ? 'Lengkap' : act.filter(s => s.pct > 0.05 && s.p.status !== 'closed' && s.p.status !== 'complete').length + ' tahapan belum' },
        { label: 'SLF Parsial blok terverifikasi', ok: slfEff === 'valid' || slfEff === 'expiring', detail: EFF_LABEL[slfEff][0] }
      ];
      const st1 = { ready: checks.every(c => c.ok), checks, slf, slfEff };
      if (st1.ready) counts.st1++;
      let status = 'not_started';
      if (st1.ready) status = 'ready_st1';
      else if (openN) status = 'open_findings';
      else if (pendByUnit[u.id]) status = 'waiting_review';
      else if (!curGate) status = 'waiting_permit';
      else if (progress >= 99.95) status = 'complete';
      else if (progress > 0.05) status = 'in_progress';
      counts.status[status] = (counts.status[status] || 0) + 1;
      if (!curGate) counts.gated++;
      const h = hse[u.contractorId];
      const pil = {
        progress: progress <= 0.05 ? 'none' : pendByUnit[u.id] ? 'wait' : 'ok',
        quality: critN ? 'bad' : openN ? 'wait' : started.some(s => s.q.status === 'pass') ? 'ok' : 'none',
        permit: !curGate ? (cur.p.status === 'expired' ? 'bad' : 'wait') : started.length || (cur && cur.p.gate) ? 'ok' : 'none',
        hse: !h || h.status === 'none' ? 'none' : h.status === 'below' ? 'bad' : h.status === 'warn' ? 'wait' : 'ok'
      };
      units[u.id] = { u, stages, progress, progressRec, cur, curGate, openN, critN, pending: pendByUnit[u.id] || 0, st1, status, pil, tpl, hse: h };
    });

    /* Termin per SPK */
    const spks = {};
    db.spks.forEach(s => {
      const ds = s.unitIds.map(id => units[id]).filter(Boolean);
      const n = Math.max(1, ds.length);
      const prog = ds.reduce((a, x) => a + x.progressRec, 0) / n;
      const phys = ds.reduce((a, x) => a + x.progress, 0) / n;
      const open = db.findings.filter(f => f.kind === 'quality' && f.status !== 'Closed' && f.status !== 'Voided' && s.unitIds.indexOf(f.unitId) >= 0);
      const oc = open.filter(f => f.severity === 'Critical').length, om = open.filter(f => f.severity === 'Major').length, on = open.filter(f => f.severity === 'Minor').length;
      const h = hse[s.contractorId];
      const b = p.billing || {};
      const T = s.termins;
      let res;
      if (s.terminClaimed >= T.length) res = { state: 'done', label: 'Semua termin diproses', next: null, checks: [], blockers: [] };
      else {
        const next = T[s.terminClaimed];
        const checks = [
          { k: 'progress', label: 'Progres diakui SPK ≥ ' + next.pct + '%', ok: prog >= next.pct - 1e-9, detail: fmtPct(prog) + (Math.abs(phys - prog) > 0.5 ? ' (fisik ' + fmtPct(phys) + ')' : '') },
          { k: 'crit', label: 'Defect Critical terbuka ≤ ' + b.maxCritical, ok: oc <= b.maxCritical, detail: oc + ' terbuka' },
          { k: 'major', label: 'Defect Major terbuka ≤ ' + b.maxMajor, ok: om <= b.maxMajor, detail: om + ' terbuka' }
        ];
        if (b.needHse !== false) checks.push({ k: 'hse', label: 'Skor HSE kontraktor ≥ ' + p.hseThreshold, ok: h.score != null && h.score >= p.hseThreshold, detail: h.score == null ? 'belum ada inspeksi ' + p.hseWindowDays + ' hari terakhir' : String(h.score) });
        const blockers = checks.filter(c => !c.ok).map(c => c.label + ' · ' + c.detail);
        const state = !checks[0].ok ? 'notyet' : blockers.length ? 'blocked' : 'ready';
        res = { state, next, checks, blockers, label: state === 'ready' ? 'Termin ' + next.no + ' siap ditagih' : state === 'blocked' ? 'Termin ' + next.no + ' tertahan' : 'Menuju termin ' + next.no + ' (' + next.pct + '%)' };
      }
      if (res.state === 'ready') counts.terminReady++;
      if (res.state === 'blocked') counts.terminBlocked++;
      spks[s.id] = Object.assign({ s, units: ds, progress: prog, progressPhys: phys, openCrit: oc, openMajor: om, openMinor: on, hse: h }, { termin: res });
    });
    cache = { v: version, units, spks, hse, counts };
    return cache;
  }
  function D(unitId) { return derive().units[unitId]; }

  const STATUS = {
    not_started: { label: 'Not started', tone: 'draft' },
    waiting_permit: { label: 'Menunggu permit', tone: 'perm' },
    in_progress: { label: 'In progress', tone: 'active' },
    waiting_review: { label: 'Menunggu review', tone: 'wait' },
    open_findings: { label: 'Defect terbuka', tone: 'bad' },
    complete: { label: 'Tahapan selesai', tone: 'ok' },
    ready_st1: { label: 'Siap ST1', tone: 'ready' }
  };
  const STATUS_ORDER = ['not_started', 'waiting_permit', 'in_progress', 'waiting_review', 'open_findings', 'complete', 'ready_st1'];

  /* ——————————————————— audit & notifikasi ——————————————————— */
  function audit(action, entity, detail, extra) {
    const id = 'A-' + pad(db.seq.a++, 4);
    db.audit.unshift(Object.assign({ id, at: nowStamp(), who: extra && extra.who ? extra.who : user().name, action, entity, detail }, extra && extra.diff ? { diff: extra.diff } : {}));
    if (db.audit.length > 1500) db.audit.length = 1500;
  }
  /* channel: 'push' = in-app + kanal eksternal (email/WhatsApp sesuai parameter); 'in-app' = hanya aplikasi */
  function notify(opts) {
    const id = 'N-' + pad(db.seq.n++, 4);
    db.notifs.unshift(Object.assign({ id, at: nowStamp(), channel: 'in-app' }, opts));
    if (db.notifs.length > 600) db.notifs.length = 600;
  }
  function notifVisible(n, u) {
    u = u || user();
    if (n.users && n.users.indexOf(u.id) >= 0) return true;
    if (u.persona === 'superadmin') return true;
    if (!n.aud || n.aud.indexOf(u.persona) < 0) return false;
    if (u.persona === 'contractor') return !n.contractorId || n.contractorId === u.contractorId;
    if (n.blockId && (u.persona === 'supervisor' || u.persona === 'inspector')) return inScope(n.blockId, u);
    return true;
  }
  function myNotifs() { const u = user(); return db.notifs.filter(n => notifVisible(n, u)); }
  function unreadCount() { return myNotifs().filter(n => !db.read[user().id + '|' + n.id]).length; }
  function isRead(n) { return !!db.read[user().id + '|' + n.id]; }

  /* Bandingkan termin SPK & siap ST1 sebelum/sesudah aksi, kirim notifikasi transisi. */
  function withTransitions(unitIds, fn) {
    const dv0 = derive();
    const bu = {}, bs = {};
    unitIds.forEach(id => { if (dv0.units[id]) bu[id] = dv0.units[id].st1.ready; });
    Object.keys(dv0.spks).forEach(k => { bs[k] = dv0.spks[k].termin.state; });
    const res = fn();
    version++; cache = null;
    const dv = derive();
    Object.keys(dv.spks).forEach(k => {
      const x = dv.spks[k], b = bs[k];
      if (b !== 'ready' && x.termin.state === 'ready') notify({ title: 'Termin SPK siap ditagih · ' + k, body: x.termin.label + ' · ' + contractorById(x.s.contractorId).name + '. Progres, batas defect, dan skor HSE terpenuhi.', aud: ['finance', 'management', 'contractor'], contractorId: x.s.contractorId, link: { route: 'spk', id: k }, channel: 'push' });
      if (b === 'ready' && x.termin.state !== 'ready' && x.termin.state !== 'done') notify({ title: 'Sinyal termin dicabut · ' + k, body: x.termin.blockers[0] || 'Syarat termin tidak lagi terpenuhi.', aud: ['finance', 'management', 'contractor'], contractorId: x.s.contractorId, link: { route: 'spk', id: k }, channel: 'push' });
    });
    Object.keys(bu).forEach(id => {
      const d = dv.units[id];
      if (!bu[id] && d && d.st1.ready) {
        notify({ title: 'Unit siap ST1 · ' + id, body: 'Progres 100%, nol defect, permit lengkap. Lanjut ST1 di Handovery.', aud: ['management', 'supervisor', 'finance'], blockId: d.u.blockId, link: { route: 'unit', id } });
        audit('unit_ready_st1', id, 'Semua kriteria siap ST1 terpenuhi', { who: 'Sistem' });
      }
    });
    return res;
  }
  const ok = (msg, extra) => Object.assign({ ok: true, msg }, extra || {});
  const fail = (msg) => ({ ok: false, msg });
  const unitsOfContractor = (cid) => db.units.filter(u => u.contractorId === cid).map(u => u.id);

  /* ——————————————————— gate permit ——————————————————— */
  function stageGate(unitId, code) {
    const d = D(unitId);
    const st = d && d.stages.find(s => s.code === code);
    if (!st || !st.active) return { ok: false, reason: 'Tahap ' + code + ' tidak aktif di template unit ini.', items: [] };
    if (st.pct >= 99.95) return { ok: true, items: st.p.items };
    if (st.p.gate) return { ok: true, items: st.p.items };
    const bad = st.p.items.filter(x => !GATE_OK[x.eff]);
    return { ok: false, items: st.p.items, bad, reason: 'Permit tahap ' + code + ' ' + st.name + ' belum valid: ' + bad.map(x => x.name + ' (' + EFF_LABEL[x.eff][0].toLowerCase() + ')').join(', ') + '. Inspeksi & pencatatan progres tahap ini terkunci sampai permit valid.' };
  }

  /* ——————————————————— aksi: inspeksi progres & quality ——————————————————— */
  function supervisorsOf(blockId) { return db.users.filter(x => x.persona === 'supervisor' && (x.blocks || []).indexOf(blockId) >= 0); }
  function applyInspection(ins, u) {
    const s = stageByCode(ins.stage);
    const applied = { progressBefore: {}, qaBefore: u.qa[ins.stage], createdFindings: [] };
    (ins.progress || []).forEach(it => { applied.progressBefore[it.i] = u.wbs[ins.stage][it.i]; u.wbs[ins.stage][it.i] = Math.max(u.wbs[ins.stage][it.i], it.to); });
    (ins.quality || []).forEach(it => {
      const str = u.qa[ins.stage].split('');
      if (it.res === 'pass') { if (str[it.i] !== 'X') str[it.i] = 'P'; }
      else {
        str[it.i] = 'X';
        const f = {
          id: 'F-2026-' + pad(db.seq.f++, 4), unitId: u.id, blockId: u.blockId, stage: ins.stage, kind: 'quality', severity: it.sev || 'Major',
          title: s.qa[it.i].name + (it.note ? ' · ' + it.note : ''), desc: it.note || '', status: 'Open', attempt: 0, contractorId: u.contractorId, dueDate: null,
          createdBy: ins.inspectorName, createdAt: nowStamp(), ref: { type: 'qa', idx: it.i }, photos: (ins.photos || []).slice(0, 2), rectPhotos: [], reinspectPhotos: [], closedAt: null, inspectionId: ins.id,
          events: [{ at: nowStamp(), who: user().name, from: null, to: 'Open', note: 'Dibuat dari inspeksi ' + ins.id + ' yang di-approve' }]
        };
        db.findings.unshift(f);
        applied.createdFindings.push(f.id);
      }
      u.qa[ins.stage] = str.join('');
    });
    ins.applied = applied;
    return applied;
  }
  function revertInspection(ins, u) {
    const a = ins.applied;
    if (!a) return;
    Object.keys(a.progressBefore).forEach(i => { u.wbs[ins.stage][Number(i)] = a.progressBefore[i]; });
    if (a.qaBefore != null) u.qa[ins.stage] = a.qaBefore;
    (a.createdFindings || []).forEach(fid => {
      const f = db.findings.find(x => x.id === fid);
      if (f) { const prev = f.status; f.status = 'Voided'; f.events.push({ at: nowStamp(), who: user().name, from: prev, to: 'Voided', note: 'Inspeksi asal dibatalkan/dikoreksi' }); }
    });
  }
  function submitInspection(p) {
    const me = user();
    const u = unitById(p.unitId);
    if (!u) return fail('Unit tidak ditemukan.');
    if (!can('sis.inspection.pq')) return fail('Persona ' + PERSONA_LABEL[me.persona] + ' tidak punya izin inspeksi progres & quality.');
    if (!inScope(u.blockId)) return fail('Unit ' + u.id + ' di luar blok tugas Anda (' + (me.blocks || []).join(', ') + ').');
    const gate = stageGate(u.id, p.stage);
    if (!gate.ok) return fail(gate.reason);
    if (!p.photos || !p.photos.length) return fail('Foto bukti wajib. Tambahkan minimal satu foto.');
    const progress = (p.progress || []).filter(x => x.to !== x.from);
    if (progress.some(x => x.to < u.wbs[p.stage][x.i])) return fail('Progres yang sudah di-approve tidak bisa diturunkan dari lapangan. Minta koreksi ke QC Supervisor.');
    const quality = p.quality || [];
    if (!progress.length && !quality.length) return fail('Belum ada perubahan untuk dikirim.');
    if (quality.some(x => x.res === 'defect' && !x.sev)) return fail('Pilih severity untuk setiap defect.');
    const ins = {
      id: 'INS-' + pad(db.seq.i++, 5), unitId: u.id, stage: p.stage, pillar: 'pq', status: 'Submitted', inspectorId: me.id, inspectorName: me.name,
      submittedAt: nowStamp(), capturedAt: p.capturedAt || null, reviewerName: null, decidedAt: null, comment: '', photos: p.photos.slice(0, 6), gps: p.gps || { distM: 12, ok: true },
      progress: progress.map(x => ({ i: x.i, from: u.wbs[p.stage][x.i], to: x.to, vol: x.vol })), quality, note: p.note || '', source: p.capturedAt ? 'offline-sync' : 'field', resubmitOf: p.resubmitOf || null
    };
    db.inspections.unshift(ins);
    if (p.resubmitOf) { const old = db.inspections.find(x => x.id === p.resubmitOf); if (old) old.resubmittedAs = ins.id; }
    audit('inspection_submit', ins.id, u.id + ' · tahap ' + p.stage + ' · ' + progress.length + ' item kuantitas, ' + quality.length + ' item quality' + (ins.gps && !ins.gps.ok ? ' · GPS ditandai' : '') + (p.capturedAt ? ' · dari antrean offline (' + fmtDT(p.capturedAt) + ')' : ''));
    notify({ title: 'Inspeksi menunggu review · ' + u.id, body: me.name + ' mengirim inspeksi tahap ' + p.stage + ' ' + stageByCode(p.stage).name + '.', aud: ['supervisor'], blockId: u.blockId, link: { route: 'review', id: ins.id } });
    commit();
    return ok('Inspeksi ' + ins.id + ' masuk antrean review QC Supervisor.', { id: ins.id });
  }
  function undoInspection(id, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins) return fail('Inspeksi tidak ditemukan.');
    if (ins.inspectorId !== user().id) return fail('Hanya pembuat inspeksi yang bisa membatalkan kiriman.');
    if (ins.status !== 'Submitted') return fail('Inspeksi sudah direview. Koreksi hanya lewat QC Supervisor.');
    ins.status = 'Undone'; ins.voidReason = reason || 'Dibatalkan inspector'; ins.decidedAt = nowStamp();
    audit('inspection_undo', ins.id, ins.unitId + ' · ' + ins.voidReason);
    commit();
    return ok('Kiriman ' + ins.id + ' dibatalkan. Data form dikembalikan.', { ins });
  }
  function canReview(ins, me) {
    me = me || user();
    const u = unitById(ins.unitId);
    if (!can('sis.inspection.review', me)) return 'Persona ' + PERSONA_LABEL[me.persona] + ' tidak bisa me-review inspeksi.';
    if (!inScope(u.blockId, me)) return 'Blok ' + u.blockId + ' bukan blok yang Anda pegang.';
    if (ins.inspectorId === me.id) return 'Pemisahan tugas: Anda tidak bisa me-review inspeksi buatan sendiri.';
    return null;
  }
  function approveInspection(id, comment, silent) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins || ins.status !== 'Submitted') return fail('Inspeksi tidak lagi menunggu review.');
    const why = canReview(ins);
    if (why) return fail(why);
    const gate = stageGate(ins.unitId, ins.stage);
    if (!gate.ok) return fail('Tidak bisa approve: ' + gate.reason);
    const u = unitById(ins.unitId);
    let created = 0;
    withTransitions([u.id], () => {
      applyInspection(ins, u);
      created = ins.applied.createdFindings.length;
      ins.status = 'Approved'; ins.reviewerName = user().name; ins.reviewerId = user().id; ins.decidedAt = nowStamp(); ins.comment = (comment || '').trim();
      audit('inspection_approve', ins.id, u.id + ' · tahap ' + ins.stage + (created ? ' · ' + created + ' defect dibuat' : ''));
      notify({ title: 'Inspeksi disetujui · ' + u.id, body: ins.id + ' tahap ' + ins.stage + ' sudah masuk progres resmi.', users: [ins.inspectorId], link: { route: 'unit', id: u.id } });
      if (created) notify({ title: 'Defect baru · ' + u.id, body: created + ' defect dari ' + ins.id + '. Tugaskan ke kontraktor.', aud: ['supervisor'], blockId: u.blockId, link: { route: 'findings' } });
    });
    if (!silent) commit();
    return ok('Disetujui ' + ins.id + (created ? ' · ' + created + ' defect dibuat (status Open)' : ''), { created });
  }
  function bulkApprove(ids) {
    let n = 0, skipped = 0;
    ids.forEach(id => {
      const ins = db.inspections.find(x => x.id === id);
      if (ins && (ins.quality || []).some(q => q.res === 'defect')) { skipped++; return; }
      const r = approveInspection(id, 'Approve massal', true);
      if (r.ok) n++; else skipped++;
    });
    commit();
    return ok(n + ' inspeksi disetujui' + (skipped ? ' · ' + skipped + ' dilewati (punya defect, permit tidak valid, atau di luar izin)' : ''));
  }
  function rejectInspection(id, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins || ins.status !== 'Submitted') return fail('Inspeksi tidak lagi menunggu review.');
    const why = canReview(ins);
    if (why) return fail(why);
    if (!reason || !reason.trim()) return fail('Tulis alasan penolakan supaya inspector tahu apa yang harus diperbaiki.');
    ins.status = 'Rejected'; ins.reviewerName = user().name; ins.reviewerId = user().id; ins.decidedAt = nowStamp(); ins.comment = reason.trim();
    audit('inspection_reject', ins.id, ins.unitId + ' · ' + reason.trim());
    notify({ title: 'Inspeksi dikembalikan · ' + ins.unitId, body: reason.trim(), users: [ins.inspectorId], link: { route: 'inspect' } });
    commit();
    return ok('Ditolak ' + ins.id + ' — dikembalikan ke ' + ins.inspectorName + '.');
  }
  function correctUnit(id, newUnitId, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins || ins.status !== 'Approved' || ins.pillar !== 'pq') return fail('Hanya inspeksi yang sudah di-approve yang bisa dipindah unit.');
    if (!can('sis.inspection.correct')) return fail('Tidak punya izin koreksi unit.');
    const from = unitById(ins.unitId), to = unitById(newUnitId);
    if (!to) return fail('Unit tujuan tidak ditemukan.');
    if (to.id === from.id) return fail('Unit tujuan sama dengan unit asal.');
    if (!inScope(from.blockId) || !inScope(to.blockId)) return fail('Kedua unit harus berada di blok yang Anda pegang.');
    if (!reason || !reason.trim()) return fail('Alasan koreksi wajib diisi.');
    if (!ins.applied) return fail('Inspeksi riwayat lama tidak punya jejak perubahan, koreksi manual diperlukan.');
    const gate = stageGate(to.id, ins.stage);
    if (!gate.ok) return fail('Unit tujuan: ' + gate.reason);
    let nid;
    withTransitions([from.id, to.id], () => {
      revertInspection(ins, from);
      ins.status = 'Voided'; ins.voidReason = reason.trim(); ins.voidedAt = nowStamp();
      const copy = JSON.parse(JSON.stringify(ins));
      copy.id = 'INS-' + pad(db.seq.i++, 5);
      copy.unitId = to.id; copy.status = 'Approved'; copy.correctionOfId = ins.id; copy.voidReason = null; copy.voidedAt = null;
      copy.progress = (copy.progress || []).map(it => ({ i: it.i, from: to.wbs[ins.stage][it.i], to: it.to }));
      copy.decidedAt = nowStamp(); copy.reviewerName = user().name;
      db.inspections.unshift(copy);
      applyInspection(copy, to);
      nid = copy.id;
      audit('inspection_correct_unit', ins.id, from.id + ' → ' + to.id + ' · ' + reason.trim(), { diff: { before: from.id, after: to.id } });
      notify({ title: 'Koreksi unit · ' + from.id + ' → ' + to.id, body: ins.id + ' dipindah ke ' + to.id + ' (' + nid + '). Alasan: ' + reason.trim(), aud: ['finance', 'management'], users: [ins.inspectorId], link: { route: 'unit', id: to.id } });
    });
    commit();
    return ok('Inspeksi dipindah ke ' + to.id + ' sebagai ' + nid + '. Progres kedua unit dihitung ulang.');
  }

  /* ——————————————————— aksi: inspeksi HSE per kontraktor ——————————————————— */
  function submitHseInspection(p) {
    const me = user();
    if (!can('sis.inspection.hse')) return fail('Hanya HSE Officer yang melakukan inspeksi HSE.');
    if (!p.contractorId || !p.blockId) return fail('Pilih kontraktor dan area/blok.');
    if (!p.photos || !p.photos.length) return fail('Foto bukti wajib.');
    const items = (p.items || []).filter(i => i.res === 'safe' || i.res === 'finding' || i.res === 'na');
    if (!items.some(i => i.res === 'safe' || i.res === 'finding')) return fail('Isi minimal satu item checklist.');
    if (items.some(i => i.res === 'finding' && !i.sev)) return fail('Pilih severity untuk setiap temuan.');
    const rec = { id: 'HSE-' + pad(db.seq.h++, 4), contractorId: p.contractorId, blockId: p.blockId, type: p.type || 'Terjadwal', at: nowStamp(), capturedAt: p.capturedAt || null, inspectorId: me.id, inspectorName: me.name, items, score: hseScoreOf(items), photos: p.photos.slice(0, 6), note: p.note || '', status: 'Recorded', findingIds: [] };
    const ctr = contractorById(p.contractorId);
    let before = null;
    withTransitions(unitsOfContractor(p.contractorId), () => {
      before = derive().hse[p.contractorId].score;
      db.hseInspections.unshift(rec);
      items.filter(i => i.res === 'finding').forEach(i => {
        const f = {
          id: 'F-2026-' + pad(db.seq.f++, 4), unitId: null, blockId: p.blockId, stage: null, kind: 'hse', severity: i.sev, title: hseName(i.code) + (i.note ? ' · ' + i.note : ' · tidak terpenuhi'), desc: i.note || '',
          status: 'Open', attempt: 0, contractorId: p.contractorId, dueDate: null, createdBy: me.name, createdAt: nowStamp(), ref: { type: 'hse', code: i.code },
          photos: rec.photos.slice(0, 2), rectPhotos: [], reinspectPhotos: [], closedAt: null, hseInspectionId: rec.id,
          events: [{ at: nowStamp(), who: me.name, from: null, to: 'Open', note: 'Dari inspeksi HSE ' + rec.type.toLowerCase() + ' ' + rec.id }]
        };
        db.findings.unshift(f);
        rec.findingIds.push(f.id);
      });
      audit('hse_inspection', rec.id, ctr.name + ' · ' + p.blockId + ' · ' + rec.type + ' · skor ' + rec.score + (rec.findingIds.length ? ' · ' + rec.findingIds.length + ' temuan' : ''));
      if (rec.findingIds.length) notify({ title: 'Temuan HSE · ' + ctr.name, body: rec.findingIds.length + ' temuan di area ' + p.blockId + ' (skor inspeksi ' + rec.score + ').', aud: ['contractor', 'supervisor', 'management', 'hse'], contractorId: p.contractorId, blockId: p.blockId, link: { route: 'hse' }, channel: 'push' });
    });
    const after = derive().hse[p.contractorId].score;
    if (before != null && after != null && before >= db.params.hseThreshold && after < db.params.hseThreshold) {
      notify({ title: 'Skor HSE di bawah ambang · ' + ctr.name, body: 'Skor ' + after + ' < ' + db.params.hseThreshold + '. Termin SPK kontraktor ini tertahan.', aud: ['finance', 'management', 'hse', 'contractor'], contractorId: p.contractorId, link: { route: 'hse' }, channel: 'push' });
    }
    commit();
    return ok('Inspeksi HSE ' + rec.id + ' tercatat · skor ' + rec.score + '. Skor kontraktor ' + (after == null ? '—' : after) + '.', { id: rec.id });
  }
  function undoHseInspection(id, reason) {
    const rec = db.hseInspections.find(x => x.id === id);
    if (!rec || rec.status === 'Undone') return fail('Inspeksi HSE tidak ditemukan.');
    if (rec.inspectorId !== user().id) return fail('Hanya pembuat inspeksi yang bisa membatalkan.');
    const touched = rec.findingIds.some(fid => { const f = db.findings.find(x => x.id === fid); return f && f.status !== 'Open'; });
    if (touched) return fail('Temuan dari inspeksi ini sudah ditindaklanjuti. Tidak bisa dibatalkan.');
    withTransitions(unitsOfContractor(rec.contractorId), () => {
      rec.status = 'Undone'; rec.voidReason = reason || 'Dibatalkan HSE Officer';
      rec.findingIds.forEach(fid => { const f = db.findings.find(x => x.id === fid); if (f) { f.status = 'Voided'; f.events.push({ at: nowStamp(), who: user().name, from: 'Open', to: 'Voided', note: 'Inspeksi HSE dibatalkan' }); } });
      audit('hse_inspection_undo', rec.id, rec.voidReason);
    });
    commit();
    return ok('Inspeksi HSE ' + rec.id + ' dibatalkan.', { rec });
  }

  /* ——————————————————— aksi: temuan ——————————————————— */
  function findingRole(f, me) {
    me = me || user();
    if (f.kind === 'hse') return me.persona === 'hse' || me.persona === 'admin' || me.persona === 'superadmin';
    return can('sis.finding.close', me) && me.persona !== 'hse' && inScope(fBlock(f), me);
  }
  /* temuan yang menunggu tindakan pengguna ini (badge menu): inspector mencatat perbaikan (Assigned) di blok tugasnya,
     kontraktor memperbaiki miliknya, peran lain menugaskan (Open) atau re-inspeksi (Rectified) bila berwenang */
  function findingTodo(f, me) {
    me = me || user();
    if (!findingVisible(f, me) || f.status === 'Closed' || f.status === 'Voided') return false;
    if (me.persona === 'contractor') return f.status === 'Assigned' && f.contractorId === me.contractorId;
    if (me.persona === 'inspector') return f.status === 'Assigned' && f.kind !== 'hse' && can('sis.finding.rectify', me) && inScope(fBlock(f), me);
    if (!findingRole(f, me)) return false;
    return f.status === 'Open' || f.status === 'Rectified';
  }
  function findingUnits(f) { return f.unitId ? [f.unitId] : unitsOfContractor(f.contractorId); }
  function assignFinding(id, contractorId, dueDate) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.assign') || !findingRole(f)) return fail(f.kind === 'hse' ? 'Temuan HSE ditugaskan oleh HSE Officer.' : 'Defect ditugaskan oleh QC Supervisor blok terkait.');
    if (f.status !== 'Open' && f.status !== 'Assigned') return fail('Temuan berstatus ' + f.status + ', tidak bisa ditugaskan ulang.');
    if (!dueDate) return fail('Isi due date perbaikan' + (f.severity === 'Critical' ? ' (wajib untuk Critical)' : '') + '.');
    if (dueDate < db.today) return fail('Due date tidak boleh sebelum hari ini.');
    const from = f.status;
    f.status = 'Assigned'; f.contractorId = contractorId || f.contractorId; f.dueDate = dueDate;
    f.events.push({ at: nowStamp(), who: user().name, from, to: 'Assigned', note: 'Ditugaskan ke ' + contractorById(f.contractorId).name + ' · due ' + fmtDate(dueDate) });
    audit('finding_assign', f.id, contractorById(f.contractorId).name + ' · due ' + dueDate);
    notify({ title: (f.kind === 'hse' ? 'Temuan HSE' : 'Defect') + ' ditugaskan · ' + (f.unitId || fBlock(f)), body: f.title + ' · ' + f.severity + ' · due ' + fmtDate(dueDate), aud: ['contractor', 'inspector'], contractorId: f.contractorId, blockId: fBlock(f), link: { route: 'finding', id: f.id }, channel: 'push' });
    commit();
    return ok(f.id + ' ditugaskan ke ' + contractorById(f.contractorId).name + '.');
  }
  function rectifyFinding(id, note, photos) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.rectify')) return fail('Persona ini tidak mencatat perbaikan. Di MVP, tim Asthara mencatat atas nama kontraktor.');
    if (f.status !== 'Assigned') return fail('Perbaikan hanya dicatat untuk temuan berstatus Assigned.');
    if (!photos || !photos.length) return fail('Foto sesudah perbaikan wajib.');
    f.status = 'Rectified'; f.rectPhotos = photos.slice(0, 4); f.rectNote = note || '';
    f.events.push({ at: nowStamp(), who: user().name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama ' + contractorById(f.contractorId).name + (note ? ' · ' + note : '') });
    audit('finding_rectify', f.id, 'Atas nama ' + contractorById(f.contractorId).name);
    notify({ title: 'Re-inspeksi diminta · ' + (f.unitId || fBlock(f)), body: f.id + ' sudah diperbaiki. Lakukan re-inspeksi.', aud: f.kind === 'hse' ? ['hse'] : ['supervisor'], blockId: fBlock(f), link: { route: 'finding', id: f.id } });
    commit();
    return ok(f.id + ' berstatus Rectified, menunggu re-inspeksi.');
  }
  function reinspectFinding(id, pass, note, photos) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.close') || !findingRole(f)) return fail(f.kind === 'hse' ? 'Re-inspeksi temuan HSE dilakukan HSE Officer.' : 'Re-inspeksi defect dilakukan QC Supervisor blok terkait.');
    if (f.status !== 'Rectified') return fail('Re-inspeksi hanya untuk temuan Rectified.');
    if (!photos || !photos.length) return fail('Foto re-inspeksi wajib.');
    if (!pass && (!note || !note.trim())) return fail('Tulis catatan kenapa re-inspeksi gagal.');
    let msg;
    withTransitions(findingUnits(f), () => {
      f.reinspectPhotos = photos.slice(0, 4);
      if (pass) {
        f.status = 'Closed'; f.closedAt = nowStamp(); f.closedBy = user().name;
        f.events.push({ at: nowStamp(), who: user().name, from: 'Rectified', to: 'Closed', note: 'Re-inspeksi Pass' + (note ? ' · ' + note : '') });
        if (f.kind === 'quality' && f.ref) {
          const u = unitById(f.unitId);
          const other = db.findings.some(x => x !== f && x.unitId === f.unitId && x.stage === f.stage && x.kind === 'quality' && x.ref && x.ref.idx === f.ref.idx && x.status !== 'Closed' && x.status !== 'Voided');
          if (!other) { const str = (u.qa[f.stage] || '').split(''); if (str[f.ref.idx] !== undefined) str[f.ref.idx] = 'P'; u.qa[f.stage] = str.join(''); }
        }
        audit('finding_close', f.id, 'Re-inspeksi Pass');
        notify({ title: (f.kind === 'hse' ? 'Temuan HSE' : 'Defect') + ' ditutup · ' + (f.unitId || fBlock(f)), body: f.id + ' lolos re-inspeksi.', aud: ['contractor', 'inspector', 'management'], contractorId: f.contractorId, blockId: fBlock(f), link: { route: 'finding', id: f.id } });
        msg = f.id + ' ditutup. ' + (f.kind === 'hse' ? 'Skor HSE kontraktor dihitung ulang.' : 'Progres diakui & status tahap dihitung ulang.');
      } else {
        f.attempt = (f.attempt || 0) + 1;
        f.dueDate = addDays(db.today, db.params.dueDays[f.severity] || 5);
        f.status = 'Assigned';
        f.events.push({ at: nowStamp(), who: user().name, from: 'Rectified', to: 'Reopened', note: 'Re-inspeksi Fail · ' + note.trim() });
        f.events.push({ at: nowStamp(), who: 'Sistem', from: 'Reopened', to: 'Assigned', note: 'Percobaan ke-' + (f.attempt + 1) + ' · due ' + fmtDate(f.dueDate) });
        audit('finding_reopen', f.id, 'Re-inspeksi Fail · percobaan ' + f.attempt);
        notify({ title: 'Re-inspeksi gagal · ' + (f.unitId || fBlock(f)), body: f.id + ': ' + note.trim(), aud: ['contractor', 'inspector'], contractorId: f.contractorId, blockId: fBlock(f), link: { route: 'finding', id: f.id }, channel: 'push' });
        if (f.attempt >= db.params.escalateAttempts) {
          notify({ title: 'Eskalasi: ' + f.id + ' gagal ' + f.attempt + 'x', body: (f.unitId || fBlock(f)) + ' · ' + f.title, aud: ['management'], link: { route: 'finding', id: f.id }, channel: 'push' });
          audit('finding_escalate', f.id, 'Gagal re-inspeksi ' + f.attempt + 'x, eskalasi ke Management', { who: 'Sistem' });
        }
        msg = f.id + ' gagal re-inspeksi → kembali ke kontraktor (due ' + fmtDate(f.dueDate) + ').';
      }
    });
    commit();
    return ok(msg);
  }

  /* ——————————————————— aksi: permit ——————————————————— */
  function uploadPermit(p) {
    if (!can('sis.permit.upload')) return fail('Persona ini tidak bisa mengunggah dokumen.');
    if (!p.key) return fail('Pilih jenis dokumen.');
    if (!p.fileName) return fail('Pilih file dokumen.');
    const scope = p.key === 'SLF' ? 'block' : p.scope || 'block';
    const same = db.permits.filter(d => d.key === p.key && d.scope === scope && (scope === 'cluster' ? d.clusterId === p.clusterId : d.blockId === p.blockId) && (d.stage || null) === (p.stage || null));
    const cur = currentDoc(same);
    const unitIds = db.units.filter(x => x.blockId === p.blockId).map(x => x.id);
    let doc;
    withTransitions(unitIds, () => {
      if (cur && cur.status !== 'Verified') { cur.status = 'Superseded'; cur.supersededAt = nowStamp(); }
      let baseVersion = cur ? cur.version : 0;
      if (cur && cur.pendingReplacement) {
        const prevPend = db.permits.find(x => x.id === cur.pendingReplacement);
        if (prevPend && prevPend.status === 'Pending') { prevPend.status = 'Superseded'; prevPend.supersededAt = nowStamp(); baseVersion = Math.max(baseVersion, prevPend.version); }
      }
      doc = {
        id: 'PMT-' + pad(db.seq.p++, 4), scope, blockId: p.blockId || null, clusterId: p.clusterId || (p.blockId ? p.blockId.split('-')[0] : null),
        stage: p.stage || null, key: p.key, version: baseVersion + 1, no: p.no || (p.key + '/' + (p.blockId || p.clusterId) + '/' + (p.stage || '-')),
        fileName: p.fileName, note: p.note || '', status: 'Pending', issuedAt: db.today, uploadedAt: nowStamp(),
        uploadedBy: user().name, uploaderId: user().id, verifiedBy: null, verifierId: null, verifiedAt: null, expiresAt: null, noExpiry: false, reminded: []
      };
      /* Versi Verified lama tetap berlaku sampai versi baru diverifikasi (supaya gate tidak tiba-tiba terkunci) */
      if (cur && cur.status === 'Verified') { doc.replaces = cur.id; cur.pendingReplacement = doc.id; }
      db.permits.unshift(doc);
      audit('permit_upload', doc.id, permitName(doc.key) + ' · ' + (doc.blockId || doc.clusterId) + (doc.stage ? ' · tahap ' + doc.stage : '') + ' · v' + doc.version);
      notify({ title: 'Dokumen menunggu verifikasi', body: permitName(doc.key) + ' · ' + (doc.blockId || doc.clusterId) + (doc.stage ? ' · tahap ' + doc.stage : '') + '. Inspeksi tahap ini menunggu verifikasi.', aud: ['permit'], link: { route: 'permits', id: doc.id } });
    });
    commit();
    return ok(permitName(p.key) + ' v' + doc.version + ' diunggah, menunggu verifikasi Permit Verifier.', { id: doc.id });
  }
  function verifyPermit(id, expiresAt, noExpiry) {
    const d = db.permits.find(x => x.id === id);
    if (!d || d.status !== 'Pending') return fail('Dokumen tidak lagi menunggu verifikasi.');
    if (!can('sis.permit.verify')) return fail('Hanya Permit Verifier yang memverifikasi dokumen.');
    if (d.uploaderId === user().id) return fail('Pemisahan tugas: Anda tidak bisa memverifikasi dokumen yang Anda unggah sendiri.');
    if (!noExpiry && !expiresAt) return fail('Isi tanggal expiry, atau tandai "Tidak kedaluwarsa".');
    if (!noExpiry && expiresAt < db.today) return fail('Tanggal expiry sudah lewat. Tolak dokumen dan minta versi baru.');
    const unitIds = db.units.filter(x => d.scope === 'cluster' ? x.clusterId === d.clusterId : x.blockId === d.blockId).map(x => x.id);
    let unlocked = 0;
    withTransitions(unitIds, () => {
      const before = derive();
      const gatedBefore = d.stage ? unitIds.filter(uid => { const s = before.units[uid].stages.find(x => x.code === d.stage); return s && s.active && !s.p.gate && s.pct < 99.95; }) : [];
      if (d.replaces) { const old = db.permits.find(x => x.id === d.replaces); if (old && old.status === 'Verified') { old.status = 'Superseded'; old.supersededAt = nowStamp(); delete old.pendingReplacement; } }
      d.status = 'Verified'; d.verifiedBy = user().name; d.verifierId = user().id; d.verifiedAt = nowStamp();
      d.noExpiry = !!noExpiry; d.expiresAt = noExpiry ? null : expiresAt; d.reminded = [];
      version++; cache = null;
      const after = derive();
      unlocked = gatedBefore.filter(uid => after.units[uid].stages.find(x => x.code === d.stage).p.gate).length;
      audit('permit_verify', d.id, permitName(d.key) + ' · ' + (noExpiry ? 'tidak kedaluwarsa' : 'expiry ' + expiresAt) + (unlocked ? ' · membuka inspeksi ' + unlocked + ' unit' : ''));
      notify({ title: 'Dokumen terverifikasi', body: permitName(d.key) + ' · ' + (d.blockId || d.clusterId) + (unlocked ? '. Inspeksi tahap ' + d.stage + ' terbuka untuk ' + unlocked + ' unit.' : ''), users: [d.uploaderId], aud: unlocked ? ['inspector', 'supervisor'] : undefined, blockId: d.blockId, link: { route: 'permits', id: d.id } });
    });
    commit();
    return ok(permitName(d.key) + ' terverifikasi' + (noExpiry ? '' : ' · berlaku sampai ' + fmtDate(expiresAt)) + (unlocked ? ' · inspeksi tahap ' + d.stage + ' terbuka untuk ' + unlocked + ' unit.' : '.'));
  }
  function rejectPermit(id, reason) {
    const d = db.permits.find(x => x.id === id);
    if (!d || d.status !== 'Pending') return fail('Dokumen tidak lagi menunggu verifikasi.');
    if (!can('sis.permit.verify')) return fail('Hanya Permit Verifier yang memverifikasi dokumen.');
    if (!reason || !reason.trim()) return fail('Tulis alasan penolakan.');
    const unitIds = db.units.filter(x => x.blockId === d.blockId).map(x => x.id);
    withTransitions(unitIds, () => {
      d.status = 'Rejected'; d.verifiedBy = user().name; d.verifierId = user().id; d.verifiedAt = nowStamp(); d.note = reason.trim();
      if (d.replaces) { const old = db.permits.find(x => x.id === d.replaces); if (old) delete old.pendingReplacement; d.status = 'Superseded'; d.rejectedNote = reason.trim(); }
      audit('permit_reject', d.id, reason.trim());
      const anyU = db.units.find(x => x.blockId === d.blockId);
      notify({ title: 'Dokumen ditolak', body: permitName(d.key) + ': ' + reason.trim(), users: [d.uploaderId], aud: ['contractor'], contractorId: anyU ? anyU.contractorId : null, link: { route: 'permits', id: d.id }, channel: 'push' });
    });
    commit();
    return ok(permitName(d.key) + ' ditolak, pengunggah diberi tahu.');
  }

  /* ——————————————————— job terjadwal (06.00 WIB) ——————————————————— */
  function docActive(d, dv) {
    if (d.status !== 'Verified' || d.noExpiry || !d.expiresAt) return false;
    if (!d.stage) return true;
    return db.units.some(u => u.blockId === d.blockId && (() => { const s = dv.units[u.id].stages.find(x => x.code === d.stage); return s && s.active && s.pct < 99.95; })());
  }
  function runDailyJob(silentCommit) {
    const sum = { reminders: 0, expired: 0, overdue: 0, reviews: 0, hseDue: 0 };
    withTransitions(db.units.map(u => u.id), () => {
      const dv = derive();
      const thresholds = db.params.reminderDays.slice().sort((a, b) => b - a);
      db.permits.forEach(d => {
        if (!docActive(d, dv)) return;
        const left = daysBetween(db.today, d.expiresAt);
        d.reminded = d.reminded || [];
        if (left < 0) {
          if (!d.expiredNotified) {
            d.expiredNotified = true; sum.expired++;
            notify({ title: 'Permit expired · ' + (d.blockId || d.clusterId), body: permitName(d.key) + (d.stage ? ' · tahap ' + d.stage : '') + ' lewat ' + fmtDate(d.expiresAt) + '. Inspeksi tahap ini terkunci sampai diperpanjang.', aud: ['permit', 'supervisor', 'inspector', 'management', 'contractor'], blockId: d.blockId, contractorId: (db.units.find(x => x.blockId === d.blockId) || {}).contractorId, link: { route: 'permits', id: d.id }, channel: 'push' });
          }
          return;
        }
        const due = thresholds.filter(t => left <= t && d.reminded.indexOf(t) < 0);
        if (due.length) {
          const t = due[due.length - 1];
          thresholds.forEach(x => { if (left <= x && d.reminded.indexOf(x) < 0) d.reminded.push(x); });
          sum.reminders++;
          notify({ title: 'H-' + t + ' · permit akan expired', body: permitName(d.key) + ' · ' + (d.blockId || d.clusterId) + (d.stage ? ' · tahap ' + d.stage : '') + ' · sisa ' + left + ' hari (' + fmtDate(d.expiresAt) + ')', aud: ['permit', 'supervisor', 'contractor'], blockId: d.blockId, contractorId: (db.units.find(x => x.blockId === d.blockId) || {}).contractorId, link: { route: 'permits', id: d.id }, channel: 'push' });
        }
      });
      db.findings.forEach(f => {
        if (f.status !== 'Assigned' || !f.dueDate || f.dueDate >= db.today) return;
        f.overdueNotified = f.overdueNotified || [];
        if (f.overdueNotified.indexOf(f.dueDate) >= 0) return;
        f.overdueNotified.push(f.dueDate); sum.overdue++;
        notify({ title: 'Temuan lewat due date · ' + (f.unitId || fBlock(f)), body: f.id + ' · ' + f.severity + ' · due ' + fmtDate(f.dueDate), aud: f.severity === 'Critical' ? ['supervisor', 'hse', 'management', 'contractor'] : ['supervisor', 'contractor'], blockId: fBlock(f), contractorId: f.contractorId, link: { route: 'finding', id: f.id }, channel: 'push' });
      });
      const late = db.inspections.filter(i => i.status === 'Submitted' && ageHours(i.submittedAt) > db.params.reviewSlaHours);
      const byBlock = {};
      late.forEach(i => { const b = unitById(i.unitId).blockId; byBlock[b] = (byBlock[b] || 0) + 1; });
      Object.keys(byBlock).forEach(b => { sum.reviews += byBlock[b]; notify({ title: 'Review melewati SLA · ' + b, body: byBlock[b] + ' inspeksi menunggu lebih dari ' + db.params.reviewSlaHours + ' jam.', aud: ['supervisor'], blockId: b, link: { route: 'review' } }); });
      Object.values(dv.hse).forEach(h => {
        if (h.daysSinceLast == null || h.daysSinceLast >= 7) { sum.hseDue++; notify({ title: 'Inspeksi HSE terjadwal jatuh tempo', body: contractorById(h.cid).name + ' · inspeksi terakhir ' + (h.last ? fmtDate(h.last.at) : 'belum ada') + '.', aud: ['hse'], link: { route: 'hse' } }); }
      });
      db.meta.lastJob = db.today + 'T06:00';
      audit('job_daily', 'job-06.00', sum.reminders + ' pengingat · ' + sum.expired + ' expired · ' + sum.overdue + ' temuan lewat due · ' + sum.reviews + ' review lewat SLA · ' + sum.hseDue + ' jadwal HSE', { who: 'Sistem (job 06.00)' });
    });
    if (!silentCommit) commit();
    return ok('Job harian selesai: ' + sum.reminders + ' pengingat expiry, ' + sum.expired + ' permit expired, ' + sum.overdue + ' temuan lewat due, ' + sum.reviews + ' review lewat SLA, ' + sum.hseDue + ' jadwal HSE jatuh tempo.', { sum });
  }
  function advanceDays(n) {
    const tot = { reminders: 0, expired: 0, overdue: 0 };
    for (let k = 0; k < n; k++) {
      db.today = addDays(db.today, 1);
      const r = runDailyJob(true);
      Object.keys(tot).forEach(x => { tot[x] += r.sum[x]; });
    }
    commit();
    return ok('Tanggal simulasi maju ke ' + fmtDate(db.today) + '. Job harian: ' + tot.reminders + ' pengingat, ' + tot.expired + ' permit expired (inspeksi tahapnya terkunci), ' + tot.overdue + ' temuan lewat due.');
  }

  /* ——————————————————— aksi: sinkronisasi & import ——————————————————— */
  function nextInspector(blockId) {
    const pool = (db.inspectorsPool || []).concat(db.users.filter(u => u.persona === 'inspector').map(u => ({ id: u.id, name: u.name })));
    const load2 = {};
    db.units.forEach(u => { load2[u.inspectorId] = (load2[u.inspectorId] || 0) + 1; });
    const sorted = pool.slice().sort((a, b) => (load2[a.id] || 0) - (load2[b.id] || 0));
    return sorted[0] || { id: 'x0', name: 'Belum ditugaskan' };
  }
  function makeUnit(code, clusterId, block, houseTypeId, spkId, contractorId, insp) {
    const tpl = publishedTpl(houseTypeId);
    const wbs = {}, qa = {};
    C().stages.forEach(s => { wbs[s.code] = s.wbs.map(() => 0); qa[s.code] = '-'.repeat(s.qa.length); });
    const n = Number(code.replace(/^.*?(\d+)$/, '$1')) || 1;
    return {
      id: code, clusterId, block, blockId: clusterId + '-' + block, no: pad(n), houseTypeId, templateId: tpl.id, spkId, contractorId,
      inspectorId: insp.id, inspectorName: insp.name, sold: false, gps: { lat: -6.2930 + n * 0.00011, lng: 106.6460 + (n % 10) * 0.00016 }, wbs, qa, source: 'sync', syncedAt: nowStamp()
    };
  }
  function ensureCluster(clusterId, block) {
    const cl = db.clusters.find(c => c.id === clusterId);
    if (!cl) return null;
    if (cl.blocks.indexOf(block) < 0) cl.blocks.push(block);
    cl.status = 'active';
    return cl;
  }
  function newSpk(id, contractorId, clusterId, block, src, ht) {
    return { id, contractorId, blockId: clusterId + '-' + block, clusterId, block, unitIds: [], issuedAt: db.today, valuePerUnit: ht === 'T1L' ? 410 : 685, termins: [{ no: 1, pct: 25 }, { no: 2, pct: 50 }, { no: 3, pct: 75 }, { no: 4, pct: 100 }], terminClaimed: 0, certificates: [], source: src, syncedAt: nowStamp() };
  }
  function runSync() {
    if (!can('sis.admin')) return fail('Hanya Admin yang menjalankan sinkronisasi manual.');
    const res = { accepted: 0, rejected: 0, spk: 0 };
    if (!db.spks.find(s => s.blockId === 'CPK-A')) {
      ensureCluster('CPK', 'A');
      const spk = newSpk('SPK-2026-041', 'CTR-02', 'CPK', 'A', 'SPK API (simulasi)', 'T2L');
      const a = nextInspector('CPK-A');
      for (let n = 1; n <= 24; n++) { const code = 'CPK-A' + pad(n); db.units.push(makeUnit(code, 'CPK', 'A', 'T2L', spk.id, 'CTR-02', a)); spk.unitIds.push(code); }
      db.spks.push(spk);
      res.accepted = 24; res.spk = 1; res.rejected = 1;
      db.rejectedRows.unshift({ at: nowStamp(), source: 'SPK API', row: 'SPK-2026-041 · CPK-A25', reason: 'Kode unit tidak dikenal di master unit' });
      notify({ title: 'SPK baru tersinkron · ' + spk.id, body: '24 unit Cempaka Blok A masuk SIS. Blok baru belum punya QC Supervisor dan permit tahap 01 belum diajukan.', aud: ['admin', 'management', 'permit'], link: { route: 'admin-assign' } });
    }
    db.meta.lastSync = nowStamp();
    db.meta.lastSyncResult = res;
    audit('sync_run', 'SPK+master', res.accepted + ' unit diterima · ' + res.rejected + ' ditolak · ' + res.spk + ' SPK baru');
    commit();
    return ok(res.spk ? 'Sinkronisasi selesai: 1 SPK baru, 24 unit diterima, 1 baris ditolak. Atur QC Supervisor dan ajukan permit tahap 01 untuk blok CPK-A.' : 'Sinkronisasi selesai: tidak ada perubahan dari sistem sumber.', { res });
  }
  function parseCsv(text) {
    const rows = [];
    text.replace(/\r/g, '').split('\n').forEach(line => {
      if (!line.trim()) return;
      const out = []; let cur = '', q = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; }
        else if (ch === '"') q = true;
        else if (ch === ',' || ch === ';') { out.push(cur.trim()); cur = ''; }
        else cur += ch;
      }
      out.push(cur.trim());
      rows.push(out);
    });
    return rows;
  }
  function importCsv(text, fileName) {
    if (!can('sis.admin')) return fail('Hanya Admin yang bisa import SPK.');
    const rows = parseCsv(text || '');
    if (rows.length < 2) return fail('File kosong atau hanya berisi header.');
    const head = rows[0].map(h => h.toLowerCase());
    const col = (name) => head.indexOf(name);
    const miss = ['spk_no', 'kontraktor', 'kode_unit', 'cluster', 'blok', 'tipe_rumah'].filter(n => col(n) < 0);
    if (miss.length) return fail('Kolom wajib tidak ada: ' + miss.join(', ') + '. Unduh template CSV.');
    const res = { accepted: 0, updated: 0, rejected: 0, spkNew: 0 };
    rows.slice(1).forEach((r, k) => {
      const v = (n) => (r[col(n)] || '').trim();
      const spkNo = v('spk_no'), ctrName = v('kontraktor'), code = v('kode_unit').toUpperCase(), clusterId = v('cluster').toUpperCase(), block = v('blok').toUpperCase(), ht = v('tipe_rumah').toUpperCase();
      const rej = (reason) => { res.rejected++; db.rejectedRows.unshift({ at: nowStamp(), source: fileName || 'Import CSV', row: 'Baris ' + (k + 2) + ' · ' + (code || '—'), reason }); };
      if (!spkNo || !code || !clusterId || !block) return rej('Kolom wajib kosong');
      if (!db.clusters.find(c => c.id === clusterId)) return rej('Cluster ' + clusterId + ' tidak dikenal di master lokasi');
      if (!db.houseTypes.find(h => h.id === ht)) return rej('Tipe rumah ' + ht + ' tidak ada (pakai ' + db.houseTypes.map(h => h.id).join('/') + ')');
      if (!publishedTpl(ht)) return rej('Tipe rumah ' + ht + ' belum punya template Published (tipe rumah wajib siap sebelum unit bisa diinspeksi)');
      if (code.indexOf(clusterId + '-' + block) !== 0) return rej('Kode unit tidak sesuai cluster/blok (contoh: ' + clusterId + '-' + block + '01)');
      let ctr = db.contractors.find(c => c.name.toLowerCase() === ctrName.toLowerCase());
      if (!ctr) { ctr = { id: 'CTR-' + pad(db.contractors.length + 1), name: ctrName || 'Kontraktor baru', pic: '—', printList: false }; db.contractors.push(ctr); }
      ensureCluster(clusterId, block);
      let spk = db.spks.find(s => s.id === spkNo);
      if (!spk) { spk = newSpk(spkNo, ctr.id, clusterId, block, 'Import CSV', ht); db.spks.push(spk); res.spkNew++; }
      const ex = unitById(code);
      if (ex) {
        if (ex.spkId !== spkNo) { ex.spkId = spkNo; ex.contractorId = ctr.id; res.updated++; }
        if (spk.unitIds.indexOf(code) < 0) spk.unitIds.push(code);
        return;
      }
      db.units.push(makeUnit(code, clusterId, block, ht, spkNo, ctr.id, nextInspector(clusterId + '-' + block)));
      spk.unitIds.push(code);
      res.accepted++;
    });
    db.meta.lastSync = nowStamp();
    db.meta.lastSyncResult = { accepted: res.accepted, rejected: res.rejected, spk: res.spkNew };
    audit('import_csv', fileName || 'CSV', res.accepted + ' unit baru · ' + res.updated + ' diperbarui · ' + res.rejected + ' ditolak · ' + res.spkNew + ' SPK baru');
    commit();
    return ok('Import selesai: ' + res.accepted + ' unit baru, ' + res.updated + ' diperbarui, ' + res.rejected + ' baris ditolak.', { res });
  }

  /* ——————————————————— aksi: tipe rumah & template ——————————————————— */
  function tplTotal(t) { return Math.round(t.stages.filter(s => s.active).reduce((a, s) => a + Number(s.bobot || 0), 0) * 100) / 100; }
  function newHouseType(name, floors, baseId) {
    if (!can('sis.template.manage')) return fail('Hanya Admin yang mengelola tipe rumah.');
    if (!name || !name.trim()) return fail('Nama tipe rumah wajib diisi.');
    const id = 'TR' + pad(db.houseTypes.length + 1);
    const base = publishedTpl(baseId) || db.templates[0];
    db.houseTypes.push({ id, name: name.trim(), floors: Number(floors) || 1 });
    const t = { id: 'TPL-' + id + '-1', houseTypeId: id, version: 1, status: 'Draft', createdBy: user().name, publishedBy: null, publishedAt: null, note: 'Disalin dari ' + base.id + ' — sesuaikan tahapan & bobot dengan desain', stages: base.stages.map(s => ({ ...s })) };
    db.templates.push(t);
    audit('housetype_create', id, name.trim() + ' · draft template dari ' + base.id);
    commit();
    return ok('Tipe rumah ' + name.trim() + ' dibuat dengan draft template v1. Publish template sebelum unit tipe ini bisa diimpor & diinspeksi.', { id, tplId: t.id });
  }
  function newTemplateVersion(houseTypeId) {
    if (!can('sis.template.manage')) return fail('Hanya Admin yang mengelola template.');
    if (db.templates.find(t => t.houseTypeId === houseTypeId && t.status === 'Draft')) return fail('Sudah ada draft untuk tipe rumah ini. Lanjutkan atau buang draft itu dulu.');
    const pub = publishedTpl(houseTypeId);
    const maxV = Math.max.apply(null, db.templates.filter(t => t.houseTypeId === houseTypeId).map(t => t.version));
    const t = { id: 'TPL-' + houseTypeId + '-' + (maxV + 1), houseTypeId, version: maxV + 1, status: 'Draft', createdBy: user().name, publishedBy: null, publishedAt: null, note: '', stages: pub.stages.map(s => ({ ...s })) };
    db.templates.push(t);
    audit('template_draft', t.id, 'Draft v' + t.version + ' dibuat dari v' + pub.version);
    commit();
    return ok('Draft v' + t.version + ' dibuat.', { id: t.id });
  }
  function setTemplateStage(tplId, code, patch) {
    const t = tplById(tplId);
    if (!t || t.status !== 'Draft') return fail('Hanya draft yang bisa diedit.');
    if (!can('sis.template.manage')) return fail('Hanya Admin yang mengelola template.');
    const s = t.stages.find(x => x.code === code);
    if ('bobot' in patch) { const v = Number(patch.bobot); s.bobot = isFinite(v) && v >= 0 ? Math.round(v * 100) / 100 : 0; }
    if ('active' in patch) { s.active = !!patch.active; if (!s.active) s.bobot = 0; }
    commit();
    return ok('');
  }
  function setTemplateNote(tplId, note) { const t = tplById(tplId); if (t && t.status === 'Draft') { t.note = note; commit(); } return ok(''); }
  function publishTemplate(tplId) {
    const t = tplById(tplId);
    if (!t || t.status !== 'Draft') return fail('Hanya draft yang bisa dipublikasikan.');
    if (!can('sis.template.manage')) return fail('Hanya Admin yang mengelola template.');
    const tot = tplTotal(t);
    if (Math.abs(tot - 100) > 0.01) return fail('Total bobot ' + tot.toFixed(2) + '%. Template hanya bisa dipublikasikan bila total tepat 100%.');
    if (t.stages.some(s => s.active && !(s.bobot > 0))) return fail('Setiap tahapan aktif harus punya bobot lebih dari 0.');
    const prev = publishedTpl(t.houseTypeId);
    if (prev) { prev.status = 'Archived'; prev.archivedAt = nowStamp(); }
    t.status = 'Published'; t.publishedBy = user().name; t.publishedAt = nowStamp();
    audit('template_publish', t.id, 'v' + t.version + ' dipublikasikan (Σ 100%). Unit berjalan tetap di versi lama.');
    notify({ title: 'Template v' + t.version + ' dipublikasikan', body: (db.houseTypes.find(h => h.id === t.houseTypeId) || {}).name + '. Berlaku untuk unit dari SPK baru.', aud: ['admin', 'supervisor', 'management'], link: { route: 'admin-template' } });
    commit();
    return ok('Template v' + t.version + ' Published. Unit yang sedang berjalan tetap memakai versi saat SPK ditarik.');
  }
  function discardDraft(tplId) {
    const t = tplById(tplId);
    if (!t || t.status !== 'Draft') return fail('Bukan draft.');
    if (t.version === 1 && !db.templates.some(x => x !== t && x.houseTypeId === t.houseTypeId)) db.houseTypes = db.houseTypes.filter(h => h.id !== t.houseTypeId || db.units.some(u => u.houseTypeId === h.id));
    db.templates = db.templates.filter(x => x !== t);
    audit('template_discard', t.id, 'Draft dibuang');
    commit();
    return ok('Draft v' + t.version + ' dibuang.');
  }

  /* ——————————————————— aksi: admin, termin, notifikasi ——————————————————— */
  function setParam(key, value) {
    if (!can('sis.admin')) return fail('Hanya Admin yang mengubah parameter.');
    const before = JSON.stringify(db.params[key]);
    db.params[key] = value;
    audit('param_change', key, before + ' → ' + JSON.stringify(value), { diff: { before, after: JSON.stringify(value) } });
    commit();
    return ok('Parameter ' + key + ' disimpan.');
  }
  function toggleBlock(uid, blockId) {
    if (!can('sis.admin')) return fail('Hanya Admin yang mengatur assignment blok.');
    const u = db.users.find(x => x.id === uid);
    if (!u) return fail('User tidak ditemukan.');
    u.blocks = u.blocks || [];
    const i = u.blocks.indexOf(blockId);
    if (i >= 0) u.blocks.splice(i, 1); else u.blocks.push(blockId);
    audit('block_assign', u.name, (i >= 0 ? 'Lepas ' : 'Tambah ') + blockId);
    commit();
    return ok((i >= 0 ? blockId + ' dilepas dari ' : blockId + ' ditugaskan ke ') + u.name + '.');
  }
  function assignUnits(unitIds, inspectorId) {
    if (!can('sis.admin')) return fail('Hanya Admin yang mengatur penugasan unit.');
    const pool = (db.inspectorsPool || []).concat(db.users.filter(u => u.persona === 'inspector').map(u => ({ id: u.id, name: u.name })));
    const insp = pool.find(p => p.id === inspectorId);
    if (!insp) return fail('Inspector tidak ditemukan.');
    unitIds.forEach(id => { const u = unitById(id); if (u) { u.inspectorId = insp.id; u.inspectorName = insp.name; } });
    audit('unit_assign', insp.name, unitIds.length + ' unit: ' + unitIds.slice(0, 5).join(', ') + (unitIds.length > 5 ? '…' : ''));
    commit();
    return ok(unitIds.length + ' unit ditugaskan ke ' + insp.name + '.');
  }
  function inviteUser(f) {
    if (!can('sis.admin')) return fail('Hanya Admin yang menambah user.');
    if (PRIV.indexOf(f.persona) >= 0 && user().persona !== 'superadmin') return fail('Hanya Super Admin yang bisa memberi role ' + PERSONA_LABEL[f.persona] + '.');
    if (!f.name || !f.name.trim()) return fail('Nama wajib diisi.');
    const id = 'u' + (db.users.length + 1) + '-' + Date.now().toString(36).slice(-3);
    db.users.push({ id, name: f.name.trim(), title: PERSONA_LABEL[f.persona], persona: f.persona, company: f.company || 'Asthara', contractorId: f.contractorId || null, blocks: f.persona === 'contractor' ? [] : (['inspector', 'supervisor'].indexOf(f.persona) >= 0 ? [] : ['*']) });
    audit('user_invite', f.name.trim(), PERSONA_LABEL[f.persona] + ' · paket permission Keycloak');
    commit();
    return ok(f.name.trim() + ' ditambahkan sebagai ' + PERSONA_LABEL[f.persona] + '. Atur blok di Assignment bila perlu.');
  }
  /* ——————————————————— role, cakupan & permission pengguna ———————————————————
     Aturan: perlu sis.admin; akun Admin/Super Admin dan pemberian role itu hanya oleh Super Admin;
     tidak bisa mengubah role/permission sendiri; Super Admin terakhir tidak bisa diturunkan;
     permission kustom per pengguna hanya oleh Super Admin. Di produksi perubahan disinkronkan ke Keycloak. */
  const PRIV = ['admin', 'superadmin'];
  function accessRule(target, persona) {
    const me = user();
    if (!can('sis.admin')) return 'Hanya Admin dan Super Admin yang mengatur akses pengguna.';
    if (!target) return 'User tidak ditemukan.';
    const isSuper = me.persona === 'superadmin';
    if (!isSuper && PRIV.indexOf(target.persona) >= 0) return 'Akun ' + PERSONA_LABEL[target.persona] + ' hanya bisa diubah Super Admin.';
    if (!isSuper && persona && PRIV.indexOf(persona) >= 0) return 'Hanya Super Admin yang bisa memberi role ' + PERSONA_LABEL[persona] + '.';
    return null;
  }
  function canEditAccess(target) { return !accessRule(target); }
  function accessBlockReason(target) { return accessRule(target); }
  function sameSet(a, b) { a = a || []; b = b || []; return a.length === b.length && a.every(x => b.indexOf(x) >= 0); }
  function allBlockIds() { const out = []; db.clusters.forEach(c => c.blocks.forEach(b => out.push(c.id + '-' + b))); return out; }
  function updateUserAccess(uid, f) {
    const me = user();
    const u = db.users.find(x => x.id === uid);
    const err = accessRule(u, f.persona);
    if (err) return fail(err);
    const persona = f.persona || u.persona;
    if (!PERSONA_LABEL[persona]) return fail('Role tidak dikenal.');
    const self = u.id === me.id;
    if (self && persona !== u.persona) return fail('Anda tidak bisa mengubah role akun sendiri. Minta Super Admin lain.');
    if (u.persona === 'superadmin' && persona !== 'superadmin' && db.users.filter(x => x.persona === 'superadmin').length <= 1) return fail('Minimal harus ada satu Super Admin.');
    if (persona === 'contractor' && !db.contractors.some(c => c.id === f.contractorId)) return fail('Pilih kontraktor untuk role Kontraktor.');
    const name = u.name;
    const diff = [];
    // role & identitas
    if (persona !== u.persona) diff.push('role ' + PERSONA_LABEL[u.persona] + ' → ' + PERSONA_LABEL[persona]);
    let title = String(f.title == null ? u.title : f.title).trim();
    if (!title) title = PERSONA_LABEL[persona];
    else if (persona !== u.persona && title.indexOf(PERSONA_LABEL[u.persona]) === 0) title = PERSONA_LABEL[persona] + title.slice(PERSONA_LABEL[u.persona].length);
    if (title !== u.title) diff.push('jabatan');
    let company = String(f.company == null ? u.company : f.company).trim() || 'Asthara';
    let contractorId = null;
    if (persona === 'contractor') { contractorId = f.contractorId; company = contractorById(contractorId).name; }
    if (company !== u.company || (contractorId || null) !== (u.contractorId || null)) diff.push(persona === 'contractor' ? 'kontraktor ' + company : 'perusahaan');
    // cakupan (ABAC)
    let blocks;
    if (persona === 'contractor') blocks = [];
    else if (persona === 'superadmin' || f.scope === 'all') blocks = ['*'];
    else {
      const valid = allBlockIds();
      blocks = (f.blocks || []).filter(b => valid.indexOf(b) >= 0);
      blocks.sort((a, b) => valid.indexOf(a) - valid.indexOf(b));
    }
    if (!sameSet(blocks, u.blocks || [])) diff.push('cakupan ' + (persona === 'contractor' ? 'SPK kontraktor' : blocks[0] === '*' ? 'semua blok' : blocks.length ? blocks.join(', ') : 'kosong'));
    // permission (RBAC)
    let perms = u.perms || null;
    if (f.permMode === 'pack' || persona === 'superadmin') perms = null;
    if (f.permMode === 'custom' && persona !== 'superadmin') {
      if (me.persona !== 'superadmin') return fail('Permission kustom per pengguna hanya bisa diatur Super Admin.');
      if (self) return fail('Anda tidak bisa mengubah permission akun sendiri.');
      const all = Object.keys(PERM_LABEL);
      const pick = all.filter(x => (f.perms || []).indexOf(x) >= 0);
      if (!pick.length) return fail('Pilih minimal satu permission, atau kembalikan ke paket role.');
      perms = sameSet(pick, packOf(persona)) ? null : pick;
    }
    const before = u.persona === 'superadmin' ? PACKS.superadmin : (u.perms || packOf(u.persona));
    const after = persona === 'superadmin' ? PACKS.superadmin : (perms || packOf(persona));
    if (!sameSet(before, after) || !!perms !== !!u.perms) diff.push(perms ? 'permission kustom (' + perms.length + ')' : 'permission ikut paket ' + PERSONA_LABEL[persona]);
    if (!diff.length) return ok('Tidak ada perubahan.');
    u.persona = persona; u.title = title; u.company = company; u.contractorId = contractorId; u.blocks = blocks;
    if (perms) u.perms = perms; else delete u.perms;
    audit('user_access', name, diff.join(' · ') + ' · sinkron ke Keycloak');
    commit();
    return ok('Akses ' + name + ' diperbarui: ' + diff.join(', ') + '.');
  }
  function setPackPerm(persona, perm, on) {
    if (user().persona !== 'superadmin') return fail('Hanya Super Admin yang mengubah paket permission role.');
    if (persona === 'superadmin') return fail('Super Admin selalu memegang semua permission.');
    if (!PACKS[persona] || !PERM_LABEL[perm]) return fail('Role atau permission tidak dikenal.');
    const cur = packOf(persona).slice();
    const i = cur.indexOf(perm);
    if (on && i < 0) cur.push(perm); else if (!on && i >= 0) cur.splice(i, 1); else return ok('Tidak ada perubahan.');
    db.packs = db.packs || {};
    const order = Object.keys(PERM_LABEL);
    cur.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    if (sameSet(cur, PACKS[persona])) delete db.packs[persona]; else db.packs[persona] = cur;
    const n = db.users.filter(x => x.persona === persona && !x.perms).length;
    audit('pack_change', PERSONA_LABEL[persona], (on ? 'Tambah ' : 'Cabut ') + perm + ' · ' + n + ' pengguna terdampak');
    commit();
    return ok(PERSONA_LABEL[persona] + ': ' + perm + (on ? ' ditambahkan' : ' dicabut') + '. Berlaku untuk ' + n + ' pengguna.');
  }
  function resetPacks() {
    if (user().persona !== 'superadmin') return fail('Hanya Super Admin yang mengubah paket permission role.');
    const n = db.packs ? Object.keys(db.packs).length : 0;
    if (!n) return ok('Paket permission sudah default.');
    delete db.packs;
    audit('pack_change', 'Semua role', 'Reset paket permission ke default (' + n + ' role)');
    commit();
    return ok('Paket permission ' + n + ' role dikembalikan ke default.');
  }
  function packChanged(persona) { return !!(db.packs && db.packs[persona]); }

  /* ——————————————————— akun pengguna (profil & password) ———————————————————
     Di produksi, password dikelola SSO Keycloak Asthara. Prototype hanya memvalidasi dan mencatat audit;
     password tidak pernah disimpan. */
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  function updateProfile(p) {
    const me = user();
    const name = String(p.name || '').trim().replace(/\s+/g, ' ');
    if (name.length < 3) return fail('Nama minimal 3 karakter.');
    if (db.users.some(u => u.id !== me.id && u.name.toLowerCase() === name.toLowerCase())) return fail('Nama ini sudah dipakai pengguna lain.');
    const email = String(p.email || '').trim();
    if (email && !EMAIL_RE.test(email)) return fail('Format email tidak valid.');
    const phone = String(p.phone || '').trim();
    if (phone && !/^\+?[0-9][0-9 ()-]{7,19}$/.test(phone)) return fail('Nomor HP tidak valid. Contoh: +62 812 3456 7890');
    const changed = [];
    if (name !== me.name) changed.push('nama');
    if ((p.title || '').trim() && p.title.trim() !== me.title) changed.push('jabatan');
    if (email !== (me.email || '')) changed.push('email');
    if (phone !== (me.phone || '')) changed.push('no. HP');
    if ('avatar' in p && (p.avatar || null) !== (me.avatar || null)) changed.push(p.avatar ? 'foto profil' : 'hapus foto');
    if (!changed.length) return ok('Tidak ada perubahan.');
    if (name !== me.name) db.units.forEach(u => { if (u.inspectorId === me.id) u.inspectorName = name; });
    me.name = name;
    if ((p.title || '').trim()) me.title = p.title.trim();
    me.email = email || null;
    me.phone = phone || null;
    if ('avatar' in p) me.avatar = p.avatar || null;
    audit('profile_update', me.name, 'Ubah ' + changed.join(', '));
    commit();
    return ok('Profil diperbarui: ' + changed.join(', ') + '.');
  }
  function passwordIssues(pw) {
    const out = [];
    if (pw.length < 8) out.push('minimal 8 karakter');
    if (!/[A-Z]/.test(pw)) out.push('huruf besar');
    if (!/[a-z]/.test(pw)) out.push('huruf kecil');
    if (!/[0-9]/.test(pw)) out.push('angka');
    return out;
  }
  function changePassword(current, next, confirm) {
    const me = user();
    if (!current) return fail('Isi password saat ini.');
    const issues = passwordIssues(next || '');
    if (issues.length) return fail('Password baru belum memenuhi syarat: ' + issues.join(', ') + '.');
    if (next === current) return fail('Password baru harus berbeda dari password saat ini.');
    if (next !== confirm) return fail('Konfirmasi password tidak sama.');
    me.pwdChangedAt = nowStamp();
    audit('password_change', me.name, 'Password diubah dari halaman akun');
    commit();
    return ok('Password diperbarui. Di produksi, perubahan dikirim ke SSO Keycloak Asthara.');
  }
  function requestPasswordReset(email) {
    const e = String(email || '').trim();
    if (!EMAIL_RE.test(e)) return fail('Masukkan email yang valid.');
    const target = db.users.find(u => (u.email || '').toLowerCase() === e.toLowerCase());
    if (target) { target.pwdResetAt = nowStamp(); audit('password_reset_request', target.name, 'Tautan reset dikirim ke ' + e); commit(); }
    /* pesan sama untuk email terdaftar maupun tidak, supaya daftar akun tidak bisa ditebak */
    return ok('Bila ' + e + ' terdaftar, tautan reset password sudah dikirim (simulasi). Tautan berlaku 30 menit.');
  }
  function adminResetPassword(userId) {
    if (!can('sis.admin')) return fail('Hanya Admin yang bisa me-reset password pengguna lain.');
    const t = db.users.find(u => u.id === userId);
    if (!t) return fail('Pengguna tidak ditemukan.');
    if (t.id === user().id) return fail('Untuk akun sendiri, gunakan Pengaturan akun › Keamanan.');
    t.pwdResetAt = nowStamp();
    audit('password_reset_admin', t.name, 'Reset password oleh ' + user().name);
    commit();
    return ok('Tautan reset password dikirim ke ' + (t.email || t.name) + '. Pengguna wajib membuat password baru saat login berikutnya.');
  }
  function recordCertificate(spkIds) {
    if (!can('sis.termin.record')) return fail('Hanya QS/Finance yang mencatat sertifikat pembayaran.');
    const dv = derive();
    const ready = spkIds.filter(id => dv.spks[id] && dv.spks[id].termin.state === 'ready');
    if (!ready.length) return fail('Tidak ada SPK dengan termin siap ditagih.');
    const allU = [];
    ready.forEach(id => spkById(id).unitIds.forEach(u => allU.push(u)));
    withTransitions(allU, () => {
      ready.forEach(id => {
        const s = spkById(id);
        const no = s.terminClaimed + 1;
        s.terminClaimed = no;
        s.certificates = s.certificates || [];
        s.certificates.push({ no, at: db.today, by: user().name });
        audit('termin_certificate', id, 'Sertifikat QS termin ' + no + ' dicatat (diterbitkan di luar SIS)');
        notify({ title: 'Sertifikat QS termin ' + no + ' dicatat · ' + id, body: 'Termin berikutnya mulai dipantau.', aud: ['contractor', 'management'], contractorId: s.contractorId, link: { route: 'spk', id }, channel: 'push' });
      });
    });
    commit();
    return ok('Sertifikat termin dicatat untuk ' + ready.length + ' SPK. Sertifikat tetap diterbitkan QS di luar SIS.');
  }
  function resolveRejected(i) {
    if (!can('sis.admin')) return fail('Hanya Admin.');
    const row = db.rejectedRows[i];
    if (!row) return fail('Baris tidak ditemukan.');
    db.rejectedRows.splice(i, 1);
    audit('sync_row_resolved', row.row, row.reason);
    commit();
    return ok('Baris ' + row.row + ' ditandai selesai.');
  }
  function markRead(id) { db.read[user().id + '|' + id] = true; commit(); }
  function markAllRead() { myNotifs().forEach(n => { db.read[user().id + '|' + n.id] = true; }); commit(); return ok('Semua notifikasi ditandai sudah dibaca.'); }
  function logExport(kind, n) { audit('export', kind, n + ' baris'); commit(); }

  load();

  SIS.core = {
    get db() { return db; }, get version() { return version; },
    subscribe, commit, resetDemo, derive, D, user, setUser, can, inScope, visibleUnit, visibleUnits, findingVisible, spkVisible, permsOf, packOf, packChanged, canEditAccess, accessBlockReason, allBlockIds,
    PACKS, PERM_LABEL, PERSONA_LABEL, CHANNEL_LABEL, passwordIssues, STATUS, STATUS_ORDER, EFF_LABEL, GATE_OK,
    unitById, tplById, spkById, contractorById, clusterById, stageByCode, publishedTpl, permitName, permitMeta, hseName, hseGroupOf, hseScoreOf, currentDoc, docEff, tplTotal, fBlock, stageGate,
    supervisorsOf, canReview, findingRole, findingTodo, myNotifs, unreadCount, isRead, notifVisible, parseCsv,
    util: { pad, addDays, daysBetween, fmtDate, fmtDateShort, fmtDT, fmtAge, ageHours, fmtPct, nowStamp },
    act: {
      submitInspection, undoInspection, approveInspection, bulkApprove, rejectInspection, correctUnit,
      submitHseInspection, undoHseInspection,
      assignFinding, rectifyFinding, reinspectFinding,
      uploadPermit, verifyPermit, rejectPermit,
      runDailyJob, advanceDays, runSync, importCsv,
      newHouseType, newTemplateVersion, setTemplateStage, setTemplateNote, publishTemplate, discardDraft,
      setParam, toggleBlock, assignUnits, inviteUser, updateUserAccess, setPackPerm, resetPacks, updateProfile, changePassword, requestPasswordReset, adminResetPassword, recordCertificate, resolveRejected, markRead, markAllRead, logExport
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
