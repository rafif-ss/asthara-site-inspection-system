/* Asthara SIS · Permit vault, SPK, Termin, Laporan, Notifikasi + modal permit & koreksi unit */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, StatusChip, TerminChip, SevChip, EffChip, ProgressBar, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Modal, Field, downloadCsv } = SIS.ui;
  const { useState, useEffect, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;

  function scopeLabel(p) {
    if (p.scope === 'cluster') return 'Cluster ' + core.clusterById(p.clusterId).name;
    return 'Blok ' + p.blockId + (p.stage ? ' · tahap ' + p.stage : '');
  }
  function ExpiryCell({ p }) {
    const { db } = useApp();
    if (p.status !== 'Verified' && p.status !== 'Superseded') return html`<span className="muted">—</span>`;
    if (p.noExpiry || !p.expiresAt) return html`<span className="muted">Tidak kedaluwarsa</span>`;
    const left = U.daysBetween(db.today, p.expiresAt);
    if (p.status === 'Superseded') return html`<span className="muted mono">${U.fmtDate(p.expiresAt)}</span>`;
    return html`<span className="stack" style=${{ gap: '3px' }}><span className="mono">${U.fmtDate(p.expiresAt)}</span>${left < 0 ? html`<${Chip} tone="bad" sm>Expired ${-left} hari<//>` : left <= 30 ? html`<${Chip} tone=${left <= 7 ? 'bad' : 'wait'} sm icon="clock">H-${left}<//>` : null}</span>`;
  }
  const DOC_TONE = { Pending: 'wait', Verified: 'ok', Rejected: 'bad', Superseded: 'draft' };
  const DOC_LABEL = { Pending: 'Menunggu verifikasi', Verified: 'Terverifikasi', Rejected: 'Ditolak', Superseded: 'Superseded' };

  /* ——————————————————— Permit vault ——————————————————— */
  function PermitsPage() {
    const { db, d, user, ropts, openModal, toast } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'queue');
    const [blk, setBlk] = useState('all');
    const [st, setSt] = useState('all');
    const [showOld, setShowOld] = useState(false);
    const [page, setPage] = useState(0);
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [ropts && ropts.tab]);
    useEffect(() => { setPage(0); }, [tab, blk, st, showOld]);
    const contractorBlocks = user.persona === 'contractor' ? db.units.filter(u => u.contractorId === user.contractorId).map(u => u.blockId) : null;
    const visDoc = (p) => !contractorBlocks || (p.blockId ? contractorBlocks.indexOf(p.blockId) >= 0 : contractorBlocks.some(b => b.indexOf(p.clusterId) === 0));
    const docs = db.permits.filter(visDoc);
    const queue = docs.filter(p => p.status === 'Pending');
    const activeVerified = docs.filter(p => p.status === 'Verified' && p.expiresAt && !p.noExpiry);
    const isActive = (p) => {
      if (!p.stage) return true;
      return db.units.some(u => u.blockId === p.blockId && (() => { const s = d.units[u.id].stages.find(x => x.code === p.stage); return s && s.active && s.pct > 0.05 && s.pct < 99.95; })());
    };
    const soon = activeVerified.filter(p => U.daysBetween(db.today, p.expiresAt) <= 30 && isActive(p)).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
    const expired = soon.filter(p => U.daysBetween(db.today, p.expiresAt) < 0);
    /* wajib tapi belum ada / ditolak */
    const missMap = {};
    Object.values(d.units).forEach(x => {
      if (!core.visibleUnit(x.u)) return;
      x.stages.forEach(s => s.p.items.forEach(it => {
        if (it.eff === 'missing' || it.eff === 'rejected') {
          const k = x.u.blockId + '|' + s.code + '|' + it.key;
          missMap[k] = missMap[k] || { blockId: x.u.blockId, stage: s.code, key: it.key, eff: it.eff, units: 0, doc: it.doc };
          missMap[k].units++;
        }
      }));
    });
    const missing = Object.values(missMap).sort((a, b) => b.units - a.units);
    const blocks = Array.from(new Set(docs.map(p => p.blockId).filter(Boolean))).sort();
    const all = docs.filter(p => (showOld || p.status !== 'Superseded') && (blk === 'all' || p.blockId === blk) && (st === 'all' || p.status === st));
    const list = tab === 'queue' ? queue : tab === 'soon' ? soon : all;
    const pg = paginate(list, page, 20);
    const canUp = core.can('sis.permit.upload'), canVer = core.can('sis.permit.verify');
    const canJob = core.can('sis.admin') || canVer;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · langkah 05" title="Permit vault" sub="Kontraktor menyerahkan dokumen, tim Asthara mengunggah, Permit Verifier memeriksa validitas dan tanggal expiry. Pengingat otomatis H-30, H-14, dan H-7.">
        ${canUp ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => openModal('permitUpload', {})}><${Icon} n="upload" /> Unggah dokumen</button>` : null}
      <//>
      <div className="jobbar">
        <span className="jobbar__ico"><${Icon} n="clock" s=${16} /></span>
        <div className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}>
          <b>Job harian 06.00 WIB · pengingat expiry & eskalasi</b>
          <span className="muted">Terakhir jalan ${U.fmtDT(db.meta.lastJob)} · pengingat di H-${db.params.reminderDays.join(', H-')} ke Permit Verifier & QC Supervisor blok · tanggal simulasi ${U.fmtDate(db.today)}</span>
        </div>
        ${canJob ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.runDailyJob())}><${Icon} n="play" /> Jalankan sekarang</button>` : null}
      </div>
      <div className="as-kpi-grid">
        <${Kpi} label="Menunggu verifikasi" value=${queue.length} sub="Antrean Permit Verifier" tone=${queue.length ? 'warn' : 'up'} onClick=${() => setTab('queue')} />
        <${Kpi} label="Akan expired ≤ 30 hari" value=${soon.length - expired.length} sub="Untuk tahapan yang masih berjalan" tone=${soon.length - expired.length ? 'warn' : 'up'} onClick=${() => setTab('soon')} />
        <${Kpi} label="Expired" value=${expired.length} sub="Menahan termin unit terkait" tone=${expired.length ? 'bad' : 'up'} onClick=${() => setTab('soon')} />
        <${Kpi} label="Wajib tapi belum ada / ditolak" value=${missing.length} sub="Kombinasi blok × tahap × dokumen" tone=${missing.length ? 'bad' : 'up'} onClick=${() => setTab('missing')} />
      </div>
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'queue', label: 'Antrean verifikasi', count: queue.length }, { k: 'soon', label: 'Akan expired', count: soon.length },
        { k: 'missing', label: 'Belum ada / ditolak', count: missing.length }, { k: 'all', label: 'Semua dokumen', count: docs.filter(p => p.status !== 'Superseded').length }
      ]} />
      ${tab === 'missing' ? html`<${Card} flush title="Dokumen wajib yang belum lengkap" sub="Dari mapping tahapan ke permit di template. Unggah dokumen dari kontraktor agar termin unit tidak tertahan.">
        ${missing.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Dokumen</th><th>Blok · tahap</th><th>Status</th><th className="r">Unit terdampak</th><th></th></tr></thead><tbody>
          ${missing.map(m => html`<tr key=${m.blockId + m.stage + m.key}>
            <td><b>${core.permitName(m.key)}</b></td><td>${m.blockId} · ${m.stage} ${core.stageByCode(m.stage).name}</td>
            <td><${EffChip} eff=${m.eff} sm />${m.doc && m.doc.note ? html`<div className="muted">${m.doc.note}</div>` : null}</td><td className="r mono">${m.units}</td>
            <td className="r">${canUp ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('permitUpload', { blockId: m.blockId, stage: m.stage, key: m.key })}><${Icon} n="upload" /> Unggah</button>` : null}</td>
          </tr>`)}
        </tbody></table></div>` : html`<${Empty} icon="checkCircle" title="Semua dokumen wajib sudah ada" />`}
      <//>` : html`<section className="card">
        ${tab === 'all' ? html`<div className="card-tools"><div className="filter-bar">
          <${Field} label="Blok"><select className="inp" value=${blk} onChange=${e => setBlk(e.target.value)}><option value="all">Semua</option>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}</select><//>
          <${Field} label="Status"><select className="inp" value=${st} onChange=${e => setSt(e.target.value)}><option value="all">Semua</option>${Object.keys(DOC_LABEL).map(k => html`<option key=${k} value=${k}>${DOC_LABEL[k]}</option>`)}</select><//>
          <label className="toggle"><input type="checkbox" checked=${showOld} onChange=${e => setShowOld(e.target.checked)} /> Tampilkan versi lama</label>
        </div></div>` : null}
        ${tab === 'queue' && !canVer ? html`<div className="card-b"><${Note} icon="lock">Verifikasi dilakukan Permit Verifier. Pengunggah tidak boleh memverifikasi dokumennya sendiri.<//></div>` : null}
        <div className="tbl-wrap"><table className="sis">
          <thead><tr><th>Dokumen</th><th>Lingkup</th><th>Status</th><th>Diunggah</th><th>Diverifikasi</th><th>Expiry</th><th></th></tr></thead>
          <tbody>${pg.rows.map(p => html`<tr key=${p.id}>
            <td><div className="stack"><b>${core.permitName(p.key)}</b><span className="mono muted">${p.no} · v${p.version}</span></div></td>
            <td className="muted">${scopeLabel(p)}</td>
            <td><${Chip} tone=${DOC_TONE[p.status]} sm icon=${false}>${DOC_LABEL[p.status]}<//>${p.status === 'Rejected' && p.note ? html`<div className="muted">${p.note}</div>` : null}</td>
            <td><div className="stack"><span>${p.uploadedBy}</span><span className="muted">${U.fmtDT(p.uploadedAt)}</span></div></td>
            <td>${p.verifiedBy ? html`<div className="stack"><span>${p.verifiedBy}</span><span className="muted">${U.fmtDT(p.verifiedAt)}</span></div>` : html`<span className="muted">—</span>`}</td>
            <td><${ExpiryCell} p=${p} /></td>
            <td className="r"><div className="row" style=${{ gap: '6px', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
              ${p.status === 'Pending' && canVer ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => openModal('permitVerify', { id: p.id })}>Periksa</button>` : null}
              ${canUp && (p.status === 'Verified' || p.status === 'Rejected') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('permitUpload', { blockId: p.blockId, clusterId: p.clusterId, stage: p.stage, key: p.key, scope: p.scope })}>Unggah pengganti</button>` : null}
            </div></td>
          </tr>`)}</tbody>
        </table></div>
        ${!pg.rows.length ? html`<${Empty} icon="checkCircle" title=${tab === 'queue' ? 'Tidak ada dokumen menunggu verifikasi' : tab === 'soon' ? 'Tidak ada dokumen akan expired' : 'Tidak ada dokumen'} />` : null}
        <${Pager} pg=${pg} label="dokumen" onChange=${setPage} />
      </section>`}
    </div>`;
  }

  const INHERITED = ['SLF', 'PBG', 'PKKPR', 'AMDAL'];
  function PermitUploadModal({ props, onClose }) {
    const { db, toast } = useApp();
    const initKey = props.key || '';
    const inh = INHERITED.indexOf(initKey) >= 0;
    const [scope, setScope] = useState(props.scope === 'cluster' ? 'cluster' : inh && initKey !== 'SLF' ? 'cluster' : 'block');
    const blocks = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []);
    const [blockId, setBlockId] = useState(props.blockId || blocks[0]);
    const [clusterId, setClusterId] = useState(props.clusterId || (props.blockId ? props.blockId.split('-')[0] : 'BGV'));
    const [stage, setStage] = useState(props.stage || (inh ? '' : '04'));
    const [key, setKey] = useState(initKey || (cat().byCode[props.stage || '04'].ptw[0]));
    const [no, setNo] = useState('');
    const [file, setFile] = useState(null);
    const [note, setNote] = useState('');
    const stageObj = stage ? cat().byCode[stage] : null;
    const keys = scope === 'cluster' ? ['PBG', 'PKKPR', 'AMDAL'] : stage ? stageObj.ptw : ['SLF'];
    useEffect(() => { if (keys.indexOf(key) < 0) setKey(keys[0]); }, [scope, stage]);
    const meta = core.permitMeta(key);
    const prev = core.currentDoc(db.permits.filter(p => p.key === key && (scope === 'cluster' ? p.clusterId === clusterId && p.scope === 'cluster' : p.blockId === blockId) && (p.stage || '') === (scope === 'cluster' ? '' : stage || '')));
    function submit() {
      const r = core.act.uploadPermit({ scope, blockId: scope === 'block' ? blockId : null, clusterId: scope === 'cluster' ? clusterId : blockId.split('-')[0], stage: scope === 'block' && stage ? stage : null, key, no, fileName: file && file.name, note });
      toast(r);
      if (r.ok) onClose();
    }
    return html`<${Modal} title="Unggah dokumen permit" eyebrow="Permit vault" onClose=${onClose} wide
      foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${submit}><${Icon} n="upload" /> Unggah untuk verifikasi</button><//>`}>
      <div className="form-grid">
        <${Field} label="Lingkup"><select className="inp" value=${scope} onChange=${e => { setScope(e.target.value); if (e.target.value === 'cluster') setStage(''); }}><option value="block">Blok (PTW tahapan / SLF)</option><option value="cluster">Cluster (PBG, PKKPR, AMDAL)</option></select><//>
        ${scope === 'block' ? html`<${Field} label="Blok"><select className="inp" value=${blockId} onChange=${e => setBlockId(e.target.value)}>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}</select><//>`
          : html`<${Field} label="Cluster"><select className="inp" value=${clusterId} onChange=${e => setClusterId(e.target.value)}>${db.clusters.filter(c => c.blocks.length).map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select><//>`}
        ${scope === 'block' ? html`<${Field} label="Tahap"><select className="inp" value=${stage} onChange=${e => setStage(e.target.value)}><option value="">— Dokumen blok (SLF Parsial)</option>${cat().stages.map(s => html`<option key=${s.code} value=${s.code}>${s.code} · ${s.name}</option>`)}</select><//>` : null}
        <${Field} label="Jenis dokumen" hint=${meta.basis + ' · ' + meta.method + (meta.validity ? ' · biasanya berlaku ' + meta.validity + ' hari' : '')}><select className="inp" value=${key} onChange=${e => setKey(e.target.value)}>${keys.map(k => html`<option key=${k} value=${k}>${core.permitName(k)}</option>`)}</select><//>
        <${Field} label="Nomor dokumen"><input className="inp" value=${no} placeholder=${key + '/' + (scope === 'block' ? blockId : clusterId) + '/...'} onInput=${e => setNo(e.target.value)} /><//>
        <${Field} label="File (PDF/JPG)"><input className="inp inp-file" type="file" accept=".pdf,image/*" onChange=${e => setFile(e.target.files[0] || null)} /><//>
      </div>
      <${Field} label="Catatan"><input className="inp" value=${note} placeholder="Mis. diserahkan PIC kontraktor tanggal ..." onInput=${e => setNote(e.target.value)} /><//>
      ${prev ? html`<${Note} tone="gold" icon="history">Sudah ada v${prev.version} (${DOC_LABEL[prev.status]}). Unggahan ini menjadi v${prev.version + 1}, versi lama disimpan sebagai Superseded.<//>` : null}
      <span className="muted">Pengunggah tidak boleh memverifikasi dokumen yang ia unggah sendiri.</span>
    <//>`;
  }

  function PermitVerifyModal({ props, onClose }) {
    const { db, user, toast } = useApp();
    const p = db.permits.find(x => x.id === props.id);
    const meta = p ? core.permitMeta(p.key) : {};
    const [noExp, setNoExp] = useState(p ? !meta.validity : false);
    const [exp, setExp] = useState(p ? U.addDays(db.today, meta.validity || 30) : '');
    const [reason, setReason] = useState('');
    const [mode, setMode] = useState('verify');
    if (!p) return null;
    const self = p.uploaderId === user.id;
    const affected = db.units.filter(u => p.scope === 'cluster' ? u.clusterId === p.clusterId : u.blockId === p.blockId).length;
    return html`<${Modal} title=${core.permitName(p.key)} eyebrow=${'Verifikasi dokumen · ' + p.id} onClose=${onClose} wide
      foot=${mode === 'verify' ? html`<${Fragment}>
        <button type="button" className="as-btn as-btn--ghost" onClick=${() => setMode('reject')}>Tolak dokumen</button>
        <button type="button" className="as-btn as-btn--primary" disabled=${self} onClick=${() => { const r = core.act.verifyPermit(p.id, exp, noExp); toast(r); if (r.ok) onClose(); }}><${Icon} n="check" /> Verifikasi</button>
      <//>` : html`<${Fragment}>
        <button type="button" className="as-btn as-btn--ghost" onClick=${() => setMode('verify')}>Kembali</button>
        <button type="button" className="as-btn as-btn--danger" disabled=${self} onClick=${() => { const r = core.act.rejectPermit(p.id, reason); toast(r); if (r.ok) onClose(); }}><${Icon} n="x" /> Tolak & beri tahu pengunggah</button>
      <//>`}>
      ${self ? html`<${Note} tone="bad" icon="lock">Pemisahan tugas: Anda mengunggah dokumen ini, jadi Permit Verifier lain yang harus memverifikasi.<//>` : null}
      <div className="docprev">
        <div className="docprev__file"><${Icon} n="fileText" s=${28} /><b>${p.fileName}</b><span className="muted">Pratinjau file tidak tersedia di prototype</span></div>
        <dl className="attrs">
          <dt>Nomor</dt><dd className="mono">${p.no} · v${p.version}</dd>
          <dt>Lingkup</dt><dd>${scopeLabel(p)} · ${affected} unit terdampak</dd>
          <dt>Dasar hukum</dt><dd>${meta.basis}</dd>
          <dt>Metode verifikasi</dt><dd>${meta.method}</dd>
          <dt>Diunggah</dt><dd>${p.uploadedBy} · ${U.fmtDT(p.uploadedAt)}</dd>
          ${p.note ? html`<dt>Catatan</dt><dd>${p.note}</dd>` : null}
        </dl>
      </div>
      ${mode === 'verify' ? html`<div className="form-grid">
        <${Field} label="Tanggal expiry" hint=${meta.validity ? 'Masa berlaku umum ' + meta.validity + ' hari. Sistem tidak membaca tanggal dari dokumen otomatis.' : 'Dokumen sekali pakai biasanya tidak kedaluwarsa.'}><input className="inp" type="date" min=${db.today} value=${exp} disabled=${noExp} onInput=${e => setExp(e.target.value)} /><//>
        <label className="toggle" style=${{ alignSelf: 'end' }}><input type="checkbox" checked=${noExp} onChange=${e => setNoExp(e.target.checked)} /> Tidak kedaluwarsa</label>
      </div>
      <${Note} tone="info">Setelah terverifikasi, pengingat dikirim H-${db.params.reminderDays.join(', H-')} sebelum expiry. Pada hari expiry status berubah menjadi Expired dan sinyal termin unit dihitung ulang.<//>` : html`<${Field} label="Alasan penolakan (wajib)"><textarea className="as-textarea" value=${reason} placeholder="Mis. sertifikat operator sudah tidak berlaku, minta versi terbaru" onInput=${e => setReason(e.target.value)}></textarea><//>`}
    <//>`;
  }

  function CorrectUnitModal({ props, onClose }) {
    const { db, toast } = useApp();
    const ins = db.inspections.find(i => i.id === props.insId);
    const [q, setQ] = useState('');
    const [to, setTo] = useState('');
    const [reason, setReason] = useState('Salah pilih unit, patok tertukar');
    if (!ins) return null;
    const from = core.unitById(ins.unitId);
    const cands = db.units.filter(u => u.id !== from.id && core.inScope(u.blockId) && (!q || u.id.toLowerCase().indexOf(q.toLowerCase()) >= 0)).sort((a, b) => (b.blockId === from.blockId) - (a.blockId === from.blockId)).slice(0, 40);
    return html`<${Modal} title="Pindahkan inspeksi ke unit yang benar" eyebrow=${'Koreksi unit · ' + ins.id} onClose=${onClose} wide
      foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Batal</button><button type="button" className="as-btn as-btn--primary" disabled=${!to} onClick=${() => { const r = core.act.correctUnit(ins.id, to, reason); toast(r); if (r.ok) onClose(); }}><${Icon} n="swap" /> Pindahkan ke ${to || '…'}</button><//>`}>
      <${Note} tone="gold" icon="info">Tidak ada hapus permanen. ${ins.id} di ${from.id} menjadi Voided dengan alasan, lalu salinan Approved dibuat di unit tujuan dengan foto yang sama. Progress kedua unit dan sinyal termin dihitung ulang, QS/Finance diberi tahu.<//>
      <div className="form-grid">
        <${Field} label="Cari unit tujuan"><input className="inp" value=${q} placeholder="Kode unit" onInput=${e => setQ(e.target.value)} /><//>
        <${Field} label="Unit tujuan"><select className="inp" value=${to} onChange=${e => setTo(e.target.value)}><option value="">— pilih —</option>${cands.map(u => html`<option key=${u.id} value=${u.id}>${u.id} · ${core.clusterById(u.clusterId).name} ${u.block}</option>`)}</select><//>
      </div>
      <${Field} label="Alasan koreksi (wajib)"><input className="inp" value=${reason} onInput=${e => setReason(e.target.value)} /><//>
    <//>`;
  }

  /* ——————————————————— SPK ——————————————————— */
  function SpkPage() {
    const { db, d, rid, go, user, toast } = useApp();
    const vis = db.spks.filter(s => user.persona !== 'contractor' || s.contractorId === user.contractorId);
    if (rid) return html`<${SpkDetail} spk=${db.spks.find(s => s.id === rid)} />`;
    const byCtr = {};
    vis.forEach(s => { (byCtr[s.contractorId] = byCtr[s.contractorId] || []).push(s); });
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · langkah 01" title="SPK" sub="SPK menjadi titik masuk SIS: unit yang dicakup, kontraktor, dan termin pembayaran. Data dibaca dari sistem SPK Asthara dan tidak diedit di SIS." />
      ${Object.keys(byCtr).map(cid => html`<${Card} key=${cid} flush title=${core.contractorById(cid).name} sub=${byCtr[cid].length + ' SPK · PIC ' + (core.contractorById(cid).pic || '—')}>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>SPK</th><th>Blok</th><th className="r">Unit</th><th>Rata-rata progress</th><th className="r">Termin siap</th><th className="r">Tertahan</th><th>Terbit</th><th>Sumber</th></tr></thead><tbody>
          ${byCtr[cid].map(s => { const xs = s.unitIds.map(id => d.units[id]).filter(Boolean); const avg = xs.reduce((a, x) => a + x.progress, 0) / Math.max(1, xs.length); return html`<tr key=${s.id} className="is-click" onClick=${() => go('spk', s.id)}>
            <td><button type="button" className="linkish mono" onClick=${e => { e.stopPropagation(); go('spk', s.id); }}>${s.id}</button></td>
            <td>${core.clusterById(s.clusterId).name} · ${s.block}</td><td className="r mono">${xs.length}</td>
            <td style=${{ minWidth: '140px' }}><${ProgressBar} pct=${avg} /></td>
            <td className="r mono t-ok">${xs.filter(x => x.termin.state === 'ready').length}</td>
            <td className="r mono t-bad">${xs.filter(x => x.termin.state === 'blocked').length}</td>
            <td className="muted">${U.fmtDate(s.issuedAt)}</td><td className="muted">${s.source}</td>
          </tr>`; })}
        </tbody></table></div>
      <//>`)}
    </div>`;
  }
  function SpkDetail({ spk }) {
    const { d, go, toast } = useApp();
    const [f, setF] = useState('all');
    if (!spk) return html`<${Empty} icon="search" title="SPK tidak ditemukan" />`;
    const xs = spk.unitIds.map(id => d.units[id]).filter(Boolean);
    const rows = xs.filter(x => f === 'all' || x.termin.state === f);
    const ready = xs.filter(x => x.termin.state === 'ready');
    return html`<div className="page-stack">
      <button type="button" className="backlink" onClick=${() => go('spk')}><${Icon} n="chevL" s=${14} /> Semua SPK</button>
      <${PageHead} eyebrow=${core.contractorById(spk.contractorId).name} title=${spk.id} sub=${core.clusterById(spk.clusterId).name + ' · Blok ' + spk.block + ' · ' + xs.length + ' unit · terbit ' + U.fmtDate(spk.issuedAt) + ' · nilai contoh Rp ' + spk.valuePerUnit + ' jt/unit'}>
        ${core.can('sis.termin.record') && ready.length ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => toast(core.act.recordCertificate(ready.map(x => x.u.id)))}><${Icon} n="coins" /> Catat sertifikat QS · ${ready.length} unit</button>` : null}
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => go('units', null, { spk: spk.id })}>Buka di Units</button>
      <//>
      <div className="grid2">
        <${Card} title="Aturan termin" sub="Contoh, menunggu aturan termin final dari SPK Asthara.">
          <ol className="ladder">${spk.termins.map(t => html`<li key=${t.no} className="ladder__i ladder-later"><span className="ladder__n">${t.no}</span><div className="stack" style=${{ gap: '2px' }}><b>Termin ${t.no}</b><span className="muted">Progress unit ≥ ${t.pct}% · skor HSE ≥ ambang · permit tahapan Complete</span></div><span className="mono">${xs.filter(x => x.u.terminClaimed >= t.no).length}/${xs.length} diproses</span></li>`)}</ol>
        <//>
        <${Card} title="Ringkasan sinyal termin">
          <div className="statlegend">
            ${[['ready', 'Siap diajukan'], ['blocked', 'Tertahan'], ['notyet', 'Belum capai batas'], ['done', 'Semua diproses']].map(([k, l]) => html`<button key=${k} type="button" className="statlegend__i" onClick=${() => setF(k)}><${TerminChip} t=${{ state: k, label: l }} sm /><b className="mono">${xs.filter(x => x.termin.state === k).length}</b></button>`)}
          </div>
        <//>
      </div>
      <section className="card">
        <div className="card-tools"><${Pills} value=${f} onChange=${setF} items=${[{ k: 'all', label: 'Semua', count: xs.length }, { k: 'ready', label: 'Siap', count: ready.length }, { k: 'blocked', label: 'Tertahan', count: xs.filter(x => x.termin.state === 'blocked').length }, { k: 'notyet', label: 'Belum capai', count: xs.filter(x => x.termin.state === 'notyet').length }]} /></div>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Unit</th><th>Progress</th><th>Termin</th><th>Penghambat</th><th>Status</th></tr></thead><tbody>
          ${rows.map(x => html`<tr key=${x.u.id} className="is-click" onClick=${() => go('unit', x.u.id, { tab: 'termin' })}>
            <td className="mono">${x.u.id}</td><td style=${{ minWidth: '120px' }}><${ProgressBar} pct=${x.progress} /></td><td><${TerminChip} t=${x.termin} sm /></td>
            <td className="muted ellip2">${x.termin.state === 'blocked' ? x.termin.blockers.slice(0, 2).join(' · ') : x.termin.state === 'notyet' ? x.termin.blockers[0] : '—'}</td><td><${StatusChip} id=${x.status} sm /></td>
          </tr>`)}
        </tbody></table></div>
      </section>
    </div>`;
  }

  /* ——————————————————— Termin (QS / Finance) ——————————————————— */
  function TerminPage() {
    const { db, d, ropts, go, toast, user } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'ready');
    const [spk, setSpk] = useState('all');
    const [sel, setSel] = useState({});
    const [page, setPage] = useState(0);
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [ropts && ropts.tab]);
    useEffect(() => { setPage(0); setSel({}); }, [tab, spk]);
    const xs = Object.values(d.units).filter(x => core.visibleUnit(x.u) && (spk === 'all' || x.u.spkId === spk));
    const cnt = (k) => xs.filter(x => x.termin.state === k).length;
    const rows = xs.filter(x => x.termin.state === tab).sort((a, b) => b.progress - a.progress);
    const pg = paginate(rows, page, 25);
    const canRec = core.can('sis.termin.record');
    const selIds = Object.keys(sel).filter(k => sel[k]);
    function exportCsv() {
      downloadCsv('sis-termin.csv', ['unit', 'spk', 'kontraktor', 'progress_pct', 'termin_berikut', 'status', 'penghambat'], xs.map(x => [x.u.id, x.u.spkId, core.contractorById(x.u.contractorId).name, x.progress.toFixed(1), x.termin.next ? x.termin.next.no : '', x.termin.label, x.termin.blockers.join(' | ')]));
      core.act.logExport('termin', xs.length);
      toast('Export status termin ' + xs.length + ' unit.', 'ok');
    }
    if (!core.can('sis.termin.read')) return html`<${Empty} icon="lock" title="Tidak ada akses">Status termin dibaca QS/Finance, Management, QC Supervisor, dan kontraktor.<//>`;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · langkah 06" title="Status termin" sub="SIS menandai termin yang siap diajukan dari progress, skor HSE, dan permit. QS tetap menerbitkan sertifikat pembayaran di luar SIS, Finance tetap merealisasikan pembayaran.">
        ${core.can('sis.export') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${exportCsv}><${Icon} n="download" /> Export CSV</button>` : null}
      <//>
      <div className="as-kpi-grid">
        <${Kpi} icon="coins" label="Siap diajukan" value=${cnt('ready')} sub="Semua syarat terpenuhi" tone="up" onClick=${() => setTab('ready')} />
        <${Kpi} icon="alert" label="Tertahan" value=${cnt('blocked')} sub="Progress tercapai, HSE/permit belum" tone=${cnt('blocked') ? 'bad' : 'up'} onClick=${() => setTab('blocked')} />
        <${Kpi} icon="clock" label="Belum capai batas" value=${cnt('notyet')} sub="Menunggu progress" onClick=${() => setTab('notyet')} />
        <${Kpi} icon="check" label="Semua termin diproses" value=${cnt('done')} sub="Sertifikat QS tercatat" onClick=${() => setTab('done')} />
      </div>
      <section className="card">
        <div className="card-tools">
          <div className="row" style=${{ justifyContent: 'space-between' }}>
            <${Pills} value=${tab} onChange=${setTab} items=${[{ k: 'ready', label: 'Siap diajukan', count: cnt('ready') }, { k: 'blocked', label: 'Tertahan', count: cnt('blocked') }, { k: 'notyet', label: 'Belum capai', count: cnt('notyet') }, { k: 'done', label: 'Semua diproses', count: cnt('done') }]} />
            <select className="select-sm" value=${spk} onChange=${e => setSpk(e.target.value)} aria-label="Filter SPK"><option value="all">Semua SPK</option>${db.spks.filter(s => user.persona !== 'contractor' || s.contractorId === user.contractorId).map(s => html`<option key=${s.id} value=${s.id}>${s.id} · ${s.blockId}</option>`)}</select>
          </div>
          ${tab === 'ready' && canRec ? html`<div className="row"><button type="button" className="as-btn as-btn--primary as-btn--sm" disabled=${!selIds.length} onClick=${() => { toast(core.act.recordCertificate(selIds)); setSel({}); }}><${Icon} n="coins" /> Catat sertifikat QS terbit · ${selIds.length} unit</button><button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { const s = {}; pg.rows.forEach(x => { s[x.u.id] = true; }); setSel(s); }}>Pilih semua di halaman ini</button><span className="muted">Mencatat bahwa sertifikat sudah diterbitkan QS di luar SIS, lalu termin berikutnya mulai dipantau.</span></div>` : null}
        </div>
        <div className="tbl-wrap"><table className="sis"><thead><tr>${tab === 'ready' && canRec ? html`<th></th>` : null}<th>Unit</th><th>SPK · kontraktor</th><th>Progress</th><th>Termin</th><th>${tab === 'ready' ? 'Catatan' : 'Penghambat'}</th></tr></thead><tbody>
          ${pg.rows.map(x => html`<tr key=${x.u.id}>
            ${tab === 'ready' && canRec ? html`<td><input type="checkbox" className="chk" checked=${!!sel[x.u.id]} onChange=${e => setSel(Object.assign({}, sel, { [x.u.id]: e.target.checked }))} aria-label=${'Pilih ' + x.u.id} /></td>` : null}
            <td><button type="button" className="linkish mono" onClick=${() => go('unit', x.u.id, { tab: 'termin' })}>${x.u.id}</button></td>
            <td><div className="stack"><span className="mono">${x.u.spkId}</span><span className="muted ellip">${core.contractorById(x.u.contractorId).name}</span></div></td>
            <td style=${{ minWidth: '120px' }}><${ProgressBar} pct=${x.progress} /></td>
            <td><${TerminChip} t=${x.termin} sm /></td>
            <td className="muted">${tab === 'ready' ? (x.termin.qNote ? x.termin.qNote + ' temuan quality terbuka (tidak menahan)' : '—') : html`<ul className="blockers blockers--inline">${x.termin.blockers.slice(0, 3).map((b, i) => html`<li key=${i}>${b}</li>`)}${x.termin.blockers.length > 3 ? html`<li>+${x.termin.blockers.length - 3} lagi</li>` : null}</ul>`}</td>
          </tr>`)}
        </tbody></table></div>
        ${!pg.rows.length ? html`<${Empty} icon="coins" title="Tidak ada unit di kategori ini" />` : null}
        <${Pager} pg=${pg} label="unit" onChange=${setPage} />
      </section>
    </div>`;
  }

  /* ——————————————————— Laporan ——————————————————— */
  function Bars({ rows, max, fmt }) {
    return html`<div className="hbars">${rows.map(r => html`<div key=${r.label} className="hbars__r">
      <span className="hbars__l">${r.label}</span>
      <div className="hbars__t"><i style=${{ width: Math.max(0, Math.min(100, r.value / (max || 100) * 100)) + '%' }} className=${r.tone ? 'hb-' + r.tone : ''}></i></div>
      <span className="mono hbars__v">${fmt ? fmt(r.value) : r.value}</span>
    </div>`)}</div>`;
  }
  function ReportsPage() {
    const { db, d, toast } = useApp();
    const xs = Object.values(d.units).filter(x => core.visibleUnit(x.u));
    const blocks = Array.from(new Set(xs.map(x => x.u.blockId))).sort();
    const prog = blocks.map(b => { const bx = xs.filter(x => x.u.blockId === b); return { label: b, value: bx.reduce((a, x) => a + x.progress, 0) / bx.length }; });
    const hse = blocks.map(b => { const bx = xs.filter(x => x.u.blockId === b); const sc = []; bx.forEach(x => x.stages.forEach(s => { if (s.h.score != null && s.pct > 0.05 && s.pct < 99.95) sc.push(s.h.score); })); const v = sc.length ? sc.reduce((a, y) => a + y, 0) / sc.length : 0; return { label: b, value: Math.round(v), tone: v && v < db.params.hseThreshold ? 'bad' : 'ok' }; });
    const ids = new Set(xs.map(x => x.u.id));
    const fs = db.findings.filter(f => ids.has(f.unitId) && f.status !== 'Voided');
    const open = fs.filter(f => f.status !== 'Closed');
    const sevRows = ['Critical', 'Major', 'Minor'].map(s => ({ s, q: open.filter(f => f.severity === s && f.kind === 'quality').length, h: open.filter(f => f.severity === s && f.kind === 'hse').length }));
    const eff = {};
    xs.forEach(x => x.stages.forEach(s => s.p.items.forEach(it => { eff[it.eff] = (eff[it.eff] || 0) + 1; })));
    const can = core.can('sis.export');
    const ex = {
      unit: () => { downloadCsv('sis-unit.csv', ['unit', 'blok', 'tipe', 'progress_pct', 'status', 'termin', 'temuan_terbuka'], xs.map(x => [x.u.id, x.u.blockId, x.u.houseTypeId, x.progress.toFixed(1), core.STATUS[x.status].label, x.termin.label, x.openN])); return xs.length; },
      matrix: () => { const rows = []; xs.forEach(x => x.stages.filter(s => s.active).forEach(s => rows.push([x.u.id, s.code, s.name, s.bobot, s.pct.toFixed(1), s.status, s.q.status, s.h.score == null ? '' : s.h.score, s.p.status]))); downloadCsv('sis-matrix-tahapan.csv', ['unit', 'tahap', 'nama', 'bobot', 'progress_pct', 'status', 'quality', 'skor_hse', 'permit'], rows); return rows.length; },
      finding: () => { downloadCsv('sis-temuan.csv', ['id', 'unit', 'tahap', 'jenis', 'severity', 'status', 'kontraktor', 'due', 'dibuat', 'ditutup'], fs.map(f => [f.id, f.unitId, f.stage, f.kind, f.severity, f.status, core.contractorById(f.contractorId).name, f.dueDate || '', f.createdAt, f.closedAt || ''])); return fs.length; },
      permit: () => { downloadCsv('sis-permit.csv', ['id', 'dokumen', 'lingkup', 'versi', 'status', 'diunggah', 'diverifikasi', 'expiry'], db.permits.map(p => [p.id, core.permitName(p.key), scopeLabel(p), p.version, p.status, p.uploadedBy, p.verifiedBy || '', p.noExpiry ? 'tidak kedaluwarsa' : p.expiresAt || ''])); return db.permits.length; },
      insp: () => { downloadCsv('sis-inspeksi.csv', ['id', 'unit', 'tahap', 'jenis', 'status', 'inspector', 'dikirim', 'reviewer', 'diputuskan', 'gps'], db.inspections.map(i => [i.id, i.unitId, i.stage, i.pillar, i.status, i.inspectorName, i.submittedAt, i.reviewerName || '', i.decidedAt || '', i.gps && i.gps.ok ? 'cocok' : 'ditandai'])); return db.inspections.length; }
    };
    const run = (k, label) => { const n = ex[k](); core.act.logExport(label, n); toast('Export ' + label + ': ' + n + ' baris.', 'ok'); };
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Laporan" title="Laporan & export" sub="Rekap per pilar untuk rapat mingguan, dan export Excel/CSV pengganti rekap manual. Setiap export tercatat di audit log." />
      ${can ? html`<div className="exports">
        ${[['unit', 'Ringkasan unit', 'Progress, status, termin per unit'], ['matrix', 'Matrix tahapan', 'Unit × tahapan × 4 pilar'], ['finding', 'Temuan', 'Semua temuan dan statusnya'], ['permit', 'Permit vault', 'Dokumen, versi, expiry'], ['insp', 'Log inspeksi', 'Kiriman, review, GPS']].map(([k, t, s]) => html`<button key=${k} type="button" className="export" onClick=${() => run(k, t)}><${Icon} n="download" s=${18} /><b>${t}</b><span className="muted">${s}</span></button>`)}
      </div>` : html`<${Note} icon="lock">Persona ini tidak punya izin export.<//>`}
      <div className="grid2">
        <${Card} title="Progress rata-rata per blok"><${Bars} rows=${prog} max=${100} fmt=${v => U.fmtPct(v)} /><//>
        <${Card} title="Skor HSE rata-rata tahap berjalan" sub=${'Ambang ' + db.params.hseThreshold + '. Merah berarti di bawah ambang.'}><${Bars} rows=${hse} max=${100} /><//>
      </div>
      <div className="grid2">
        <${Card} flush title="Temuan terbuka per severity">
          <table className="sis"><thead><tr><th>Severity</th><th className="r">Quality</th><th className="r">HSE</th><th className="r">Total</th></tr></thead><tbody>
            ${sevRows.map(r => html`<tr key=${r.s}><td><${SevChip} sev=${r.s} sm /></td><td className="r mono">${r.q}</td><td className="r mono">${r.h}</td><td className="r mono"><b>${r.q + r.h}</b></td></tr>`)}
            <tr className="tot"><td><b>Total</b></td><td className="r mono">${sevRows.reduce((a, r) => a + r.q, 0)}</td><td className="r mono">${sevRows.reduce((a, r) => a + r.h, 0)}</td><td className="r mono"><b>${open.length}</b></td></tr>
          </tbody></table>
        <//>
        <${Card} flush title="Status permit tahapan berjalan" sub="Jumlah item dokumen per status di seluruh unit.">
          <table className="sis"><thead><tr><th>Status</th><th className="r">Item</th></tr></thead><tbody>
            ${['valid', 'expiring', 'closed', 'pending', 'missing', 'expired', 'rejected'].map(k => html`<tr key=${k}><td><${EffChip} eff=${k} sm /></td><td className="r mono">${eff[k] || 0}</td></tr>`)}
          </tbody></table>
        <//>
      </div>
    </div>`;
  }

  /* ——————————————————— Notifikasi ——————————————————— */
  function NotificationsPage() {
    const { db, go, toast, openFinding } = useApp();
    const [tab, setTab] = useState('all');
    const [page, setPage] = useState(0);
    const all = core.myNotifs();
    const unread = all.filter(n => !core.isRead(n));
    const list = tab === 'unread' ? unread : all;
    const pg = paginate(list, page, 20);
    function open(n) {
      core.act.markRead(n.id);
      if (!n.link) return;
      if (n.link.route === 'finding') openFinding(n.link.id);
      else go(n.link.route, n.link.id || null);
    }
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Proses pendukung" title="Notifikasi" sub="In-app untuk semua kejadian. Email untuk temuan Critical, temuan ditugaskan, permit mendekati atau lewat expiry, dan sinyal termin.">
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${!unread.length} onClick=${() => toast(core.act.markAllRead())}><${Icon} n="check" /> Tandai semua dibaca</button>
      <//>
      <${Tabs} value=${tab} onChange=${k => { setTab(k); setPage(0); }} items=${[{ k: 'all', label: 'Semua', count: all.length }, { k: 'unread', label: 'Belum dibaca', count: unread.length }]} />
      <section className="card">
        ${pg.rows.length ? html`<ul className="nlist">${pg.rows.map(n => html`<li key=${n.id}><button type="button" className=${'nitem' + (core.isRead(n) ? ' is-read' : '')} onClick=${() => open(n)}>
          <i className="nitem__dot"></i>
          <span className="stack" style=${{ gap: '3px', flex: 1, minWidth: 0 }}><b>${n.title}</b><span className="muted">${n.body}</span></span>
          <span className="stack" style=${{ alignItems: 'flex-end', gap: '4px' }}><time className="muted">${U.fmtDT(n.at)}</time>${n.channel === 'email' ? html`<${Chip} tone="info" sm icon=${false}>Email + in-app<//>` : html`<${Chip} tone="draft" sm icon=${false}>In-app<//>`}</span>
        </button></li>`)}</ul>` : html`<${Empty} icon="bell" title="Tidak ada notifikasi" />`}
        <${Pager} pg=${pg} label="notifikasi" onChange=${setPage} />
      </section>
    </div>`;
  }

  SIS.pages = Object.assign(SIS.pages || {}, { PermitsPage, SpkPage, TerminPage, ReportsPage, NotificationsPage });
  SIS.modals = Object.assign(SIS.modals || {}, { permitUpload: PermitUploadModal, permitVerify: PermitVerifyModal, correctUnit: CorrectUnitModal });
})(typeof window !== 'undefined' ? window : globalThis);
