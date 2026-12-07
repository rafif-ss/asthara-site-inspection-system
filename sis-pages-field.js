/* Asthara SIS · Inspeksi lapangan (mobile web): pilih & konfirmasi unit, form tahapan, foto wajib,
   cek GPS, konfirmasi submit, undo salah unit, dan daftar "Inspeksi saya". */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, StatusChip, SevChip, ProgressBar, PageHead, Card, Empty, Note, Tabs, Modal, Field, PhotoPicker, PhotoStrip, GpsBadge, gpsSummary } = SIS.ui;
  const { useState, useEffect, useMemo, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;
  const SEV_DESC = { Critical: 'Pekerjaan tidak lengkap, bocor, retak > 0,5 mm, bahaya langsung', Major: 'Dimensi atau level di luar toleransi', Minor: 'Cacat permukaan: keropos, keramik kopong, plester tidak rata' };

  const draftKey = (uid) => 'sis_draft_v4_' + uid;
  const recentKey = (uid) => 'sis_recent_v4_' + uid;
  function loadJson(k, dflt) { try { return JSON.parse(localStorage.getItem(k) || 'null') || dflt; } catch (e) { return dflt; } }
  function saveJson(k, v) { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } }
  const emptyDraft = (unitId, stage) => ({ unitId: unitId || null, stage: stage || null, prog: {}, qa: {}, hse: {}, photos: [], note: '', resubmitOf: null });

  function draftChanges(dr, u, pillar) {
    if (!u || !dr.stage) return 0;
    if (pillar === 'hse') return Object.keys(dr.hse).length;
    const p = Object.keys(dr.prog).filter(i => dr.prog[i] !== u.wbs[dr.stage][i]).length;
    return p + Object.keys(dr.qa).length;
  }

  function InspectPage() {
    const { user, db, d, rid, ropts, go, toast } = useApp();
    const pillar = core.can('sis.inspection.hse') ? 'hse' : 'pq';
    const canInspect = core.can('sis.inspection.pq') || core.can('sis.inspection.hse');
    const [tab, setTab] = useState((ropts && ropts.tab) || 'new');
    const [step, setStep] = useState('pick');
    const [dr, setDr] = useState(() => loadJson(draftKey(user.id), emptyDraft()));
    const [confirm, setConfirm] = useState(false);
    const [done, setDone] = useState(null);
    const [pickNote, setPickNote] = useState('');

    useEffect(() => { saveJson(draftKey(user.id), dr.unitId ? dr : null); }, [dr, user.id]);
    useEffect(() => {
      if (ropts && ropts.tab) setTab(ropts.tab);
      if (rid) {
        const x = d.units[rid];
        if (x) {
          setDr(prev => prev.unitId === rid && (!ropts || !ropts.stage || prev.stage === ropts.stage) ? prev : emptyDraft(rid, (ropts && ropts.stage) || (x.cur && x.cur.code)));
          setStep('form'); setTab('new'); setDone(null);
        }
      }
    }, [rid, ropts && ropts.stage, ropts && ropts.tab]);

    const mine = db.inspections.filter(i => i.inspectorId === user.id);
    const rejected = mine.filter(i => i.status === 'Rejected' && !i.resubmittedAs);
    const waiting = mine.filter(i => i.status === 'Submitted');

    function pickUnit(id) {
      const x = d.units[id];
      const keepData = dr.unitId && dr.unitId !== id && pickNote;
      const nd = keepData ? Object.assign({}, dr, { unitId: id, stage: x.stages.find(s => s.code === dr.stage && s.active) ? dr.stage : (x.cur && x.cur.code) }) : emptyDraft(id, x.cur && x.cur.code);
      if (keepData) {
        /* clamp progress ke nilai approved unit baru */
        const s = cat().byCode[nd.stage];
        const prog = {};
        Object.keys(nd.prog).forEach(i => { if (s && s.wbs[i]) prog[i] = Math.max(nd.prog[i], x.u.wbs[nd.stage][i]); });
        nd.prog = prog;
      }
      setDr(nd);
      const rec = loadJson(recentKey(user.id), []).filter(r => r !== id);
      rec.unshift(id);
      saveJson(recentKey(user.id), rec.slice(0, 6));
      setPickNote('');
      setStep('form');
    }
    function doSubmit() {
      const u = core.unitById(dr.unitId);
      const s = cat().byCode[dr.stage];
      const progress = Object.keys(dr.prog).map(i => ({ i: Number(i), from: u.wbs[dr.stage][i], to: dr.prog[i] })).filter(p => p.to !== p.from);
      const quality = Object.keys(dr.qa).map(i => Object.assign({ i: Number(i) }, dr.qa[i]));
      const hseItems = Object.keys(dr.hse).map(i => Object.assign({ i: Number(i) }, dr.hse[i]));
      const r = core.act.submitInspection({ unitId: dr.unitId, stage: dr.stage, pillar, progress, quality, hseItems, photos: dr.photos, gps: gpsSummary(dr.photos), note: dr.note, resubmitOf: dr.resubmitOf });
      setConfirm(false);
      if (!r.ok) { toast(r); return; }
      const snapshot = dr;
      setDone({ id: r.id, unitId: dr.unitId, stage: dr.stage, stageName: s.name, hse: pillar === 'hse', snapshot });
      setDr(emptyDraft());
      setStep('done');
      toast(r.msg + ' Salah unit?', 'ok', {
        countdown: db.params.undoSeconds,
        action: { label: 'Batalkan', fn: () => undo(r.id, snapshot) }
      });
    }
    function undo(id, snapshot) {
      const r = core.act.undoInspection(id, 'Salah unit / dibatalkan inspector');
      toast(r);
      if (!r.ok) return;
      setDr(Object.assign({}, snapshot, { resubmitOf: snapshot.resubmitOf }));
      setDone(null);
      setPickNote('Kiriman dibatalkan. Data form tetap tersimpan: pilih unit yang benar.');
      setTab('new');
      setStep('pick');
    }
    function loadRejected(ins) {
      const nd = emptyDraft(ins.unitId, ins.stage);
      const u = core.unitById(ins.unitId);
      (ins.progress || []).forEach(p => { nd.prog[p.i] = Math.max(p.to, u.wbs[ins.stage][p.i]); });
      (ins.quality || []).forEach(q => { nd.qa[q.i] = { res: q.res, sev: q.sev, note: q.note }; });
      (ins.hseItems || []).forEach(q => { nd.hse[q.i] = { res: q.res, sev: q.sev, note: q.note }; });
      nd.photos = (ins.photos || []).slice();
      nd.note = ins.note || '';
      nd.resubmitOf = ins.id;
      setDr(nd); setTab('new'); setStep('form'); setDone(null);
    }

    return html`<div className="page-stack">
      <${PageHead} eyebrow=${'Alur inspeksi · langkah 02 · ' + (pillar === 'hse' ? 'HSE' : 'progress & quality')} title="Inspeksi lapangan" sub="Dirancang untuk ponsel. Catat langsung di depan unit, lengkap dengan foto. Hasil masuk Review queue dan belum menjadi progress resmi sampai di-approve." />
      ${!canInspect ? html`<${Note} icon="lock">Persona ${core.PERSONA_LABEL[user.persona]} tidak melakukan inspeksi lapangan. Ganti persona ke Inspector, QC Supervisor, atau HSE Officer dari menu pengguna.<//>` : null}
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'new', label: 'Inspeksi baru', icon: 'camera' },
        { k: 'mine', label: 'Inspeksi saya', count: rejected.length + waiting.length || null, icon: 'history' }
      ]} />
      ${tab === 'new' && canInspect ? html`<div className="field-wrap">
        <div className="phone">
          ${step === 'pick' ? html`<${PickUnit} dr=${dr} onPick=${pickUnit} note=${pickNote} onResume=${() => setStep('form')} onDiscard=${() => { setDr(emptyDraft()); setPickNote(''); }} />` : null}
          ${step === 'form' && dr.unitId ? html`<${InspectForm} dr=${dr} setDr=${setDr} pillar=${pillar} onChangeUnit=${() => { setPickNote(draftChanges(dr, core.unitById(dr.unitId), pillar) || dr.photos.length ? 'Data form tetap tersimpan saat Anda memilih unit lain.' : ''); setStep('pick'); }} onSubmit=${() => setConfirm(true)} />` : null}
          ${step === 'done' && done ? html`<${DoneCard} done=${done} onUndo=${() => undo(done.id, done.snapshot)} onNext=${(m) => { if (m === 'stage') { const x = d.units[done.unitId]; setDr(emptyDraft(done.unitId, x.cur && x.cur.code)); setStep('form'); } else { setStep('pick'); } setDone(null); }} />` : null}
        </div>
        <aside className="field-aside">
          <${Card} title="Cara kerja di lapangan">
            <ol className="howto">
              <li><b>Pilih dan konfirmasi unit.</b> Di awal pembangunan patok tanah mirip, jadi cocokkan kode unit dengan patok sebelum mengisi.</li>
              <li><b>Isi tahap yang sedang berjalan.</b> Progress hanya bisa naik dari nilai yang sudah di-approve.</li>
              <li><b>Foto wajib.</b> Thumbnail langsung tampil. GPS EXIF dicocokkan dengan lokasi unit (batas ${db.params.gpsRadiusM} m).</li>
              <li><b>Konfirmasi lalu kirim.</b> Ada ${db.params.undoSeconds} detik untuk membatalkan bila salah unit. Setelah itu kiriman masih bisa dibatalkan selama belum direview.</li>
            </ol>
          <//>
          ${dr.unitId && step !== 'form' ? html`<${Note} tone="gold" icon="edit">Draft tersimpan di perangkat ini untuk ${dr.unitId}${dr.stage ? ' · tahap ' + dr.stage : ''}.<//>` : null}
          <${Note} tone="info" icon="info">Offline mode belum ada di MVP. Draft disimpan di browser sampai koneksi kembali.<//>
        </aside>
      </div>` : null}
      ${tab === 'mine' ? html`<${MyInspections} mine=${mine} onFix=${loadRejected} draft=${dr} onResume=${() => { setTab('new'); setStep(dr.unitId ? 'form' : 'pick'); }} />` : null}
      ${confirm ? html`<${ConfirmSubmit} dr=${dr} pillar=${pillar} onCancel=${() => setConfirm(false)} onWrong=${() => { setConfirm(false); setPickNote('Pilih unit yang benar. Data form tetap tersimpan.'); setStep('pick'); }} onOk=${doSubmit} />` : null}
    </div>`;
  }

  function PickUnit({ dr, onPick, note, onResume, onDiscard }) {
    const { user, d } = useApp();
    const [q, setQ] = useState('');
    const [lim, setLim] = useState(30);
    const recent = loadJson(recentKey(user.id), []).filter(id => d.units[id]);
    const scope = Object.values(d.units).filter(x => core.inScope(x.u.blockId));
    const needle = q.trim().toLowerCase();
    const list = scope.filter(x => !needle || (x.u.id + ' ' + core.clusterById(x.u.clusterId).name + ' ' + (x.cur ? x.cur.name : '')).toLowerCase().indexOf(needle) >= 0)
      .sort((a, b) => (b.progress > 0.05 && b.progress < 99.95) - (a.progress > 0.05 && a.progress < 99.95) || a.u.id.localeCompare(b.u.id));
    const row = (x) => html`<button key=${x.u.id} type="button" className="pick" onClick=${() => onPick(x.u.id)}>
      <span className="pick__code mono">${x.u.id}</span>
      <span className="pick__meta">${core.clusterById(x.u.clusterId).name} · Blok ${x.u.block}${x.cur ? ' · ' + x.cur.code + ' ' + x.cur.name : ''}</span>
      <span className="pick__side"><span className="mono">${U.fmtPct(x.progress)}</span>${x.pending ? html`<${Chip} tone="wait" sm icon="clock">${x.pending}<//>` : null}</span>
    </button>`;
    return html`<div className="ph-sec">
      <div className="ph-title"><span className="ph-step">1</span><div><b>Pilih unit</b><span className="muted">${scope.length} unit di blok tugas Anda</span></div></div>
      ${note ? html`<${Note} tone="gold" icon="undo">${note}<//>` : null}
      ${dr.unitId && !note ? html`<div className="draftcard">
        <span><${Icon} n="edit" s=${14} /> Draft <b className="mono">${dr.unitId}</b>${dr.stage ? ' · tahap ' + dr.stage : ''}</span>
        <span className="row"><button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${onResume}>Lanjutkan</button><button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${onDiscard}>Buang</button></span>
      </div>` : null}
      <div className="searchbox"><${Icon} n="search" s=${16} /><input value=${q} autoFocus placeholder="Ketik kode unit, mis. BGV-A07" onInput=${e => { setQ(e.target.value); setLim(30); }} /></div>
      ${!needle && recent.length ? html`<div className="stack" style=${{ gap: '6px' }}><span className="cap">Unit terakhir</span>${recent.map(id => row(d.units[id]))}</div>` : null}
      <div className="stack" style=${{ gap: '6px' }}>
        <span className="cap">${needle ? list.length + ' unit cocok' : 'Blok tugas Anda · tahap berjalan lebih dulu'}</span>
        ${list.slice(0, lim).map(row)}
        ${list.length > lim ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => setLim(lim + 40)}>Tampilkan ${Math.min(40, list.length - lim)} lagi</button>` : null}
        ${!list.length ? html`<${Empty} icon="search" title="Tidak ada unit">Unit di luar blok tugas tidak bisa diinspeksi.<//>` : null}
      </div>
    </div>`;
  }

  function InspectForm({ dr, setDr, pillar, onChangeUnit, onSubmit }) {
    const { db, d } = useApp();
    const x = d.units[dr.unitId];
    const u = x.u;
    const s = cat().byCode[dr.stage] || cat().stages[0];
    const st = x.stages.find(y => y.code === s.code);
    const act = x.stages.filter(y => y.active);
    const running = act.filter(y => y.pct > 0.05 && y.pct < 99.95);
    const nextNs = act.find(y => y.pct <= 0.05);
    const quick = running.concat(nextNs && running.indexOf(nextNs) < 0 ? [nextNs] : []);
    const otherPending = db.inspections.filter(i => i.unitId === u.id && i.stage === s.code && i.status === 'Submitted');
    const qaStr = (u.qa[s.code] || '').split('');
    const hsStr = (u.hse[s.code] || '').split('');
    const openF = db.findings.filter(f => f.unitId === u.id && f.stage === s.code && f.status !== 'Closed' && f.status !== 'Voided');
    const set = (patch) => setDr(Object.assign({}, dr, patch));
    const setProg = (i, v) => { const p = Object.assign({}, dr.prog); if (v === u.wbs[s.code][i]) delete p[i]; else p[i] = v; set({ prog: p }); };
    const setQa = (i, val) => { const q = Object.assign({}, dr.qa); if (!val) delete q[i]; else q[i] = val; set({ qa: q }); };
    const setH = (i, val) => { const q = Object.assign({}, dr.hse); if (!val) delete q[i]; else q[i] = val; set({ hse: q }); };
    const changes = draftChanges(dr, u, pillar);
    const gps = gpsSummary(dr.photos);
    const missingSev = pillar === 'hse' ? Object.values(dr.hse).some(v => v.res === 'finding' && !v.sev) : Object.values(dr.qa).some(v => v.res === 'defect' && !v.sev);
    const blockReason = !dr.photos.length ? 'Tambahkan minimal 1 foto bukti' : !changes ? 'Belum ada perubahan' : missingSev ? 'Pilih severity untuk setiap temuan' : !st.active ? 'Tahap tidak aktif di template unit ini' : null;
    const stageSelect = (code) => setDr(Object.assign({}, dr, { stage: code, prog: {}, qa: {}, hse: {} }));
    const pendQa = s.qa.map((_, i) => i).filter(i => qaStr[i] !== 'P' && qaStr[i] !== 'X' && !dr.qa[i]);

    return html`<div className="ph-form">
      <div className="ph-unit">
        <div className="stack" style=${{ gap: '2px', minWidth: 0 }}>
          <span className="cap">Unit yang diinspeksi</span>
          <span className="ph-unit__code mono">${u.id}</span>
          <span className="muted">${core.clusterById(u.clusterId).name} · Blok ${u.block} · ${u.houseTypeId === 'T2L' ? '2 lantai' : '1 lantai'} · ${U.fmtPct(x.progress)}</span>
        </div>
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${onChangeUnit}><${Icon} n="swap" /> Ganti unit</button>
      </div>
      <div className="ph-confirm"><${Icon} n="pin" s=${14} /> Cocokkan dengan patok/nomor rumah sebelum mengisi.${gps ? html` <${GpsBadge} gps=${gps} sm />` : null}</div>
      ${dr.resubmitOf ? html`<${Note} tone="gold" icon="refresh">Memperbaiki kiriman ${dr.resubmitOf} yang dikembalikan supervisor.<//>` : null}

      <div className="ph-sec">
        <div className="ph-title"><span className="ph-step">2</span><div><b>Tahap kerja</b><span className="muted">Bobot tahap ${st.active ? st.bobot.toFixed(1) + '%' : '—'} · progress tahap ${U.fmtPct(st.pct)}</span></div></div>
        <div className="chips-scroll">${quick.map(y => html`<button key=${y.code} type="button" className=${'stagechip' + (y.code === s.code ? ' is-on' : '')} onClick=${() => stageSelect(y.code)}>
          <span className="mono">${y.code}</span> ${y.name}<span className="stagechip__p">${y.pct > 0.05 ? U.fmtPct(y.pct) : 'baru'}</span>
        </button>`)}</div>
        <select className="inp" value=${s.code} onChange=${e => stageSelect(e.target.value)} aria-label="Pilih tahap lain">
          ${act.map(y => html`<option key=${y.code} value=${y.code}>${y.code} · ${y.name} · ${U.fmtPct(y.pct)}</option>`)}
        </select>
        ${otherPending.length ? html`<${Note} tone="gold" icon="clock">${otherPending.length} inspeksi lain untuk tahap ini masih menunggu review.<//>` : null}
      </div>

      ${pillar !== 'hse' ? html`<${Fragment}>
        <div className="ph-sec">
          <div className="ph-title"><span className="ph-step">3</span><div><b>Progress per item WBS</b><span className="muted">Geser untuk menaikkan. Nilai approved menjadi batas bawah.</span></div></div>
          ${s.wbs.map((w, i) => {
            const base = u.wbs[s.code][i];
            const v = dr.prog[i] != null ? dr.prog[i] : base;
            const ch = v !== base;
            return html`<div key=${i} className=${'wbsrow' + (ch ? ' is-ch' : '')}>
              <div className="wbsrow__h"><span className="mono muted">${s.code}.${U.pad(i + 1)}</span><span className="wbsrow__n">${w.name}</span><b className="mono">${v}%</b></div>
              <div className="wbsrow__c">
                <button type="button" className="stepbtn" aria-label="Kurangi 5%" disabled=${v <= base} onClick=${() => setProg(i, Math.max(base, v - 5))}>−</button>
                <input type="range" className="range" min="0" max="100" step="5" value=${v} aria-label=${'Progress ' + w.name}
                  onInput=${e => setProg(i, Math.max(base, Number(e.target.value)))} />
                <button type="button" className="stepbtn" aria-label="Tambah 5%" disabled=${v >= 100} onClick=${() => setProg(i, Math.min(100, v + 5))}>+</button>
                <button type="button" className="as-btn as-btn--ghost as-btn--sm" disabled=${v >= 100} onClick=${() => setProg(i, 100)}>100%</button>
              </div>
              ${ch ? html`<span className="wbsrow__d">Approved ${base}% → usulan ${v}%</span>` : html`<span className="wbsrow__d muted">Approved ${base}%</span>`}
            </div>`;
          })}
        </div>
        <div className="ph-sec">
          <div className="ph-title"><span className="ph-step">4</span><div><b>Checklist quality</b><span className="muted">${s.qa.length} item · defect jadi temuan setelah di-approve</span></div></div>
          ${pendQa.length > 1 ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { if (window.confirm('Tandai ' + pendQa.length + ' item yang belum dicek sebagai Sesuai?')) { const q = Object.assign({}, dr.qa); pendQa.forEach(i => { q[i] = { res: 'pass' }; }); set({ qa: q }); } }}><${Icon} n="check" /> Tandai ${pendQa.length} item belum dicek: Sesuai</button>` : null}
          ${s.qa.map((q, i) => {
            const f = openF.find(ff => ff.kind === 'quality' && ff.ref && ff.ref.idx === i);
            const v = dr.qa[i];
            if (qaStr[i] === 'X' || f) return html`<div key=${i} className="qitem is-lock"><div className="qitem__h"><span className="as-tag">${q.zone}</span><b>${q.name}</b></div><span className="muted">Temuan terbuka ${f ? f.id + ' (' + f.status + ')' : ''}. Dicek lewat re-inspeksi, bukan di sini.</span></div>`;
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
      <//>` : html`<div className="ph-sec">
        <div className="ph-title"><span className="ph-step">3</span><div><b>Checklist HSE · K3</b><span className="muted">Skor langsung berlaku setelah dikirim (tanpa approval kedua di MVP)</span></div></div>
        ${s.hse.map((c, i) => {
          const H = cat().hse[c] || [c, '', ''];
          const f = openF.find(ff => ff.kind === 'hse' && ff.ref && ff.ref.idx === i);
          const v = dr.hse[i];
          if (hsStr[i] === 'F' || f) return html`<div key=${c} className="qitem is-lock"><div className="qitem__h"><b>${H[0]}</b></div><span className="muted">Temuan terbuka ${f ? f.id + ' (' + f.status + ')' : ''}. Ditutup lewat re-inspeksi.</span></div>`;
          return html`<div key=${c} className=${'qitem' + (v ? ' is-set' : '')}>
            <div className="qitem__h"><b>${H[0]}</b>${hsStr[i] === 'S' ? html`<${Chip} tone="ok" sm>Aman sebelumnya<//>` : null}</div>
            <span className="muted">${H[1]} · ${H[2]}</span>
            <div className="seg2" role="group">
              <button type="button" className=${'seg2__b ok' + (v && v.res === 'safe' ? ' is-on' : '')} aria-pressed=${!!(v && v.res === 'safe')} onClick=${() => setH(i, v && v.res === 'safe' ? null : { res: 'safe' })}><${Icon} n="shield" s=${14} /> Aman</button>
              <button type="button" className=${'seg2__b bad' + (v && v.res === 'finding' ? ' is-on' : '')} aria-pressed=${!!(v && v.res === 'finding')} onClick=${() => setH(i, v && v.res === 'finding' ? null : { res: 'finding', sev: null, note: '' })}><${Icon} n="alert" s=${14} /> Temuan</button>
            </div>
            ${v && v.res === 'finding' ? html`<${SevPicker} v=${v} onChange=${nv => setH(i, nv)} />` : null}
          </div>`;
        })}
      </div>`}

      <div className="ph-sec">
        <div className="ph-title"><span className="ph-step">${pillar === 'hse' ? 4 : 5}</span><div><b>Foto bukti</b><span className="muted">Wajib minimal 1 · maksimal 6</span></div></div>
        <${PhotoPicker} value=${dr.photos} onChange=${p => set({ photos: p })} label=${u.id + ' · tahap ' + s.code} />
        ${gps && !gps.ok ? html`<${Note} tone="bad" icon="pin">${gps.missing ? 'Ada foto tanpa GPS EXIF.' : 'Ada foto yang diambil ' + gps.distM + ' m dari patok.'} Kiriman tetap bisa dikirim, tetapi ditandai untuk supervisor.<//>` : null}
        <${Field} label="Catatan (opsional)"><textarea className="as-textarea" value=${dr.note} placeholder="Kondisi lapangan, kendala, atau konteks foto" onInput=${e => set({ note: e.target.value })}></textarea><//>
      </div>

      <div className="ph-bar">
        <div className="stack" style=${{ gap: '2px', minWidth: 0 }}>
          <b>${changes} perubahan · ${dr.photos.length} foto</b>
          <span className=${blockReason ? 't-bad' : 'muted'}>${blockReason || 'Siap dikirim ke ' + (pillar === 'hse' ? 'skor HSE' : 'Review queue')}</span>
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

  function ConfirmSubmit({ dr, pillar, onCancel, onWrong, onOk }) {
    const { d } = useApp();
    const x = d.units[dr.unitId];
    const s = cat().byCode[dr.stage];
    const gps = gpsSummary(dr.photos);
    const progN = Object.keys(dr.prog).filter(i => dr.prog[i] !== x.u.wbs[dr.stage][i]).length;
    const defects = Object.values(pillar === 'hse' ? dr.hse : dr.qa).filter(v => v.res === 'defect' || v.res === 'finding').length;
    const okN = Object.values(pillar === 'hse' ? dr.hse : dr.qa).filter(v => v.res === 'pass' || v.res === 'safe').length;
    return html`<${Modal} title="Kirim inspeksi untuk unit ini?" eyebrow="Konfirmasi unit" onClose=${onCancel}
      foot=${html`<${Fragment}>
        <button type="button" className="as-btn as-btn--secondary" onClick=${onWrong}><${Icon} n="swap" /> Bukan unit ini</button>
        <button type="button" className="as-btn as-btn--primary" onClick=${onOk}><${Icon} n="send" /> Ya, kirim untuk ${dr.unitId}</button>
      <//>`}>
      <div className="confirm">
        <div className="confirm__unit"><span className="mono">${dr.unitId}</span><span>${core.clusterById(x.u.clusterId).name} · Blok ${x.u.block} · No. ${x.u.no}</span></div>
        <ul className="confirm__list">
          <li><${Icon} n="layers" s=${14} /> Tahap ${s.code} · ${s.name}</li>
          ${pillar !== 'hse' ? html`<li><${Icon} n="chart" s=${14} /> ${progN} item progress diubah</li>` : null}
          <li><${Icon} n="check" s=${14} /> ${okN} item ${pillar === 'hse' ? 'Aman' : 'Sesuai'} · ${defects} ${pillar === 'hse' ? 'temuan HSE' : 'defect'}</li>
          <li><${Icon} n="pin" s=${14} /> <${GpsBadge} gps=${gps} sm /></li>
        </ul>
        <div className="stack" style=${{ gap: '6px' }}><span className="cap">Thumbnail foto · cek apakah ini unit yang benar</span><${PhotoStrip} urls=${dr.photos} title=${dr.unitId} /></div>
        <span className="muted">${pillar === 'hse' ? 'Skor HSE tahap langsung diperbarui.' : 'Kiriman masuk Review queue QC Supervisor dan belum dihitung ke progress sampai di-approve.'}</span>
      </div>
    <//>`;
  }

  function DoneCard({ done, onUndo, onNext }) {
    const { db, go } = useApp();
    const ins = db.inspections.find(i => i.id === done.id);
    const u = core.unitById(done.unitId);
    const sups = core.supervisorsOf(u.blockId);
    const canUndo = ins && (ins.status === 'Submitted' || (ins.pillar === 'hse' && ins.status === 'Approved'));
    return html`<div className="ph-sec done">
      <span className="done__ico"><${Icon} n="checkCircle" s=${34} /></span>
      <b className="done__t">${done.hse ? 'Inspeksi HSE tercatat' : 'Terkirim ke Review queue'}</b>
      <span className="muted">${done.id} · ${done.unitId} · tahap ${done.stage} ${done.stageName}</span>
      <span>${done.hse ? 'Skor HSE tahap sudah diperbarui.' : 'Menunggu ' + (sups.length ? sups.map(s => s.name).join(', ') : 'QC Supervisor blok') + '. Progress unit belum berubah sampai disetujui.'}</span>
      ${ins && ins.status === 'Undone' ? html`<${Chip} tone="draft">Sudah dibatalkan<//>` : null}
      <div className="done__act">
        <button type="button" className="as-btn as-btn--primary" onClick=${() => onNext('stage')}>Inspeksi tahap lain di unit ini</button>
        <button type="button" className="as-btn as-btn--secondary" onClick=${() => onNext('unit')}>Pilih unit berikutnya</button>
        <button type="button" className="as-btn as-btn--ghost" onClick=${() => go('unit', done.unitId, { tab: 'history' })}>Lihat riwayat unit</button>
      </div>
      ${canUndo ? html`<button type="button" className="undo-link" onClick=${onUndo}><${Icon} n="undo" s=${14} /> Salah unit? Batalkan kiriman ini</button>` : null}
    </div>`;
  }

  function MyInspections({ mine, onFix, draft, onResume }) {
    const { toast, go } = useApp();
    const groups = [
      { k: 'Rejected', title: 'Dikembalikan supervisor', tone: 'bad', rows: mine.filter(i => i.status === 'Rejected' && !i.resubmittedAs) },
      { k: 'Submitted', title: 'Menunggu review', tone: 'wait', rows: mine.filter(i => i.status === 'Submitted') },
      { k: 'Approved', title: 'Disetujui / berlaku', tone: 'ok', rows: mine.filter(i => i.status === 'Approved').slice(0, 15) },
      { k: 'Undone', title: 'Dibatalkan & dikirim ulang', tone: 'draft', rows: mine.filter(i => i.status === 'Undone' || i.status === 'Voided' || i.resubmittedAs).slice(0, 10) }
    ];
    return html`<div className="stack" style=${{ gap: '14px' }}>
      ${draft.unitId ? html`<div className="draftcard"><span><${Icon} n="edit" s=${14} /> Draft di perangkat: <b className="mono">${draft.unitId}</b>${draft.stage ? ' · tahap ' + draft.stage : ''}</span><button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${onResume}>Lanjutkan draft</button></div>` : null}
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

  SIS.pages = Object.assign(SIS.pages || {}, { InspectPage });
})(typeof window !== 'undefined' ? window : globalThis);
