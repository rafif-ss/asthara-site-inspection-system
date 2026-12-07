/* Asthara SIS · halaman operasional: Dashboard, Units, Unit detail (matrix), Review queue, Temuan */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, StatusChip, PillarDots, ProgCell, QCell, HCell, PCell, TerminChip, SevChip, FindingStatus, EffChip,
    ProgressBar, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Drawer, Field, PhotoPicker, PhotoStrip, GpsBadge,
    FindingStepper, Timeline, downloadCsv, Avatar } = SIS.ui;
  const { useState, useEffect, useMemo, useRef, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;

  function blockLabel(blockId) { const [c, b] = blockId.split('-'); return core.clusterById(c).name + ' · Blok ' + b; }
  function unitCellCode(d) {
    if (d.status === 'ready_st1') return ['✓', 'ready', 'Siap ST1'];
    if (d.critN) return ['C', 'bad', 'Temuan Critical terbuka'];
    if (d.pil.permit === 'bad' || d.pil.permit === 'wait') return ['P', 'perm', 'Permit pending/expired'];
    if (d.openN || d.pil.hse === 'bad') return ['W', 'wait', 'Warning: temuan terbuka / HSE'];
    if (d.progress <= 0.05) return ['·', 'none', 'Belum mulai'];
    return ['OK', 'ok', '4 pilar aman'];
  }

  /* ——————————————————— Dashboard ——————————————————— */
  function MyWork() {
    const { user, go, d, db } = useApp();
    const items = [];
    const pendMine = db.inspections.filter(i => i.status === 'Submitted' && !core.canReview(i));
    const rect = db.findings.filter(f => f.status === 'Rectified' && core.findingRole(f));
    const openToAssign = db.findings.filter(f => f.status === 'Open' && core.findingRole(f));
    const permPend = db.permits.filter(p => p.status === 'Pending' && p.uploaderId !== user.id);
    const myRejected = db.inspections.filter(i => i.status === 'Rejected' && i.inspectorId === user.id && !i.resubmittedAs);
    const myPending = db.inspections.filter(i => i.status === 'Submitted' && i.inspectorId === user.id);
    const myAssigned = db.findings.filter(f => f.status === 'Assigned' && core.inScope(core.unitById(f.unitId).blockId));
    const ready = Object.values(d.units).filter(x => x.termin.state === 'ready' && core.visibleUnit(x.u));
    const p = user.persona;
    if (p === 'inspector') {
      items.push({ n: myRejected.length, label: 'Inspeksi dikembalikan, perlu diperbaiki', tone: 'bad', go: () => go('inspect', null, { tab: 'mine' }) });
      items.push({ n: myPending.length, label: 'Kiriman menunggu review supervisor', tone: 'wait', go: () => go('inspect', null, { tab: 'mine' }) });
      items.push({ n: myAssigned.length, label: 'Temuan Assigned di blok Anda (catat perbaikan kontraktor)', tone: 'wait', go: () => go('findings', null, { status: 'Assigned' }) });
    }
    if (p === 'supervisor') {
      items.push({ n: pendMine.length, label: 'Inspeksi menunggu review di blok Anda', tone: 'wait', go: () => go('review') });
      items.push({ n: rect.length, label: 'Re-inspeksi menunggu keputusan', tone: 'wait', go: () => go('review', null, { tab: 'reinspect' }) });
      items.push({ n: openToAssign.length, label: 'Temuan baru belum ditugaskan', tone: 'bad', go: () => go('findings', null, { status: 'Open' }) });
    }
    if (p === 'hse') {
      items.push({ n: openToAssign.length, label: 'Temuan HSE belum ditugaskan', tone: 'bad', go: () => go('findings', null, { status: 'Open', kind: 'hse' }) });
      items.push({ n: rect.length, label: 'Re-inspeksi HSE menunggu', tone: 'wait', go: () => go('findings', null, { status: 'Rectified', kind: 'hse' }) });
      items.push({ n: Object.values(d.units).filter(x => x.pil.hse === 'bad').length, label: 'Unit dengan skor HSE di bawah ambang', tone: 'bad', go: () => go('units', null, { pillar: 'hse' }) });
    }
    if (p === 'permit') {
      items.push({ n: permPend.length, label: 'Dokumen menunggu verifikasi', tone: 'wait', go: () => go('permits', null, { tab: 'queue' }) });
      const soon = db.permits.filter(x => x.status === 'Verified' && x.expiresAt && !x.noExpiry && U.daysBetween(db.today, x.expiresAt) <= 30 && U.daysBetween(db.today, x.expiresAt) >= 0).length;
      items.push({ n: soon, label: 'Dokumen akan expired ≤ 30 hari', tone: 'wait', go: () => go('permits', null, { tab: 'soon' }) });
    }
    if (p === 'finance' || p === 'management') {
      items.push({ n: ready.length, label: 'Unit dengan termin siap diajukan', tone: 'ok', go: () => go('termin') });
      items.push({ n: d.counts.terminBlocked, label: 'Termin tertahan (HSE / permit)', tone: 'bad', go: () => go('termin', null, { tab: 'blocked' }) });
    }
    if (p === 'management') items.push({ n: db.findings.filter(f => f.severity === 'Critical' && f.status !== 'Closed' && f.status !== 'Voided').length, label: 'Temuan Critical terbuka', tone: 'bad', go: () => go('findings', null, { sev: 'Critical' }) });
    if (p === 'contractor') {
      const mine = db.findings.filter(f => f.contractorId === user.contractorId && (f.status === 'Assigned' || f.status === 'Open'));
      items.push({ n: mine.length, label: 'Temuan yang harus diperbaiki di unit Anda', tone: 'bad', go: () => go('findings') });
      items.push({ n: ready.length, label: 'Unit dengan termin siap diajukan', tone: 'ok', go: () => go('termin') });
    }
    if (p === 'admin') {
      items.push({ n: db.templates.filter(t => t.status === 'Draft').length, label: 'Draft template menunggu publish', tone: 'wait', go: () => go('admin-template') });
      items.push({ n: db.rejectedRows.length, label: 'Baris sinkronisasi/import perlu dicek', tone: 'bad', go: () => go('admin-sync') });
      const noSup = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []).filter(b => !core.supervisorsOf(b).length);
      items.push({ n: noSup.length, label: 'Blok tanpa QC Supervisor', tone: 'bad', go: () => go('admin-assign') });
    }
    return html`<${Card} title=${'Tugas Anda · ' + core.PERSONA_LABEL[p]} sub="Antrean yang menunggu tindakan Anda, diperbarui otomatis setiap ada perubahan data.">
      <div className="mywork">
        ${items.map((it, i) => html`<button key=${i} type="button" className=${'mywork__i' + (it.n ? '' : ' is-zero')} onClick=${it.go}>
          <span className=${'mywork__n tone-' + (it.n ? it.tone : 'none')}>${it.n}</span>
          <span className="mywork__l">${it.label}</span>
          <${Icon} n="chevR" s=${14} />
        </button>`)}
      </div>
    <//>`;
  }

  function TrendChart({ findings, today }) {
    const weeks = [];
    for (let k = 7; k >= 0; k--) {
      const end = U.addDays(today, -k * 7);
      const start = U.addDays(end, -6);
      weeks.push({ start, end, open: 0, close: 0, label: U.fmtDateShort(start) });
    }
    findings.forEach(f => {
      if (f.status === 'Voided') return;
      const c = f.createdAt.slice(0, 10), x = f.closedAt ? f.closedAt.slice(0, 10) : null;
      weeks.forEach(w => { if (c >= w.start && c <= w.end) w.open++; if (x && x >= w.start && x <= w.end) w.close++; });
    });
    const max = Math.max(4, ...weeks.map(w => Math.max(w.open, w.close)));
    const W = 560, H = 170, pl = 28, pb = 26, bw = (W - pl) / weeks.length;
    return html`<figure className="chart">
      <svg viewBox=${'0 0 ' + W + ' ' + H} role="img" aria-label="Tren mingguan temuan dibuka dan ditutup">
        ${[0, 0.5, 1].map(t => html`<g key=${t}><line x1=${pl} x2=${W} y1=${(H - pb) - (H - pb - 10) * t} y2=${(H - pb) - (H - pb - 10) * t} className="chart__grid" /><text x=${pl - 6} y=${(H - pb) - (H - pb - 10) * t + 3} className="chart__ax" textAnchor="end">${Math.round(max * t)}</text></g>`)}
        ${weeks.map((w, i) => {
          const x = pl + i * bw + bw * 0.18, bwi = bw * 0.3;
          const ho = (H - pb - 10) * w.open / max, hc = (H - pb - 10) * w.close / max;
          return html`<g key=${i}>
            <rect x=${x} y=${H - pb - ho} width=${bwi} height=${ho} rx="2" className="chart__b1"><title>${w.label}: ${w.open} dibuka</title></rect>
            <rect x=${x + bwi + 2} y=${H - pb - hc} width=${bwi} height=${hc} rx="2" className="chart__b2"><title>${w.label}: ${w.close} ditutup</title></rect>
            <text x=${x + bwi} y=${H - 8} className="chart__ax" textAnchor="middle">${w.label}</text>
          </g>`;
        })}
      </svg>
      <figcaption className="legend"><span><i className="lg lg-1"></i> Dibuka</span><span><i className="lg lg-2"></i> Ditutup</span><span className="muted">per minggu, 8 minggu terakhir</span></figcaption>
    </figure>`;
  }

  function Dashboard() {
    const { db, d, go, openFinding, user, setUnitFilter } = useApp();
    const [cl, setCl] = useState('all');
    const [ctr, setCtr] = useState('all');
    const vis = core.visibleUnits().filter(u => (cl === 'all' || u.clusterId === cl) && (ctr === 'all' || u.contractorId === ctr));
    const ds = vis.map(u => d.units[u.id]);
    const avg = ds.length ? ds.reduce((a, x) => a + x.progress, 0) / ds.length : 0;
    const active = ds.filter(x => x.progress > 0.05 && x.status !== 'ready_st1').length;
    const ready = ds.filter(x => x.termin.state === 'ready');
    const blocked = ds.filter(x => x.termin.state === 'blocked');
    const visIds = new Set(vis.map(u => u.id));
    const crit = db.findings.filter(f => visIds.has(f.unitId) && f.severity === 'Critical' && f.status !== 'Closed' && f.status !== 'Voided');
    const soonMap = {};
    ds.forEach(x => x.stages.forEach(s => s.p.items.forEach(it => { if ((it.eff === 'expired' || it.eff === 'expiring') && it.doc) soonMap[it.doc.id] = it.doc; })));
    const soon = Object.values(soonMap);
    const st1 = ds.filter(x => x.status === 'ready_st1').length;
    const blocks = [];
    vis.forEach(u => { if (blocks.indexOf(u.blockId) < 0) blocks.push(u.blockId); });
    const statusN = core.STATUS_ORDER.map(k => ({ k, n: ds.filter(x => x.status === k).length }));
    const tot = Math.max(1, ds.length);
    return html`<div className="page-stack">
      <${PageHead} eyebrow=${db.meta.project + ' · ' + U.fmtDate(db.today)} title=${'Halo, ' + user.name.split(' ')[0]} sub="Status konstruksi setiap unit dalam satu layar, dari SPK terbit sampai siap ST1 di Handovery.">
        <select className="select-sm" value=${cl} onChange=${e => setCl(e.target.value)} aria-label="Filter cluster">
          <option value="all">Semua cluster</option>
          ${db.clusters.filter(c => c.blocks.length).map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}
        </select>
        ${user.persona !== 'contractor' ? html`<select className="select-sm" value=${ctr} onChange=${e => setCtr(e.target.value)} aria-label="Filter kontraktor">
          <option value="all">Semua kontraktor</option>
          ${db.contractors.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}
        </select>` : null}
      <//>
      <div className="as-kpi-grid kpi-5">
        <${Kpi} icon="layers" label="Unit aktif" value=${active} sub=${vis.length + ' unit · rata-rata ' + U.fmtPct(avg)} onClick=${() => go('units')} />
        <${Kpi} icon="coins" label="Termin siap diajukan" value=${ready.length} sub=${blocked.length + ' tertahan HSE/permit'} tone=${ready.length ? 'up' : 'mute'} onClick=${() => go('termin')} />
        <${Kpi} icon="alert" label="Temuan Critical terbuka" value=${crit.length} sub="Quality + HSE" tone=${crit.length ? 'bad' : 'up'} onClick=${() => go('findings', null, { sev: 'Critical' })} />
        <${Kpi} icon="file" label="Permit expired ≤ 7 hari" value=${soon.length} sub=${soon.filter(p => U.daysBetween(db.today, p.expiresAt) < 0).length + ' sudah expired'} tone=${soon.length ? 'warn' : 'up'} onClick=${() => go('permits', null, { tab: 'soon' })} />
        <${Kpi} icon="flag" label="Siap ST1" value=${st1} sub="Lanjut serah terima di Handovery" tone="up" onClick=${() => { setUnitFilter({ status: 'ready_st1' }); go('units'); }} />
      </div>
      <div className="grid-dash">
        <${MyWork} />
        <${Card} title="Distribusi status unit" sub="Klik segmen untuk membuka daftar unit dengan status itu.">
          <div className="stackbar" role="list">
            ${statusN.filter(s => s.n).map(s => html`<button key=${s.k} type="button" role="listitem" className=${'stackbar__seg seg-' + core.STATUS[s.k].tone} style=${{ flexGrow: s.n }} title=${core.STATUS[s.k].label + ': ' + s.n} onClick=${() => { setUnitFilter({ status: s.k }); go('units'); }}></button>`)}
          </div>
          <div className="statlegend">
            ${statusN.map(s => html`<button key=${s.k} type="button" className="statlegend__i" onClick=${() => { setUnitFilter({ status: s.k }); go('units'); }}>
              <${StatusChip} id=${s.k} sm /><b className="mono">${s.n}</b><span className="muted">${Math.round(s.n / tot * 100)}%</span>
            </button>`)}
          </div>
        <//>
      </div>
      <${Card} title="Peta unit per blok" sub="Setiap kotak satu unit. Kode huruf ikut ditampilkan supaya terbaca tanpa membedakan warna. Klik untuk membuka unit."
        actions=${html`<div className="legend legend-codes"><span><i className="uc uc-ok">OK</i>4 pilar aman</span><span><i className="uc uc-wait">W</i>Warning</span><span><i className="uc uc-bad">C</i>Critical</span><span><i className="uc uc-perm">P</i>Permit</span><span><i className="uc uc-ready">✓</i>Siap ST1</span><span><i className="uc uc-none">·</i>Belum mulai</span></div>`}>
        <div className="blockmap">
          ${blocks.map(b => {
            const bu = vis.filter(u => u.blockId === b);
            const bd = bu.map(u => d.units[u.id]);
            const sup = core.supervisorsOf(b);
            const bav = bd.reduce((a, x) => a + x.progress, 0) / Math.max(1, bd.length);
            return html`<div key=${b} className="blockmap__b">
              <div className="blockmap__h">
                <b>${blockLabel(b)}</b>
                <span className="muted">${bu.length} unit · rata-rata ${U.fmtPct(bav)} · ${sup.length ? sup.map(s => s.name).join(', ') : html`<span className="t-bad">belum ada QC Supervisor</span>`}</span>
              </div>
              <div className="blockmap__g">
                ${bd.map(x => { const c = unitCellCode(x); return html`<button key=${x.u.id} type="button" className=${'uc uc-' + c[1]} title=${x.u.id + ' · ' + c[2] + ' · ' + U.fmtPct(x.progress)} onClick=${() => go('unit', x.u.id)}>${c[0]}</button>`; })}
              </div>
            </div>`;
          })}
          ${!blocks.length ? html`<${Empty} title="Belum ada unit">Jalankan sinkronisasi SPK di Admin.<//>` : null}
        </div>
      <//>
      <div className="grid2">
        <${Card} title="Unit tertahan" sub=${blocked.length + ' unit sudah mencapai batas termin tetapi tertahan HSE atau permit.'} flush actions=${html`<button type="button" className="linkish" onClick=${() => go('termin', null, { tab: 'blocked' })}>Lihat semua</button>`}>
          ${blocked.length ? html`<ul className="rowlist">${blocked.slice(0, 7).map(x => html`<li key=${x.u.id}><button type="button" className="rowlist__i" onClick=${() => go('unit', x.u.id, { tab: 'termin' })}>
            <span className="mono">${x.u.id}</span><span className="rowlist__t">${x.termin.blockers[0]}</span><${TerminChip} t=${x.termin} sm />
          </button></li>`)}</ul>` : html`<${Empty} icon="checkCircle" title="Tidak ada termin tertahan" />`}
        <//>
        <${Card} title="Temuan Critical terbuka" sub="Diurutkan dari due date terdekat." flush actions=${html`<button type="button" className="linkish" onClick=${() => go('findings', null, { sev: 'Critical' })}>Semua temuan</button>`}>
          ${crit.length ? html`<ul className="rowlist">${crit.slice().sort((a, b) => (a.dueDate || '9').localeCompare(b.dueDate || '9')).slice(0, 7).map(f => html`<li key=${f.id}><button type="button" className="rowlist__i" onClick=${() => openFinding(f.id)}>
            <span className="mono">${f.unitId}</span><span className="rowlist__t">${f.title}</span><${FindingStatus} f=${f} sm />
          </button></li>`)}</ul>` : html`<${Empty} icon="checkCircle" title="Tidak ada temuan Critical terbuka" />`}
        <//>
      </div>
      <${Card} title="Tren temuan" sub="Temuan dibuka vs ditutup per minggu. Jarak yang melebar berarti antrean perbaikan menumpuk.">
        <${TrendChart} findings=${db.findings.filter(f => visIds.has(f.unitId))} today=${db.today} />
      <//>
    </div>`;
  }

  /* ——————————————————— Units ——————————————————— */
  function UnitsPage() {
    const { db, d, go, unitFilter, setUnitFilter, toast } = useApp();
    const f = Object.assign({ q: '', cluster: 'all', block: 'all', spk: 'all', status: 'all', type: 'all', termin: 'all', pillar: 'all' }, unitFilter);
    const set = (patch) => setUnitFilter(Object.assign({}, f, patch, { page: 0 }));
    const vis = core.visibleUnits();
    const rows = vis.filter(u => {
      const x = d.units[u.id];
      if (f.q && (u.id + ' ' + u.spkId + ' ' + core.contractorById(u.contractorId).name).toLowerCase().indexOf(f.q.toLowerCase()) < 0) return false;
      if (f.cluster !== 'all' && u.clusterId !== f.cluster) return false;
      if (f.block !== 'all' && u.blockId !== f.block) return false;
      if (f.spk !== 'all' && u.spkId !== f.spk) return false;
      if (f.type !== 'all' && u.houseTypeId !== f.type) return false;
      if (f.termin !== 'all' && x.termin.state !== f.termin) return false;
      if (f.pillar === 'hse' && x.pil.hse !== 'bad') return false;
      if (f.status !== 'all' && x.status !== f.status) return false;
      return true;
    });
    const statusCount = (k) => vis.filter(u => d.units[u.id].status === k).length;
    const pg = paginate(rows, f.page || 0, 25);
    const blocks = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []).filter(b => f.cluster === 'all' || b.indexOf(f.cluster) === 0);
    function exportCsv() {
      downloadCsv('sis-unit.csv', ['unit', 'cluster', 'blok', 'tipe_rumah', 'template', 'spk', 'kontraktor', 'tahap_aktif', 'progress_pct', 'temuan_terbuka', 'status', 'termin'],
        rows.map(u => { const x = d.units[u.id]; return [u.id, core.clusterById(u.clusterId).name, u.block, u.houseTypeId, x.tpl.id, u.spkId, core.contractorById(u.contractorId).name, x.cur ? x.cur.code + ' ' + x.cur.name : '', x.progress.toFixed(1), x.openN, core.STATUS[x.status].label, x.termin.label]; }));
      core.act.logExport('unit', rows.length);
      toast('Export ' + rows.length + ' unit ke CSV (bisa dibuka di Excel).', 'ok');
    }
    const anyFilter = f.q || ['cluster', 'block', 'spk', 'type', 'termin', 'pillar', 'status'].some(k => f[k] !== 'all');
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Operasional" title="Units" sub=${vis.length + ' unit tersinkron dari master unit dan SPK. Buka unit untuk melihat matrix tahapan × 4 pilar.'}>
        ${core.can('sis.export') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${exportCsv}><${Icon} n="download" /> Export CSV</button>` : null}
      <//>
      <section className="card">
        <div className="card-tools">
          <${Pills} label="Status unit" value=${f.status} onChange=${k => set({ status: k })} items=${[{ k: 'all', label: 'Semua', count: vis.length }].concat(core.STATUS_ORDER.map(k => ({ k, label: core.STATUS[k].label, count: statusCount(k) })))} />
          <div className="filter-bar">
            <${Field} label="Cari"><input className="inp" value=${f.q} placeholder="Kode unit, SPK, kontraktor" onInput=${e => set({ q: e.target.value })} /><//>
            <${Field} label="Cluster"><select className="inp" value=${f.cluster} onChange=${e => set({ cluster: e.target.value, block: 'all' })}>
              <option value="all">Semua</option>${db.clusters.filter(c => c.blocks.length).map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}
            </select><//>
            <${Field} label="Blok"><select className="inp" value=${f.block} onChange=${e => set({ block: e.target.value })}>
              <option value="all">Semua</option>${blocks.map(b => html`<option key=${b} value=${b}>${b}</option>`)}
            </select><//>
            <${Field} label="SPK"><select className="inp" value=${f.spk} onChange=${e => set({ spk: e.target.value })}>
              <option value="all">Semua</option>${db.spks.filter(s => vis.some(u => u.spkId === s.id)).map(s => html`<option key=${s.id} value=${s.id}>${s.id}</option>`)}
            </select><//>
            <${Field} label="Tipe rumah"><select className="inp" value=${f.type} onChange=${e => set({ type: e.target.value })}>
              <option value="all">Semua</option>${db.houseTypes.map(h => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}
            </select><//>
            <${Field} label="Termin"><select className="inp" value=${f.termin} onChange=${e => set({ termin: e.target.value })}>
              <option value="all">Semua</option><option value="ready">Siap diajukan</option><option value="blocked">Tertahan</option><option value="notyet">Belum capai batas</option><option value="done">Semua diproses</option>
            </select><//>
            ${anyFilter ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => setUnitFilter({})}>Reset filter</button>` : null}
          </div>
        </div>
        <div className="tbl-wrap"><table className="sis">
          <thead><tr><th>Unit</th><th>Lokasi</th><th>SPK · kontraktor</th><th>Tahap aktif</th><th>Progress</th><th>Pilar</th><th>Termin</th><th>Status</th></tr></thead>
          <tbody>
            ${pg.rows.map(u => { const x = d.units[u.id]; return html`<tr key=${u.id} className="is-click" onClick=${() => go('unit', u.id)}>
              <td><div className="stack"><button type="button" className="linkish mono" onClick=${e => { e.stopPropagation(); go('unit', u.id); }}>${u.id}</button><span className="muted">${u.houseTypeId === 'T2L' ? '2 lantai' : '1 lantai'} · ${x.tpl.id.replace('TPL-', '')}</span></div></td>
              <td><div className="stack"><span>${core.clusterById(u.clusterId).name}</span><span className="muted">Blok ${u.block}</span></div></td>
              <td><div className="stack"><span className="mono">${u.spkId}</span><span className="muted ellip">${core.contractorById(u.contractorId).name}</span></div></td>
              <td>${x.cur ? html`<div className="stack"><span className="mono">${x.cur.code}</span><span className="muted ellip">${x.cur.name}</span></div>` : '—'}</td>
              <td style=${{ minWidth: '120px' }}><${ProgressBar} pct=${x.progress} /></td>
              <td><${PillarDots} pil=${x.pil} /></td>
              <td><${TerminChip} t=${x.termin} sm /></td>
              <td><${StatusChip} id=${x.status} sm /></td>
            </tr>`; })}
          </tbody>
        </table></div>
        ${!pg.rows.length ? html`<${Empty} icon="search" title="Tidak ada unit yang cocok">Ubah atau reset filter.<//>` : null}
        <${Pager} pg=${pg} label="unit" onChange=${p => setUnitFilter(Object.assign({}, f, { page: p }))} />
      </section>
      <div className="legend"><span><${PillarDots} pil=${{ progress: 'ok', quality: 'wait', hse: 'bad', permit: 'none' }} /></span><span>P Progress · Q Quality · H HSE · D Permit/Dokumen. Hijau aman, kuning perlu perhatian, merah bermasalah, garis putus belum ada data.</span></div>
    </div>`;
  }

  /* ——————————————————— Unit detail ——————————————————— */
  function UnitDetail() {
    const { db, d, rid, ropts, go, user, openStage, openFinding, openModal, toast } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'matrix');
    const [mf, setMf] = useState('all');
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [rid, ropts && ropts.tab]);
    const x = d.units[rid];
    if (!x) return html`<${Empty} icon="search" title="Unit tidak ditemukan">Kode ${rid} tidak ada di master.<//>`;
    const u = x.u;
    if (!core.visibleUnit(u)) return html`<${Empty} icon="lock" title="Tidak ada akses">Unit ini di luar SPK Anda.<//>`;
    const spk = core.spkById(u.spkId);
    const ctr = core.contractorById(u.contractorId);
    const ht = db.houseTypes.find(h => h.id === u.houseTypeId);
    const findings = db.findings.filter(f => f.unitId === u.id && f.status !== 'Voided');
    const openF = findings.filter(f => f.status !== 'Closed');
    const insp = db.inspections.filter(i => i.unitId === u.id);
    const started = x.stages.filter(s => s.active && s.pct > 0.05);
    const minH = started.filter(s => s.h.score != null).reduce((a, s) => Math.min(a, s.h.score), 101);
    const canInspect = (core.can('sis.inspection.pq') || core.can('sis.inspection.hse')) && core.inScope(u.blockId);
    const stages = x.stages.filter(s => {
      if (mf === 'active') return s.active && (s.status === 'prog' || s.status === 'rect' || s.pending);
      if (mf === 'issue') return s.active && (s.q.open || s.h.status === 'below' || s.h.open || s.p.status === 'expired' || s.p.status === 'pending' || s.status === 'rect');
      return true;
    });
    const permIssue = started.reduce((a, s) => a + s.p.bad + s.p.wait, 0);
    return html`<div className="page-stack">
      <div className="unit-hero card">
        <div className="unit-hero__main">
          <button type="button" className="backlink" onClick=${() => go('units')}><${Icon} n="chevL" s=${14} /> Units</button>
          <div className="row" style=${{ gap: '10px' }}>
            <h1 className="unit-hero__code">${u.id}</h1>
            <${StatusChip} id=${x.status} />
            ${u.sold ? html`<${Chip} tone="active" icon=${false}>Terjual<//>` : html`<${Chip} tone="draft" icon=${false}>Belum terjual<//>`}
          </div>
          <div className="unit-hero__meta">
            <span><${Icon} n="building" s=${13} /> ${core.clusterById(u.clusterId).name} · Blok ${u.block} · No. ${u.no}</span>
            <span><${Icon} n="home" s=${13} /> ${ht ? ht.name : u.houseTypeId} · template v${x.tpl.version}</span>
            <span><${Icon} n="folder" s=${13} /> ${u.spkId} · ${ctr.name}</span>
            <span><${Icon} n="pin" s=${13} /> ${u.gps.lat.toFixed(5)}, ${u.gps.lng.toFixed(5)}</span>
          </div>
        </div>
        <div className="unit-hero__actions">
          ${canInspect ? html`<button type="button" className="as-btn as-btn--primary" onClick=${() => go('inspect', u.id, { stage: x.cur && x.cur.code })}><${Icon} n="camera" /> Inspeksi unit ini</button>` : null}
          <button type="button" className="as-btn as-btn--secondary" disabled=${true} title="Push otomatis ke Handovery ST1 masuk Phase 2"><${Icon} n="send" /> Kirim ke Handovery ST1 · Phase 2</button>
        </div>
      </div>
      <div className="sumgrid">
        <button type="button" className="sumcell" onClick=${() => setTab('matrix')}><span className="cap">Progress unit</span><${ProgressBar} pct=${x.progress} /><span className="muted">${x.cur ? 'Tahap aktif ' + x.cur.code + ' · ' + x.cur.name : ''}</span></button>
        <button type="button" className="sumcell" onClick=${() => setTab('findings')}><span className="cap">Quality</span>${openF.filter(f => f.kind === 'quality').length ? html`<${Chip} tone=${openF.some(f => f.kind === 'quality' && f.severity === 'Critical') ? 'bad' : 'wait'}>${openF.filter(f => f.kind === 'quality').length} temuan terbuka<//>` : html`<${Chip} tone=${started.length ? 'ok' : 'draft'}>${started.length ? 'Tanpa temuan terbuka' : 'Belum ada inspeksi'}<//>`}</button>
        <button type="button" className="sumcell" onClick=${() => setTab('matrix')}><span className="cap">HSE · skor terendah</span>${minH <= 100 ? html`<${Chip} tone=${minH < db.params.hseThreshold ? 'bad' : x.pil.hse === 'wait' ? 'wait' : 'ok'}>${minH} / ambang ${db.params.hseThreshold}<//>` : html`<${Chip} tone="draft">Belum ada inspeksi<//>`}</button>
        <button type="button" className="sumcell" onClick=${() => setTab('permit')}><span className="cap">Permit</span>${started.length ? (permIssue ? html`<${Chip} tone=${x.pil.permit === 'bad' ? 'bad' : 'wait'}>${permIssue} dokumen perlu tindakan<//>` : html`<${Chip} tone="ok">Semua valid<//>`) : html`<${Chip} tone="draft">Belum perlu<//>`}</button>
        <button type="button" className="sumcell" onClick=${() => setTab('termin')}><span className="cap">Termin</span><${TerminChip} t=${x.termin} /></button>
      </div>
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'matrix', label: 'Matrix tahapan', icon: 'grid' },
        { k: 'history', label: 'Riwayat inspeksi & foto', count: insp.length, icon: 'history' },
        { k: 'findings', label: 'Temuan', count: openF.length, icon: 'alert' },
        { k: 'permit', label: 'Permit', icon: 'file' },
        { k: 'termin', label: 'Termin & siap ST1', icon: 'flag' }
      ]} />
      ${tab === 'matrix' ? html`<section className="card">
        <div className="card-h">
          <div className="card-h__text"><h2>Unit inspection matrix</h2><p>Baris tahapan, kolom 4 pilar. Klik baris untuk membuka bukti di bawahnya. Semua angka dari inspeksi yang sudah di-approve.</p></div>
          <${Pills} value=${mf} onChange=${setMf} items=${[{ k: 'all', label: 'Semua tahapan' }, { k: 'active', label: 'Sedang berjalan' }, { k: 'issue', label: 'Bermasalah' }]} />
        </div>
        <div className="tbl-wrap"><table className="sis matrix">
          <thead><tr><th>Tahapan</th><th className="r">Bobot</th><th>Progress</th><th>Quality</th><th>HSE</th><th>Permit</th><th></th></tr></thead>
          <tbody>${stages.map(s => html`<tr key=${s.code} className=${'is-click' + (x.cur && x.cur.code === s.code ? ' is-cur' : '') + (!s.active ? ' is-off' : '')} onClick=${() => openStage(u.id, s.code)}>
            <td><div className="stack"><span><span className="mono">${s.code}</span> · ${s.name}</span>${x.cur && x.cur.code === s.code ? html`<span className="muted">Tahap aktif</span>` : null}</div></td>
            <td className="r mono">${s.active ? s.bobot.toFixed(1) + '%' : '—'}</td>
            <td><${ProgCell} st=${s} /></td><td><${QCell} st=${s} /></td><td><${HCell} st=${s} /></td><td><${PCell} st=${s} /></td>
            <td><${Icon} n="chevR" s=${14} className="muted" /></td>
          </tr>`)}</tbody>
        </table></div>
        ${!stages.length ? html`<${Empty} icon="checkCircle" title="Tidak ada tahapan di filter ini" />` : null}
      </section>` : null}
      ${tab === 'history' ? html`<${InspectionHistory} unit=${u} list=${insp} />` : null}
      ${tab === 'findings' ? html`<${Card} flush title="Temuan unit" sub=${findings.length + ' temuan · ' + openF.length + ' terbuka'}>
        ${findings.length ? html`<div className="tbl-wrap"><table className="sis">
          <thead><tr><th>ID</th><th>Tahap</th><th>Judul</th><th>Severity</th><th>Status</th><th>Due</th></tr></thead>
          <tbody>${findings.map(f => html`<tr key=${f.id} className="is-click" onClick=${() => openFinding(f.id)}>
            <td className="mono">${f.id}</td><td className="mono">${f.stage}</td><td><div className="stack"><span>${f.title}</span><span className="muted">${f.kind === 'hse' ? 'HSE' : 'Quality'}</span></div></td>
            <td><${SevChip} sev=${f.severity} sm /></td><td><${FindingStatus} f=${f} sm /></td><td className=${f.dueDate && f.dueDate < db.today && f.status === 'Assigned' ? 't-bad mono' : 'mono'}>${f.dueDate ? U.fmtDateShort(f.dueDate) : '—'}</td>
          </tr>`)}</tbody></table></div>` : html`<${Empty} icon="checkCircle" title="Belum ada temuan untuk unit ini" />`}
      <//>` : null}
      ${tab === 'permit' ? html`<${UnitPermits} x=${x} />` : null}
      ${tab === 'termin' ? html`<${TerminSt1} x=${x} spk=${spk} />` : null}
    </div>`;
  }

  function insSummary(i) {
    const parts = [];
    if ((i.progress || []).length) parts.push(i.progress.length + ' item progress');
    const qd = (i.quality || []).filter(q => q.res === 'defect').length;
    if ((i.quality || []).length) parts.push(i.quality.length + ' cek quality' + (qd ? ' (' + qd + ' defect)' : ''));
    const hf = (i.hseItems || []).filter(q => q.res === 'finding').length;
    if ((i.hseItems || []).length) parts.push(i.hseItems.length + ' kontrol HSE' + (hf ? ' (' + hf + ' temuan)' : ''));
    return parts.join(' · ') || i.note || 'Inspeksi rutin';
  }
  const INS_TONE = { Submitted: 'wait', Approved: 'ok', Rejected: 'bad', Undone: 'draft', Voided: 'draft' };
  const INS_LABEL = { Submitted: 'Menunggu review', Approved: 'Approved', Rejected: 'Ditolak', Undone: 'Dibatalkan', Voided: 'Voided (koreksi unit)' };
  function InspectionHistory({ unit, list }) {
    const { openModal } = useApp();
    const rows = list.slice().sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
    if (!rows.length) return html`<${Card}><${Empty} icon="history" title="Belum ada inspeksi">Mulai dari tombol Inspeksi unit ini.<//><//>`;
    return html`<div className="stack" style=${{ gap: '10px' }}>${rows.map(i => html`<article key=${i.id} className="card hist">
      <div className="hist__h">
        <div className="stack" style=${{ gap: '3px', flex: 1, minWidth: 0 }}>
          <div className="row" style=${{ gap: '8px' }}><b className="mono">${i.id}</b><${Chip} tone=${INS_TONE[i.status]} sm icon=${false}>${INS_LABEL[i.status]}<//><${Chip} tone="draft" sm icon=${false}>${i.pillar === 'hse' ? 'HSE' : 'Progress & quality'}<//><span className="muted">Tahap ${i.stage} · ${core.stageByCode(i.stage).name}</span></div>
          <span className="muted">${insSummary(i)}</span>
          <span className="muted">Oleh ${i.inspectorName} · ${U.fmtDT(i.submittedAt)}${i.reviewerName ? ' · direview ' + i.reviewerName + ' ' + U.fmtDT(i.decidedAt) : ''}</span>
          ${i.comment ? html`<span className=${i.status === 'Rejected' ? 't-bad' : 'muted'}>“${i.comment}”</span>` : null}
          ${i.voidReason ? html`<span className="muted">Alasan: ${i.voidReason}</span>` : null}
          ${i.correctionOfId ? html`<span className="muted">Hasil koreksi dari ${i.correctionOfId}</span>` : null}
        </div>
        <div className="stack" style=${{ alignItems: 'flex-end', gap: '6px' }}>
          <${GpsBadge} gps=${i.gps} sm />
          ${i.status === 'Approved' && i.pillar === 'pq' && i.applied && core.can('sis.inspection.correct') && core.inScope(unit.blockId) ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('correctUnit', { insId: i.id })}><${Icon} n="swap" /> Pindahkan ke unit lain</button>` : null}
        </div>
      </div>
      <${PhotoStrip} urls=${i.photos} title=${i.id + ' · ' + unit.id} size="sm" />
    </article>`)}</div>`;
  }

  function UnitPermits({ x }) {
    const { db, openModal } = useApp();
    const started = x.stages.filter(s => s.active && s.pct > 0.05);
    const inh = db.permits.filter(p => p.scope === 'cluster' && p.clusterId === x.u.clusterId && p.status !== 'Superseded');
    return html`<div className="stack" style=${{ gap: '14px' }}>
      <${Card} flush title="Perizinan warisan (cluster & blok)" sub="Berlaku untuk semua tahapan. SLF Parsial blok menjadi syarat siap ST1.">
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Dokumen</th><th>Nomor</th><th>Status</th><th>Expiry</th></tr></thead><tbody>
          ${inh.map(p => html`<tr key=${p.id}><td>${core.permitName(p.key)}</td><td className="mono">${p.no}</td><td><${EffChip} eff=${core.docEff(p, false)} sm /></td><td className="mono">${p.noExpiry ? 'Tidak kedaluwarsa' : U.fmtDate(p.expiresAt)}</td></tr>`)}
          <tr><td>SLF Parsial · Blok ${x.u.blockId}</td><td className="mono">${x.st1.slf ? x.st1.slf.no : '—'}</td><td><${EffChip} eff=${x.st1.slfEff} sm /></td><td className="mono">${x.st1.slf ? (x.st1.slf.noExpiry ? 'Tidak kedaluwarsa' : U.fmtDate(x.st1.slf.expiresAt)) : '—'}</td></tr>
        </tbody></table></div>
      <//>
      <${Card} flush title="Permit per tahapan (PTW)" sub="Status dihitung dari dokumen blok untuk tahapan yang sudah dimulai. PTW tahapan yang sudah selesai berstatus Closed.">
        ${started.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Tahap</th><th>Dokumen</th><th>Nomor · versi</th><th>Status</th><th>Expiry</th><th></th></tr></thead><tbody>
          ${started.map(s => s.p.items.map((it, k) => html`<tr key=${s.code + it.key}>
            <td>${k === 0 ? html`<span><span className="mono">${s.code}</span> ${s.name}</span>` : null}</td>
            <td>${it.name}</td>
            <td className="mono">${it.doc ? it.doc.no + ' · v' + it.doc.version : '—'}</td>
            <td><${EffChip} eff=${it.eff} sm /></td>
            <td className="mono">${it.doc && it.doc.expiresAt ? U.fmtDate(it.doc.expiresAt) : it.doc && it.doc.noExpiry ? 'Tidak kedaluwarsa' : '—'}</td>
            <td><${PermitRowActions} doc=${it.doc} blockId=${x.u.blockId} stage=${s.code} k=${it.key} eff=${it.eff} /></td>
          </tr>`))}
        </tbody></table></div>` : html`<${Empty} icon="file" title="Belum ada tahapan yang dimulai">Permit tahapan dibutuhkan setelah pekerjaan dimulai.<//>`}
      <//>
    </div>`;
  }
  function PermitRowActions({ doc, blockId, stage, k, eff }) {
    const { openModal, user } = useApp();
    const canUp = core.can('sis.permit.upload');
    const canVer = core.can('sis.permit.verify');
    return html`<div className="row" style=${{ gap: '6px', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
      ${doc && doc.status === 'Pending' && canVer ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${e => { e.stopPropagation(); openModal('permitVerify', { id: doc.id }); }}>Verifikasi</button>` : null}
      ${canUp && eff !== 'closed' && (!doc || doc.status !== 'Pending') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${e => { e.stopPropagation(); openModal('permitUpload', { blockId, stage, key: k }); }}><${Icon} n="upload" /> ${doc ? 'Unggah pengganti' : 'Unggah'}</button>` : null}
    </div>`;
  }

  function TerminSt1({ x, spk }) {
    const { db } = useApp();
    const T = spk ? spk.termins : [];
    return html`<div className="grid2">
      <${Card} title="Sinyal termin" sub="SIS hanya memberi sinyal. Sertifikat pembayaran tetap diterbitkan QS di luar SIS. Contoh aturan termin, menunggu konfirmasi Asthara.">
        <ol className="ladder">${T.map((t, i) => {
          const claimed = i < x.u.terminClaimed;
          const isNext = i === x.u.terminClaimed;
          const tone = claimed ? 'done' : isNext ? x.termin.state : 'later';
          return html`<li key=${t.no} className=${'ladder__i ladder-' + tone}>
            <span className="ladder__n">${claimed ? html`<${Icon} n="check" s=${12} w=${2.5} />` : t.no}</span>
            <div className="stack" style=${{ gap: '2px' }}><b>Termin ${t.no} · progress ≥ ${t.pct}%</b>
              <span className="muted">${claimed ? 'Sertifikat QS sudah dicatat' : isNext ? x.termin.label : 'Belum dievaluasi'}</span></div>
          </li>`;
        })}</ol>
        ${x.termin.blockers && x.termin.blockers.length && x.termin.state !== 'done' ? html`<div className="stack" style=${{ gap: '6px', marginTop: '12px' }}>
          <span className="cap">${x.termin.state === 'notyet' ? 'Yang perlu dicapai / akan menahan' : 'Penghambat'}</span>
          <ul className="blockers">${x.termin.blockers.map((b, i) => html`<li key=${i}><${Icon} n=${i === 0 && x.termin.state === 'notyet' ? 'clock' : 'alert'} s=${13} /> ${b}</li>`)}</ul>
        </div>` : null}
        ${x.termin.state === 'ready' ? html`<${Note} tone="ok" icon="coins">Progress, skor HSE (≥ ${db.params.hseThreshold}), dan permit tahapan berjalan terpenuhi. QS bisa memproses termin ${x.termin.next.no}.<//>` : null}
        ${x.termin.qNote ? html`<${Note} tone="gold">${x.termin.qNote} temuan quality terbuka tidak menahan termin menurut aturan saat ini, tetapi menahan siap ST1.<//>` : null}
      <//>
      <${Card} title="Kriteria siap ST1" sub="Unit yang memenuhi semua kriteria otomatis berstatus Siap ST1. BAST tetap di Handovery.">
        <ul className="checks">${x.st1.checks.map((c, i) => html`<li key=${i} className=${c.ok ? 'is-ok' : 'is-bad'}><${Icon} n=${c.ok ? 'checkCircle' : 'xCircle'} s=${18} /><span className="checks__l">${c.label}</span><span className="muted">${c.detail}</span></li>`)}</ul>
        ${x.st1.ready ? html`<${Note} tone="ok" icon="flag">Unit siap masuk ST1 Handovery dengan riwayat konstruksi lengkap. Pengiriman otomatis ke Handovery masuk Phase 2.<//>` : null}
      <//>
    </div>`;
  }

  /* ——— Panel tahapan (drawer) ——— */
  function StagePanel({ unitId, code, onClose }) {
    const { db, d, go, openFinding, openModal, openStage } = useApp();
    const [tab, setTab] = useState('wbs');
    const x = d.units[unitId];
    if (!x) return null;
    const u = x.u;
    const s = core.stageByCode(code);
    const st = x.stages.find(y => y.code === code);
    const pend = db.inspections.filter(i => i.unitId === u.id && i.stage === code && i.status === 'Submitted');
    const pendTo = {};
    pend.forEach(i => (i.progress || []).forEach(p => { pendTo[p.i] = Math.max(pendTo[p.i] || 0, p.to); }));
    const findings = db.findings.filter(f => f.unitId === u.id && f.stage === code && f.status !== 'Voided');
    const photos = db.inspections.filter(i => i.unitId === u.id && i.stage === code && i.status === 'Approved').reduce((a, i) => a.concat(i.photos || []), []);
    const idx = cat().stages.findIndex(y => y.code === code);
    const prev = cat().stages[idx - 1], next = cat().stages[idx + 1];
    const qa = (u.qa[code] || '').split('');
    const hs = (u.hse[code] || '').split('');
    const canInspect = (core.can('sis.inspection.pq') || core.can('sis.inspection.hse')) && core.inScope(u.blockId) && st.active;
    return html`<${Drawer} width=${880} onClose=${onClose} eyebrow=${'Tahap ' + code + ' · ' + u.id + ' · bobot ' + (st.active ? st.bobot.toFixed(1) + '%' : 'tidak aktif')} title=${s.name}
      head=${html`<${Fragment}>
        <div className="sumgrid sumgrid--sm">
          <div className="sumcell"><span className="cap">Progress</span><${ProgCell} st=${st} /></div>
          <div className="sumcell"><span className="cap">Quality</span><${QCell} st=${st} /></div>
          <div className="sumcell"><span className="cap">HSE</span><${HCell} st=${st} /></div>
          <div className="sumcell"><span className="cap">Permit</span><${PCell} st=${st} /></div>
        </div>
        <${Tabs} value=${tab} onChange=${setTab} items=${[
          { k: 'wbs', label: 'Progress & WBS', count: s.wbs.length }, { k: 'qa', label: 'Quality', count: s.qa.length },
          { k: 'hse', label: 'HSE', count: s.hse.length }, { k: 'prm', label: 'Permit', count: s.ptw.length }, { k: 'photo', label: 'Foto', count: photos.length }
        ]} />
      <//>`}
      foot=${html`<${Fragment}>
        <div className="row" style=${{ gap: '6px' }}>
          <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${!prev} onClick=${() => prev && openStage(u.id, prev.code)}><${Icon} n="chevL" /> ${prev ? prev.code : ''}</button>
          <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${!next} onClick=${() => next && openStage(u.id, next.code)}>${next ? next.code : ''} <${Icon} n="chevR" /></button>
        </div>
        ${canInspect ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => { onClose(); go('inspect', u.id, { stage: code }); }}><${Icon} n="camera" /> Inspeksi tahap ini</button>` : html`<span className="muted">${!st.active ? 'Tahap tidak aktif di template ' + x.tpl.id : 'Mode lihat saja untuk persona Anda.'}</span>`}
      <//>`}>
      ${tab === 'wbs' ? html`<${Fragment}>
        ${pend.length ? html`<${Note} tone="gold" icon="clock">${pend.length} inspeksi menunggu review. Nilai usulan belum masuk progress resmi sampai QC Supervisor approve.<//>` : null}
        <div className="card"><div className="tbl-wrap"><table className="sis">
          <thead><tr><th>WBS</th><th>Uraian pekerjaan</th><th className="r">Vol kontrak</th><th className="r">Porsi</th><th>Progress (approved)</th><th>Usulan</th></tr></thead>
          <tbody>${s.wbs.map((w, i) => html`<tr key=${i}>
            <td className="mono">${code}.${U.pad(i + 1)}</td><td>${w.name}</td><td className="r mono">${w.vol} ${w.unit}</td><td className="r mono">${Math.round(w.share * 100)}%</td>
            <td style=${{ minWidth: '130px' }}><${ProgressBar} pct=${u.wbs[code][i]} /></td>
            <td>${pendTo[i] != null ? html`<${Chip} tone="wait" sm icon="clock">→ ${pendTo[i]}%<//>` : html`<span className="muted">—</span>`}</td>
          </tr>`)}
          <tr className="tot"><td></td><td><b>Total tahap (porsi berbobot)</b></td><td></td><td></td><td><${ProgressBar} pct=${st.pct} /></td><td></td></tr></tbody>
        </table></div></div>
        <p className="muted">Kontribusi ke progress unit: ${st.active ? (st.bobot * st.pct / 100).toFixed(2) + ' dari ' + st.bobot.toFixed(1) + ' poin bobot' : 'tahap tidak aktif'}. Rumus: Σ(progress tahapan × bobot) / Σ bobot.</p>
      <//>` : null}
      ${tab === 'qa' ? html`<div className="card"><div className="tbl-wrap"><table className="sis">
        <thead><tr><th>Zona</th><th>Item checklist</th><th>Kriteria</th><th>Hasil</th></tr></thead>
        <tbody>${s.qa.map((q, i) => { const f = findings.find(ff => ff.kind === 'quality' && ff.ref && ff.ref.idx === i && ff.status !== 'Closed'); return html`<tr key=${i}>
          <td><span className="as-tag">${q.zone}</span></td><td>${q.name}</td><td className="muted">${q.crit}</td>
          <td>${qa[i] === 'P' ? html`<${Chip} tone="ok" sm>Pass<//>` : qa[i] === 'X' ? html`<button type="button" className="linkish" onClick=${() => f && openFinding(f.id)}>${f ? html`<${SevChip} sev=${f.severity} sm /> ${f.id}` : 'Defect'}</button>` : html`<span className="muted">Belum dicek</span>`}</td>
        </tr>`; })}</tbody></table></div></div>` : null}
      ${tab === 'hse' ? html`<${Fragment}>
        <${Note} tone="gold">Skor HSE tahap: <b>${st.h.score == null ? 'belum ada inspeksi' : st.h.score}</b> · ambang ${db.params.hseThreshold}. Rumus ${db.params.hseFormula === 'B' ? 'B: 100 − Σ penalti temuan terbuka' : 'A: kontrol Aman ÷ kontrol diperiksa × 100'} (bisa diubah Admin, ambang menunggu tim HSE).<//>
        <div className="card"><div className="tbl-wrap"><table className="sis">
          <thead><tr><th>Kontrol</th><th>Persyaratan</th><th>Dasar</th><th>Hasil</th></tr></thead>
          <tbody>${s.hse.map((c, i) => { const H = cat().hse[c] || [c, '', '']; const f = findings.find(ff => ff.kind === 'hse' && ff.ref && ff.ref.idx === i && ff.status !== 'Closed'); return html`<tr key=${c}>
            <td><b>${H[0]}</b></td><td className="muted">${H[1]}</td><td className="muted">${H[2]}</td>
            <td>${hs[i] === 'S' ? html`<${Chip} tone="ok" sm>Aman<//>` : hs[i] === 'F' ? html`<button type="button" className="linkish" onClick=${() => f && openFinding(f.id)}><${Chip} tone="bad" sm>Temuan<//> ${f ? f.id : ''}</button>` : html`<span className="muted">Belum diinspeksi</span>`}</td>
          </tr>`; })}</tbody></table></div></div>
      <//>` : null}
      ${tab === 'prm' ? html`<div className="card"><div className="tbl-wrap"><table className="sis">
        <thead><tr><th>Dokumen</th><th>Dasar · verifikasi</th><th>Status</th><th>Expiry</th><th></th></tr></thead>
        <tbody>${s.ptw.map(k => { const it = st.p.items.find(y => y.key === k); const meta = core.permitMeta(k); const doc = it ? it.doc : core.currentDoc(db.permits.filter(p => p.blockId === u.blockId && p.stage === code && p.key === k)); return html`<tr key=${k}>
          <td><div className="stack"><b>${core.permitName(k)}</b><span className="mono muted">${doc ? doc.no + ' · v' + doc.version : 'Belum diunggah'}</span></div></td>
          <td className="muted">${meta.basis} · ${meta.method}${meta.validity ? ' · berlaku ' + meta.validity + ' hari' : ''}</td>
          <td>${it ? html`<${EffChip} eff=${it.eff} sm />` : html`<${Chip} tone="draft" sm>Belum perlu<//>`}</td>
          <td className="mono">${doc && doc.expiresAt ? U.fmtDate(doc.expiresAt) : doc && doc.noExpiry ? 'Tidak kedaluwarsa' : '—'}</td>
          <td><${PermitRowActions} doc=${doc} blockId=${u.blockId} stage=${code} k=${k} eff=${it ? it.eff : 'none'} /></td>
        </tr>`; })}</tbody></table></div></div>` : null}
      ${tab === 'photo' ? html`<${Card} title="Foto bukti tahap ini" sub="Dari inspeksi yang sudah di-approve. Klik untuk melihat lokasi GPS."><${PhotoStrip} urls=${photos} title=${u.id + ' · tahap ' + code} /><//>` : null}
    <//>`;
  }

  /* ——————————————————— Review queue ——————————————————— */
  function ReviewPage() {
    const { db, d, user, go, rid, ropts, toast, openFinding, openModal } = useApp();
    const [tab, setTab] = useState((ropts && ropts.tab) || 'pending');
    const [sel, setSel] = useState(rid || null);
    const [checked, setChecked] = useState({});
    const [comment, setComment] = useState('');
    const [scope, setScope] = useState('mine');
    const rejRef = useRef(null);
    useEffect(() => { if (rid) { setSel(rid); setTab('pending'); } }, [rid]);
    useEffect(() => { if (ropts && ropts.tab) setTab(ropts.tab); }, [ropts && ropts.tab]);
    const canRev = core.can('sis.inspection.review');
    const all = db.inspections.filter(i => i.status === 'Submitted' && core.visibleUnit(core.unitById(i.unitId)));
    const mine = all.filter(i => !core.canReview(i));
    const list = (canRev && scope === 'mine' ? mine : all).slice().sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    const rect = db.findings.filter(f => f.status === 'Rectified' && (core.findingRole(f) || !canRev) && core.visibleUnit(core.unitById(f.unitId)));
    const decided = db.inspections.filter(i => (i.status === 'Approved' || i.status === 'Rejected') && i.pillar === 'pq' && i.reviewerName && i.decidedAt && core.inScope(core.unitById(i.unitId).blockId)).sort((a, b) => b.decidedAt.localeCompare(a.decidedAt)).slice(0, 80);
    const cur = list.find(i => i.id === sel) || list[0] || null;
    useEffect(() => { setComment(''); }, [cur && cur.id]);
    useEffect(() => {
      function onKey(e) {
        if (tab !== 'pending' || !cur) return;
        const tag = (e.target.tagName || '').toLowerCase();
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey) return;
        const ix = list.findIndex(i => i.id === cur.id);
        if (e.key === 'j' && list[ix + 1]) { setSel(list[ix + 1].id); e.preventDefault(); }
        if (e.key === 'k' && list[ix - 1]) { setSel(list[ix - 1].id); e.preventDefault(); }
        if (e.key === 'a') { e.preventDefault(); doApprove(); }
        if (e.key === 'r') { e.preventDefault(); rejRef.current && rejRef.current.focus(); }
      }
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    });
    function after() {
      const ix = list.findIndex(i => i.id === cur.id);
      const nx = list[ix + 1] || list[ix - 1];
      setSel(nx ? nx.id : null);
    }
    function doApprove() {
      if (!cur) return;
      const r = core.act.approveInspection(cur.id, comment);
      toast(r);
      if (r.ok) after();
    }
    function doReject() {
      if (!cur) return;
      const r = core.act.rejectInspection(cur.id, comment);
      toast(r);
      if (r.ok) after();
      else if (rejRef.current) rejRef.current.focus();
    }
    const bulkIds = Object.keys(checked).filter(k => checked[k] && list.some(i => i.id === k));
    const why = cur ? core.canReview(cur) : null;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · langkah 03" title="Review queue" sub="Inspeksi dari lapangan masuk ke sini dan baru menjadi angka resmi setelah di-approve. Antrean diurutkan dari yang paling lama menunggu.">
        ${canRev ? html`<span className="kbd-hint">Pintasan: <kbd>J</kbd>/<kbd>K</kbd> pindah · <kbd>A</kbd> approve · <kbd>R</kbd> tolak</span>` : null}
      <//>
      ${!canRev ? html`<${Note} icon="lock">Anda melihat sebagai ${core.PERSONA_LABEL[user.persona]}. Hanya QC Supervisor blok terkait yang bisa approve atau menolak.<//>` : null}
      <${Tabs} value=${tab} onChange=${setTab} items=${[
        { k: 'pending', label: 'Inspeksi menunggu review', count: canRev ? mine.length : all.length },
        { k: 'reinspect', label: 'Re-inspeksi menunggu keputusan', count: rect.length },
        { k: 'decided', label: 'Sudah diputuskan', count: decided.length }
      ]} />
      ${tab === 'pending' ? html`<div className="split">
        <section className="card split__list">
          <div className="card-tools">
            ${canRev ? html`<${Pills} value=${scope} onChange=${setScope} items=${[{ k: 'mine', label: 'Blok saya', count: mine.length }, { k: 'all', label: 'Semua blok', count: all.length }]} />` : null}
            ${canRev && bulkIds.length ? html`<div className="row"><span className="muted">${bulkIds.length} dipilih</span>
              <button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => { toast(core.act.bulkApprove(bulkIds)); setChecked({}); }}><${Icon} n="check" /> Approve terpilih</button>
              <button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => setChecked({})}>Batal</button></div>` : null}
          </div>
          ${list.length ? html`<ul className="qlist">${list.map(i => {
            const u = core.unitById(i.unitId);
            const late = U.ageHours(i.submittedAt) > db.params.reviewSlaHours;
            const defects = (i.quality || []).filter(q => q.res === 'defect').length;
            const canBulk = canRev && !defects && !core.canReview(i);
            return html`<li key=${i.id} className=${'qlist__i' + (cur && cur.id === i.id ? ' is-sel' : '')}>
              ${canRev ? html`<input type="checkbox" className="chk" disabled=${!canBulk} title=${canBulk ? 'Pilih untuk approve massal' : 'Approve massal hanya untuk inspeksi tanpa temuan'} checked=${!!checked[i.id]} onChange=${e => setChecked(Object.assign({}, checked, { [i.id]: e.target.checked }))} />` : null}
              <button type="button" className="qlist__b" onClick=${() => setSel(i.id)}>
                <span className="row" style=${{ gap: '6px' }}><b className="mono">${i.unitId}</b><span className="muted">Tahap ${i.stage}</span>${late ? html`<${Chip} tone="bad" sm icon="clock">Lewat SLA<//>` : null}</span>
                <span className="qlist__t">${core.stageByCode(i.stage).name} · ${insSummary(i)}</span>
                <span className="row" style=${{ gap: '6px' }}><span className="muted">${i.inspectorName} · ${U.fmtAge(i.submittedAt)}</span>${!i.gps.ok ? html`<${Chip} tone="wait" sm icon="pin">GPS<//>` : null}${defects ? html`<${Chip} tone="bad" sm>${defects} defect<//>` : null}</span>
              </button>
            </li>`;
          })}</ul>` : html`<${Empty} icon="checkCircle" title="Antrean kosong">${canRev ? 'Tidak ada inspeksi menunggu review di blok Anda.' : 'Tidak ada inspeksi menunggu review.'}<//>`}
        </section>
        <section className="card split__detail">
          ${cur ? html`<${ReviewDetail} ins=${cur} why=${why} comment=${comment} setComment=${setComment} onApprove=${doApprove} onReject=${doReject} rejRef=${rejRef} />` : html`<${Empty} icon="clipboard" title="Pilih inspeksi">Detail, foto, dan perubahan progress tampil di sini.<//>`}
        </section>
      </div>` : null}
      ${tab === 'reinspect' ? html`<${Card} flush title="Re-inspeksi menunggu keputusan" sub="Perbaikan sudah dicatat atas nama kontraktor. Periksa di lapangan, unggah foto, lalu Pass atau Fail.">
        ${rect.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Temuan</th><th>Unit</th><th>Judul</th><th>Severity</th><th>Diperbaiki</th><th></th></tr></thead><tbody>
          ${rect.map(f => { const ev = f.events.filter(e => e.to === 'Rectified').slice(-1)[0]; return html`<tr key=${f.id} className="is-click" onClick=${() => openFinding(f.id)}>
            <td className="mono">${f.id}</td><td className="mono">${f.unitId}</td><td>${f.title}</td><td><${SevChip} sev=${f.severity} sm /></td><td className="muted">${ev ? U.fmtAge(ev.at) : '—'}</td>
            <td><button type="button" className="as-btn as-btn--primary as-btn--sm">Re-inspeksi</button></td>
          </tr>`; })}
        </tbody></table></div>` : html`<${Empty} icon="checkCircle" title="Tidak ada re-inspeksi menunggu" />`}
      <//>` : null}
      ${tab === 'decided' ? html`<${Card} flush title="Keputusan terbaru" sub="Inspeksi progress & quality yang sudah diputuskan di blok Anda. Inspeksi yang salah unit bisa dipindahkan dengan alasan.">
        ${decided.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Keputusan</th><th>Inspeksi</th><th>Unit · tahap</th><th>Oleh</th><th>Waktu</th><th>Catatan</th><th></th></tr></thead><tbody>
          ${decided.map(i => html`<tr key=${i.id}>
            <td><${Chip} tone=${i.status === 'Approved' ? 'ok' : 'bad'} sm>${i.status === 'Approved' ? 'Approved' : 'Ditolak'}<//></td>
            <td className="mono">${i.id}</td><td><button type="button" className="linkish mono" onClick=${() => go('unit', i.unitId, { tab: 'history' })}>${i.unitId}</button> · ${i.stage}</td>
            <td>${i.reviewerName}</td><td className="muted">${U.fmtDT(i.decidedAt)}</td><td className="muted ellip">${i.comment || '—'}</td>
            <td>${i.status === 'Approved' && i.applied && core.can('sis.inspection.correct') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => openModal('correctUnit', { insId: i.id })}><${Icon} n="swap" /> Koreksi unit</button>` : null}</td>
          </tr>`)}
        </tbody></table></div>` : html`<${Empty} icon="history" title="Belum ada keputusan" />`}
      <//>` : null}
    </div>`;
  }
  function ReviewDetail({ ins, why, comment, setComment, onApprove, onReject, rejRef }) {
    const { d, go, db } = useApp();
    const x = d.units[ins.unitId];
    const s = core.stageByCode(ins.stage);
    const st = x.stages.find(y => y.code === ins.stage);
    const totW = x.stages.filter(y => y.active).reduce((a, y) => a + y.bobot, 0);
    let dStage = 0;
    (ins.progress || []).forEach(p => { dStage += s.wbs[p.i].share * (Math.max(p.to, x.u.wbs[ins.stage][p.i]) - x.u.wbs[ins.stage][p.i]); });
    const sumShare = s.wbs.reduce((a, w) => a + w.share, 0);
    const dUnit = st.active ? (dStage / sumShare) * st.bobot / totW : 0;
    return html`<div className="rv">
      <div className="rv__h">
        <div className="stack" style=${{ gap: '4px', minWidth: 0 }}>
          <span className="eyebrow" style=${{ margin: 0 }}>${ins.id} · ${U.fmtDT(ins.submittedAt)} · ${ins.inspectorName}</span>
          <h2>${ins.unitId} · ${s.code} ${s.name}</h2>
          <div className="row" style=${{ gap: '6px' }}><${GpsBadge} gps=${ins.gps} sm /><button type="button" className="linkish" onClick=${() => go('unit', ins.unitId)}>Buka unit <${Icon} n="arrowR" s=${12} /></button></div>
        </div>
      </div>
      ${!ins.gps.ok ? html`<${Note} tone="bad" icon="pin">${ins.gps.missing ? 'Foto tidak punya GPS EXIF.' : 'Foto diambil ' + ins.gps.distM + ' m dari patok unit (batas ' + db.params.gpsRadiusM + ' m).'} Pastikan inspeksi ini benar untuk unit ${ins.unitId}.<//>` : null}
      <div className="stack" style=${{ gap: '6px' }}><span className="cap">Foto bukti (${ins.photos.length})</span><${PhotoStrip} urls=${ins.photos} title=${ins.id + ' · ' + ins.unitId} /></div>
      ${(ins.progress || []).length ? html`<div className="stack" style=${{ gap: '6px' }}>
        <span className="cap">Perubahan progress</span>
        <div className="tbl-wrap card"><table className="sis"><thead><tr><th>Item WBS</th><th className="r">Approved</th><th className="r">Usulan</th></tr></thead><tbody>
          ${ins.progress.map(p => html`<tr key=${p.i}><td><span className="mono">${ins.stage}.${U.pad(p.i + 1)}</span> ${s.wbs[p.i].name}</td><td className="r mono">${x.u.wbs[ins.stage][p.i]}%</td><td className="r mono t-gold"><b>${p.to}%</b></td></tr>`)}
        </tbody></table></div>
        <span className="muted">Bila disetujui: progress unit naik ± ${dUnit.toFixed(2)} poin (dari ${U.fmtPct(x.progress)}).</span>
      </div>` : null}
      ${(ins.quality || []).length ? html`<div className="stack" style=${{ gap: '6px' }}>
        <span className="cap">Hasil checklist quality</span>
        <ul className="qres">${ins.quality.map((q, k) => html`<li key=${k}>${q.res === 'pass' ? html`<${Chip} tone="ok" sm>Pass<//>` : html`<${SevChip} sev=${q.sev} sm />`}<span>${s.qa[q.i].name}</span>${q.note ? html`<span className="muted">· ${q.note}</span>` : null}</li>`)}</ul>
        ${(ins.quality || []).some(q => q.res === 'defect') ? html`<span className="muted">Defect menjadi temuan berstatus Open setelah approve, lalu Anda tugaskan ke kontraktor.</span>` : null}
      </div>` : null}
      ${ins.note ? html`<div className="stack" style=${{ gap: '4px' }}><span className="cap">Catatan inspector</span><span>${ins.note}</span></div>` : null}
      <div className="rv__act">
        ${why ? html`<${Note} icon="lock">${why}<//>` : null}
        <${Field} label="Komentar" hint="Wajib saat menolak."><textarea ref=${rejRef} className="as-textarea" value=${comment} disabled=${!!why} placeholder="Contoh: foto item 2 kurang jelas, ambil ulang dari sisi carport" onInput=${e => setComment(e.target.value)}></textarea><//>
        <div className="row">
          <button type="button" className="as-btn as-btn--primary" disabled=${!!why} onClick=${onApprove}><${Icon} n="check" /> Approve</button>
          <button type="button" className="as-btn as-btn--secondary" disabled=${!!why} onClick=${onReject}><${Icon} n="x" /> Tolak & kembalikan</button>
        </div>
      </div>
    </div>`;
  }

  /* ——————————————————— Temuan ——————————————————— */
  function FindingsPage() {
    const { db, user, openFinding, ropts, toast } = useApp();
    const init = ropts || {};
    const [status, setStatus] = useState(init.status || 'active');
    const [kind, setKind] = useState(init.kind || 'all');
    const [sev, setSev] = useState(init.sev || 'all');
    const [cl, setCl] = useState('all');
    const [q, setQ] = useState('');
    const [overdue, setOverdue] = useState(false);
    const [page, setPage] = useState(0);
    useEffect(() => { if (ropts) { if (ropts.status) setStatus(ropts.status); if (ropts.kind) setKind(ropts.kind); if (ropts.sev) setSev(ropts.sev); } }, [ropts]);
    const base = db.findings.filter(f => f.status !== 'Voided' && core.visibleUnit(core.unitById(f.unitId)));
    const rows = base.filter(f => {
      if (status === 'active' && f.status === 'Closed') return false;
      if (status !== 'all' && status !== 'active' && f.status !== status) return false;
      if (kind !== 'all' && f.kind !== kind) return false;
      if (sev !== 'all' && f.severity !== sev) return false;
      if (cl !== 'all' && f.unitId.indexOf(cl) !== 0) return false;
      if (overdue && !(f.status === 'Assigned' && f.dueDate && f.dueDate < db.today)) return false;
      if (q && (f.id + ' ' + f.unitId + ' ' + f.title).toLowerCase().indexOf(q.toLowerCase()) < 0) return false;
      return true;
    }).sort((a, b) => {
      const o = { Open: 0, Assigned: 1, Rectified: 2, Closed: 3 };
      return (o[a.status] - o[b.status]) || ((a.dueDate || '9') < (b.dueDate || '9') ? -1 : 1);
    });
    const pg = paginate(rows, page, 20);
    const cnt = (s) => base.filter(f => f.status === s).length;
    const od = base.filter(f => f.status === 'Assigned' && f.dueDate && f.dueDate < db.today).length;
    const closed30 = base.filter(f => f.status === 'Closed' && f.closedAt && U.daysBetween(f.closedAt.slice(0, 10), db.today) <= 30).length;
    function exportCsv() {
      downloadCsv('sis-temuan.csv', ['id', 'unit', 'tahap', 'jenis', 'severity', 'judul', 'status', 'kontraktor', 'due', 'percobaan', 'dibuat', 'ditutup'],
        rows.map(f => [f.id, f.unitId, f.stage, f.kind, f.severity, f.title, f.status, core.contractorById(f.contractorId).name, f.dueDate || '', f.attempt, f.createdAt, f.closedAt || '']));
      core.act.logExport('temuan', rows.length);
      toast('Export ' + rows.length + ' temuan ke CSV.', 'ok');
    }
    const set = (fn) => (v) => { fn(v); setPage(0); };
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Alur inspeksi · langkah 04" title="Temuan" sub=${user.persona === 'contractor' ? 'Temuan di unit SPK Anda. Di MVP, tim Project mencatat perbaikan atas nama kontraktor.' : 'Setiap temuan punya pemilik dan status: Open → Assigned → Rectified → Re-inspeksi → Closed atau Reopened.'}>
        ${core.can('sis.export') ? html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${exportCsv}><${Icon} n="download" /> Export CSV</button>` : null}
      <//>
      <div className="as-kpi-grid">
        <${Kpi} label="Open · belum ditugaskan" value=${cnt('Open')} sub="Tugaskan ke kontraktor" tone=${cnt('Open') ? 'bad' : 'up'} onClick=${() => set(setStatus)('Open')} />
        <${Kpi} label="Assigned" value=${cnt('Assigned')} sub=${od + ' lewat due date'} tone=${od ? 'warn' : 'mute'} onClick=${() => { set(setStatus)('Assigned'); }} />
        <${Kpi} label="Menunggu re-inspeksi" value=${cnt('Rectified')} sub="Perbaikan sudah dicatat" tone=${cnt('Rectified') ? 'warn' : 'mute'} onClick=${() => set(setStatus)('Rectified')} />
        <${Kpi} label="Ditutup 30 hari" value=${closed30} sub="Lolos re-inspeksi" tone="up" onClick=${() => set(setStatus)('Closed')} />
      </div>
      <section className="card">
        <div className="card-tools">
          <${Pills} value=${status} onChange=${set(setStatus)} items=${[
            { k: 'active', label: 'Belum ditutup', count: base.filter(f => f.status !== 'Closed').length },
            { k: 'Open', label: 'Open', count: cnt('Open') }, { k: 'Assigned', label: 'Assigned', count: cnt('Assigned') },
            { k: 'Rectified', label: 'Rectified', count: cnt('Rectified') }, { k: 'Closed', label: 'Closed', count: cnt('Closed') }, { k: 'all', label: 'Semua', count: base.length }
          ]} />
          <div className="filter-bar">
            <${Field} label="Cari"><input className="inp" value=${q} placeholder="ID, unit, judul" onInput=${e => set(setQ)(e.target.value)} /><//>
            <${Field} label="Jenis"><select className="inp" value=${kind} onChange=${e => set(setKind)(e.target.value)}><option value="all">Semua</option><option value="quality">Quality</option><option value="hse">HSE</option></select><//>
            <${Field} label="Severity"><select className="inp" value=${sev} onChange=${e => set(setSev)(e.target.value)}><option value="all">Semua</option><option>Critical</option><option>Major</option><option>Minor</option></select><//>
            <${Field} label="Cluster"><select className="inp" value=${cl} onChange=${e => set(setCl)(e.target.value)}><option value="all">Semua</option>${db.clusters.filter(c => c.blocks.length).map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select><//>
            <label className="toggle"><input type="checkbox" checked=${overdue} onChange=${e => set(setOverdue)(e.target.checked)} /> Hanya lewat due date</label>
          </div>
        </div>
        <div className="tbl-wrap"><table className="sis">
          <thead><tr><th>ID</th><th>Unit · tahap</th><th>Temuan</th><th>Severity</th><th>Status</th><th>Kontraktor</th><th>Due</th></tr></thead>
          <tbody>${pg.rows.map(f => { const late = f.status === 'Assigned' && f.dueDate && f.dueDate < db.today; return html`<tr key=${f.id} className="is-click" onClick=${() => openFinding(f.id)}>
            <td className="mono">${f.id}</td>
            <td><div className="stack"><span className="mono">${f.unitId}</span><span className="muted">${f.stage} · ${core.stageByCode(f.stage).name}</span></div></td>
            <td><div className="stack"><span className="ellip2">${f.title}</span><span className="muted">${f.kind === 'hse' ? 'HSE' : 'Quality'} · ${U.fmtAge(f.createdAt)}</span></div></td>
            <td><${SevChip} sev=${f.severity} sm /></td><td><${FindingStatus} f=${f} sm /></td>
            <td className="muted ellip">${core.contractorById(f.contractorId).name}</td>
            <td>${f.dueDate ? html`<span className=${late ? 't-bad mono' : 'mono'}>${late ? 'Lewat · ' : ''}${U.fmtDateShort(f.dueDate)}</span>` : html`<span className="muted">—</span>`}</td>
          </tr>`; })}</tbody>
        </table></div>
        ${!pg.rows.length ? html`<${Empty} icon="checkCircle" title="Tidak ada temuan di filter ini" />` : null}
        <${Pager} pg=${pg} label="temuan" onChange=${setPage} />
      </section>
    </div>`;
  }

  function FindingDrawer({ id, onClose }) {
    const { db, user, go, toast } = useApp();
    const f = db.findings.find(x => x.id === id);
    const u = f ? core.unitById(f.unitId) : null;
    const [due, setDue] = useState(f ? (f.dueDate && f.dueDate >= db.today ? f.dueDate : U.addDays(db.today, db.params.dueDays[f.severity] || 5)) : '');
    const [ctr, setCtr] = useState(f ? f.contractorId : '');
    const [note, setNote] = useState('');
    const [photos, setPhotos] = useState([]);
    const [mode, setMode] = useState(null);
    useEffect(() => { setNote(''); setPhotos([]); setMode(null); }, [f && f.status]);
    if (!f || !u) return null;
    const s = core.stageByCode(f.stage);
    const role = core.findingRole(f);
    const canAssign = core.can('sis.finding.assign') && role;
    const canRect = core.can('sis.finding.rectify');
    const canClose = core.can('sis.finding.close') && role;
    const late = f.status === 'Assigned' && f.dueDate && f.dueDate < db.today;
    const evRect = f.events.filter(e => e.to === 'Rectified').slice(-1)[0];
    const run = (r) => { toast(r); };
    const ownerTxt = f.kind === 'hse' ? 'HSE Officer' : 'QC Supervisor blok ' + u.blockId;
    let foot = null;
    if (f.status === 'Open' || (f.status === 'Assigned' && mode === 'reassign')) {
      foot = canAssign ? html`<div className="factions">
        <${Field} label="Kontraktor"><select className="inp" value=${ctr} onChange=${e => setCtr(e.target.value)}>${db.contractors.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select><//>
        <${Field} label=${'Due date' + (f.severity === 'Critical' ? ' (wajib)' : '')} hint=${'SLA usulan ' + f.severity + ': ' + db.params.dueDays[f.severity] + ' hari'}><input className="inp" type="date" min=${db.today} value=${due} onInput=${e => setDue(e.target.value)} /><//>
        <button type="button" className="as-btn as-btn--primary" onClick=${() => run(core.act.assignFinding(f.id, ctr, due))}><${Icon} n="send" /> ${f.status === 'Open' ? 'Tugaskan ke kontraktor' : 'Simpan due date'}</button>
        ${mode ? html`<button type="button" className="as-btn as-btn--ghost" onClick=${() => setMode(null)}>Batal</button>` : null}
      </div>` : html`<span className="muted"><${Icon} n="lock" s=${13} /> Ditugaskan oleh ${ownerTxt}.</span>`;
    } else if (f.status === 'Assigned') {
      foot = canRect ? html`<div className="factions factions--col">
        <span className="cap">Catat perbaikan atas nama ${core.contractorById(f.contractorId).name}</span>
        <${PhotoPicker} value=${photos} onChange=${setPhotos} max=${4} label="Foto sesudah perbaikan" compact />
        <div className="row">
          <input className="inp" style=${{ flex: 1, minWidth: '200px' }} value=${note} placeholder="Catatan perbaikan (opsional)" onInput=${e => setNote(e.target.value)} />
          <button type="button" className="as-btn as-btn--primary" onClick=${() => run(core.act.rectifyFinding(f.id, note, photos))}><${Icon} n="check" /> Tandai Rectified</button>
          ${canAssign ? html`<button type="button" className="as-btn as-btn--ghost" onClick=${() => setMode('reassign')}>Ubah due date</button>` : null}
        </div>
      </div>` : html`<span className="muted"><${Icon} n="lock" s=${13} /> ${user.persona === 'contractor' ? 'Di MVP, tim Project mencatat perbaikan Anda. Hubungi inspector blok.' : 'Perbaikan dicatat inspector atas nama kontraktor.'}</span>`;
    } else if (f.status === 'Rectified') {
      foot = canClose ? html`<div className="factions factions--col">
        <span className="cap">Re-inspeksi · foto wajib</span>
        <${PhotoPicker} value=${photos} onChange=${setPhotos} max=${4} label="Foto re-inspeksi" compact />
        <div className="row">
          <input className="inp" style=${{ flex: 1, minWidth: '200px' }} value=${note} placeholder="Catatan (wajib bila Fail)" onInput=${e => setNote(e.target.value)} />
          <button type="button" className="as-btn as-btn--success" onClick=${() => run(core.act.reinspectFinding(f.id, true, note, photos))}><${Icon} n="check" /> Pass · tutup temuan</button>
          <button type="button" className="as-btn as-btn--secondary" onClick=${() => run(core.act.reinspectFinding(f.id, false, note, photos))}><${Icon} n="refresh" /> Fail · buka ulang</button>
        </div>
      </div>` : html`<span className="muted"><${Icon} n="lock" s=${13} /> Re-inspeksi dilakukan ${ownerTxt}.</span>`;
    } else {
      foot = html`<span className="muted"><${Icon} n="checkCircle" s=${13} /> Temuan ditutup ${U.fmtDT(f.closedAt)}${f.closedBy ? ' oleh ' + f.closedBy : ''}.</span>`;
    }
    return html`<${Drawer} width=${820} onClose=${onClose} eyebrow=${f.id + ' · ' + (f.kind === 'hse' ? 'HSE' : 'Quality') + ' · ' + f.severity} title=${f.title}
      head=${html`<div className="fhead"><${FindingStepper} f=${f} /></div>`} foot=${foot}>
      <div className="fgrid">
        <div className="stack" style=${{ gap: '16px', minWidth: 0 }}>
          <div className="stack" style=${{ gap: '4px' }}>
            <span className="cap">Lokasi</span>
            <span><button type="button" className="linkish mono" onClick=${() => { onClose(); go('unit', u.id); }}>${u.id}</button> · ${core.clusterById(u.clusterId).name} Blok ${u.block} · tahap ${f.stage} ${s.name}</span>
            ${f.ref ? html`<span className="muted">${f.kind === 'hse' ? 'Kontrol: ' + core.hseName(s.hse[f.ref.idx]) : 'Item: ' + (s.qa[f.ref.idx] ? s.qa[f.ref.idx].name + ' · ' + s.qa[f.ref.idx].zone : '—')}</span>` : null}
          </div>
          <div className="photos3">
            <div className="stack"><span className="cap">Sebelum</span><${PhotoStrip} urls=${f.photos} title=${f.id + ' · sebelum'} size="sm" /></div>
            <div className="stack"><span className="cap">Sesudah perbaikan</span><${PhotoStrip} urls=${f.rectPhotos} title=${f.id + ' · sesudah'} size="sm" /></div>
            <div className="stack"><span className="cap">Re-inspeksi</span><${PhotoStrip} urls=${f.reinspectPhotos} title=${f.id + ' · re-inspeksi'} size="sm" /></div>
          </div>
          <div className="stack" style=${{ gap: '8px' }}><span className="cap">Riwayat status</span>
            <${Timeline} items=${f.events.slice().reverse().map(e => ({ title: (e.from ? e.from + ' → ' : '') + e.to, sub: e.who + (e.note ? ' · ' + e.note : ''), at: U.fmtDT(e.at), tone: e.to === 'Closed' ? 'ok' : e.to === 'Reopened' ? 'bad' : e.to === 'Rectified' ? 'active' : 'info' }))} />
          </div>
        </div>
        <dl className="attrs">
          <dt>Status</dt><dd><${FindingStatus} f=${f} sm /></dd>
          <dt>Severity</dt><dd><${SevChip} sev=${f.severity} sm /></dd>
          <dt>Ditugaskan ke</dt><dd>${f.status === 'Open' ? html`<span className="muted">Belum</span>` : core.contractorById(f.contractorId).name}</dd>
          <dt>Due date</dt><dd className=${late ? 't-bad' : ''}>${f.dueDate ? U.fmtDate(f.dueDate) + (late ? ' · lewat ' + U.daysBetween(f.dueDate, db.today) + ' hari' : '') : '—'}</dd>
          <dt>Diinput oleh</dt><dd>${evRect ? evRect.who + ' atas nama kontraktor' : '—'}</dd>
          <dt>Percobaan</dt><dd>${(f.attempt || 0) + 1}${f.attempt >= db.params.escalateAttempts ? html` <${Chip} tone="bad" sm>Dieskalasi<//>` : ''}</dd>
          <dt>Dibuat</dt><dd>${f.createdBy} · ${U.fmtDT(f.createdAt)}</dd>
          ${f.inspectionId ? html`<dt>Dari inspeksi</dt><dd className="mono">${f.inspectionId}</dd>` : null}
        </dl>
      </div>
    <//>`;
  }

  SIS.pages = Object.assign(SIS.pages || {}, { Dashboard, UnitsPage, UnitDetail, StagePanel, ReviewPage, FindingsPage, FindingDrawer, insSummary, blockLabel });
})(typeof window !== 'undefined' ? window : globalThis);
