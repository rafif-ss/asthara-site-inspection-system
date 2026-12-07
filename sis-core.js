/* Asthara SIS · core: store, aturan bisnis (blueprint 3.3), aksi, job terjadwal.
   Semua angka resmi (progress, status, skor, sinyal termin, siap ST1) diturunkan dari data
   yang sudah di-approve. UI memanggil SIS.core.act.* lalu store memberi tahu React. */
(function (g) {
  'use strict';
  const SIS = g.SIS = g.SIS || {};
  const C = () => g.SIS_STAGE_CATALOG;
  const DB_KEY = 'sis_asthara_db_v4';

  /* ——————————————————— util tanggal ——————————————————— */
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  function pad(n, w) { return String(n).padStart(w || 2, '0'); }
  function addDays(iso, n) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + n);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function daysBetween(a, b) {
    return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const p = iso.slice(0, 10).split('-');
    return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1] + ' ' + p[0];
  }
  function fmtDateShort(iso) {
    if (!iso) return '—';
    const p = iso.slice(0, 10).split('-');
    return Number(p[2]) + ' ' + MONTHS[Number(p[1]) - 1];
  }
  function fmtDT(st) {
    if (!st) return '—';
    return fmtDateShort(st) + (st.length > 10 ? ', ' + st.slice(11, 16) : '');
  }
  function clockNow() {
    const d = new Date();
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function nowStamp() { return db.today + 'T' + clockNow(); }
  function stampMs(st) { return new Date(st.length > 10 ? st + ':00' : st + 'T00:00:00').getTime(); }
  function ageHours(st) { return st ? Math.max(0, (stampMs(nowStamp()) - stampMs(st)) / 3600000) : 0; }
  function fmtAge(st) {
    const h = ageHours(st);
    if (h < 1) return 'baru saja';
    if (h < 24) return Math.floor(h) + ' jam lalu';
    const d = Math.floor(h / 24);
    return d + ' hari lalu';
  }
  function fmtPct(x) {
    if (x == null || !isFinite(x)) return '—';
    const r = Math.round(x);
    if (r === 100 && x < 99.95) return '99%';
    return r + '%';
  }

  /* ——————————————————— store ——————————————————— */
  let db = null;
  let version = 0;
  let cache = null;
  let userId = null;
  const subs = new Set();
  let saveTimer = null;

  function load() {
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(DB_KEY) || 'null'); } catch (e) { stored = null; }
    db = stored && stored.schema === 4 ? stored : g.SIS_buildSeed();
    version++;
    cache = null;
  }
  function persistNow() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
    catch (e) {
      /* Kuota penuh (biasanya foto unggahan): buang foto data-URL lama lalu coba lagi */
      try {
        db.inspections.forEach(i => { i.photos = (i.photos || []).map(p => (p.indexOf('data:') === 0 ? g.SIS_PHOTOS[0] : p)); });
        localStorage.setItem(DB_KEY, JSON.stringify(db));
      } catch (e2) { /* biarkan in-memory */ }
    }
  }
  function commit() {
    version++;
    cache = null;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persistNow, 250);
    subs.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  function subscribe(fn) { subs.add(fn); return () => subs.delete(fn); }
  function resetDemo() {
    try { localStorage.removeItem(DB_KEY); } catch (e) { /* ignore */ }
    db = g.SIS_buildSeed();
    commit();
  }

  /* ——————————————————— akses (ABAC preview) ——————————————————— */
  const PERM_LABEL = {
    'sis.unit.read': 'Lihat unit & matrix',
    'sis.inspection.pq': 'Inspeksi progress & quality',
    'sis.inspection.hse': 'Inspeksi HSE',
    'sis.inspection.undo': 'Batalkan kiriman sendiri',
    'sis.inspection.review': 'Review & approve inspeksi',
    'sis.inspection.correct': 'Koreksi salah unit',
    'sis.finding.assign': 'Tugaskan temuan',
    'sis.finding.rectify': 'Catat perbaikan (atas nama kontraktor)',
    'sis.finding.close': 'Re-inspeksi & tutup temuan',
    'sis.permit.upload': 'Unggah dokumen permit',
    'sis.permit.verify': 'Verifikasi permit & expiry',
    'sis.termin.read': 'Lihat status termin',
    'sis.termin.record': 'Catat sertifikat QS',
    'sis.template.manage': 'Kelola template & bobot',
    'sis.admin': 'Sinkronisasi, assignment, parameter',
    'sis.export': 'Export Excel/CSV',
    'sis.audit.read': 'Lihat audit log'
  };
  const PACKS = {
    inspector: ['sis.unit.read', 'sis.inspection.pq', 'sis.inspection.undo', 'sis.finding.rectify', 'sis.permit.upload'],
    supervisor: ['sis.unit.read', 'sis.inspection.pq', 'sis.inspection.undo', 'sis.inspection.review', 'sis.inspection.correct', 'sis.finding.assign', 'sis.finding.rectify', 'sis.finding.close', 'sis.permit.upload', 'sis.termin.read', 'sis.export'],
    hse: ['sis.unit.read', 'sis.inspection.hse', 'sis.inspection.undo', 'sis.inspection.correct', 'sis.finding.assign', 'sis.finding.rectify', 'sis.finding.close', 'sis.export'],
    permit: ['sis.unit.read', 'sis.permit.upload', 'sis.permit.verify', 'sis.export'],
    contractor: ['sis.unit.read', 'sis.termin.read', 'sis.export'],
    management: ['sis.unit.read', 'sis.termin.read', 'sis.export', 'sis.audit.read'],
    finance: ['sis.unit.read', 'sis.termin.read', 'sis.termin.record', 'sis.export'],
    admin: ['sis.unit.read', 'sis.template.manage', 'sis.admin', 'sis.export', 'sis.audit.read', 'sis.termin.read', 'sis.permit.upload']
  };
  const PERSONA_LABEL = {
    inspector: 'Inspector', supervisor: 'QC Supervisor', hse: 'HSE Officer', permit: 'Permit Verifier',
    contractor: 'Kontraktor', management: 'Management', finance: 'QS / Finance', admin: 'Admin'
  };
  function user() { return db.users.find(u => u.id === userId) || db.users[0]; }
  function setUser(id) { userId = id; }
  function permsOf(u) { return u.perms || PACKS[u.persona] || []; }
  function can(perm, u) { return permsOf(u || user()).indexOf(perm) >= 0; }
  function inScope(blockId, u) {
    u = u || user();
    if (u.persona === 'contractor') return db.units.some(x => x.blockId === blockId && x.contractorId === u.contractorId);
    return (u.blocks || []).indexOf('*') >= 0 || (u.blocks || []).indexOf(blockId) >= 0;
  }
  function visibleUnit(unit, u) {
    u = u || user();
    if (u.persona === 'contractor') return unit.contractorId === u.contractorId;
    return true;
  }
  function visibleUnits() { const u = user(); return db.units.filter(x => visibleUnit(x, u)); }

  /* ——————————————————— lookup ——————————————————— */
  const unitById = (id) => db.units.find(u => u.id === id);
  const tplById = (id) => db.templates.find(t => t.id === id);
  const spkById = (id) => db.spks.find(s => s.id === id);
  const contractorById = (id) => db.contractors.find(c => c.id === id) || { id, name: id || '—' };
  const clusterById = (id) => db.clusters.find(c => c.id === id) || { id, name: id };
  const stageByCode = (code) => C().byCode[code];
  function stagePctArr(s, arr) {
    let a = 0, b = 0;
    s.wbs.forEach((w, i) => { a += w.share * (arr[i] || 0); b += w.share; });
    return b ? a / b : 0;
  }
  function publishedTpl(houseTypeId) { return db.templates.find(t => t.houseTypeId === houseTypeId && t.status === 'Published'); }
  function permitName(key) {
    if (key === 'SLF') return 'SLF Parsial (blok)';
    if (key === 'PKKPR') return 'PKKPR Kawasan';
    if (key === 'AMDAL') return 'Persetujuan Lingkungan (AMDAL Kawasan)';
    if (key === 'PBG') return 'PBG Kolektif';
    const P = C().ptw[key];
    return P ? P[0] : key;
  }
  function permitMeta(key) {
    const inh = { SLF: ['PP 16/2021', 'Pengkaji teknis', 0], PKKPR: ['PP 21/2021', 'OSS-RBA', 0], AMDAL: ['PP 22/2021', 'SK Kelayakan Lingkungan', 0], PBG: ['PP 16/2021', 'SIMBG online check', 0] };
    if (inh[key]) return { basis: inh[key][0], method: inh[key][1], validity: 0 };
    const P = C().ptw[key];
    return P ? { basis: P[2], method: P[3], validity: P[4] } : { basis: '—', method: '—', validity: 0 };
  }
  function hseName(code) { const H = C().hse[code]; return H ? H[0] : code; }

  /* ——————————————————— turunan (derive) ——————————————————— */
  function currentDoc(list) {
    const live = list.filter(p => p.status !== 'Superseded');
    if (!live.length) return null;
    return live.sort((a, b) => b.version - a.version)[0];
  }
  function docEff(doc, stageDone, everVerified) {
    if (stageDone && everVerified) return 'closed';
    if (!doc) return 'missing';
    if (doc.status === 'Pending') return 'pending';
    if (doc.status === 'Rejected') return 'rejected';
    if (stageDone) return 'closed';
    if (doc.expiresAt && !doc.noExpiry) {
      const left = daysBetween(db.today, doc.expiresAt);
      if (left < 0) return 'expired';
      if (left <= 7) return 'expiring';
    }
    return 'valid';
  }
  const EFF_LABEL = {
    missing: ['Belum ada', 'bad'], pending: ['Menunggu verifikasi', 'wait'], rejected: ['Ditolak', 'bad'],
    closed: ['Closed', 'ok'], expired: ['Expired', 'bad'], expiring: ['Segera expired', 'wait'], valid: ['Valid', 'ok']
  };

  function derive() {
    if (cache && cache.v === version) return cache;
    const cat = C();
    const p = db.params;
    const fByUS = {}, fOpenByUnit = {}, pendByUS = {}, pendByUnit = {}, docsByKey = {}, slfByBlock = {};
    db.findings.forEach(f => {
      if (f.status === 'Closed' || f.status === 'Voided') return;
      const k = f.unitId + '|' + f.stage;
      (fByUS[k] = fByUS[k] || []).push(f);
      (fOpenByUnit[f.unitId] = fOpenByUnit[f.unitId] || []).push(f);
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
    const thr = p.hseThreshold;
    const units = {};
    const counts = { status: {}, terminReady: 0, terminBlocked: 0, st1: 0 };

    db.units.forEach(u => {
      const tpl = tplById(u.templateId);
      const stages = [];
      let wsum = 0, psum = 0;
      let openN = 0, critN = 0;
      (fOpenByUnit[u.id] || []).forEach(f => { openN++; if (f.severity === 'Critical') critN++; });
      cat.stages.forEach(s => {
        const ts = tpl.stages.find(x => x.code === s.code) || { active: false, bobot: 0 };
        const arr = u.wbs[s.code] || [];
        const pct = ts.active ? stagePctArr(s, arr) : 0;
        if (ts.active) { wsum += ts.bobot; psum += ts.bobot * pct; }
        const of = fByUS[u.id + '|' + s.code] || [];
        const oq = of.filter(f => f.kind === 'quality');
        const oh = of.filter(f => f.kind === 'hse');
        const done = pct >= 99.95;
        let status = 'none';
        if (done) status = of.length ? 'rect' : 'done';
        else if (pct > 0.05) status = 'prog';
        const qs = u.qa[s.code] || '';
        const q = { open: oq.length, crit: oq.filter(f => f.severity === 'Critical').length, status: 'none' };
        if (q.crit) q.status = 'crit';
        else if (q.open) q.status = 'warn';
        else if (qs.indexOf('P') >= 0) q.status = 'pass';
        const hs = u.hse[s.code] || '';
        const S = (hs.match(/S/g) || []).length, F = (hs.match(/F/g) || []).length;
        let score = null;
        if (S + F > 0) {
          if (p.hseFormula === 'B') score = Math.max(0, 100 - oh.reduce((a, f) => a + (p.hsePenalty[f.severity] || 0), 0));
          else score = Math.round(S / (S + F) * 100);
        }
        const h = { score, open: oh.length, status: score == null ? 'none' : score < thr ? 'below' : oh.length ? 'warn' : 'pass' };
        const pmItems = [];
        let pst = 'none';
        if (ts.active && pct > 0.05) {
          s.ptw.forEach(key => {
            const list = docsByKey[u.blockId + '|' + s.code + '|' + key] || [];
            const doc = currentDoc(list);
            const ever = list.some(x => !!x.verifiedAt && x.status !== 'Rejected');
            pmItems.push({ key, name: permitName(key), doc, eff: docEff(doc, done, ever) });
          });
          if (pmItems.some(x => x.eff === 'expired' || x.eff === 'rejected')) pst = 'expired';
          else if (pmItems.some(x => x.eff === 'missing' || x.eff === 'pending')) pst = 'pending';
          else pst = 'complete';
        }
        stages.push({
          code: s.code, name: s.name, en: s.en, active: ts.active, bobot: ts.bobot, pct, status,
          pending: pendByUS[u.id + '|' + s.code] || 0, q, h,
          p: { status: pst, items: pmItems, bad: pmItems.filter(x => x.eff === 'expired' || x.eff === 'rejected').length, wait: pmItems.filter(x => x.eff === 'missing' || x.eff === 'pending').length }
        });
      });
      const progress = wsum ? psum / wsum : 0;
      const act = stages.filter(s => s.active);
      const started = act.filter(s => s.pct > 0.05);
      const cur = act.find(s => s.pct > 0.05 && s.pct < 99.95) || act.find(s => s.pct < 99.95) || act[act.length - 1];

      /* termin */
      const spk = spkById(u.spkId);
      const T = spk ? spk.termins : [];
      let termin;
      const hseBlk = [], pmBlk = [];
      started.forEach(s => {
        if (s.h.score == null) hseBlk.push('Belum ada inspeksi HSE · ' + s.code + ' ' + s.name);
        else if (s.h.score < thr) hseBlk.push('Skor HSE ' + s.h.score + ' < ' + thr + ' · ' + s.code + ' ' + s.name);
        s.p.items.forEach(it => {
          if (it.eff === 'missing' || it.eff === 'pending' || it.eff === 'expired' || it.eff === 'rejected') pmBlk.push(it.name + ' ' + EFF_LABEL[it.eff][0].toLowerCase() + ' · ' + s.code + ' ' + s.name);
        });
      });
      const qNote = (fOpenByUnit[u.id] || []).filter(f => f.kind === 'quality').length;
      if (!spk) termin = { state: 'nospk', label: 'Belum ada SPK', blockers: [], hseBlk, pmBlk, next: null, qNote };
      else if (u.terminClaimed >= T.length) termin = { state: 'done', label: 'Semua termin diproses', blockers: [], hseBlk, pmBlk, next: null, qNote };
      else {
        const next = T[u.terminClaimed];
        const progOk = progress >= next.pct - 1e-9;
        const blockers = [];
        if (!progOk) blockers.push('Progress ' + fmtPct(progress) + ' < ' + next.pct + '%');
        hseBlk.forEach(b => blockers.push(b));
        pmBlk.forEach(b => blockers.push(b));
        const state = !progOk ? 'notyet' : (hseBlk.length || pmBlk.length) ? 'blocked' : 'ready';
        termin = {
          state, next, blockers, hseBlk, pmBlk, qNote, progOk,
          label: state === 'ready' ? 'Termin ' + next.no + ' siap diajukan' : state === 'blocked' ? 'Termin ' + next.no + ' tertahan' : 'Menuju termin ' + next.no + ' (' + next.pct + '%)'
        };
      }
      if (termin.state === 'ready') counts.terminReady++;
      if (termin.state === 'blocked') counts.terminBlocked++;

      /* ST1 */
      const slf = currentDoc(slfByBlock[u.blockId] || []);
      const slfEff = docEff(slf, false);
      const permitAllOk = act.every(s => s.p.status === 'complete' || s.pct <= 0.05);
      const qOpen = (fOpenByUnit[u.id] || []).filter(f => f.kind === 'quality').length;
      const hOpen = (fOpenByUnit[u.id] || []).filter(f => f.kind === 'hse').length;
      const checks = [
        { label: 'Progress unit 100%', ok: progress >= 99.95, detail: fmtPct(progress) },
        { label: 'Nol temuan quality terbuka', ok: qOpen === 0, detail: qOpen + ' terbuka' },
        { label: 'Nol temuan HSE terbuka', ok: hOpen === 0, detail: hOpen + ' terbuka' },
        { label: 'Permit semua tahapan Complete', ok: permitAllOk, detail: permitAllOk ? 'Lengkap' : act.filter(s => s.p.status !== 'complete' && s.pct > 0.05).length + ' tahapan belum' },
        { label: 'SLF Parsial blok terverifikasi', ok: slfEff === 'valid' || slfEff === 'expiring', detail: EFF_LABEL[slfEff][0] }
      ];
      const st1 = { ready: checks.every(c => c.ok), checks, slf, slfEff };
      if (st1.ready) counts.st1++;

      let status = 'not_started';
      if (st1.ready) status = 'ready_st1';
      else if (openN) status = 'open_findings';
      else if (pendByUnit[u.id]) status = 'waiting_review';
      else if (progress >= 99.95) status = 'complete';
      else if (progress > 0.05) status = 'in_progress';
      counts.status[status] = (counts.status[status] || 0) + 1;

      const pil = {
        progress: progress <= 0.05 ? 'none' : pendByUnit[u.id] ? 'wait' : 'ok',
        quality: started.some(s => s.q.status === 'crit') ? 'bad' : started.some(s => s.q.status === 'warn') ? 'wait' : started.some(s => s.q.status === 'pass') ? 'ok' : 'none',
        hse: started.some(s => s.h.status === 'below') ? 'bad' : started.some(s => s.h.status === 'warn') ? 'wait' : started.some(s => s.h.status === 'pass') ? 'ok' : 'none',
        permit: started.some(s => s.p.status === 'expired') ? 'bad' : started.some(s => s.p.status === 'pending') ? 'wait' : started.length ? 'ok' : 'none'
      };
      units[u.id] = { u, stages, progress, cur, openN, critN, pending: pendByUnit[u.id] || 0, termin, st1, status, pil, tpl };
    });
    cache = { v: version, units, counts };
    return cache;
  }
  function D(unitId) { return derive().units[unitId]; }

  const STATUS = {
    not_started: { label: 'Not started', tone: 'draft' },
    in_progress: { label: 'In progress', tone: 'active' },
    waiting_review: { label: 'Menunggu review', tone: 'wait' },
    open_findings: { label: 'Temuan terbuka', tone: 'bad' },
    complete: { label: 'Tahapan selesai', tone: 'ok' },
    ready_st1: { label: 'Siap ST1', tone: 'ready' }
  };
  const STATUS_ORDER = ['not_started', 'in_progress', 'waiting_review', 'open_findings', 'complete', 'ready_st1'];

  /* ——————————————————— audit & notifikasi ——————————————————— */
  function audit(action, entity, detail, extra) {
    const id = 'A-' + pad(db.seq.a++, 4);
    db.audit.unshift(Object.assign({ id, at: nowStamp(), who: extra && extra.who ? extra.who : user().name, action, entity, detail }, extra && extra.diff ? { diff: extra.diff } : {}));
    if (db.audit.length > 1500) db.audit.length = 1500;
  }
  /* opts: { title, body, aud:[persona], users:[id], blockId, contractorId, link:{route,id}, channel } */
  function notify(opts) {
    const id = 'N-' + pad(db.seq.n++, 4);
    db.notifs.unshift(Object.assign({ id, at: nowStamp(), channel: 'in-app' }, opts));
    if (db.notifs.length > 600) db.notifs.length = 600;
  }
  function notifVisible(n, u) {
    u = u || user();
    if (n.users && n.users.indexOf(u.id) >= 0) return true;
    if (!n.aud || n.aud.indexOf(u.persona) < 0) return false;
    if (u.persona === 'contractor') return !n.contractorId || n.contractorId === u.contractorId;
    if (n.blockId && (u.persona === 'supervisor' || u.persona === 'inspector')) return inScope(n.blockId, u);
    return true;
  }
  function myNotifs() { const u = user(); return db.notifs.filter(n => notifVisible(n, u)); }
  function unreadCount() { return myNotifs().filter(n => !db.read[user().id + '|' + n.id]).length; }
  function isRead(n) { return !!db.read[user().id + '|' + n.id]; }

  /* Bandingkan termin & ST1 sebelum/sesudah aksi, kirim notifikasi transisi. */
  function withTransitions(unitIds, fn) {
    const before = {};
    unitIds.forEach(id => { const d = D(id); if (d) before[id] = { t: d.termin.state, st1: d.st1.ready }; });
    const res = fn();
    version++; cache = null;
    unitIds.forEach(id => {
      const d = D(id); const b = before[id];
      if (!d || !b) return;
      if (b.t !== 'ready' && d.termin.state === 'ready') {
        notify({ title: 'Termin siap diajukan · ' + id, body: d.termin.label + '. Progress, skor HSE, dan permit terpenuhi.', aud: ['finance', 'management', 'contractor'], contractorId: d.u.contractorId, link: { route: 'unit', id }, channel: 'email' });
      }
      if (b.t === 'ready' && d.termin.state !== 'ready' && d.termin.state !== 'done') {
        notify({ title: 'Sinyal termin dicabut · ' + id, body: d.termin.blockers[0] || 'Syarat termin tidak lagi terpenuhi.', aud: ['finance', 'management'], link: { route: 'unit', id }, channel: 'email' });
      }
      if (!b.st1 && d.st1.ready) {
        notify({ title: 'Unit siap ST1 · ' + id, body: 'Progress 100%, nol temuan, permit valid. Lanjut ST1 di Handovery.', aud: ['management', 'supervisor', 'finance'], blockId: d.u.blockId, link: { route: 'unit', id } });
        audit('unit_ready_st1', id, 'Semua kriteria siap ST1 terpenuhi', { who: 'Sistem' });
      }
    });
    return res;
  }
  const ok = (msg, extra) => Object.assign({ ok: true, msg }, extra || {});
  const fail = (msg) => ({ ok: false, msg });

  /* ——————————————————— aksi: inspeksi ——————————————————— */
  function supervisorsOf(blockId) { return db.users.filter(x => x.persona === 'supervisor' && (x.blocks || []).indexOf(blockId) >= 0); }

  function applyInspection(ins, u) {
    const s = stageByCode(ins.stage);
    const applied = { progressBefore: {}, qaBefore: u.qa[ins.stage], hseBefore: u.hse[ins.stage], createdFindings: [] };
    (ins.progress || []).forEach(it => {
      applied.progressBefore[it.i] = u.wbs[ins.stage][it.i];
      u.wbs[ins.stage][it.i] = Math.max(u.wbs[ins.stage][it.i], it.to);
    });
    const mkFinding = (kind, idx, sev, title, note) => {
      const f = {
        id: 'F-2026-' + pad(db.seq.f++, 4), unitId: u.id, stage: ins.stage, kind, severity: sev, title, desc: note || '',
        status: 'Open', attempt: 0, contractorId: u.contractorId, dueDate: null,
        createdBy: ins.inspectorName, createdAt: nowStamp(), ref: { type: kind === 'hse' ? 'hse' : 'qa', idx },
        photos: (ins.photos || []).slice(0, 2), rectPhotos: [], reinspectPhotos: [], closedAt: null, inspectionId: ins.id,
        events: [{ at: nowStamp(), who: user().name, from: null, to: 'Open', note: 'Dibuat dari inspeksi ' + ins.id + (kind === 'hse' ? ' (HSE, langsung berlaku)' : ' yang di-approve') }]
      };
      db.findings.unshift(f);
      applied.createdFindings.push(f.id);
      return f;
    };
    (ins.quality || []).forEach(it => {
      const str = u.qa[ins.stage].split('');
      if (it.res === 'pass') { if (str[it.i] !== 'X') str[it.i] = 'P'; }
      else {
        str[it.i] = 'X';
        mkFinding('quality', it.i, it.sev || 'Major', s.qa[it.i].name + (it.note ? ' · ' + it.note : ''), it.note);
      }
      u.qa[ins.stage] = str.join('');
    });
    (ins.hseItems || []).forEach(it => {
      const str = u.hse[ins.stage].split('');
      if (it.res === 'safe') { if (str[it.i] !== 'F') str[it.i] = 'S'; }
      else {
        str[it.i] = 'F';
        mkFinding('hse', it.i, it.sev || 'Major', hseName(s.hse[it.i]) + (it.note ? ' · ' + it.note : ' · tidak terpenuhi'), it.note);
      }
      u.hse[ins.stage] = str.join('');
    });
    ins.applied = applied;
    return applied;
  }
  function revertInspection(ins, u) {
    const a = ins.applied;
    if (!a) return;
    Object.keys(a.progressBefore).forEach(i => { u.wbs[ins.stage][Number(i)] = a.progressBefore[i]; });
    if (a.qaBefore != null) u.qa[ins.stage] = a.qaBefore;
    if (a.hseBefore != null) u.hse[ins.stage] = a.hseBefore;
    (a.createdFindings || []).forEach(fid => {
      const f = db.findings.find(x => x.id === fid);
      if (f) { const prev = f.status; f.status = 'Voided'; f.events.push({ at: nowStamp(), who: user().name, from: prev, to: 'Voided', note: 'Inspeksi asal dibatalkan/dikoreksi' }); }
    });
  }

  function submitInspection(p) {
    const me = user();
    const u = unitById(p.unitId);
    if (!u) return fail('Unit tidak ditemukan.');
    const hse = p.pillar === 'hse';
    if (!can(hse ? 'sis.inspection.hse' : 'sis.inspection.pq')) return fail('Persona ' + PERSONA_LABEL[me.persona] + ' tidak punya izin inspeksi ' + (hse ? 'HSE' : 'progress & quality') + '.');
    if (!inScope(u.blockId)) return fail('Unit ' + u.id + ' di luar blok tugas Anda (' + (me.blocks || []).join(', ') + ').');
    if (!p.photos || !p.photos.length) return fail('Foto bukti wajib. Tambahkan minimal satu foto.');
    const progress = (p.progress || []).filter(x => x.to !== x.from);
    if (progress.some(x => x.to < u.wbs[p.stage][x.i])) return fail('Progress yang sudah di-approve tidak bisa diturunkan dari lapangan. Minta koreksi ke QC Supervisor.');
    const quality = p.quality || [], hseItems = p.hseItems || [];
    if (!progress.length && !quality.length && !hseItems.length) return fail('Belum ada perubahan untuk dikirim.');
    if (quality.some(x => x.res === 'defect' && !x.sev) || hseItems.some(x => x.res === 'finding' && !x.sev)) return fail('Pilih severity untuk setiap temuan.');
    const ins = {
      id: 'INS-' + pad(db.seq.i++, 5), unitId: u.id, stage: p.stage, pillar: hse ? 'hse' : 'pq',
      status: hse ? 'Approved' : 'Submitted', inspectorId: me.id, inspectorName: me.name,
      submittedAt: nowStamp(), reviewerName: hse ? 'Langsung berlaku (HSE, tanpa approval kedua)' : null, decidedAt: hse ? nowStamp() : null,
      comment: '', photos: p.photos.slice(0, 6), gps: p.gps || { distM: 12, ok: true },
      progress: progress.map(x => ({ i: x.i, from: u.wbs[p.stage][x.i], to: x.to })), quality, hseItems, note: p.note || '', source: 'field',
      resubmitOf: p.resubmitOf || null
    };
    let res;
    withTransitions([u.id], () => {
      db.inspections.unshift(ins);
      if (p.resubmitOf) { const old = db.inspections.find(x => x.id === p.resubmitOf); if (old) old.resubmittedAs = ins.id; }
      if (hse) {
        applyInspection(ins, u);
        const nf = ins.applied.createdFindings.length;
        audit('inspection_hse', ins.id, u.id + ' · tahap ' + p.stage + ' · ' + hseItems.length + ' kontrol' + (nf ? ' · ' + nf + ' temuan' : ''));
        if (nf) notify({ title: 'Temuan HSE baru · ' + u.id, body: nf + ' temuan di tahap ' + p.stage + '. Tugaskan ke kontraktor.', aud: ['hse', 'supervisor', 'contractor', 'management'], blockId: u.blockId, contractorId: u.contractorId, link: { route: 'findings' }, channel: 'email' });
      } else {
        audit('inspection_submit', ins.id, u.id + ' · tahap ' + p.stage + ' · ' + progress.length + ' item progress, ' + quality.length + ' item quality' + (ins.gps && !ins.gps.ok ? ' · GPS ditandai' : ''));
        notify({ title: 'Inspeksi menunggu review · ' + u.id, body: me.name + ' mengirim inspeksi tahap ' + p.stage + ' ' + stageByCode(p.stage).name + '.', aud: ['supervisor'], blockId: u.blockId, link: { route: 'review', id: ins.id } });
      }
      res = ok(hse ? 'Inspeksi HSE ' + ins.id + ' tercatat. Skor tahap langsung diperbarui.' : 'Inspeksi ' + ins.id + ' masuk antrean review QC Supervisor.', { id: ins.id });
    });
    commit();
    return res;
  }

  function undoInspection(id, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins) return fail('Inspeksi tidak ditemukan.');
    if (ins.inspectorId !== user().id) return fail('Hanya pembuat inspeksi yang bisa membatalkan kiriman.');
    const u = unitById(ins.unitId);
    if (ins.pillar === 'hse') {
      if (ins.status !== 'Approved' || !ins.applied) return fail('Inspeksi HSE ini tidak bisa dibatalkan lagi.');
      const touched = (ins.applied.createdFindings || []).some(fid => { const f = db.findings.find(x => x.id === fid); return f && f.status !== 'Open'; });
      if (touched) return fail('Temuan dari inspeksi ini sudah ditindaklanjuti. Minta koreksi ke HSE lead.');
    } else if (ins.status !== 'Submitted') return fail('Inspeksi sudah direview. Koreksi hanya lewat QC Supervisor.');
    withTransitions([u.id], () => {
      if (ins.pillar === 'hse') revertInspection(ins, u);
      ins.status = 'Undone';
      ins.voidReason = reason || 'Dibatalkan inspector';
      ins.decidedAt = nowStamp();
      audit('inspection_undo', ins.id, u.id + ' · ' + ins.voidReason);
    });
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
    const u = unitById(ins.unitId);
    let created = 0;
    withTransitions([u.id], () => {
      applyInspection(ins, u);
      created = ins.applied.createdFindings.length;
      ins.status = 'Approved'; ins.reviewerName = user().name; ins.reviewerId = user().id; ins.decidedAt = nowStamp(); ins.comment = (comment || '').trim();
      audit('inspection_approve', ins.id, u.id + ' · tahap ' + ins.stage + (created ? ' · ' + created + ' temuan dibuat' : ''));
      notify({ title: 'Inspeksi disetujui · ' + u.id, body: ins.id + ' tahap ' + ins.stage + ' sudah masuk progress resmi.', users: [ins.inspectorId], link: { route: 'unit', id: u.id } });
      if (created) notify({ title: 'Temuan baru · ' + u.id, body: created + ' temuan quality dari ' + ins.id + '. Perbaiki sesuai foto dan lokasi.', aud: ['contractor', 'supervisor'], contractorId: u.contractorId, blockId: u.blockId, link: { route: 'findings' }, channel: 'email' });
    });
    if (!silent) commit();
    return ok('Disetujui ' + ins.id + (created ? ' · ' + created + ' temuan dibuat (status Open)' : ''), { created });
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
    return ok(n + ' inspeksi disetujui' + (skipped ? ' · ' + skipped + ' dilewati (punya temuan atau di luar izin)' : ''));
  }
  function rejectInspection(id, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins || ins.status !== 'Submitted') return fail('Inspeksi tidak lagi menunggu review.');
    const why = canReview(ins);
    if (why) return fail(why);
    if (!reason || !reason.trim()) return fail('Tulis alasan penolakan supaya inspector tahu apa yang harus diperbaiki.');
    const u = unitById(ins.unitId);
    withTransitions([u.id], () => {
      ins.status = 'Rejected'; ins.reviewerName = user().name; ins.reviewerId = user().id; ins.decidedAt = nowStamp(); ins.comment = reason.trim();
      audit('inspection_reject', ins.id, u.id + ' · ' + reason.trim());
      notify({ title: 'Inspeksi dikembalikan · ' + u.id, body: reason.trim(), users: [ins.inspectorId], link: { route: 'inspect' } });
    });
    commit();
    return ok('Ditolak ' + ins.id + ' — dikembalikan ke ' + ins.inspectorName + '.');
  }
  function correctUnit(id, newUnitId, reason) {
    const ins = db.inspections.find(x => x.id === id);
    if (!ins || ins.status !== 'Approved' || ins.pillar !== 'pq') return fail('Hanya inspeksi progress & quality yang sudah di-approve yang bisa dipindah unit.');
    if (!can('sis.inspection.correct')) return fail('Tidak punya izin koreksi unit.');
    const from = unitById(ins.unitId), to = unitById(newUnitId);
    if (!to) return fail('Unit tujuan tidak ditemukan.');
    if (to.id === from.id) return fail('Unit tujuan sama dengan unit asal.');
    if (!inScope(from.blockId) || !inScope(to.blockId)) return fail('Kedua unit harus berada di blok yang Anda pegang.');
    if (!reason || !reason.trim()) return fail('Alasan koreksi wajib diisi.');
    if (!ins.applied) return fail('Inspeksi riwayat lama tidak punya jejak perubahan, koreksi manual diperlukan.');
    const tpl = tplById(to.templateId);
    if (!(tpl.stages.find(s => s.code === ins.stage) || {}).active) return fail('Tahap ' + ins.stage + ' tidak aktif di template unit ' + to.id + '.');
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
    return ok('Inspeksi dipindah ke ' + to.id + ' sebagai ' + nid + '. Progress kedua unit dihitung ulang.');
  }

  /* ——————————————————— aksi: temuan ——————————————————— */
  function findingRole(f, me) {
    me = me || user();
    const u = unitById(f.unitId);
    if (f.kind === 'hse') return me.persona === 'hse' || me.persona === 'admin';
    return can('sis.finding.close', me) && me.persona !== 'hse' && inScope(u.blockId, me);
  }
  function assignFinding(id, contractorId, dueDate) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.assign') || !findingRole(f)) return fail(f.kind === 'hse' ? 'Temuan HSE ditugaskan oleh HSE Officer.' : 'Temuan quality ditugaskan oleh QC Supervisor blok terkait.');
    if (f.status !== 'Open' && f.status !== 'Assigned') return fail('Temuan berstatus ' + f.status + ', tidak bisa ditugaskan ulang.');
    if (!dueDate) return fail('Isi due date perbaikan' + (f.severity === 'Critical' ? ' (wajib untuk Critical)' : '') + '.');
    if (dueDate < db.today) return fail('Due date tidak boleh sebelum hari ini.');
    const from = f.status;
    f.status = 'Assigned'; f.contractorId = contractorId || f.contractorId; f.dueDate = dueDate;
    f.events.push({ at: nowStamp(), who: user().name, from, to: 'Assigned', note: 'Ditugaskan ke ' + contractorById(f.contractorId).name + ' · due ' + fmtDate(dueDate) });
    audit('finding_assign', f.id, contractorById(f.contractorId).name + ' · due ' + dueDate);
    notify({ title: 'Temuan ditugaskan · ' + f.unitId, body: f.title + ' · ' + f.severity + ' · due ' + fmtDate(dueDate), aud: ['contractor', 'inspector'], contractorId: f.contractorId, blockId: unitById(f.unitId).blockId, link: { route: 'finding', id: f.id }, channel: 'email' });
    commit();
    return ok(f.id + ' ditugaskan ke ' + contractorById(f.contractorId).name + '.');
  }
  function rectifyFinding(id, note, photos) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.rectify')) return fail('Persona ini tidak mencatat perbaikan. Di MVP, tim Project mencatat atas nama kontraktor.');
    if (f.status !== 'Assigned') return fail('Perbaikan hanya dicatat untuk temuan berstatus Assigned.');
    if (!photos || !photos.length) return fail('Foto sesudah perbaikan wajib.');
    f.status = 'Rectified'; f.rectPhotos = photos.slice(0, 4); f.rectNote = note || '';
    f.events.push({ at: nowStamp(), who: user().name, from: 'Assigned', to: 'Rectified', note: 'Perbaikan dicatat atas nama ' + contractorById(f.contractorId).name + (note ? ' · ' + note : '') });
    audit('finding_rectify', f.id, 'Atas nama ' + contractorById(f.contractorId).name);
    const u = unitById(f.unitId);
    notify({ title: 'Re-inspeksi diminta · ' + f.unitId, body: f.id + ' sudah diperbaiki. Lakukan re-inspeksi.', aud: f.kind === 'hse' ? ['hse'] : ['supervisor'], blockId: u.blockId, link: { route: 'finding', id: f.id } });
    commit();
    return ok(f.id + ' berstatus Rectified, menunggu re-inspeksi.');
  }
  function reinspectFinding(id, pass, note, photos) {
    const f = db.findings.find(x => x.id === id);
    if (!f) return fail('Temuan tidak ditemukan.');
    if (!can('sis.finding.close') || !findingRole(f)) return fail(f.kind === 'hse' ? 'Re-inspeksi temuan HSE dilakukan HSE Officer.' : 'Re-inspeksi temuan quality dilakukan QC Supervisor blok terkait.');
    if (f.status !== 'Rectified') return fail('Re-inspeksi hanya untuk temuan Rectified.');
    if (!photos || !photos.length) return fail('Foto re-inspeksi wajib.');
    if (!pass && (!note || !note.trim())) return fail('Tulis catatan kenapa re-inspeksi gagal.');
    const u = unitById(f.unitId);
    let msg;
    withTransitions([u.id], () => {
      f.reinspectPhotos = photos.slice(0, 4);
      if (pass) {
        f.status = 'Closed'; f.closedAt = nowStamp(); f.closedBy = user().name;
        f.events.push({ at: nowStamp(), who: user().name, from: 'Rectified', to: 'Closed', note: 'Re-inspeksi Pass' + (note ? ' · ' + note : '') });
        const other = db.findings.some(x => x !== f && x.unitId === f.unitId && x.stage === f.stage && x.kind === f.kind && x.ref && f.ref && x.ref.idx === f.ref.idx && x.status !== 'Closed' && x.status !== 'Voided');
        if (!other && f.ref) {
          const key = f.kind === 'hse' ? 'hse' : 'qa';
          const str = (u[key][f.stage] || '').split('');
          if (str[f.ref.idx] !== undefined) str[f.ref.idx] = f.kind === 'hse' ? 'S' : 'P';
          u[key][f.stage] = str.join('');
        }
        audit('finding_close', f.id, 'Re-inspeksi Pass');
        notify({ title: 'Temuan ditutup · ' + f.unitId, body: f.id + ' lolos re-inspeksi.', aud: ['contractor', 'inspector', 'management'], contractorId: f.contractorId, blockId: u.blockId, link: { route: 'finding', id: f.id } });
        msg = f.id + ' ditutup. Status tahapan dihitung ulang.';
      } else {
        f.attempt = (f.attempt || 0) + 1;
        f.dueDate = addDays(db.today, db.params.dueDays[f.severity] || 5);
        f.status = 'Assigned';
        f.events.push({ at: nowStamp(), who: user().name, from: 'Rectified', to: 'Reopened', note: 'Re-inspeksi Fail · ' + note.trim() });
        f.events.push({ at: nowStamp(), who: 'Sistem', from: 'Reopened', to: 'Assigned', note: 'Percobaan ke-' + (f.attempt + 1) + ' · due ' + fmtDate(f.dueDate) });
        audit('finding_reopen', f.id, 'Re-inspeksi Fail · percobaan ' + f.attempt);
        notify({ title: 'Re-inspeksi gagal · ' + f.unitId, body: f.id + ': ' + note.trim(), aud: ['contractor', 'inspector'], contractorId: f.contractorId, blockId: u.blockId, link: { route: 'finding', id: f.id }, channel: 'email' });
        if (f.attempt >= db.params.escalateAttempts) {
          notify({ title: 'Eskalasi: ' + f.id + ' gagal ' + f.attempt + 'x', body: f.unitId + ' · ' + f.title, aud: ['management'], link: { route: 'finding', id: f.id }, channel: 'email' });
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
      if (cur) { cur.status = 'Superseded'; cur.supersededAt = nowStamp(); }
      doc = {
        id: 'PMT-' + pad(db.seq.p++, 4), scope, blockId: p.blockId || null, clusterId: p.clusterId || (p.blockId ? p.blockId.split('-')[0] : null),
        stage: p.stage || null, key: p.key, version: cur ? cur.version + 1 : 1, no: p.no || (p.key + '/' + (p.blockId || p.clusterId) + '/' + (p.stage || '-')),
        fileName: p.fileName, fileUrl: p.fileUrl || null, note: p.note || '', status: 'Pending', issuedAt: db.today, uploadedAt: nowStamp(),
        uploadedBy: user().name, uploaderId: user().id, verifiedBy: null, verifierId: null, verifiedAt: null, expiresAt: null, noExpiry: false, reminded: []
      };
      db.permits.unshift(doc);
      audit('permit_upload', doc.id, permitName(doc.key) + ' · ' + (doc.blockId || doc.clusterId) + (doc.stage ? ' · tahap ' + doc.stage : '') + ' · v' + doc.version);
      notify({ title: 'Dokumen menunggu verifikasi', body: permitName(doc.key) + ' · ' + (doc.blockId || doc.clusterId) + (doc.stage ? ' · tahap ' + doc.stage : ''), aud: ['permit'], link: { route: 'permits', id: doc.id } });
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
    withTransitions(unitIds, () => {
      d.status = 'Verified'; d.verifiedBy = user().name; d.verifierId = user().id; d.verifiedAt = nowStamp();
      d.noExpiry = !!noExpiry; d.expiresAt = noExpiry ? null : expiresAt; d.reminded = [];
      audit('permit_verify', d.id, permitName(d.key) + ' · ' + (noExpiry ? 'tidak kedaluwarsa' : 'expiry ' + expiresAt));
      notify({ title: 'Dokumen terverifikasi', body: permitName(d.key) + ' · ' + (d.blockId || d.clusterId), users: [d.uploaderId], link: { route: 'permits', id: d.id } });
    });
    commit();
    return ok(permitName(d.key) + ' terverifikasi' + (noExpiry ? '.' : ' · berlaku sampai ' + fmtDate(expiresAt) + '.'));
  }
  function rejectPermit(id, reason) {
    const d = db.permits.find(x => x.id === id);
    if (!d || d.status !== 'Pending') return fail('Dokumen tidak lagi menunggu verifikasi.');
    if (!can('sis.permit.verify')) return fail('Hanya Permit Verifier yang memverifikasi dokumen.');
    if (!reason || !reason.trim()) return fail('Tulis alasan penolakan.');
    const unitIds = db.units.filter(x => x.blockId === d.blockId).map(x => x.id);
    withTransitions(unitIds, () => {
      d.status = 'Rejected'; d.verifiedBy = user().name; d.verifierId = user().id; d.verifiedAt = nowStamp(); d.note = reason.trim();
      audit('permit_reject', d.id, reason.trim());
      notify({ title: 'Dokumen ditolak', body: permitName(d.key) + ': ' + reason.trim(), users: [d.uploaderId], aud: ['contractor'], contractorId: (unitById((db.units.find(x => x.blockId === d.blockId) || {}).id) || {}).contractorId, link: { route: 'permits', id: d.id } });
    });
    commit();
    return ok(permitName(d.key) + ' ditolak, pengunggah diberi tahu.');
  }

  /* ——————————————————— job terjadwal (06.00 WIB) ——————————————————— */
  function docActive(d) {
    if (d.status !== 'Verified' || d.noExpiry || !d.expiresAt) return false;
    if (!d.stage) return true;
    const dv = derive();
    return db.units.some(u => u.blockId === d.blockId && (() => { const s = dv.units[u.id].stages.find(x => x.code === d.stage); return s && s.active && s.pct > 0.05 && s.pct < 99.95; })());
  }
  function runDailyJob(silentCommit) {
    const sum = { reminders: 0, expired: 0, overdue: 0, reviews: 0 };
    const allIds = db.units.map(u => u.id);
    withTransitions(allIds, () => {
      const thresholds = db.params.reminderDays.slice().sort((a, b) => b - a);
      db.permits.forEach(d => {
        if (!docActive(d)) return;
        const left = daysBetween(db.today, d.expiresAt);
        d.reminded = d.reminded || [];
        if (left < 0) {
          if (!d.expiredNotified) {
            d.expiredNotified = true; sum.expired++;
            notify({ title: 'Permit expired · ' + (d.blockId || d.clusterId), body: permitName(d.key) + (d.stage ? ' · tahap ' + d.stage : '') + ' lewat ' + fmtDate(d.expiresAt) + '. Termin unit terkait tertahan.', aud: ['permit', 'supervisor', 'management'], blockId: d.blockId, link: { route: 'permits', id: d.id }, channel: 'email' });
          }
          return;
        }
        const due = thresholds.filter(t => left <= t && d.reminded.indexOf(t) < 0);
        if (due.length) {
          const t = due[due.length - 1];
          thresholds.forEach(x => { if (left <= x && d.reminded.indexOf(x) < 0) d.reminded.push(x); });
          sum.reminders++;
          notify({ title: 'H-' + t + ' · permit akan expired', body: permitName(d.key) + ' · ' + (d.blockId || d.clusterId) + (d.stage ? ' · tahap ' + d.stage : '') + ' · sisa ' + left + ' hari (' + fmtDate(d.expiresAt) + ')', aud: ['permit', 'supervisor'], blockId: d.blockId, link: { route: 'permits', id: d.id }, channel: 'email' });
        }
      });
      db.findings.forEach(f => {
        if (f.status !== 'Assigned' || !f.dueDate || f.dueDate >= db.today) return;
        f.overdueNotified = f.overdueNotified || [];
        if (f.overdueNotified.indexOf(f.dueDate) >= 0) return;
        f.overdueNotified.push(f.dueDate); sum.overdue++;
        const u = unitById(f.unitId);
        notify({ title: 'Temuan lewat due date · ' + f.unitId, body: f.id + ' · ' + f.severity + ' · due ' + fmtDate(f.dueDate), aud: f.severity === 'Critical' ? ['supervisor', 'hse', 'management', 'contractor'] : ['supervisor', 'contractor'], blockId: u.blockId, contractorId: f.contractorId, link: { route: 'finding', id: f.id }, channel: 'email' });
      });
      const late = db.inspections.filter(i => i.status === 'Submitted' && ageHours(i.submittedAt) > db.params.reviewSlaHours);
      const byBlock = {};
      late.forEach(i => { const b = unitById(i.unitId).blockId; byBlock[b] = (byBlock[b] || 0) + 1; });
      Object.keys(byBlock).forEach(b => {
        sum.reviews += byBlock[b];
        notify({ title: 'Review melewati SLA · ' + b, body: byBlock[b] + ' inspeksi menunggu lebih dari ' + db.params.reviewSlaHours + ' jam.', aud: ['supervisor'], blockId: b, link: { route: 'review' } });
      });
      const veryLate = db.inspections.filter(i => i.status === 'Submitted' && ageHours(i.submittedAt) > db.params.reviewSlaHours * 2).length;
      if (veryLate) notify({ title: 'Eskalasi review', body: veryLate + ' inspeksi menunggu lebih dari ' + db.params.reviewSlaHours * 2 + ' jam.', aud: ['management'], link: { route: 'review' } });
      db.meta.lastJob = db.today + 'T06:00';
      audit('job_daily', 'job-06.00', sum.reminders + ' pengingat · ' + sum.expired + ' expired · ' + sum.overdue + ' temuan lewat due · ' + sum.reviews + ' review lewat SLA', { who: 'Sistem (job 06.00)' });
    });
    if (!silentCommit) commit();
    return ok('Job harian selesai: ' + sum.reminders + ' pengingat expiry, ' + sum.expired + ' permit expired, ' + sum.overdue + ' temuan lewat due, ' + sum.reviews + ' review lewat SLA.', { sum });
  }
  function advanceDays(n) {
    const tot = { reminders: 0, expired: 0, overdue: 0, reviews: 0 };
    for (let k = 0; k < n; k++) {
      db.today = addDays(db.today, 1);
      const r = runDailyJob(true);
      Object.keys(tot).forEach(x => { tot[x] += r.sum[x]; });
    }
    commit();
    return ok('Tanggal simulasi maju ke ' + fmtDate(db.today) + '. Job harian: ' + tot.reminders + ' pengingat, ' + tot.expired + ' expired, ' + tot.overdue + ' temuan lewat due.');
  }

  /* ——————————————————— aksi: sinkronisasi & import ——————————————————— */
  function makeUnit(code, clusterId, block, houseTypeId, spkId, contractorId) {
    const tpl = publishedTpl(houseTypeId);
    const cat = C();
    const wbs = {}, qa = {}, hse = {};
    cat.stages.forEach(s => { wbs[s.code] = s.wbs.map(() => 0); qa[s.code] = '-'.repeat(s.qa.length); hse[s.code] = '-'.repeat(s.hse.length); });
    const n = Number(code.replace(/^.*?(\d+)$/, '$1')) || 1;
    return {
      id: code, clusterId, block, blockId: clusterId + '-' + block, no: pad(n), houseTypeId, templateId: tpl.id, spkId, contractorId,
      sold: false, gps: { lat: -6.2930 + n * 0.00011, lng: 106.6460 + (n % 10) * 0.00016 }, wbs, qa, hse, terminClaimed: 0, source: 'sync', syncedAt: nowStamp()
    };
  }
  function ensureCluster(clusterId, block) {
    let cl = db.clusters.find(c => c.id === clusterId);
    if (!cl) return null;
    if (cl.blocks.indexOf(block) < 0) cl.blocks.push(block);
    cl.status = 'active';
    return cl;
  }
  function runSync() {
    if (!can('sis.admin')) return fail('Hanya Admin yang menjalankan sinkronisasi manual.');
    const res = { accepted: 0, rejected: 0, spk: 0, units: [] };
    const exists = db.spks.find(s => s.blockId === 'CPK-A');
    if (!exists) {
      ensureCluster('CPK', 'A');
      const spkId = 'SPK-2026-041';
      const ids = [];
      for (let n = 1; n <= 24; n++) {
        const code = 'CPK-A' + pad(n);
        db.units.push(makeUnit(code, 'CPK', 'A', 'T2L', spkId, 'CTR-02'));
        ids.push(code);
      }
      db.spks.push({ id: spkId, contractorId: 'CTR-02', blockId: 'CPK-A', clusterId: 'CPK', block: 'A', unitIds: ids, issuedAt: db.today, valuePerUnit: 685, termins: [{ no: 1, pct: 25 }, { no: 2, pct: 50 }, { no: 3, pct: 75 }, { no: 4, pct: 100 }], source: 'SPK API (simulasi)', syncedAt: nowStamp() });
      res.accepted = 24; res.spk = 1; res.rejected = 1; res.units = ids;
      db.rejectedRows.unshift({ at: nowStamp(), source: 'SPK API', row: 'SPK-2026-041 · CPK-A25', reason: 'Kode unit tidak dikenal di master unit' });
      notify({ title: 'SPK baru tersinkron · ' + spkId, body: '24 unit Cempaka Blok A masuk SIS (Not started). Blok baru belum punya QC Supervisor.', aud: ['admin', 'management'], link: { route: 'admin-assign' } });
    }
    db.meta.lastSync = nowStamp();
    db.meta.lastSyncResult = { accepted: res.accepted, rejected: res.rejected, spk: res.spk };
    audit('sync_run', 'SPK+master', res.accepted + ' unit diterima · ' + res.rejected + ' ditolak · ' + res.spk + ' SPK baru');
    commit();
    return ok(res.spk ? 'Sinkronisasi selesai: 1 SPK baru, 24 unit diterima, 1 baris ditolak. Atur QC Supervisor untuk blok CPK-A.' : 'Sinkronisasi selesai: tidak ada perubahan dari sistem sumber.', { res });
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
    const need = ['spk_no', 'kontraktor', 'kode_unit', 'cluster', 'blok', 'tipe_rumah'];
    const miss = need.filter(n => col(n) < 0);
    if (miss.length) return fail('Kolom wajib tidak ada: ' + miss.join(', ') + '. Unduh template CSV.');
    const res = { accepted: 0, updated: 0, rejected: 0, spkNew: 0 };
    rows.slice(1).forEach((r, k) => {
      const v = (n) => (r[col(n)] || '').trim();
      const spkNo = v('spk_no'), ctrName = v('kontraktor'), code = v('kode_unit').toUpperCase(), clusterId = v('cluster').toUpperCase(), block = v('blok').toUpperCase(), ht = v('tipe_rumah').toUpperCase();
      const rej = (reason) => { res.rejected++; db.rejectedRows.unshift({ at: nowStamp(), source: fileName || 'Import CSV', row: 'Baris ' + (k + 2) + ' · ' + (code || '—'), reason }); };
      if (!spkNo || !code || !clusterId || !block) return rej('Kolom wajib kosong');
      if (!db.clusters.find(c => c.id === clusterId)) return rej('Cluster ' + clusterId + ' tidak dikenal di master lokasi');
      if (!db.houseTypes.find(h => h.id === ht)) return rej('Tipe rumah ' + ht + ' tidak ada (pakai ' + db.houseTypes.map(h => h.id).join('/') + ')');
      if (!publishedTpl(ht)) return rej('Tipe rumah ' + ht + ' belum punya template Published');
      if (code.indexOf(clusterId + '-' + block) !== 0) return rej('Kode unit tidak sesuai cluster/blok (contoh: ' + clusterId + '-' + block + '01)');
      let ctr = db.contractors.find(c => c.name.toLowerCase() === ctrName.toLowerCase());
      if (!ctr) { ctr = { id: 'CTR-' + pad(db.contractors.length + 1), name: ctrName || 'Kontraktor baru', pic: '—' }; db.contractors.push(ctr); }
      ensureCluster(clusterId, block);
      let spk = db.spks.find(s => s.id === spkNo);
      if (!spk) {
        spk = { id: spkNo, contractorId: ctr.id, blockId: clusterId + '-' + block, clusterId, block, unitIds: [], issuedAt: db.today, valuePerUnit: ht === 'T2L' ? 685 : 410, termins: [{ no: 1, pct: 25 }, { no: 2, pct: 50 }, { no: 3, pct: 75 }, { no: 4, pct: 100 }], source: 'Import CSV', syncedAt: nowStamp() };
        db.spks.push(spk); res.spkNew++;
      }
      const ex = unitById(code);
      if (ex) {
        if (ex.spkId !== spkNo) { ex.spkId = spkNo; ex.contractorId = ctr.id; res.updated++; }
        if (spk.unitIds.indexOf(code) < 0) spk.unitIds.push(code);
        return;
      }
      db.units.push(makeUnit(code, clusterId, block, ht, spkNo, ctr.id));
      spk.unitIds.push(code);
      res.accepted++;
    });
    db.meta.lastSync = nowStamp();
    db.meta.lastSyncResult = { accepted: res.accepted, rejected: res.rejected, spk: res.spkNew };
    audit('import_csv', fileName || 'CSV', res.accepted + ' unit baru · ' + res.updated + ' diperbarui · ' + res.rejected + ' ditolak · ' + res.spkNew + ' SPK baru');
    commit();
    return ok('Import selesai: ' + res.accepted + ' unit baru, ' + res.updated + ' diperbarui, ' + res.rejected + ' baris ditolak.', { res });
  }

  /* ——————————————————— aksi: template ——————————————————— */
  function tplTotal(t) { return Math.round(t.stages.filter(s => s.active).reduce((a, s) => a + Number(s.bobot || 0), 0) * 100) / 100; }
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
    if (!t || t.status !== 'Draft') return fail('Hanya draft yang bisa diedit. Template Published tidak diubah supaya riwayat tetap konsisten.');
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
  function inviteUser(f) {
    if (!can('sis.admin')) return fail('Hanya Admin yang menambah user.');
    if (!f.name || !f.name.trim()) return fail('Nama wajib diisi.');
    const id = 'u' + (db.users.length + 1) + '-' + Date.now().toString(36).slice(-3);
    db.users.push({ id, name: f.name.trim(), title: PERSONA_LABEL[f.persona], persona: f.persona, company: f.company || 'Asthara', contractorId: f.contractorId || null, blocks: f.persona === 'contractor' ? [] : (['inspector', 'supervisor'].indexOf(f.persona) >= 0 ? [] : ['*']) });
    audit('user_invite', f.name.trim(), PERSONA_LABEL[f.persona] + ' · paket permission Keycloak');
    commit();
    return ok(f.name.trim() + ' ditambahkan sebagai ' + PERSONA_LABEL[f.persona] + '. Atur blok di Assignment bila perlu.');
  }
  function recordCertificate(unitIds) {
    if (!can('sis.termin.record')) return fail('Hanya QS/Finance yang mencatat sertifikat pembayaran.');
    const dv = derive();
    const ready = unitIds.filter(id => dv.units[id] && dv.units[id].termin.state === 'ready');
    if (!ready.length) return fail('Tidak ada unit dengan termin siap diajukan.');
    withTransitions(ready, () => {
      ready.forEach(id => {
        const u = unitById(id);
        const no = u.terminClaimed + 1;
        u.terminClaimed = no;
        audit('termin_certificate', id, 'Sertifikat QS termin ' + no + ' dicatat (diterbitkan di luar SIS)');
      });
      notify({ title: 'Sertifikat QS dicatat', body: ready.length + ' unit: termin berikutnya mulai dipantau.', aud: ['contractor', 'management'], contractorId: unitById(ready[0]).contractorId, link: { route: 'termin' } });
    });
    commit();
    return ok('Sertifikat termin dicatat untuk ' + ready.length + ' unit. Sertifikat tetap diterbitkan QS di luar SIS.');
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
  function logExport(kind, n) { audit('export', kind, n + ' baris diekspor'); commit(); }

  /* ——————————————————— boot ——————————————————— */
  load();

  SIS.core = {
    get db() { return db; }, get version() { return version; },
    subscribe, commit, resetDemo, derive, D, user, setUser, can, inScope, visibleUnit, visibleUnits, permsOf,
    PACKS, PERM_LABEL, PERSONA_LABEL, STATUS, STATUS_ORDER, EFF_LABEL,
    unitById, tplById, spkById, contractorById, clusterById, stageByCode, publishedTpl, permitName, permitMeta, hseName, currentDoc, docEff, tplTotal,
    supervisorsOf, canReview, findingRole, myNotifs, unreadCount, isRead, notifVisible, parseCsv,
    util: { pad, addDays, daysBetween, fmtDate, fmtDateShort, fmtDT, fmtAge, ageHours, fmtPct, nowStamp },
    act: {
      submitInspection, undoInspection, approveInspection, bulkApprove, rejectInspection, correctUnit,
      assignFinding, rectifyFinding, reinspectFinding,
      uploadPermit, verifyPermit, rejectPermit,
      runDailyJob, advanceDays, runSync, importCsv,
      newTemplateVersion, setTemplateStage, setTemplateNote, publishTemplate, discardDraft,
      setParam, toggleBlock, inviteUser, resolveRejected, recordCertificate, markRead, markAllRead, logExport
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
