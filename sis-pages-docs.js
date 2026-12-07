/* Asthara SIS · Permit vault, SPK & termin (per SPK), HSE kontraktor, Laporan, Notifikasi + modal */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, StatusChip, TerminChip, HseChip, SevChip, EffChip, FindingStatus, ProgressBar, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Modal, Field, Select, downloadCsv, PhotoStrip } = SIS.ui;
  const { useState, useEffect, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;

  function scopeLabel(p) { return p.scope === 'cluster' ? 'Cluster ' + core.clusterById(p.clusterId).name : 'Blok ' + p.blockId + (p.stage ? ' · tahap ' + p.stage : ''); }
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
  function gateMap(d) {
    const m = {};
    Object.values(d.units).forEach(x => {
      if (!core.visibleUnit(x.u) || x.curGate || !x.cur) return;
      const k = x.u.blockId + '|' + x.cur.code;
      if (!m[k]) m[k] = { blockId: x.u.blockId, stage: x.cur.code, units: [], items: x.cur.p.items.filter(i => !core.GATE_OK[i.eff]) };
      m[k].units.push(x.u.id);
    });
    return Object.values(m).sort((a, b) => b.units.length - a.units.length);
  }
  function PermitsPage() {
    const { db, d, user, ropts, openModal, toast } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'gate');
    const [blk, setBlk] = useState('all');
    const [st, setSt] = useState('all');
    const [showOld, setShowOld] = useState(false);
    const [page, setPage] = useState(0);
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [ropts && ropts.tab]);
    useEffect(() => { setPage(0); }, [tab, blk, st, showOld]);
    const ctrBlocks = user.persona === 'contractor' ? db.units.filter(u => u.contractorId === user.contractorId).map(u => u.blockId) : null;
    const docs = db.permits.filter(p => !ctrBlocks || (p.blockId ? ctrBlocks.indexOf(p.blockId) >= 0 : ctrBlocks.some(b => b.indexOf(p.clusterId) === 0)));
    const queue = docs.filter(p => p.status === 'Pending');
    const gates = gateMap(d);
    const gatedUnits = gates.reduce((a, gt) => a + gt.units.length, 0);
    const isActive = (p) => !p.stage || db.units.some(u => u.blockId === p.blockId && (() => { const s = d.units[u.id].stages.find(x => x.code === p.stage); return s && s.active && s.pct < 99.95; })());
    const soon = docs.filter(p => p.status === 'Verified' && p.expiresAt && !p.noExpiry && U.daysBetween(db.today, p.expiresAt) <= 30 && isActive(p)).sort((a, b) => a.expiresAt.localeCompare(b.expiresAt));
    const expired = soon.filter(p => U.daysBetween(db.today, p.expiresAt) < 0);
    const blocks = Array.from(new Set(docs.map(p => p.blockId).filter(Boolean))).sort();
    const all = docs.filter(p => (showOld || p.status !== 'Superseded') && (blk === 'all' || p.blockId === blk) && (st === 'all' || p.status === st));
    const list = tab === 'queue' ? queue : tab === 'soon' ? soon : all;
    const pg = paginate(list, page, 20);
    const canUp = core.can('sis.permit.upload'), canVer = core.can('sis.permit.verify');
    const holdsFor = (p) => gates.filter(gt => gt.blockId === p.blockId && gt.stage === p.stage).reduce((a, gt) => a + gt.units.length, 0);
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · permit (gate)" title="Permit vault" sub="Permit berjalan semi-paralel dengan persiapan dan harus valid sebelum inspeksi & pencatatan progres tahap. Kontraktor menyerahkan dokumen, tim Asthara mengunggah, Permit Verifier memeriksa validitas dan expiry.">
        ${canUp ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => openModal('permitUpload', {})}><${Icon} n="upload" /> Unggah dokumen</button>` : null}
      <//>
      <div className="jobbar">
        <span className="jobbar__ico"><${Icon} n="clock" s=${16} /></span>
        <div className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}><b>Job harian 06.00 WIB · pengingat expiry & penguncian tahap</b>
          <span className="muted">Terakhir jalan ${U.fmtDT(db.meta.lastJob)} · pengingat H-${db.params.reminderDays.join(', H-')} ke Permit Verifier, QC Supervisor & kontraktor · kanal ${core.CHANNEL_LABEL[db.params.notifChannel]}</span></div>
        ${core.can('sis.admin') || canVer ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.runDailyJob())}><${Icon} n="play" /> Jalankan sekarang</button>` : null}
      </div>
      <div className="as-kpi-grid">
        <${Kpi} icon="lock" label="Menahan inspeksi" value=${gatedUnits} sub=${gates.length + ' kombinasi blok × tahap terkunci'} tone=${gatedUnits ? 'bad' : 'up'} onClick=${() => setTab('gate')} />
        <${Kpi} label="Menunggu verifikasi" value=${queue.length} sub="Antrean Permit Verifier" tone=${queue.length ? 'warn' : 'up'} onClick=${() => setTab('queue')} />
        <${Kpi} label="Akan expired ≤ 30 hari" value=${soon.length - expired.length} sub="Tahap masih berjalan" tone=${soon.length - expired.length ? 'warn' : 'up'} onClick=${() => setTab('soon')} />
        <${Kpi} label="Expired" value=${expired.length} sub="Inspeksi tahapnya terkunci" tone=${expired.length ? 'bad' : 'up'} onClick=${() => setTab('soon')} />
      </div>
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'gate', label: 'Menahan inspeksi', count: gates.length, icon: 'lock' }, { k: 'queue', label: 'Antrean verifikasi', count: queue.length },
        { k: 'soon', label: 'Akan expired', count: soon.length }, { k: 'all', label: 'Semua dokumen', count: docs.filter(p => p.status !== 'Superseded').length }
      ]} />
      ${tab === 'gate' ? html`<${Card} flush title="Tahap yang terkunci karena permit" sub="Unit di bawah tidak bisa diinspeksi atau dicatat progresnya pada tahap aktifnya sampai dokumen ini valid. Prioritaskan baris dengan unit terbanyak.">
        ${gates.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Blok · tahap</th><th className="r">Unit terkunci</th><th>Dokumen bermasalah</th><th></th></tr></thead><tbody>
          ${gates.map(gt => html`<tr key=${gt.blockId + gt.stage}>
            <td><div className="stack"><b>${gt.blockId} · ${gt.stage} ${core.stageByCode(gt.stage).name}</b><span className="muted ellip2">${gt.units.slice(0, 6).join(', ')}${gt.units.length > 6 ? ' +' + (gt.units.length - 6) : ''}</span></div></td>
            <td className="r mono"><b>${gt.units.length}</b></td>
            <td><ul className="permlist permlist--tbl">${gt.items.map(it => html`<li key=${it.key}><span>${it.name}</span><${EffChip} eff=${it.eff} sm /></li>`)}</ul></td>
            <td className="r"><div className="stack" style=${{ gap: '6px', alignItems: 'flex-end' }}>${gt.items.map(it => {
              const pend = it.doc && it.doc.status === 'Pending' ? it.doc : (it.doc && it.doc.pendingReplacement ? db.permits.find(p => p.id === it.doc.pendingReplacement) : null);
              if (pend && canVer) return html`<button key=${it.key} type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => openModal('permitVerify', { id: pend.id })}>Verifikasi ${it.key}</button>`;
              if (!pend && canUp) return html`<button key=${it.key} type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('permitUpload', { blockId: gt.blockId, stage: gt.stage, key: it.key })}><${Icon} n="upload" /> Unggah ${it.key}</button>`;
              return html`<span key=${it.key} className="muted">${pend ? 'Menunggu verifikator' : '—'}</span>`;
            })}</div></td>
          </tr>`)}
        </tbody></table></div>` : html`<${Empty} icon="unlock" title="Tidak ada tahap yang terkunci permit" />`}
      <//>` : html`<section className="card">
        ${tab === 'all' ? html`<div className="card-tools"><div className="filter-bar">
          <${Field} label="Blok"><${Select} className="inp" value=${blk} onChange=${e => setBlk(e.target.value)}><option value="all">Semua</option>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}<//><//>
          <${Field} label="Status"><${Select} className="inp" value=${st} onChange=${e => setSt(e.target.value)}><option value="all">Semua</option>${Object.keys(DOC_LABEL).map(k => html`<option key=${k} value=${k}>${DOC_LABEL[k]}</option>`)}<//><//>
          <label className="toggle"><input type="checkbox" checked=${showOld} onChange=${e => setShowOld(e.target.checked)} /> Tampilkan versi lama</label>
        </div></div>` : null}
        ${tab === 'queue' && !canVer ? html`<div className="card-b"><${Note} icon="lock">Verifikasi dilakukan Permit Verifier. Pengunggah tidak boleh memverifikasi dokumennya sendiri.<//></div>` : null}
        <div className="tbl-wrap"><table className="sis">
          <thead><tr><th>Dokumen</th><th>Lingkup</th><th>Status</th><th>Diunggah</th><th>Diverifikasi</th><th>Expiry</th><th></th></tr></thead>
          <tbody>${pg.rows.map(p => { const holds = p.status === 'Pending' ? holdsFor(p) : 0; return html`<tr key=${p.id}>
            <td><div className="stack"><b>${core.permitName(p.key)}</b><span className="mono muted">${p.no} · v${p.version}</span></div></td>
            <td className="muted">${scopeLabel(p)}</td>
            <td><div className="stack" style=${{ gap: '4px' }}><${Chip} tone=${DOC_TONE[p.status]} sm icon=${false}>${DOC_LABEL[p.status]}<//>${holds ? html`<${Chip} tone="perm" sm icon="lock">Menahan ${holds} unit<//>` : null}${p.status === 'Rejected' && p.note ? html`<span className="muted">${p.note}</span>` : null}</div></td>
            <td><div className="stack"><span>${p.uploadedBy}</span><span className="muted">${U.fmtDT(p.uploadedAt)}</span></div></td>
            <td>${p.verifiedBy ? html`<div className="stack"><span>${p.verifiedBy}</span><span className="muted">${U.fmtDT(p.verifiedAt)}</span></div>` : html`<span className="muted">—</span>`}</td>
            <td><${ExpiryCell} p=${p} /></td>
            <td className="r"><div className="row" style=${{ gap: '6px', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
              ${p.status === 'Pending' && canVer ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => openModal('permitVerify', { id: p.id })}>Periksa</button>` : null}
              ${canUp && (p.status === 'Verified' || p.status === 'Rejected') && !p.pendingReplacement ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('permitUpload', { blockId: p.blockId, clusterId: p.clusterId, stage: p.stage, key: p.key, scope: p.scope })}>Unggah pengganti</button>` : null}
            </div></td>
          </tr>`; })}</tbody>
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
    const keys = scope === 'cluster' ? ['PBG', 'PKKPR', 'AMDAL'] : stage ? cat().byCode[stage].ptw : ['SLF'];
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
        <${Field} label="Lingkup"><${Select} className="inp" value=${scope} onChange=${e => { setScope(e.target.value); if (e.target.value === 'cluster') setStage(''); }}><option value="block">Blok (PTW tahapan / SLF)</option><option value="cluster">Cluster (PBG, PKKPR, AMDAL)</option><//><//>
        ${scope === 'block' ? html`<${Field} label="Blok"><${Select} className="inp" value=${blockId} onChange=${e => setBlockId(e.target.value)}>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}<//><//>`
          : html`<${Field} label="Cluster"><${Select} className="inp" value=${clusterId} onChange=${e => setClusterId(e.target.value)}>${db.clusters.filter(c => c.blocks.length).map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}<//><//>`}
        ${scope === 'block' ? html`<${Field} label="Tahap"><${Select} className="inp" value=${stage} onChange=${e => setStage(e.target.value)}><option value="">— Dokumen blok (SLF Parsial)</option>${cat().stages.map(s => html`<option key=${s.code} value=${s.code}>${s.code} · ${s.name}</option>`)}<//><//>` : null}
        <${Field} label="Jenis dokumen" hint=${meta.basis + ' · ' + meta.method + (meta.validity ? ' · biasanya berlaku ' + meta.validity + ' hari' : '')}><${Select} className="inp" value=${key} onChange=${e => setKey(e.target.value)}>${keys.map(k => html`<option key=${k} value=${k}>${core.permitName(k)}</option>`)}<//><//>
        <${Field} label="Nomor dokumen"><input className="inp" value=${no} placeholder=${key + '/' + (scope === 'block' ? blockId : clusterId) + '/...'} onInput=${e => setNo(e.target.value)} /><//>
        <${Field} label="File (PDF/JPG)"><input className="inp inp-file" type="file" accept=".pdf,image/*" onChange=${e => setFile(e.target.files[0] || null)} /><//>
      </div>
      <${Field} label="Catatan"><input className="inp" value=${note} placeholder="Mis. diserahkan PIC kontraktor tanggal ..." onInput=${e => setNote(e.target.value)} /><//>
      ${prev ? html`<${Note} tone="gold" icon="history">Sudah ada v${prev.version} (${DOC_LABEL[prev.status]}). Unggahan ini menjadi versi baru.${prev.status === 'Verified' ? ' Versi lama tetap berlaku sampai versi baru diverifikasi.' : ''}<//>` : null}
      <span className="muted">Inspeksi tahap terkait baru terbuka setelah dokumen diverifikasi. Pengunggah tidak boleh memverifikasi dokumennya sendiri.</span>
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
          <dt>Lingkup</dt><dd>${scopeLabel(p)} · ${affected} unit di blok</dd>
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
      <${Note} tone="info">Setelah terverifikasi, inspeksi tahap ${p.stage || 'terkait'} terbuka untuk unit di blok ini. Pengingat dikirim H-${db.params.reminderDays.join(', H-')}; saat expired, inspeksi tahap kembali terkunci.<//>` : html`<${Field} label="Alasan penolakan (wajib)"><textarea className="as-textarea" value=${reason} placeholder="Mis. sertifikat operator sudah tidak berlaku, minta versi terbaru" onInput=${e => setReason(e.target.value)}></textarea><//>`}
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
      <${Note} tone="gold" icon="info">Tidak ada hapus permanen. ${ins.id} di ${from.id} menjadi Voided dengan alasan, lalu salinan Approved dibuat di unit tujuan dengan foto yang sama. Unit tujuan juga harus punya permit tahap yang valid.<//>
      <div className="form-grid">
        <${Field} label="Cari unit tujuan"><input className="inp" value=${q} placeholder="Kode unit" onInput=${e => setQ(e.target.value)} /><//>
        <${Field} label="Unit tujuan"><${Select} className="inp" value=${to} onChange=${e => setTo(e.target.value)}><option value="">— pilih —</option>${cands.map(u => html`<option key=${u.id} value=${u.id}>${u.id} · ${core.clusterById(u.clusterId).name} ${u.block}</option>`)}<//><//>
      </div>
      <${Field} label="Alasan koreksi (wajib)"><input className="inp" value=${reason} onInput=${e => setReason(e.target.value)} /><//>
    <//>`;
  }

  function PrintDefectsModal({ onClose }) {
    const { db, user, toast } = useApp();
    const ctrs = db.contractors.filter(c => user.persona !== 'contractor' || c.id === user.contractorId);
    const [cid, setCid] = useState(ctrs[0] ? ctrs[0].id : '');
    const blocks = Array.from(new Set(db.units.filter(u => u.contractorId === cid).map(u => u.blockId))).sort();
    const [blk, setBlk] = useState('all');
    const [incl, setIncl] = useState('open');
    const [hse, setHse] = useState(true);
    useEffect(() => { setBlk('all'); }, [cid]);
    const rows = db.findings.filter(f => f.contractorId === cid && f.status !== 'Voided' && f.status !== 'Closed' && (incl === 'all' || f.status === 'Open' || f.status === 'Assigned') && (hse || f.kind === 'quality') && (blk === 'all' || core.fBlock(f) === blk))
      .sort((a, b) => (core.fBlock(a) + (a.unitId || '')).localeCompare(core.fBlock(b) + (b.unitId || '')));
    const ctr = core.contractorById(cid);
    function doPrint() { core.act.logExport('cetak daftar defect ' + ctr.name, rows.length); document.body.classList.add('printing'); setTimeout(() => { window.print(); document.body.classList.remove('printing'); }, 50); }
    return html`<${Modal} title="Cetak daftar defect untuk kontraktor" eyebrow="QC Supervisor → kontraktor" onClose=${onClose} xwide
      foot=${html`<${Fragment}><span className="muted" style=${{ marginRight: 'auto' }}>${ctr.printList ? 'Kontraktor ini meminta daftar cetak.' : 'Bisa juga dibagikan sebagai PDF lewat dialog cetak.'}</span><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Tutup</button><button type="button" className="as-btn as-btn--primary" disabled=${!rows.length} onClick=${doPrint}><${Icon} n="printer" /> Cetak / simpan PDF</button><//>`}>
      <div className="filter-bar no-print">
        <${Field} label="Kontraktor"><${Select} className="inp" value=${cid} onChange=${e => setCid(e.target.value)}>${ctrs.map(c => html`<option key=${c.id} value=${c.id}>${c.name}${c.printList ? ' · minta cetak' : ''}</option>`)}<//><//>
        <${Field} label="Blok"><${Select} className="inp" value=${blk} onChange=${e => setBlk(e.target.value)}><option value="all">Semua blok</option>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}<//><//>
        <${Field} label="Status"><${Select} className="inp" value=${incl} onChange=${e => setIncl(e.target.value)}><option value="open">Open & Assigned (perlu diperbaiki)</option><option value="all">Semua yang belum ditutup</option><//><//>
        <label className="toggle"><input type="checkbox" checked=${hse} onChange=${e => setHse(e.target.checked)} /> Sertakan temuan HSE</label>
      </div>
      <div className="print-area">
        <div className="print-h">
          <div><b>ASTHARA · Daftar defect & temuan</b><div>${ctr.name} · ${blk === 'all' ? 'semua blok' : 'Blok ' + blk}</div></div>
          <div className="r"><div>Dicetak ${U.fmtDate(db.today)} oleh ${user.name}</div><div>${rows.length} item</div></div>
        </div>
        <table className="sis print-tbl"><thead><tr><th>No</th><th>ID</th><th>Lokasi</th><th>Temuan</th><th>Severity</th><th>Due</th><th>Paraf selesai</th></tr></thead><tbody>
          ${rows.map((f, i) => html`<tr key=${f.id}><td>${i + 1}</td><td className="mono">${f.id}</td><td>${f.unitId ? f.unitId + ' · tahap ' + f.stage : 'Area ' + f.blockId + ' (HSE)'}</td><td>${f.title}</td><td>${f.severity}</td><td className="mono">${f.dueDate ? U.fmtDate(f.dueDate) : '—'}</td><td className="sign"></td></tr>`)}
        </tbody></table>
        ${!rows.length ? html`<${Empty} icon="checkCircle" title="Tidak ada defect terbuka untuk filter ini" />` : null}
        <div className="print-f">Kontraktor mengisi paraf setelah perbaikan. Tim Asthara mencatat perbaikan di SIS dan melakukan re-inspeksi dengan foto.</div>
      </div>
    <//>`;
  }

  /* ——————————————————— SPK & termin (per SPK) ——————————————————— */
  function SpkTable({ rows, selectable, sel, setSel }) {
    const { go } = useApp();
    return html`<div className="tbl-wrap"><table className="sis"><thead><tr>${selectable ? html`<th></th>` : null}<th>SPK</th><th>Kontraktor · blok</th><th>Progres diakui SPK</th><th className="r">Defect C / M</th><th>HSE kontraktor</th><th>Termin</th></tr></thead><tbody>
      ${rows.map(x => html`<tr key=${x.s.id} className="is-click" onClick=${() => go('spk', x.s.id)}>
        ${selectable ? html`<td onClick=${e => e.stopPropagation()}><input type="checkbox" className="chk" disabled=${x.termin.state !== 'ready'} checked=${!!sel[x.s.id]} onChange=${e => setSel(Object.assign({}, sel, { [x.s.id]: e.target.checked }))} aria-label=${'Pilih ' + x.s.id} /></td>` : null}
        <td><div className="stack"><button type="button" className="linkish mono" onClick=${e => { e.stopPropagation(); go('spk', x.s.id); }}>${x.s.id}</button><span className="muted">${x.units.length} unit</span></div></td>
        <td><div className="stack"><span>${core.contractorById(x.s.contractorId).name}</span><span className="muted">${core.clusterById(x.s.clusterId).name} · Blok ${x.s.block}</span></div></td>
        <td style=${{ minWidth: '150px' }}><${ProgressBar} pct=${x.progress} />${x.progressPhys - x.progress > 0.5 ? html`<span className="muted">Fisik ${U.fmtPct(x.progressPhys)}</span>` : null}</td>
        <td className="r mono"><span className=${x.openCrit ? 't-bad' : ''}>${x.openCrit}</span> / ${x.openMajor}</td>
        <td><${HseChip} h=${x.hse} sm /></td>
        <td><div className="stack" style=${{ gap: '4px' }}><${TerminChip} t=${x.termin} sm />${x.termin.state === 'blocked' ? html`<span className="muted ellip2">${x.termin.blockers.join(' · ')}</span>` : null}</div></td>
      </tr>`)}
    </tbody></table></div>`;
  }
  function SpkPage() {
    const { d, rid } = useApp();
    if (rid) return html`<${SpkDetail} key=${rid} x=${d.spks[rid]} />`;
    const rows = Object.values(d.spks).filter(x => core.spkVisible(x.s));
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Siapkan · SPK" title="SPK" sub="SPK menjadi titik masuk SIS dan dasar penagihan: unit yang dicakup, kontraktor, dan termin. Data ditarik otomatis tiap malam dari sistem SPK Asthara atau diimpor lewat Excel, tidak diedit di SIS." />
      <${Card} flush title="Daftar SPK" sub=${rows.length + ' SPK aktif · termin dievaluasi per SPK'}><${SpkTable} rows=${rows} /><//>
    </div>`;
  }
  function SpkDetail({ x }) {
    const { d, go, toast, db } = useApp();
    const [f, setF] = useState('all');
    if (!x) return html`<${Empty} icon="search" title="SPK tidak ditemukan" />`;
    const s = x.s;
    const rows = x.units.filter(u => f === 'all' || (f === 'defect' ? u.openN : f === 'gated' ? !u.curGate : f === 'held' ? u.progress - u.progressRec > 0.5 : true));
    return html`<div className="page-stack">
      <button type="button" className="backlink" onClick=${() => go('spk')}><${Icon} n="chevL" s=${14} /> Semua SPK</button>
      <${PageHead} eyebrow=${core.contractorById(s.contractorId).name} title=${s.id} sub=${core.clusterById(s.clusterId).name + ' · Blok ' + s.block + ' · ' + x.units.length + ' unit · terbit ' + U.fmtDate(s.issuedAt) + ' · sumber ' + s.source}>
        ${core.can('sis.termin.record') && x.termin.state === 'ready' ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => toast(core.act.recordCertificate([s.id]))}><${Icon} n="coins" /> Catat sertifikat QS termin ${x.termin.next.no}</button>` : null}
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => go('units', null, { spk: s.id })}>Buka di Units</button>
      <//>
      <div className="grid2">
        <${Card} tour="spk-checks" title="Syarat termin berikutnya" sub="Contoh angka, menunggu keputusan Asthara (bisa diubah Admin).">
          <div className="row" style=${{ marginBottom: '10px' }}><${TerminChip} t=${x.termin} /></div>
          <${SIS.pages.TerminChecks} t=${x.termin} />
        <//>
        <${Card} title="Tangga termin" sub="Sertifikat diterbitkan QS di luar SIS; SIS hanya mencatat dan memberi sinyal.">
          <ol className="ladder">${s.termins.map((t, i) => { const done2 = i < s.terminClaimed; const isNext = i === s.terminClaimed; const cert = (s.certificates || []).find(c => c.no === t.no); return html`<li key=${t.no} className=${'ladder__i ladder-' + (done2 ? 'done' : isNext ? x.termin.state : 'later')}>
            <span className="ladder__n">${done2 ? html`<${Icon} n="check" s=${12} w=${2.5} />` : t.no}</span>
            <div className="stack" style=${{ gap: '2px' }}><b>Termin ${t.no} · progres SPK ≥ ${t.pct}%</b><span className="muted">${done2 ? 'Sertifikat dicatat ' + (cert ? U.fmtDate(cert.at) + ' · ' + cert.by : '') : isNext ? x.termin.label : 'Belum dievaluasi'}</span></div>
          </li>`; })}</ol>
        <//>
      </div>
      <section className="card">
        <div className="card-h"><div className="card-h__text"><h2>Unit dalam SPK</h2><p>Kontribusi tiap unit ke progres diakui dan jumlah defect SPK.</p></div>
          <${Pills} value=${f} onChange=${setF} items=${[{ k: 'all', label: 'Semua', count: x.units.length }, { k: 'defect', label: 'Ada defect', count: x.units.filter(u => u.openN).length }, { k: 'held', label: 'Progres ditahan', count: x.units.filter(u => u.progress - u.progressRec > 0.5).length }, { k: 'gated', label: 'Menunggu permit', count: x.units.filter(u => !u.curGate).length }]} /></div>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Unit</th><th>Progres fisik · diakui</th><th className="r">Defect</th><th>Tahap aktif</th><th>Status</th></tr></thead><tbody>
          ${rows.map(u => html`<tr key=${u.u.id} className="is-click" onClick=${() => go('unit', u.u.id)}>
            <td className="mono">${u.u.id}</td><td><${SIS.pages.ProgDual} x=${u} /></td><td className="r mono">${u.openN}${u.critN ? html` <span className="t-bad">(${u.critN} C)</span>` : ''}</td>
            <td>${u.cur ? html`<span><span className="mono">${u.cur.code}</span> <span className="muted">${u.cur.name}</span></span>` : '—'}</td><td><${StatusChip} id=${u.status} sm /></td>
          </tr>`)}
        </tbody></table></div>
      </section>
    </div>`;
  }
  function TerminPage() {
    const { db, d, ropts, toast } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'all');
    const [sel, setSel] = useState({});
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [ropts && ropts.tab]);
    if (!core.can('sis.termin.read')) return html`<${Empty} icon="lock" title="Tidak ada akses">Status termin dibaca QS/Finance, Management, QC Supervisor, HSE, dan kontraktor.<//>`;
    const all = Object.values(d.spks).filter(x => core.spkVisible(x.s));
    const cnt = (k) => all.filter(x => x.termin.state === k).length;
    const rows = tab === 'all' ? all : all.filter(x => x.termin.state === tab);
    const canRec = core.can('sis.termin.record');
    const selIds = Object.keys(sel).filter(k => sel[k]);
    const b = db.params.billing;
    function exportCsv() {
      downloadCsv('sis-termin-spk.csv', ['spk', 'kontraktor', 'blok', 'unit', 'progres_diakui_pct', 'progres_fisik_pct', 'defect_critical', 'defect_major', 'skor_hse', 'termin_berikut', 'status', 'penghambat'],
        all.map(x => [x.s.id, core.contractorById(x.s.contractorId).name, x.s.blockId, x.units.length, x.progress.toFixed(1), x.progressPhys.toFixed(1), x.openCrit, x.openMajor, x.hse.score == null ? '' : x.hse.score, x.termin.next ? x.termin.next.no : '', x.termin.label, (x.termin.blockers || []).join(' | ')]));
      core.act.logExport('termin per SPK', all.length);
      toast('Export status termin ' + all.length + ' SPK.', 'ok');
    }
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Termin & penagihan" title="Status termin per SPK" sub="Penagihan melekat pada SPK, bukan unit. Syarat: progres diakui SPK mencapai batas termin, defect terbuka di bawah batas, dan skor HSE kontraktor di atas ambang. QS tetap menerbitkan sertifikat di luar SIS.">
        ${core.can('sis.export') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${exportCsv}><${Icon} n="download" /> Export CSV</button>` : null}
      <//>
      <${Note} tone="gold" icon="info">Aturan contoh saat ini: Critical terbuka ≤ ${b.maxCritical}, Major terbuka ≤ ${b.maxMajor}, skor HSE ≥ ${db.params.hseThreshold}${b.needHse === false ? ' (tidak dipakai)' : ''}; progres diakui ${db.params.defectProgress === 'hold' ? 'tidak menghitung tahap dengan defect ' + db.params.holdSeverities.join('/') + ' terbuka' : 'sama dengan progres fisik'}. Angka di meeting masih contoh dan perlu diputuskan.<//>
      <div className="as-kpi-grid">
        <${Kpi} icon="coins" label="SPK siap ditagih" value=${cnt('ready')} sub="Semua syarat terpenuhi" tone="up" onClick=${() => setTab('ready')} />
        <${Kpi} icon="alert" label="SPK tertahan" value=${cnt('blocked')} sub="Progres tercapai, defect/HSE belum" tone=${cnt('blocked') ? 'bad' : 'up'} onClick=${() => setTab('blocked')} />
        <${Kpi} icon="clock" label="Belum capai batas" value=${cnt('notyet')} sub="Menunggu progres diakui" onClick=${() => setTab('notyet')} />
        <${Kpi} icon="check" label="Semua termin diproses" value=${cnt('done')} sub="Sertifikat QS tercatat" onClick=${() => setTab('done')} />
      </div>
      <section className="card">
        <div className="card-tools">
          <${Pills} value=${tab} onChange=${k => { setTab(k); setSel({}); }} items=${[{ k: 'all', label: 'Semua', count: all.length }, { k: 'ready', label: 'Siap ditagih', count: cnt('ready') }, { k: 'blocked', label: 'Tertahan', count: cnt('blocked') }, { k: 'notyet', label: 'Belum capai', count: cnt('notyet') }, { k: 'done', label: 'Selesai', count: cnt('done') }]} />
          ${canRec ? html`<div className="row"><button type="button" data-tour="record-cert" className="as-btn as-btn--primary as-btn--sm" disabled=${!selIds.length} onClick=${() => { toast(core.act.recordCertificate(selIds)); setSel({}); }}><${Icon} n="coins" /> Catat sertifikat QS terbit · ${selIds.length} SPK</button><span className="muted">Centang SPK yang siap ditagih. Termin berikutnya otomatis mulai dipantau.</span></div>` : null}
        </div>
        <${SpkTable} rows=${rows} selectable=${canRec} sel=${sel} setSel=${setSel} />
        ${!rows.length ? html`<${Empty} icon="coins" title="Tidak ada SPK di kategori ini" />` : null}
      </section>
    </div>`;
  }

  /* ——————————————————— HSE kontraktor ——————————————————— */
  function Spark({ pts, thr }) {
    if (!pts.length) return html`<span className="muted">—</span>`;
    const W = 120, H = 30;
    const xs = (i) => pts.length === 1 ? W / 2 : 4 + i * (W - 8) / (pts.length - 1);
    const ys = (v) => H - 3 - (Math.max(40, Math.min(100, v)) - 40) / 60 * (H - 6);
    return html`<svg className="spark" width=${W} height=${H} viewBox=${'0 0 ' + W + ' ' + H} role="img" aria-label=${'Tren skor ' + pts.map(p => p.score).join(', ')}>
      <line x1="0" x2=${W} y1=${ys(thr)} y2=${ys(thr)} className="spark__thr" />
      <polyline points=${pts.map((p, i) => xs(i) + ',' + ys(p.score)).join(' ')} className="spark__l" />
      ${pts.map((p, i) => html`<circle key=${i} cx=${xs(i)} cy=${ys(p.score)} r="2.5" className=${p.score < thr ? 'spark__bad' : 'spark__ok'}><title>${U.fmtDate(p.at)} · ${p.type} · ${p.score}</title></circle>`)}
    </svg>`;
  }
  function HsePage() {
    const { db, d, go, user, openFinding } = useApp();
    const [open, setOpen] = useState(null);
    const list = Object.values(d.hse).filter(h => user.persona !== 'contractor' || h.cid === user.contractorId).filter(h => db.spks.some(s => s.contractorId === h.cid));
    const thr = db.params.hseThreshold;
    const since = U.addDays(db.today, -db.params.hseWindowDays);
    const recs = db.hseInspections.filter(r => r.status !== 'Undone' && r.at.slice(0, 10) >= since && list.some(h => h.cid === r.contractorId));
    const openF = db.findings.filter(f => f.kind === 'hse' && f.status !== 'Closed' && f.status !== 'Voided' && list.some(h => h.cid === f.contractorId));
    const scored = list.filter(h => h.score != null);
    const avg = scored.length ? Math.round(scored.reduce((a, h) => a + h.score, 0) / scored.length) : null;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="HSE paralel" title="HSE kontraktor" sub=${'Inspeksi HSE berjalan paralel sepanjang proses, terjadwal maupun mendadak. Skor checklist berbobot dinilai per kontraktor (rata-rata ' + db.params.hseWindowDays + ' hari terakhir) dan menjadi syarat penagihan SPK.'}>
        ${core.can('sis.inspection.hse') ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => go('inspect')}><${Icon} n="shield" /> Inspeksi HSE baru</button>` : null}
      <//>
      <div className="as-kpi-grid">
        <${Kpi} icon="alert" label="Di bawah ambang" value=${list.filter(h => h.status === 'below').length} sub=${'Ambang ' + thr + ' · termin SPK tertahan'} tone=${list.some(h => h.status === 'below') ? 'bad' : 'up'} />
        <${Kpi} icon="shield" label="Rata-rata skor" value=${avg == null ? '—' : avg} sub=${list.length + ' kontraktor aktif'} />
        <${Kpi} icon="calendar" label=${'Inspeksi ' + db.params.hseWindowDays + ' hari'} value=${recs.length} sub=${recs.filter(r => r.type === 'Mendadak').length + ' mendadak · ' + recs.filter(r => r.type === 'Terjadwal').length + ' terjadwal'} />
        <${Kpi} icon="flag" label="Temuan HSE terbuka" value=${openF.length} sub=${openF.filter(f => f.severity === 'Critical').length + ' Critical'} tone=${openF.length ? 'warn' : 'up'} onClick=${() => go('findings', null, { kind: 'hse' })} />
      </div>
      <${Note} tone="info" icon="info">Checklist, bobot, dan skala skor masih contoh (skala 0–100 sementara karena skala yang disebut di meeting tidak konsisten). Menunggu contoh form HSE dari Asthara.<//>
      <section className="card">
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Kontraktor</th><th>Skor</th><th>Tren (8 inspeksi)</th><th className="r">Inspeksi</th><th>Terakhir</th><th className="r">Temuan terbuka</th><th>SPK</th><th></th></tr></thead><tbody>
          ${list.map(h => { const spks = Object.values(d.spks).filter(x => x.s.contractorId === h.cid); const isOpen = open === h.cid; const hr = db.hseInspections.filter(r => r.contractorId === h.cid).slice().sort((a, b) => b.at.localeCompare(a.at)); return html`<${Fragment} key=${h.cid}>
            <tr className="is-click" onClick=${() => setOpen(isOpen ? null : h.cid)}>
              <td><b>${core.contractorById(h.cid).name}</b></td>
              <td><${HseChip} h=${h} sm /></td>
              <td><${Spark} pts=${h.trend.filter(p => p.score != null)} thr=${thr} /></td>
              <td className="r mono">${h.count}</td>
              <td>${h.last ? html`<span className=${h.daysSinceLast >= 7 ? 't-bad' : ''}>${h.daysSinceLast} hari lalu${h.daysSinceLast >= 7 ? ' · jatuh tempo' : ''}</span>` : html`<span className="muted">Belum ada</span>`}</td>
              <td className="r mono">${h.open}${h.openCrit ? html` <span className="t-bad">(${h.openCrit} C)</span>` : ''}</td>
              <td><div className="stack" style=${{ gap: '3px' }}>${spks.map(x => html`<button key=${x.s.id} type="button" className="linkish mono" onClick=${e => { e.stopPropagation(); go('spk', x.s.id); }}>${x.s.id}${x.termin.checks && x.termin.checks.some(c => c.k === 'hse' && !c.ok) ? ' · tertahan HSE' : ''}</button>`)}</div></td>
              <td><${Icon} n=${isOpen ? 'chevD' : 'chevR'} s=${14} /></td>
            </tr>
            ${isOpen ? html`<tr className="expand"><td colspan="8">
              <div className="hse-detail">
                <span className="cap">Riwayat inspeksi HSE</span>
                <ul className="rowlist rowlist--card">${hr.slice(0, 10).map(r => html`<li key=${r.id}><div className="rowlist__i is-static">
                  <span className="mono">${r.id}</span>
                  <span className="rowlist__t"><b>${r.type}</b> · area ${r.blockId} · ${U.fmtDT(r.at)} · ${r.inspectorName}${r.status === 'Undone' ? ' · dibatalkan' : ''}<br/><span className="muted">${r.items.filter(i => i.res === 'finding').map(i => core.hseName(i.code)).join(', ') || 'Semua item aman'}</span></span>
                  <span className=${'scorebadge' + (core.hseScoreOf(r.items) < thr ? ' is-bad' : '')}>${core.hseScoreOf(r.items)}</span>
                  <${PhotoStrip} urls=${r.photos} title=${r.id} size="sm" />
                </div></li>`)}</ul>
                ${openF.filter(f => f.contractorId === h.cid).length ? html`<span className="cap">Temuan HSE terbuka</span><ul className="rowlist rowlist--card">${openF.filter(f => f.contractorId === h.cid).map(f => html`<li key=${f.id}><button type="button" className="rowlist__i" onClick=${() => openFinding(f.id)}><span className="mono">${f.id}</span><span className="rowlist__t">${f.title} · area ${f.blockId}</span><${SevChip} sev=${f.severity} sm /><${FindingStatus} f=${f} sm /></button></li>`)}</ul>` : null}
              </div>
            </td></tr>` : null}
          <//>`; })}
        </tbody></table></div>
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
    const prog = blocks.map(b => { const bx = xs.filter(x => x.u.blockId === b); return { label: b, value: bx.reduce((a, x) => a + x.progressRec, 0) / bx.length }; });
    const hseRows = Object.values(d.hse).filter(h => db.spks.some(s => s.contractorId === h.cid)).map(h => ({ label: core.contractorById(h.cid).name.replace('PT ', '').split(' ').slice(0, 2).join(' '), value: h.score || 0, tone: h.score != null && h.score < db.params.hseThreshold ? 'bad' : 'ok' }));
    const ids = new Set(xs.map(x => x.u.id));
    const fs = db.findings.filter(f => f.status !== 'Voided' && core.findingVisible(f));
    const open = fs.filter(f => f.status !== 'Closed');
    const sevRows = ['Critical', 'Major', 'Minor'].map(s => ({ s, q: open.filter(f => f.severity === s && f.kind === 'quality').length, h: open.filter(f => f.severity === s && f.kind === 'hse').length }));
    const eff = {};
    xs.forEach(x => x.stages.forEach(s => { if (s.active && (s.pct > 0.05 || s.p.anyDoc)) s.p.items.forEach(it => { eff[it.eff] = (eff[it.eff] || 0) + 1; }); }));
    const can = core.can('sis.export');
    const ex = {
      unit: () => { downloadCsv('sis-unit.csv', ['unit', 'blok', 'tipe', 'inspector', 'progres_fisik_pct', 'progres_diakui_pct', 'permit_tahap_aktif', 'status', 'defect_terbuka'], xs.map(x => [x.u.id, x.u.blockId, x.u.houseTypeId, x.u.inspectorName, x.progress.toFixed(1), x.progressRec.toFixed(1), x.curGate ? 'valid' : 'terkunci', core.STATUS[x.status].label, x.openN])); return xs.length; },
      matrix: () => { const rows = []; xs.forEach(x => x.stages.filter(s => s.active).forEach(s => rows.push([x.u.id, s.code, s.name, s.bobot, s.p.status, s.pct.toFixed(1), s.rec.toFixed(1), s.status, s.q.status]))); downloadCsv('sis-matrix-tahapan.csv', ['unit', 'tahap', 'nama', 'bobot', 'permit', 'progres_pct', 'diakui_pct', 'status', 'quality'], rows); return rows.length; },
      finding: () => { downloadCsv('sis-temuan.csv', ['id', 'lokasi', 'tahap', 'jenis', 'severity', 'status', 'kontraktor', 'due', 'dibuat', 'ditutup'], fs.map(f => [f.id, f.unitId || 'Area ' + f.blockId, f.stage || '', f.kind, f.severity, f.status, core.contractorById(f.contractorId).name, f.dueDate || '', f.createdAt, f.closedAt || ''])); return fs.length; },
      permit: () => { downloadCsv('sis-permit.csv', ['id', 'dokumen', 'lingkup', 'versi', 'status', 'diunggah', 'diverifikasi', 'expiry'], db.permits.map(p => [p.id, core.permitName(p.key), scopeLabel(p), p.version, p.status, p.uploadedBy, p.verifiedBy || '', p.noExpiry ? 'tidak kedaluwarsa' : p.expiresAt || ''])); return db.permits.length; },
      hse: () => { downloadCsv('sis-inspeksi-hse.csv', ['id', 'kontraktor', 'area', 'jenis', 'waktu', 'skor', 'temuan', 'inspector'], db.hseInspections.filter(r => r.status !== 'Undone').map(r => [r.id, core.contractorById(r.contractorId).name, r.blockId, r.type, r.at, core.hseScoreOf(r.items), r.findingIds.length, r.inspectorName])); return db.hseInspections.length; },
      termin: () => { const rs = Object.values(d.spks); downloadCsv('sis-termin-spk.csv', ['spk', 'kontraktor', 'progres_diakui_pct', 'defect_critical', 'defect_major', 'skor_hse', 'status'], rs.map(x => [x.s.id, core.contractorById(x.s.contractorId).name, x.progress.toFixed(1), x.openCrit, x.openMajor, x.hse.score == null ? '' : x.hse.score, x.termin.label])); return rs.length; }
    };
    const run = (k, label) => { const n = ex[k](); core.act.logExport(label, n); toast('Export ' + label + ': ' + n + ' baris.', 'ok'); };
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Laporan" title="Laporan & export" sub="Rekap untuk rapat mingguan dan export Excel/CSV pengganti rekap manual. Setiap export tercatat di audit log." />
      ${can ? html`<div className="exports exports--6">
        ${[['unit', 'Ringkasan unit', 'Progres fisik/diakui, status'], ['matrix', 'Matrix tahapan', 'Unit × tahap × permit/progres/quality'], ['finding', 'Temuan', 'Defect & temuan HSE'], ['permit', 'Permit vault', 'Dokumen, versi, expiry'], ['hse', 'Inspeksi HSE', 'Per kontraktor, skor'], ['termin', 'Termin per SPK', 'Syarat & status']].map(([k, t, s]) => html`<button key=${k} type="button" className="export" onClick=${() => run(k, t)}><${Icon} n="download" s=${18} /><b>${t}</b><span className="muted">${s}</span></button>`)}
      </div>` : html`<${Note} icon="lock">Persona ini tidak punya izin export.<//>`}
      <div className="grid2">
        <${Card} title="Progres diakui rata-rata per blok"><${Bars} rows=${prog} max=${100} fmt=${v => U.fmtPct(v)} /><//>
        <${Card} title="Skor HSE per kontraktor" sub=${'Ambang ' + db.params.hseThreshold + '. Merah berarti di bawah ambang.'}><${Bars} rows=${hseRows} max=${100} /><//>
      </div>
      <div className="grid2">
        <${Card} flush title="Temuan terbuka per severity">
          <table className="sis"><thead><tr><th>Severity</th><th className="r">Defect (unit)</th><th className="r">HSE (kontraktor)</th><th className="r">Total</th></tr></thead><tbody>
            ${sevRows.map(r => html`<tr key=${r.s}><td><${SevChip} sev=${r.s} sm /></td><td className="r mono">${r.q}</td><td className="r mono">${r.h}</td><td className="r mono"><b>${r.q + r.h}</b></td></tr>`)}
            <tr className="tot"><td><b>Total</b></td><td className="r mono">${sevRows.reduce((a, r) => a + r.q, 0)}</td><td className="r mono">${sevRows.reduce((a, r) => a + r.h, 0)}</td><td className="r mono"><b>${open.length}</b></td></tr>
          </tbody></table>
        <//>
        <${Card} flush title="Status permit tahap berjalan & berikutnya" sub="Jumlah item dokumen per status di seluruh unit.">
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
    const pg = paginate(tab === 'unread' ? unread : all, page, 20);
    const ext = core.CHANNEL_LABEL[db.params.notifChannel];
    function open(n) { core.act.markRead(n.id); if (!n.link) return; if (n.link.route === 'finding') openFinding(n.link.id); else go(n.link.route, n.link.id || null); }
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Proses pendukung" title="Notifikasi" sub=${'In-app untuk semua kejadian. Kejadian penting (temuan ditugaskan, permit mendekati/lewat expiry, sinyal termin) juga dikirim lewat kanal eksternal: ' + ext + '.'}>
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${!unread.length} onClick=${() => toast(core.act.markAllRead())}><${Icon} n="check" /> Tandai semua dibaca</button>
      <//>
      ${db.params.notifChannel === 'undecided' ? html`<${Note} tone="gold" icon="info">Pilihan kanal eksternal (email atau WhatsApp) belum diputuskan. Admin bisa mencoba opsi di Assignment & parameter.<//>` : null}
      <${Tabs} value=${tab} onChange=${k => { setTab(k); setPage(0); }} items=${[{ k: 'all', label: 'Semua', count: all.length }, { k: 'unread', label: 'Belum dibaca', count: unread.length }]} />
      <section className="card">
        ${pg.rows.length ? html`<ul className="nlist">${pg.rows.map(n => html`<li key=${n.id}><button type="button" className=${'nitem' + (core.isRead(n) ? ' is-read' : '')} onClick=${() => open(n)}>
          <i className="nitem__dot"></i>
          <span className="stack" style=${{ gap: '3px', flex: 1, minWidth: 0 }}><b>${n.title}</b><span className="muted">${n.body}</span></span>
          <span className="stack" style=${{ alignItems: 'flex-end', gap: '4px' }}><time className="muted">${U.fmtDT(n.at)}</time>${n.channel === 'push' || n.channel === 'email' ? html`<${Chip} tone="info" sm icon=${false}>${ext} + in-app<//>` : html`<${Chip} tone="draft" sm icon=${false}>In-app<//>`}</span>
        </button></li>`)}</ul>` : html`<${Empty} icon="bell" title="Tidak ada notifikasi" />`}
        <${Pager} pg=${pg} label="notifikasi" onChange=${setPage} />
      </section>
    </div>`;
  }

  SIS.pages = Object.assign(SIS.pages || {}, { PermitsPage, SpkPage, TerminPage, HsePage, ReportsPage, NotificationsPage });
  SIS.modals = Object.assign(SIS.modals || {}, { permitUpload: PermitUploadModal, permitVerify: PermitVerifyModal, correctUnit: CorrectUnitModal, printDefects: PrintDefectsModal });
})(typeof window !== 'undefined' ? window : globalThis);
