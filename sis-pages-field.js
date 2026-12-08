/* Asthara SIS · Inspeksi lapangan (mobile web / tablet 7")
   - Progres & quality per unit: gate permit, checklist kuantitas, foto, konfirmasi unit, undo.
   - HSE per kontraktor/area: terjadwal atau mendadak, checklist berbobot (paralel, tanpa gate permit).
   - Mode offline: kiriman masuk antrean di perangkat dan disinkronkan saat online. */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, SevChip, GateChip, HseChip, PageHead, Card, Empty, Note, Tabs, Modal, Field, Select, PhotoPicker, PhotoStrip, GpsBadge, gpsSummary } = SIS.ui;
  const { useState, useEffect, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;
  const SEV_DESC = { Critical: 'Pekerjaan tidak lengkap, bocor, retak > 0,5 mm, bahaya langsung', Major: 'Dimensi atau level di luar toleransi', Minor: 'Cacat permukaan: keropos, keramik kopong, plester tidak rata' };

  const draftKey = (uid) => 'sis_draft_v5_' + uid;
  const recentKey = (uid) => 'sis_recent_v5_' + uid;
  function loadJson(k, dflt) { try { return JSON.parse(localStorage.getItem(k) || 'null') || dflt; } catch (e) { return dflt; } }
  function saveJson(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  const emptyDraft = (unitId, stage) => ({ unitId: unitId || null, stage: stage || null, prog: {}, vol: {}, qa: {}, photos: [], note: '', resubmitOf: null });

  function draftChanges(dr, u) {
    if (!u || !dr.stage) return 0;
    return Object.keys(dr.prog).filter(i => dr.prog[i] !== u.wbs[dr.stage][i]).length + Object.keys(dr.qa).length;
  }
  function myUnitIds(d, user) {
    return Object.values(d.units).filter(x => x.u.inspectorId === user.id).map(x => x.u.id).sort();
  }

  function InspectPage() {
    const { ropts, go } = useApp();
    const pq = core.can('sis.inspection.pq'), hse = core.can('sis.inspection.hse');
    if (hse && !pq) return html`<${HseInspectPage} />`;
    if (!hse) return html`<${PqInspectPage} />`;
    /* Persona dengan dua izin (Super Admin): pilih jenis inspeksi */
    const mode = ropts && ropts.mode === 'hse' ? 'hse' : 'pq';
    return html`<div className="page-stack">
      <div className="seg2 seg2--sm inspect-mode" role="tablist" aria-label="Jenis inspeksi" data-tour="inspect-mode">
        <button type="button" role="tab" aria-selected=${mode === 'pq'} className=${'seg2__b' + (mode === 'pq' ? ' is-on-gold' : '')} onClick=${() => go('inspect')}><${Icon} n="camera" s=${14} /> Progres & quality</button>
        <button type="button" role="tab" aria-selected=${mode === 'hse'} className=${'seg2__b' + (mode === 'hse' ? ' is-on-gold' : '')} onClick=${() => go('inspect', null, { mode: 'hse' })}><${Icon} n="shield" s=${14} /> HSE kontraktor</button>
      </div>
      ${mode === 'hse' ? html`<${HseInspectPage} />` : html`<${PqInspectPage} />`}
    </div>`;
  }

  /* ——————————————————— Progres & quality ——————————————————— */
  function PqInspectPage() {
    const { user, db, d, rid, ropts, go, toast, offline, enqueue, outbox, dequeue } = useApp();
    const canInspect = core.can('sis.inspection.pq');
    const [tab, setTab] = useState((ropts && ropts.tab) || 'new');
    const [step, setStep] = useState('pick');
    const [dr, setDr] = useState(() => loadJson(draftKey(user.id), emptyDraft()));
    const [confirm, setConfirm] = useState(false);
    const [done, setDone] = useState(null);
    const [pickNote, setPickNote] = useState('');

    useEffect(() => { saveJson(draftKey(user.id), dr.unitId ? dr : null); }, [dr, user.id]);
    useEffect(() => {
      if (ropts && ropts.tab) setTab(ropts.tab);
      if (rid && d.units[rid]) {
        const x = d.units[rid];
        setDr(prev => prev.unitId === rid && (!ropts || !ropts.stage || prev.stage === ropts.stage) ? prev : emptyDraft(rid, (ropts && ropts.stage) || (x.cur && x.cur.code)));
        setStep('form'); setTab('new'); setDone(null);
      }
    }, [rid, ropts && ropts.stage, ropts && ropts.tab]);

    const mine = db.inspections.filter(i => i.inspectorId === user.id);
    const myQueue = outbox.filter(q => q.kind === 'pq');

    function pickUnit(id, keepData) {
      const x = d.units[id];
      const keep = keepData !== undefined ? keepData : (dr.unitId && dr.unitId !== id && !!pickNote);
      let nd;
      if (keep) {
        nd = Object.assign({}, dr, { unitId: id, stage: x.stages.find(s => s.code === dr.stage && s.active) ? dr.stage : (x.cur && x.cur.code) });
        const s = cat().byCode[nd.stage]; const prog = {}, vol = {};
        Object.keys(nd.prog).forEach(i => { if (s && s.wbs[i]) { prog[i] = Math.max(nd.prog[i], x.u.wbs[nd.stage][i]); vol[i] = +(s.wbs[i].vol * prog[i] / 100).toFixed(2); } });
        nd.prog = prog; nd.vol = vol;
      } else nd = emptyDraft(id, x.cur && x.cur.code);
      setDr(nd);
      const rec = loadJson(recentKey(user.id), []).filter(r => r !== id); rec.unshift(id); saveJson(recentKey(user.id), rec.slice(0, 6));
      setPickNote(''); setStep('form');
    }
    function payloadOf(draft) {
      const u = core.unitById(draft.unitId);
      return {
        unitId: draft.unitId, stage: draft.stage,
        progress: Object.keys(draft.prog).map(i => ({ i: Number(i), from: u.wbs[draft.stage][i], to: draft.prog[i], vol: draft.vol[i] })).filter(p => p.to !== p.from),
        quality: Object.keys(draft.qa).map(i => Object.assign({ i: Number(i) }, draft.qa[i])),
        photos: draft.photos, gps: gpsSummary(draft.photos), note: draft.note, resubmitOf: draft.resubmitOf
      };
    }
    function doSubmit() {
      const s = cat().byCode[dr.stage];
      const snapshot = dr;
      setConfirm(false);
      if (offline) {
        const gate = core.stageGate(dr.unitId, dr.stage);
        if (!gate.ok) { toast(gate.reason, 'bad'); return; }
        const q = enqueue({ kind: 'pq', label: dr.unitId + ' · tahap ' + dr.stage, payload: Object.assign(payloadOf(dr), { capturedAt: U.nowStamp() }) });
        setDone({ queued: q.id, unitId: dr.unitId, stage: dr.stage, stageName: s.name, snapshot });
        setDr(emptyDraft()); setStep('done');
        toast('Tersimpan di perangkat (offline). Akan dikirim otomatis saat online.', 'ink', { countdown: db.params.undoSeconds, action: { label: 'Batalkan', fn: () => undoQueued(q.id, snapshot) } });
        return;
      }
      const r = core.act.submitInspection(payloadOf(dr));
      if (!r.ok) { toast(r); return; }
      setDone({ id: r.id, unitId: dr.unitId, stage: dr.stage, stageName: s.name, snapshot });
      setDr(emptyDraft()); setStep('done');
      toast(r.msg + ' Salah unit?', 'ok', { countdown: db.params.undoSeconds, action: { label: 'Batalkan', fn: () => undo(r.id, snapshot) } });
    }
    function restore(snapshot, note) { setDr(Object.assign({}, snapshot)); setDone(null); setPickNote(note); setTab('new'); setStep('pick'); }
    function undo(id, snapshot) { const r = core.act.undoInspection(id, 'Salah unit / dibatalkan inspector'); toast(r); if (r.ok) restore(snapshot, 'Kiriman dibatalkan. Data form tetap tersimpan: pilih unit yang benar.'); }
    function undoQueued(qid, snapshot) { dequeue(qid); toast('Kiriman offline dibatalkan dari antrean.', 'ok'); restore(snapshot, 'Kiriman offline dibatalkan. Data form tetap tersimpan: pilih unit yang benar.'); }
    function loadRejected(ins) {
      const nd = emptyDraft(ins.unitId, ins.stage);
      const u = core.unitById(ins.unitId); const s = cat().byCode[ins.stage];
      (ins.progress || []).forEach(p => { nd.prog[p.i] = Math.max(p.to, u.wbs[ins.stage][p.i]); nd.vol[p.i] = +(s.wbs[p.i].vol * nd.prog[p.i] / 100).toFixed(2); });
      (ins.quality || []).forEach(q => { nd.qa[q.i] = { res: q.res, sev: q.sev, note: q.note }; });
      nd.photos = (ins.photos || []).slice(); nd.note = ins.note || ''; nd.resubmitOf = ins.id;
      setDr(nd); setTab('new'); setStep('form'); setDone(null);
    }

    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · progres & quality" title="Inspeksi lapangan" sub="Untuk ponsel atau tablet 7 inci. Tahap hanya bisa diinspeksi bila permit-nya valid. Isi volume terpasang (kuantitas → persen progres), checklist quality, dan foto. Hasil masuk Review queue." />
      ${!canInspect ? html`<${Note} icon="lock">Persona ${core.PERSONA_LABEL[user.persona]} tidak melakukan inspeksi lapangan. Ganti persona ke Inspector, QC Supervisor, atau HSE Officer.<//>` : null}
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'new', label: 'Inspeksi baru', icon: 'camera' },
        { k: 'mine', label: 'Inspeksi saya', count: (mine.filter(i => (i.status === 'Rejected' && !i.resubmittedAs) || i.status === 'Submitted').length + myQueue.length) || null, icon: 'history' }
      ]} />
      ${tab === 'new' && canInspect ? html`<div className="field-wrap">
        <div className="phone">
          <${OfflineBar} />
          ${step === 'pick' ? html`<${PickUnit} dr=${dr} onPick=${pickUnit} note=${pickNote} onResume=${() => setStep('form')} onDiscard=${() => { setDr(emptyDraft()); setPickNote(''); }} />` : null}
          ${step === 'form' && dr.unitId ? html`<${InspectForm} dr=${dr} setDr=${setDr} onPickUnit=${pickUnit} onChangeUnit=${() => { setPickNote(draftChanges(dr, core.unitById(dr.unitId)) || dr.photos.length ? 'Data form tetap tersimpan saat Anda memilih unit lain.' : ''); setStep('pick'); }} onSubmit=${() => setConfirm(true)} />` : null}
          ${step === 'done' && done ? html`<${DoneCard} done=${done} onUndo=${() => done.queued ? undoQueued(done.queued, done.snapshot) : undo(done.id, done.snapshot)} onNext=${(m) => { if (m === 'stage') { const x = d.units[done.unitId]; setDr(emptyDraft(done.unitId, x.cur && x.cur.code)); setStep('form'); } else if (m === 'nextunit') { const ids = myUnitIds(d, user); const ix = ids.indexOf(done.unitId); const nx = ids[ix + 1] || ids[0]; if (nx) pickUnit(nx, false); } else setStep('pick'); setDone(null); }} />` : null}
        </div>
        <aside className="field-aside">
          <${Card} title="Cara kerja di lapangan" className="field-howto">
            <ol className="howto">
              <li><b>Mulai dari unit Anda.</b> Setiap inspector memegang 10–20 unit. Cocokkan kode unit dengan patok/nomor rumah sebelum mengisi.</li>
              <li><b>Cek permit tahap.</b> Tahap dengan gembok belum bisa diinspeksi sampai permit diverifikasi.</li>
              <li><b>Isi volume terpasang.</b> Sistem mengubahnya menjadi persen progres. Nilai approved menjadi batas bawah.</li>
              <li><b>Quality & foto sebagai bukti.</b> Defect diberi severity. Lokasi GPS perangkat dicatat saat foto diambil dan dicocokkan dengan area proyek (radius ${db.params.siteRadiusM || 500} m). Di produksi dicocokkan dengan koordinat patok unit (batas ${db.params.gpsRadiusM} m).</li>
              <li><b>Konfirmasi lalu kirim.</b> Ada ${db.params.undoSeconds} detik untuk membatalkan bila salah unit. Pakai tombol ‹ › untuk pindah unit atau tahap tanpa kembali ke daftar.</li>
            </ol>
          <//>
          <${Note} tone="info" icon="wifiOff">Mode offline: kiriman disimpan di perangkat dan dikirim otomatis saat sinyal kembali. Companion Android untuk tablet 7" bisa dieksplorasi setelah pilot.<//>
        </aside>
      </div>` : null}
      ${tab === 'mine' ? html`<${MyInspections} mine=${mine} queue=${myQueue} onFix=${loadRejected} draft=${dr} onResume=${() => { setTab('new'); setStep(dr.unitId ? 'form' : 'pick'); }} />` : null}
      ${confirm ? html`<${ConfirmSubmit} dr=${dr} offline=${offline} onCancel=${() => setConfirm(false)} onWrong=${() => { setConfirm(false); setPickNote('Pilih unit yang benar. Data form tetap tersimpan.'); setStep('pick'); }} onOk=${doSubmit} />` : null}
    </div>`;
  }

  function OfflineBar() {
    const { offline, netOff, simOff, setOffline, outbox, syncOutbox } = useApp();
    return html`<div className=${'offbar' + (offline ? ' is-off' : '')}>
      <${Icon} n=${offline ? 'wifiOff' : 'cloud'} s=${14} />
      <span className="offbar__t">${netOff ? 'Tidak ada sinyal · kiriman disimpan di perangkat' : offline ? 'Offline (simulasi) · kiriman disimpan di perangkat' : 'Online'}${outbox.length ? ' · ' + outbox.length + ' antrean' : ''}</span>
      ${!offline && outbox.length ? html`<button type="button" className="linkish" onClick=${syncOutbox}>Sinkronkan</button>` : null}
      <label className="offbar__sw" title="Simulasi kehilangan sinyal di lapangan"><input type="checkbox" checked=${!!simOff} onChange=${e => setOffline(e.target.checked)} /> Simulasi offline</label>
    </div>`;
  }

  function PickUnit({ dr, onPick, note, onResume, onDiscard }) {
    const { user, d } = useApp();
    const [q, setQ] = useState('');
    const [scope, setScope] = useState(() => (myUnitIds(d, user).length ? 'mine' : 'scope'));
    const [lim, setLim] = useState(30);
    const recent = loadJson(recentKey(user.id), []).filter(id => d.units[id]);
    const mineIds = myUnitIds(d, user);
    const pool = Object.values(d.units).filter(x => scope === 'mine' ? x.u.inspectorId === user.id : core.inScope(x.u.blockId));
    const needle = q.trim().toLowerCase();
    const list = pool.filter(x => !needle || (x.u.id + ' ' + core.clusterById(x.u.clusterId).name + ' ' + (x.cur ? x.cur.name : '')).toLowerCase().indexOf(needle) >= 0)
      .sort((a, b) => (b.curGate && b.progress < 99.95) - (a.curGate && a.progress < 99.95) || a.u.id.localeCompare(b.u.id));
    const row = (x) => html`<button key=${x.u.id} type="button" className="pick" onClick=${() => onPick(x.u.id)}>
      <span className="pick__code mono">${x.u.id}</span>
      <span className="pick__meta">${core.clusterById(x.u.clusterId).name} · Blok ${x.u.block}${x.cur ? ' · ' + x.cur.code + ' ' + x.cur.name : ''}</span>
      <span className="pick__side"><span className="mono">${U.fmtPct(x.progress)}</span><${GateChip} x=${x} sm />${x.pending ? html`<${Chip} tone="wait" sm icon="clock">${x.pending}<//>` : null}</span>
    </button>`;
    return html`<div className="ph-sec" data-tour="pick">
      <div className="ph-title"><span className="ph-step">1</span><div><b>Pilih unit</b><span className="muted">${mineIds.length} unit ditugaskan ke Anda</span></div></div>
      ${note ? html`<${Note} tone="gold" icon="undo">${note}<//>` : null}
      ${dr.unitId && !note ? html`<div className="draftcard"><span><${Icon} n="edit" s=${14} /> Draft <b className="mono">${dr.unitId}</b>${dr.stage ? ' · tahap ' + dr.stage : ''}</span>
        <span className="row"><button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${onResume}>Lanjutkan</button><button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${onDiscard}>Buang</button></span></div>` : null}
      <div className="seg2 seg2--sm" role="tablist">
        <button type="button" className=${'seg2__b' + (scope === 'mine' ? ' is-on-gold' : '')} onClick=${() => setScope('mine')}>Unit saya (${mineIds.length})</button>
        <button type="button" className=${'seg2__b' + (scope === 'scope' ? ' is-on-gold' : '')} onClick=${() => setScope('scope')}>Semua di blok tugas</button>
      </div>
      <div className="searchbox"><${Icon} n="search" s=${16} /><input value=${q} placeholder="Ketik kode unit, mis. BGV-C07" onInput=${e => { setQ(e.target.value); setLim(30); }} /></div>
      ${!needle && recent.length ? html`<div className="stack" style=${{ gap: '6px' }}><span className="cap">Unit terakhir</span>${recent.slice(0, 3).map(id => row(d.units[id]))}</div>` : null}
      <div className="stack" style=${{ gap: '6px' }}>
        <span className="cap">${needle ? list.length + ' unit cocok' : 'Siap diinspeksi lebih dulu'}</span>
        ${list.slice(0, lim).map(row)}
        ${list.length > lim ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => setLim(lim + 40)}>Tampilkan ${Math.min(40, list.length - lim)} lagi</button>` : null}
        ${!list.length ? html`<${Empty} icon="search" title="Tidak ada unit">${scope === 'mine' ? 'Belum ada unit yang ditugaskan ke Anda.' : 'Unit di luar blok tugas tidak bisa diinspeksi.'}<//>` : null}
      </div>
    </div>`;
  }

  function InspectForm({ dr, setDr, onChangeUnit, onPickUnit, onSubmit }) {
    const { db, d, user, openModal } = useApp();
    const x = d.units[dr.unitId];
    const u = x.u;
    const s = cat().byCode[dr.stage] || cat().stages[0];
    const st = x.stages.find(y => y.code === s.code);
    const act = x.stages.filter(y => y.active);
    const gate = core.stageGate(u.id, s.code);
    const running = act.filter(y => y.pct > 0.05 && y.pct < 99.95);
    const upcoming = act.filter(y => y.pct <= 0.05).slice(0, 2);
    const quick = running.concat(upcoming.filter(y => running.indexOf(y) < 0));
    const otherPending = db.inspections.filter(i => i.unitId === u.id && i.stage === s.code && i.status === 'Submitted');
    const qaStr = (u.qa[s.code] || '').split('');
    const openF = db.findings.filter(f => f.unitId === u.id && f.stage === s.code && f.status !== 'Closed' && f.status !== 'Voided');
    const set = (patch) => setDr(Object.assign({}, dr, patch));
    const setVol = (i, v) => {
      const w = s.wbs[i]; const base = u.wbs[s.code][i];
      const minV = +(w.vol * base / 100).toFixed(2);
      let vv = Math.max(minV, Math.min(w.vol, Number(v) || 0));
      let pct = Math.round(vv / w.vol * 100);
      if (pct < base) pct = base;
      const prog = Object.assign({}, dr.prog), vol = Object.assign({}, dr.vol);
      if (pct === base && vv === minV) { delete prog[i]; delete vol[i]; } else { prog[i] = pct; vol[i] = +vv.toFixed(2); }
      set({ prog, vol });
    };
    const setQa = (i, val) => { const q = Object.assign({}, dr.qa); if (!val) delete q[i]; else q[i] = val; set({ qa: q }); };
    const changes = draftChanges(dr, u);
    const gps = gpsSummary(dr.photos);
    const missingSev = Object.values(dr.qa).some(v => v.res === 'defect' && !v.sev);
    const blockReason = !gate.ok ? 'Permit tahap belum valid' : !dr.photos.length ? 'Tambahkan minimal 1 foto bukti' : !changes ? 'Belum ada perubahan' : missingSev ? 'Pilih severity untuk setiap defect' : null;
    const stageSelect = (code) => setDr(Object.assign({}, dr, { stage: code, prog: {}, vol: {}, qa: {} }));
    const pendQa = s.qa.map((_, i) => i).filter(i => qaStr[i] !== 'P' && qaStr[i] !== 'X' && !dr.qa[i]);
    const ids = myUnitIds(d, user);
    const ix = ids.indexOf(u.id);
    const sIx = act.findIndex(y => y.code === s.code);
    const goUnit = (id) => { if (changes || dr.photos.length) { if (!window.confirm('Pindah ke ' + id + '? Isian untuk ' + u.id + ' akan dibuang.')) return; } onPickUnit(id, false); };

    return html`<div className="ph-form">
      <div className="ph-unit">
        <button type="button" className="ph-nav" aria-label="Unit sebelumnya" disabled=${ix <= 0} onClick=${() => goUnit(ids[ix - 1])}><${Icon} n="chevL" s=${18} /></button>
        <div className="stack" style=${{ gap: '2px', minWidth: 0, flex: 1 }}>
          <span className="cap">Unit yang diinspeksi${ix >= 0 ? ' · ' + (ix + 1) + '/' + ids.length + ' unit saya' : ''}</span>
          <span className="ph-unit__code mono">${u.id}</span>
          <span className="muted">${core.clusterById(u.clusterId).name} · Blok ${u.block} · ${u.houseTypeId === 'T2L' ? '2 lantai' : '1 lantai'} · ${U.fmtPct(x.progress)}</span>
        </div>
        <button type="button" className="ph-nav" aria-label="Unit berikutnya" disabled=${ix < 0 || ix >= ids.length - 1} onClick=${() => goUnit(ids[ix + 1])}><${Icon} n="chevR" s=${18} /></button>
      </div>
      <div className="ph-confirm"><${Icon} n="pin" s=${14} /> Cocokkan dengan patok/nomor rumah sebelum mengisi.${gps ? html` <${GpsBadge} gps=${gps} sm />` : null}<button type="button" className="linkish" style=${{ marginLeft: 'auto' }} onClick=${onChangeUnit}><${Icon} n="swap" s=${12} /> Ganti unit</button></div>
      ${dr.resubmitOf ? html`<${Note} tone="gold" icon="refresh">Memperbaiki kiriman ${dr.resubmitOf} yang dikembalikan supervisor.<//>` : null}

      <div className="ph-sec" data-tour="stage">
        <div className="ph-title"><span className="ph-step">2</span><div><b>Tahap kerja</b><span className="muted">Bobot ${st.active ? st.bobot.toFixed(1) + '%' : '—'} · progres tahap ${U.fmtPct(st.pct)}</span></div>
          <span className="row" style=${{ marginLeft: 'auto', gap: '4px', flexWrap: 'nowrap' }}>
            <button type="button" className="ph-nav ph-nav--sm" aria-label="Tahap sebelumnya" disabled=${sIx <= 0} onClick=${() => stageSelect(act[sIx - 1].code)}><${Icon} n="chevL" s=${16} /></button>
            <button type="button" className="ph-nav ph-nav--sm" aria-label="Tahap berikutnya" disabled=${sIx >= act.length - 1} onClick=${() => stageSelect(act[sIx + 1].code)}><${Icon} n="chevR" s=${16} /></button>
          </span>
        </div>
        <div className="chips-scroll">${quick.map(y => html`<button key=${y.code} type="button" className=${'stagechip' + (y.code === s.code ? ' is-on' : '') + (!y.p.gate ? ' is-locked' : '')} onClick=${() => stageSelect(y.code)}>
          ${!y.p.gate ? html`<${Icon} n="lock" s=${12} />` : null}<span className="mono">${y.code}</span> ${y.name}<span className="stagechip__p">${y.pct > 0.05 ? U.fmtPct(y.pct) : 'baru'}</span>
        </button>`)}</div>
        <${Select} className="inp" value=${s.code} onChange=${e => stageSelect(e.target.value)} aria-label="Pilih tahap lain">
          ${act.map(y => html`<option key=${y.code} value=${y.code}>${y.code} · ${y.name} · ${U.fmtPct(y.pct)}${y.pct < 99.95 && !y.p.gate ? ' · terkunci permit' : ''}</option>`)}
        <//>
        ${otherPending.length ? html`<${Note} tone="gold" icon="clock">${otherPending.length} inspeksi lain untuk tahap ini masih menunggu review.<//>` : null}
      </div>

      ${!gate.ok ? html`<div className="ph-sec">
        <div className="gate gate--bad"><${Icon} n="lock" s=${20} /><div className="stack" style=${{ gap: '4px' }}><b>Tahap ${s.code} terkunci</b><span>Permit tahap ini harus valid sebelum inspeksi dan pencatatan progres.</span></div></div>
        <ul className="permlist">${gate.items.map(it => html`<li key=${it.key}><span>${it.name}</span><span className="row" style=${{ gap: '6px' }}><${SIS.ui.EffChip} eff=${it.eff} sm />
          ${it.doc && it.doc.pendingReplacement ? html`<${Chip} tone="wait" sm icon="clock">Pengganti menunggu verifikasi<//>` : null}
          ${core.can('sis.permit.upload') && (it.eff === 'missing' || it.eff === 'expired' || it.eff === 'rejected') && !(it.doc && it.doc.pendingReplacement) ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('permitUpload', { blockId: u.blockId, stage: s.code, key: it.key })}><${Icon} n="upload" /> Unggah</button>` : null}</span></li>`)}</ul>
        <span className="muted">Dokumen dari kontraktor bisa diunggah di sini. Verifikasi dilakukan Permit Verifier, lalu tahap otomatis terbuka.</span>
      </div>` : html`<${Fragment}>
        ${st.pct >= 99.95 ? html`<div className="ph-sec"><${Note} tone="ok" icon="check">Tahap ini sudah 100%. Anda masih bisa melengkapi checklist quality.<//></div>` : null}
        <div className="ph-sec" data-tour="qty">
          <div className="ph-title"><span className="ph-step">3</span><div><b>Checklist kuantitas</b><span className="muted">Volume terpasang → persen progres. Approved = batas bawah.</span></div></div>
          ${s.wbs.map((w, i) => {
            const base = u.wbs[s.code][i];
            const pct = dr.prog[i] != null ? dr.prog[i] : base;
            const vol = dr.vol[i] != null ? dr.vol[i] : +(w.vol * base / 100).toFixed(2);
            const ch = pct !== base;
            const step = w.vol >= 50 ? Math.round(w.vol / 20) : w.vol >= 5 ? 0.5 : 0.1;
            return html`<div key=${i} className=${'wbsrow' + (ch ? ' is-ch' : '')}>
              <div className="wbsrow__h"><span className="mono muted">${s.code}.${U.pad(i + 1)}</span><span className="wbsrow__n">${w.name}</span><b className="mono">${pct}%</b></div>
              <div className="wbsrow__c">
                <button type="button" className="stepbtn" aria-label="Kurangi" disabled=${pct <= base} onClick=${() => setVol(i, vol - step)}>−</button>
                <div className="qty"><input type="number" inputMode="decimal" min="0" max=${w.vol} step=${step} value=${vol} aria-label=${'Volume terpasang ' + w.name} onInput=${e => setVol(i, e.target.value)} /><span>/ ${w.vol} ${w.unit}</span></div>
                <button type="button" className="stepbtn" aria-label="Tambah" disabled=${pct >= 100} onClick=${() => setVol(i, vol + step)}>+</button>
                <button type="button" className="as-btn as-btn--ghost as-btn--sm" disabled=${pct >= 100} onClick=${() => setVol(i, w.vol)}>Selesai</button>
              </div>
              <div className="bar"><i style=${{ width: pct + '%' }}></i></div>
              <span className=${'wbsrow__d' + (ch ? '' : ' muted')}>${ch ? 'Approved ' + base + '% → usulan ' + pct + '%' : 'Approved ' + base + '%'}</span>
            </div>`;
          })}
        </div>
        <div className="ph-sec" data-tour="quality">
          <div className="ph-title"><span className="ph-step">4</span><div><b>Checklist quality</b><span className="muted">Bukti pekerjaan · defect jadi temuan setelah di-approve</span></div></div>
          ${pendQa.length > 1 ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { if (window.confirm('Tandai ' + pendQa.length + ' item yang belum dicek sebagai Sesuai?')) { const q = Object.assign({}, dr.qa); pendQa.forEach(i => { q[i] = { res: 'pass' }; }); set({ qa: q }); } }}><${Icon} n="check" /> Tandai ${pendQa.length} item belum dicek: Sesuai</button>` : null}
          ${s.qa.map((q, i) => {
            const f = openF.find(ff => ff.ref && ff.ref.idx === i);
            const v = dr.qa[i];
            if (qaStr[i] === 'X' || f) return html`<div key=${i} className="qitem is-lock"><div className="qitem__h"><span className="as-tag">${q.zone}</span><b>${q.name}</b></div><span className="muted">Defect terbuka ${f ? f.id + ' (' + f.status + ')' : ''}. Dicek lewat re-inspeksi, bukan di sini.</span></div>`;
            return html`<div key=${i} className=${'qitem' + (v ? ' is-set' : '')}>
              <div className="qitem__h"><span className="as-tag">${q.zone}</span><b>${q.name}</b>${qaStr[i] === 'P' ? html`<${Chip} tone="ok" sm>Pass sebelumnya<//>` : null}</div>
              <span className="muted">Kriteria: ${q.crit}</span>
              <div className="seg2" role="group" aria-label=${'Hasil ' + q.name}>
                <button type="button" className=${'seg2__b ok' + (v && v.res === 'pass' ? ' is-on' : '')} aria-pressed=${!!(v && v.res === 'pass')} onClick=${() => setQa(i, v && v.res === 'pass' ? null : { res: 'pass' })}><${Icon} n="check" s=${14} /> Sesuai</button>
                <button type="button" className=${'seg2__b bad' + (v && v.res === 'defect' ? ' is-on' : '')} aria-pressed=${!!(v && v.res === 'defect')} onClick=${() => setQa(i, v && v.res === 'defect' ? null : { res: 'defect', sev: null, note: '' })}><${Icon} n="alert" s=${14} /> Tidak sesuai</button>
              </div>
              ${v && v.res === 'defect' ? html`<${SevPicker} v=${v} onChange=${nv => setQa(i, nv)} />` : null}
            </div>`;
          })}
        </div>
        <div className="ph-sec" data-tour="photo">
          <div className="ph-title"><span className="ph-step">5</span><div><b>Foto bukti</b><span className="muted">Wajib minimal 1 · maksimal 6</span></div></div>
          <${PhotoPicker} value=${dr.photos} onChange=${p => set({ photos: p })} label=${u.id + ' · tahap ' + s.code} />
          ${gps && !gps.ok ? html`<${Note} tone="bad" icon="pin">${gps.missing ? 'Ada foto tanpa GPS EXIF.' : 'Ada foto yang diambil ' + gps.distM + ' m dari patok.'} Kiriman tetap bisa dikirim, tetapi ditandai untuk supervisor.<//>` : null}
          <${Field} label="Catatan (opsional)"><textarea className="as-textarea" value=${dr.note} placeholder="Kondisi lapangan, kendala, atau konteks foto" onInput=${e => set({ note: e.target.value })}></textarea><//>
        </div>
      <//>`}

      <div className="ph-bar">
        <div className="stack" style=${{ gap: '2px', minWidth: 0 }}>
          <b>${changes} perubahan · ${dr.photos.length} foto</b>
          <span className=${blockReason ? 't-bad' : 'muted'}>${blockReason || 'Siap dikirim ke Review queue'}</span>
        </div>
        <button type="button" className="as-btn as-btn--primary as-btn--lg" disabled=${!!blockReason} onClick=${onSubmit}><${Icon} n="send" /> Kirim</button>
      </div>
    </div>`;
  }
  function SevPicker({ v, onChange }) {
    return html`<div className="sevpick">
      <div className="row" style=${{ gap: '6px' }}>${['Critical', 'Major', 'Minor'].map(sv => html`<button key=${sv} type="button" className=${'sevbtn sev-' + sv.toLowerCase() + (v.sev === sv ? ' is-on' : '')} aria-pressed=${v.sev === sv} onClick=${() => onChange(Object.assign({}, v, { sev: sv }))}>${sv}</button>`)}</div>
      <span className="muted">${v.sev ? SEV_DESC[v.sev] : 'Pilih severity.'}</span>
      <input className="inp" value=${v.note || ''} placeholder="Jelaskan temuan singkat" onInput=${e => onChange(Object.assign({}, v, { note: e.target.value }))} />
    </div>`;
  }

  function ConfirmSubmit({ dr, offline, onCancel, onWrong, onOk }) {
    const { d } = useApp();
    const x = d.units[dr.unitId];
    const s = cat().byCode[dr.stage];
    const gps = gpsSummary(dr.photos);
    const progN = Object.keys(dr.prog).filter(i => dr.prog[i] !== x.u.wbs[dr.stage][i]).length;
    const defects = Object.values(dr.qa).filter(v => v.res === 'defect').length;
    const okN = Object.values(dr.qa).filter(v => v.res === 'pass').length;
    return html`<${Modal} title="Kirim inspeksi untuk unit ini?" eyebrow="Konfirmasi unit" onClose=${onCancel}
      foot=${html`<${Fragment}>
        <button type="button" className="as-btn as-btn--secondary" onClick=${onWrong}><${Icon} n="swap" /> Bukan unit ini</button>
        <button type="button" className="as-btn as-btn--primary" onClick=${onOk}><${Icon} n=${offline ? 'cloud' : 'send'} /> ${offline ? 'Simpan offline untuk ' : 'Ya, kirim untuk '}${dr.unitId}</button>
      <//>`}>
      <div className="confirm">
        <div className="confirm__unit"><span className="mono">${dr.unitId}</span><span>${core.clusterById(x.u.clusterId).name} · Blok ${x.u.block} · No. ${x.u.no}</span></div>
        <ul className="confirm__list">
          <li><${Icon} n="layers" s=${14} /> Tahap ${s.code} · ${s.name} · <${Chip} tone="ok" sm icon="unlock">Permit valid<//></li>
          <li><${Icon} n="chart" s=${14} /> ${progN} item kuantitas diubah</li>
          <li><${Icon} n="check" s=${14} /> ${okN} item Sesuai · ${defects} defect</li>
          <li><${Icon} n="pin" s=${14} /> <${GpsBadge} gps=${gps} sm /></li>
        </ul>
        <div className="stack" style=${{ gap: '6px' }}><span className="cap">Thumbnail foto · cek apakah ini unit yang benar</span><${PhotoStrip} urls=${dr.photos} title=${dr.unitId} /></div>
        <span className="muted">${offline ? 'Anda sedang offline. Kiriman disimpan di perangkat dan dikirim ke Review queue saat online.' : 'Kiriman masuk Review queue QC Supervisor dan belum dihitung ke progres sampai di-approve.'}</span>
      </div>
    <//>`;
  }

  function DoneCard({ done, onUndo, onNext }) {
    const { db, go, outbox } = useApp();
    const ins = done.id ? db.inspections.find(i => i.id === done.id) : null;
    const queued = done.queued && outbox.some(q => q.id === done.queued);
    const u = core.unitById(done.unitId);
    const sups = core.supervisorsOf(u.blockId);
    const canUndo = (ins && ins.status === 'Submitted') || queued;
    return html`<div className="ph-sec done">
      <span className="done__ico"><${Icon} n=${done.queued ? 'cloud' : 'checkCircle'} s=${34} /></span>
      <b className="done__t">${done.queued ? (queued ? 'Tersimpan offline' : 'Antrean offline terkirim') : 'Terkirim ke Review queue'}</b>
      <span className="muted">${done.id || 'Antrean perangkat'} · ${done.unitId} · tahap ${done.stage} ${done.stageName}</span>
      <span>${done.queued ? (queued ? 'Akan dikirim otomatis saat sinyal kembali.' : 'Sudah masuk Review queue.') : 'Menunggu ' + (sups.length ? sups.map(s => s.name).join(', ') : 'QC Supervisor blok') + '. Progres unit belum berubah sampai disetujui.'}</span>
      <div className="done__act">
        <button type="button" className="as-btn as-btn--primary" onClick=${() => onNext('nextunit')}><${Icon} n="chevR" /> Unit saya berikutnya</button>
        <button type="button" className="as-btn as-btn--secondary" onClick=${() => onNext('stage')}>Inspeksi tahap lain di unit ini</button>
        <button type="button" className="as-btn as-btn--ghost" onClick=${() => onNext('unit')}>Pilih unit lain</button>
      </div>
      ${canUndo ? html`<button type="button" className="undo-link" onClick=${onUndo}><${Icon} n="undo" s=${14} /> Salah unit? Batalkan kiriman ini</button>` : null}
    </div>`;
  }

  function MyInspections({ mine, queue, onFix, draft, onResume }) {
    const { toast, go, dequeue, offline, syncOutbox } = useApp();
    const groups = [
      { k: 'Rejected', title: 'Dikembalikan supervisor', rows: mine.filter(i => i.status === 'Rejected' && !i.resubmittedAs) },
      { k: 'Submitted', title: 'Menunggu review', rows: mine.filter(i => i.status === 'Submitted') },
      { k: 'Approved', title: 'Disetujui', rows: mine.filter(i => i.status === 'Approved').slice(0, 15) },
      { k: 'Undone', title: 'Dibatalkan & dikirim ulang', rows: mine.filter(i => i.status === 'Undone' || i.status === 'Voided' || i.resubmittedAs).slice(0, 10) }
    ];
    return html`<div className="stack" style=${{ gap: '14px' }}>
      ${draft.unitId ? html`<div className="draftcard"><span><${Icon} n="edit" s=${14} /> Draft di perangkat: <b className="mono">${draft.unitId}</b>${draft.stage ? ' · tahap ' + draft.stage : ''}</span><button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${onResume}>Lanjutkan draft</button></div>` : null}
      ${queue.length ? html`<${Card} flush title="Antrean offline di perangkat" sub=${queue.length + ' kiriman menunggu sinyal'} actions=${!offline ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${syncOutbox}><${Icon} n="cloud" /> Sinkronkan sekarang</button>` : html`<${Chip} tone="wait" icon="wifiOff">Offline<//>`}>
        <ul className="rowlist">${queue.map(q => html`<li key=${q.id}><div className="rowlist__i is-static"><${Icon} n="cloud" s=${16} /><span className="rowlist__t"><b>${q.label}</b><br/><span className="muted">Dicatat ${U.fmtDT(q.payload.capturedAt)}${q.error ? ' · gagal: ' + q.error : ''}</span></span>
          <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { dequeue(q.id); toast('Dihapus dari antrean.', 'ok'); }}>Hapus</button></div></li>`)}</ul>
      <//>` : null}
      ${groups.map(gp => html`<${Card} key=${gp.k} flush title=${gp.title} sub=${gp.rows.length + ' inspeksi'}>
        ${gp.rows.length ? html`<ul className="rowlist">${gp.rows.map(i => html`<li key=${i.id}><div className="rowlist__i is-static">
          <span className="mono">${i.unitId}</span>
          <span className="rowlist__t"><b>${i.id}</b> · tahap ${i.stage} ${core.stageByCode(i.stage).name} · ${SIS.pages.insSummary(i)}<br/><span className="muted">${U.fmtDT(i.submittedAt)}${i.comment ? ' · “' + i.comment + '”' : ''}${i.voidReason ? ' · ' + i.voidReason : ''}${i.resubmittedAs ? ' · dikirim ulang sebagai ' + i.resubmittedAs : ''}</span></span>
          <span className="row" style=${{ gap: '6px', flexWrap: 'nowrap' }}>
            ${gp.k === 'Rejected' ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => onFix(i)}><${Icon} n="edit" /> Perbaiki & kirim ulang</button>` : null}
            ${gp.k === 'Submitted' ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.undoInspection(i.id, 'Dibatalkan dari daftar Inspeksi saya'))}><${Icon} n="undo" /> Batalkan</button>` : null}
            <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => go('unit', i.unitId, { tab: 'history' })}>Unit</button>
          </span>
        </div></li>`)}</ul>` : html`<${Empty} icon="inbox" title="Kosong" />`}
      <//>`)}
    </div>`;
  }

  /* ——————————————————— HSE per kontraktor ——————————————————— */
  function HseInspectPage() {
    const { db, d, user, ropts, toast, offline, enqueue, dequeue, outbox, go } = useApp();
    const ctrs = db.contractors.filter(c => db.spks.some(s => s.contractorId === c.id));
    const [cid, setCid] = useState((ropts && ropts.ctr) || (ctrs[0] && ctrs[0].id));
    const blocks = db.spks.filter(s => s.contractorId === cid).map(s => s.blockId);
    const [blockId, setBlockId] = useState(blocks[0]);
    const [type, setType] = useState('Terjadwal');
    const [items, setItems] = useState({});
    const [photos, setPhotos] = useState([]);
    const [note, setNote] = useState('');
    const [done, setDone] = useState(null);
    const [tab, setTab] = useState('new');
    useEffect(() => { if (blocks.indexOf(blockId) < 0) setBlockId(blocks[0]); }, [cid]);
    const W = db.params.hseWeights;
    const list = Object.keys(W).map(code => Object.assign({ code }, items[code] || { res: null }));
    const filled = list.filter(i => i.res);
    const score = core.hseScoreOf(filled);
    const h = d.hse[cid];
    const finding = filled.filter(i => i.res === 'finding');
    const missingSev = finding.some(i => !i.sev);
    const block = !filled.some(i => i.res !== 'na') ? 'Isi minimal satu item checklist' : missingSev ? 'Pilih severity untuk setiap temuan' : !photos.length ? 'Tambahkan minimal 1 foto' : null;
    const setItem = (code, v) => { const n = Object.assign({}, items); if (!v) delete n[code]; else n[code] = v; setItems(n); };
    function reset() { setItems({}); setPhotos([]); setNote(''); }
    function submit() {
      const payload = { contractorId: cid, blockId, type, items: filled.map(i => ({ code: i.code, res: i.res, sev: i.sev, note: i.note })), photos, note };
      if (offline) {
        const q = enqueue({ kind: 'hse', label: 'HSE ' + core.contractorById(cid).name + ' · ' + blockId, payload: Object.assign(payload, { capturedAt: U.nowStamp() }) });
        setDone({ queued: q.id, score }); reset();
        toast('Inspeksi HSE disimpan offline.', 'ink', { countdown: db.params.undoSeconds, action: { label: 'Batalkan', fn: () => { dequeue(q.id); setDone(null); } } });
        return;
      }
      const r = core.act.submitHseInspection(payload);
      toast(r);
      if (!r.ok) return;
      setDone({ id: r.id, score }); reset();
      toast(r.msg, 'ok', { countdown: db.params.undoSeconds, action: { label: 'Batalkan', fn: () => { toast(core.act.undoHseInspection(r.id)); setDone(null); } } });
    }
    const mineRecs = db.hseInspections.filter(x => x.inspectorId === user.id).slice(0, 20);
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · HSE paralel" title="Inspeksi HSE kontraktor" sub="Berjalan paralel sepanjang proses, terjadwal maupun mendadak, tanpa menunggu permit tahap. Checklist berbobot menghasilkan skor untuk kontraktor, bukan per unit.">
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => go('hse')}><${Icon} n="shield" /> Skor kontraktor</button>
      <//>
      <${Tabs} value=${tab} onChange=${setTab} items=${[{ k: 'new', label: 'Inspeksi baru', icon: 'camera' }, { k: 'mine', label: 'Riwayat saya', count: mineRecs.length, icon: 'history' }]} />
      ${tab === 'new' ? html`<div className="field-wrap">
        <div className="phone">
          <${OfflineBar} />
          ${done ? html`<div className="ph-sec done">
            <span className="done__ico"><${Icon} n=${done.queued ? 'cloud' : 'checkCircle'} s=${34} /></span>
            <b className="done__t">${done.queued ? 'Tersimpan offline' : 'Inspeksi HSE tercatat'}</b>
            <span className="muted">${done.id || 'Antrean perangkat'} · skor inspeksi ${done.score}</span>
            <span>Skor kontraktor sekarang: <b>${d.hse[cid].score == null ? '—' : d.hse[cid].score}</b> (ambang ${db.params.hseThreshold})</span>
            <div className="done__act"><button type="button" className="as-btn as-btn--primary" onClick=${() => setDone(null)}>Inspeksi berikutnya</button><button type="button" className="as-btn as-btn--ghost" onClick=${() => go('hse')}>Lihat skor kontraktor</button></div>
            ${done.id && db.hseInspections.find(x => x.id === done.id && x.status !== 'Undone') ? html`<button type="button" className="undo-link" onClick=${() => { toast(core.act.undoHseInspection(done.id)); setDone(null); }}><${Icon} n="undo" s=${14} /> Batalkan inspeksi ini</button>` : null}
          </div>` : html`<${Fragment}>
            <div className="ph-unit">
              <div className="stack" style=${{ gap: '2px', minWidth: 0, flex: 1 }}>
                <span className="cap">Kontraktor yang dinilai</span>
                <span className="ph-unit__code" style=${{ fontSize: '17px' }}>${core.contractorById(cid).name}</span>
                <span className="muted">Skor saat ini ${h && h.score != null ? h.score : '—'} · ${h ? h.count : 0} inspeksi ${db.params.hseWindowDays} hari · ${h ? h.open : 0} temuan terbuka</span>
              </div>
            </div>
            <div className="ph-sec">
              <div className="form-grid" style=${{ margin: 0 }}>
                <${Field} label="Kontraktor"><${Select} className="inp" value=${cid} onChange=${e => setCid(e.target.value)}>${ctrs.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}<//><//>
                <${Field} label="Area / blok"><${Select} className="inp" value=${blockId} onChange=${e => setBlockId(e.target.value)}>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}<//><//>
              </div>
              <div className="seg2 seg2--sm" role="group" aria-label="Jenis inspeksi">
                ${['Terjadwal', 'Mendadak'].map(t => html`<button key=${t} type="button" className=${'seg2__b' + (type === t ? ' is-on-gold' : '')} onClick=${() => setType(t)}>${t}</button>`)}
              </div>
            </div>
            <div className="ph-sec">
              <div className="ph-title"><span className="ph-step">1</span><div><b>Checklist HSE berbobot</b><span className="muted">Contoh bobot & item · menunggu form HSE dari Asthara</span></div><span className=${'scorebadge' + (score != null && score < db.params.hseThreshold ? ' is-bad' : '')} style=${{ marginLeft: 'auto' }}>${score == null ? '—' : score}</span></div>
              ${(db.hseGroups || []).map(gp => html`<div key=${gp[0]} className="hsegrp"><span className="cap">${gp[0]}</span>
                ${gp[1].map(code => { const H = cat().hse[code] || [code, '', '']; const v = items[code]; return html`<div key=${code} className=${'qitem' + (v ? ' is-set' : '')}>
                  <div className="qitem__h"><b>${H[0]}</b><span className="wchip">bobot ${W[code]}</span></div>
                  <span className="muted">${H[1]} · ${H[2]}</span>
                  <div className="seg3" role="group">
                    <button type="button" className=${'seg2__b ok' + (v && v.res === 'safe' ? ' is-on' : '')} onClick=${() => setItem(code, v && v.res === 'safe' ? null : { res: 'safe' })}><${Icon} n="shield" s=${14} /> Aman</button>
                    <button type="button" className=${'seg2__b bad' + (v && v.res === 'finding' ? ' is-on' : '')} onClick=${() => setItem(code, v && v.res === 'finding' ? null : { res: 'finding', sev: null, note: '' })}><${Icon} n="alert" s=${14} /> Temuan</button>
                    <button type="button" className=${'seg2__b' + (v && v.res === 'na' ? ' is-on-gold' : '')} onClick=${() => setItem(code, v && v.res === 'na' ? null : { res: 'na' })}>N/A</button>
                  </div>
                  ${v && v.res === 'finding' ? html`<${SevPicker} v=${v} onChange=${nv => setItem(code, nv)} />` : null}
                </div>`; })}
              </div>`)}
              <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { const n = Object.assign({}, items); Object.keys(W).forEach(c => { if (!n[c]) n[c] = { res: 'safe' }; }); setItems(n); }}><${Icon} n="check" /> Tandai sisanya Aman</button>
            </div>
            <div className="ph-sec">
              <div className="ph-title"><span className="ph-step">2</span><div><b>Foto bukti</b><span className="muted">Wajib minimal 1</span></div></div>
              <${PhotoPicker} value=${photos} onChange=${setPhotos} label=${'HSE ' + blockId} />
              <${Field} label="Catatan (opsional)"><textarea className="as-textarea" value=${note} onInput=${e => setNote(e.target.value)}></textarea><//>
            </div>
            <div className="ph-bar">
              <div className="stack" style=${{ gap: '2px', minWidth: 0 }}><b>${filled.length} item · ${finding.length} temuan · skor ${score == null ? '—' : score}</b><span className=${block ? 't-bad' : 'muted'}>${block || 'Skor kontraktor langsung diperbarui'}</span></div>
              <button type="button" className="as-btn as-btn--primary as-btn--lg" disabled=${!!block} onClick=${submit}><${Icon} n=${offline ? 'cloud' : 'send'} /> ${offline ? 'Simpan' : 'Kirim'}</button>
            </div>
          <//>`}
        </div>
        <aside className="field-aside">
          <${Card} title="Skor HSE kontraktor" sub=${'Rumus ' + (db.params.hseFormula === 'B' ? 'B: 100 − penalti temuan terbuka' : 'A: rata-rata skor checklist berbobot') + ' · ' + db.params.hseWindowDays + ' hari terakhir'}>
            <ul className="rowlist">${Object.values(d.hse).map(x => html`<li key=${x.cid}><button type="button" className="rowlist__i" onClick=${() => setCid(x.cid)}><span className="rowlist__t"><b>${core.contractorById(x.cid).name}</b><br/><span className="muted">${x.daysSinceLast == null ? 'Belum ada inspeksi' : 'Terakhir ' + x.daysSinceLast + ' hari lalu'}${x.daysSinceLast != null && x.daysSinceLast >= 7 ? ' · jatuh tempo' : ''}</span></span><${HseChip} h=${x} sm /></button></li>`)}</ul>
          <//>
          <${Note} tone="info" icon="info">Skala skor 0–100 dipakai sementara karena skala yang disebut di meeting belum konsisten. Ambang dan bobot bisa diubah Admin.<//>
        </aside>
      </div>` : html`<${Card} flush title="Riwayat inspeksi HSE saya">
        ${mineRecs.length ? html`<ul className="rowlist">${mineRecs.map(r => html`<li key=${r.id}><div className="rowlist__i is-static"><span className="mono">${r.id}</span><span className="rowlist__t"><b>${core.contractorById(r.contractorId).name}</b> · ${r.blockId} · ${r.type}<br/><span className="muted">${U.fmtDT(r.at)} · skor ${core.hseScoreOf(r.items)} · ${r.findingIds.length} temuan${r.status === 'Undone' ? ' · dibatalkan' : ''}</span></span></div></li>`)}</ul>` : html`<${Empty} icon="shield" title="Belum ada inspeksi" />`}
      <//>`}
    </div>`;
  }

  SIS.pages = Object.assign(SIS.pages || {}, { InspectPage });
})(typeof window !== 'undefined' ? window : globalThis);
