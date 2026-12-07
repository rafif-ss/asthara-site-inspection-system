/* Asthara SIS · Admin: template & bobot, sinkronisasi/import, assignment & parameter, users, audit, panduan demo */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Modal, Field, Select, downloadCsv, Avatar, Eight, Trio, useBusy } = SIS.ui;
  const { useState, useEffect, Fragment } = React;
  const U = core.util;
  const cat = () => g.SIS_STAGE_CATALOG;

  function NoAdmin({ perm }) {
    return html`<${Note} icon="lock">Halaman ini hanya bisa diubah oleh Admin tim Project (${perm || 'sis.admin'}). Anda tetap bisa melihat isinya.<//>`;
  }

  /* ——————————————————— Template & bobot ——————————————————— */
  function AdminTemplate() {
    const { db, toast } = useApp();
    const [ht, setHt] = useState('T2L');
    const [nht, setNht] = useState(null);
    const tpls = db.templates.filter(t => t.houseTypeId === ht).sort((a, b) => b.version - a.version);
    const draft = tpls.find(t => t.status === 'Draft');
    const pub = tpls.find(t => t.status === 'Published');
    const [sel, setSel] = useState(null);
    const [open, setOpen] = useState(null);
    useEffect(() => { setSel((draft || pub || tpls[0] || {}).id); setOpen(null); }, [ht, draft && draft.id]);
    const t = db.templates.find(x => x.id === sel) || draft || pub;
    const canEdit = core.can('sis.template.manage');
    const isDraft = t && t.status === 'Draft' && canEdit;
    const tot = t ? core.tplTotal(t) : 0;
    const ok = Math.abs(tot - 100) <= 0.01;
    const usedBy = (id) => db.units.filter(u => u.templateId === id).length;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Siapkan · prasyarat master inspeksi" title="Tipe rumah & template" sub="Tipe rumah adalah prasyarat master inspeksi: menentukan tahapan, bobot, item kuantitas (WBS), checklist quality, dan permit wajib. Tahapan bisa berbeda menurut desain. Template berversi: unit yang sedang berjalan tetap memakai versi saat SPK ditarik.">
        ${canEdit ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" data-tour="add-housetype" onClick=${() => setNht({ name: '', floors: 2, base: 'T2L' })}><${Icon} n="plus" /> Tambah tipe rumah</button>` : null}
      <//>
      ${!canEdit ? html`<${NoAdmin} perm="sis.template.manage" />` : null}
      <${Note} tone="gold" icon="info">21 tahapan dari workbook Materi SIS adalah library contoh. Setiap tipe rumah memilih tahapan yang aktif dan bobotnya sendiri. Posisi tahapan kerja di design library masih dikoordinasikan dengan Firman.<//>
      ${nht ? html`<${Modal} title="Tambah tipe rumah" eyebrow="Prasyarat master inspeksi" onClose=${() => setNht(null)} foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${() => setNht(null)}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${() => { const r = core.act.newHouseType(nht.name, nht.floors, nht.base); toast(r); if (r.ok) { setNht(null); setHt(r.id); } }}>Buat & susun template</button><//>`}>
        <div className="stack" style=${{ gap: '12px' }}>
          <${Field} label="Nama tipe rumah"><input className="inp" value=${nht.name} placeholder="Mis. Rumah 2 lantai · tipe 120/150 · hook" onInput=${e => setNht(Object.assign({}, nht, { name: e.target.value }))} /><//>
          <${Field} label="Jumlah lantai"><${Select} className="inp" value=${nht.floors} onChange=${e => setNht(Object.assign({}, nht, { floors: Number(e.target.value) }))}><option value="1">1</option><option value="2">2</option><option value="3">3</option><//><//>
          <${Field} label="Salin tahapan & bobot dari" hint="Setelah dibuat, aktifkan/nonaktifkan tahapan dan sesuaikan bobot sampai total 100%, lalu publish."><${Select} className="inp" value=${nht.base} onChange=${e => setNht(Object.assign({}, nht, { base: e.target.value }))}>${db.houseTypes.filter(h => core.publishedTpl(h.id)).map(h => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}<//><//>
          <span className="muted">Unit dengan tipe rumah ini baru bisa diimpor dan diinspeksi setelah template-nya Published.</span>
        </div>
      <//>` : null}
      <${Pills} value=${ht} onChange=${setHt} items=${db.houseTypes.map(h => ({ k: h.id, label: h.name + (core.publishedTpl(h.id) ? '' : ' · draft'), count: db.units.filter(u => u.houseTypeId === h.id).length }))} />
      <div className="tpl-layout">
        <${Card} flush title="Versi template" className="tpl-versions">
          <ul className="vlist">${tpls.map(v => html`<li key=${v.id}><button type="button" className=${'vlist__i' + (t && t.id === v.id ? ' is-sel' : '')} onClick=${() => setSel(v.id)}>
            <span className="row" style=${{ gap: '6px' }}><b>v${v.version}</b><${Chip} tone=${v.status === 'Published' ? 'ok' : v.status === 'Draft' ? 'wait' : 'draft'} sm icon=${false}>${v.status}<//></span>
            <span className="muted">${v.status === 'Published' ? 'Dipublikasikan ' + U.fmtDT(v.publishedAt) + ' · ' + v.publishedBy : v.status === 'Draft' ? 'Draft oleh ' + v.createdBy : 'Diarsipkan'}</span>
            <span className="muted">${usedBy(v.id)} unit memakai versi ini</span>
          </button></li>`)}</ul>
          ${canEdit && !draft ? html`<div className="card-b"><button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => { const r = core.act.newTemplateVersion(ht); toast(r); if (r.ok) setSel(r.id); }}><${Icon} n="plus" /> Buat versi baru dari Published</button></div>` : null}
        <//>
        ${t ? html`<section className="card">
          <div className="card-h">
            <div className="card-h__text"><h2>${(db.houseTypes.find(h => h.id === ht) || {}).name} · v${t.version}</h2><p>${t.note || (t.status === 'Draft' ? 'Draft: ubah bobot lalu publish.' : 'Template ' + t.status + ' tidak bisa diedit supaya riwayat inspeksi tetap konsisten.')}</p></div>
            <div className="row">
              ${isDraft ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { if (window.confirm('Buang draft v' + t.version + '?')) toast(core.act.discardDraft(t.id)); }}>Buang draft</button>
              <button type="button" className="as-btn as-btn--primary as-btn--sm" data-tour="tpl-publish" disabled=${!ok} title=${ok ? 'Publikasikan template' : 'Total bobot harus tepat 100%'} onClick=${() => toast(core.act.publishTemplate(t.id))}><${Icon} n="send" /> Publish v${t.version}</button>` : null}
            </div>
          </div>
          <div className=${'bobotbar' + (ok ? ' is-ok' : ' is-bad')}>
            <div className="stack" style=${{ gap: '2px' }}><span className="cap">Total bobot tahapan aktif</span><b className="mono">${tot.toFixed(2)}%</b></div>
            <div className="bar" style=${{ flex: 1 }}><i style=${{ width: Math.min(100, tot) + '%' }}></i></div>
            <span>${ok ? html`<${Chip} tone="ok">Tepat 100% · siap publish<//>` : html`<${Chip} tone="bad">${tot > 100 ? 'Kelebihan ' + (tot - 100).toFixed(2) : 'Kurang ' + (100 - tot).toFixed(2)} poin<//>`}</span>
          </div>
          ${isDraft ? html`<div className="card-b" style=${{ paddingTop: '12px' }}><${Field} label="Catatan perubahan"><input className="inp" value=${t.note} placeholder="Alasan perubahan bobot" onInput=${e => core.act.setTemplateNote(t.id, e.target.value)} /><//></div>` : null}
          <div className="tbl-wrap"><table className="sis">
            <thead><tr><th>Tahap</th><th>Aktif</th><th className="r">Bobot %</th>${t.status === 'Draft' && pub ? html`<th className="r">Δ vs v${pub.version}</th>` : null}<th className="r">WBS</th><th className="r">QA</th><th className="r">HSE</th><th className="r">Permit</th><th></th></tr></thead>
            <tbody>${t.stages.map(s => {
              const C = cat().byCode[s.code];
              const ps = pub && pub.stages.find(x => x.code === s.code);
              const delta = ps ? Math.round((Number(s.bobot) - Number(ps.bobot)) * 100) / 100 : 0;
              return html`<${Fragment} key=${s.code}><tr className=${!s.active ? 'is-off' : ''}>
                <td><span className="mono">${s.code}</span> · ${C.name}</td>
                <td><label className="switch"><input type="checkbox" checked=${s.active} disabled=${!isDraft} onChange=${e => core.act.setTemplateStage(t.id, s.code, { active: e.target.checked })} /><span></span></label></td>
                <td className="r">${isDraft && s.active ? html`<input className="vol-input" type="number" min="0" max="100" step="0.5" value=${s.bobot} aria-label=${'Bobot ' + C.name} onInput=${e => core.act.setTemplateStage(t.id, s.code, { bobot: e.target.value })} />` : html`<span className="mono">${s.active ? Number(s.bobot).toFixed(1) : '—'}</span>`}</td>
                ${t.status === 'Draft' && pub ? html`<td className=${'r mono ' + (delta > 0 ? 't-ok' : delta < 0 ? 't-bad' : 'muted')}>${delta ? (delta > 0 ? '+' : '') + delta.toFixed(1) : '·'}</td>` : null}
                <td className="r mono">${C.wbs.length}</td><td className="r mono">${C.qa.length}</td><td className="r mono">${C.hse.length}</td><td className="r mono">${C.ptw.length}</td>
                <td><button type="button" className="linkish" onClick=${() => setOpen(open === s.code ? null : s.code)}>${open === s.code ? 'Tutup' : 'Mapping'}</button></td>
              </tr>
              ${open === s.code ? html`<tr className="expand"><td colspan=${t.status === 'Draft' && pub ? 9 : 8}>
                <div className="mapgrid">
                  <div><span className="cap">Item WBS (${C.wbs.length})</span><ul>${C.wbs.map((w, i) => html`<li key=${i}><span className="mono">${s.code}.${U.pad(i + 1)}</span> ${w.name} <span className="muted">· ${w.vol} ${w.unit} · porsi ${Math.round(w.share * 100)}%</span></li>`)}</ul></div>
                  <div><span className="cap">Checklist quality (${C.qa.length})</span><ul>${C.qa.map((q, i) => html`<li key=${i}>${q.name} <span className="muted">· ${q.zone} · ${q.crit}</span></li>`)}</ul></div>
                  <div><span className="cap">Kontrol HSE (${C.hse.length})</span><ul>${C.hse.map(h => html`<li key=${h}>${core.hseName(h)}</li>`)}</ul></div>
                  <div><span className="cap">Permit wajib (${C.ptw.length})</span><ul>${C.ptw.map(k => html`<li key=${k}>${core.permitName(k)} <span className="muted">· ${core.permitMeta(k).basis}</span></li>`)}</ul></div>
                </div>
              </td></tr>` : null}<//>`;
            })}</tbody>
          </table></div>
          <div className="card-b" style=${{ paddingTop: '12px' }}><span className="muted">Sumber: workbook Materi SIS (21 tahapan, 157 item WBS, kontrol HSE, permit, mapping tahapan). Nilai bobot adalah contoh dan menunggu konfirmasi tim Project.</span></div>
        </section>` : null}
      </div>
    </div>`;
  }

  /* ——————————————————— Sinkronisasi, import, lokasi ——————————————————— */
  const CSV_TEMPLATE = 'spk_no,kontraktor,kode_unit,cluster,blok,tipe_rumah\nSPK-2026-052,PT Sagara Karya Konstruksi,CPK-B01,CPK,B,T1L\nSPK-2026-052,PT Sagara Karya Konstruksi,CPK-B02,CPK,B,T1L\nSPK-2026-052,PT Sagara Karya Konstruksi,CPK-B03,CPK,B,T2L\n';
  function AdminSync() {
    const { db, d, toast, go } = useApp();
    const [text, setText] = useState('');
    const [busy, runBusy] = useBusy();
    const [fname, setFname] = useState('');
    const canAdmin = core.can('sis.admin');
    const r = db.meta.lastSyncResult || {};
    function onFile(e) {
      const f = e.target.files[0];
      if (!f) return;
      setFname(f.name);
      const fr = new FileReader();
      fr.onload = () => setText(String(fr.result || ''));
      fr.readAsText(f);
      e.target.value = '';
    }
    function dlTemplate() {
      const blob = new Blob([CSV_TEMPLATE], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'template-import-spk.csv'; document.body.appendChild(a); a.click(); a.remove();
    }
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin · langkah 02–03" title="Sinkronisasi SPK & master unit" sub="SIS menarik SPK dan hierarki unit dari sistem Asthara setiap malam (02.00 WIB). Selama API belum siap, tim Project mengimpor file CSV dengan format yang sama." />
      ${!canAdmin ? html`<${NoAdmin} />` : null}
      <div className="grid2">
        <${Card} title="Status sinkronisasi" sub="Sumber SPK dan master unit · nama sistem dan API menunggu konfirmasi IT Asthara."
          actions=${canAdmin ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" data-tour="sync-now" disabled=${!!busy} aria-busy=${busy === 'sync' ? 'true' : 'false'} onClick=${() => runBusy('sync', () => toast(core.act.runSync()), 1400)}>${busy === 'sync' ? html`<${Trio} label="Menyinkronkan" /> Menyinkronkan…` : html`<${Icon} n="refresh" /> Sync sekarang`}</button>` : null}>
          ${busy === 'sync' ? html`<${Eight} label="Sinkronisasi berjalan" status="Menarik SPK & master unit dari sistem Asthara…" />` : html`<dl className="attrs">
            <dt>Terakhir sinkron</dt><dd>${U.fmtDT(db.meta.lastSync)}</dd>
            <dt>Hasil</dt><dd>${r.accepted || 0} unit diterima · ${r.rejected || 0} ditolak · ${r.spk || 0} SPK baru</dd>
            <dt>Jadwal</dt><dd>Harian 02.00 WIB + tombol manual</dd>
            <dt>Aturan</dt><dd>Upsert idempoten per kode unit & nomor SPK. Data yang hilang dari sumber ditandai tidak aktif, tidak dihapus.</dd>
          </dl>`}
        <//>
        <${Card} tour="import" title="Import CSV (cadangan)" sub="Kolom: spk_no, kontraktor, kode_unit, cluster, blok, tipe_rumah."
          actions=${html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${dlTemplate}><${Icon} n="download" /> Template CSV</button>`}>
          <div className="stack" style=${{ gap: '10px' }}>
            <input className="inp inp-file" type="file" accept=".csv,text/csv" disabled=${!canAdmin} onChange=${onFile} />
            <textarea className="as-textarea mono" style=${{ minHeight: '110px' }} value=${text} disabled=${!canAdmin} placeholder=${'Atau tempel isi CSV di sini\n' + CSV_TEMPLATE} onInput=${e => setText(e.target.value)}></textarea>
            <div className="row">
              <button type="button" className="as-btn as-btn--primary as-btn--sm" disabled=${!canAdmin || !text.trim() || !!busy} aria-busy=${busy === 'import' ? 'true' : 'false'} onClick=${() => runBusy('import', () => { const res = core.act.importCsv(text, fname || 'Tempel CSV'); toast(res); if (res.ok) { setText(''); setFname(''); } }, 900)}>${busy === 'import' ? html`<${Trio} label="Memproses import" /> Memproses…` : html`<${Icon} n="upload" /> Proses import`}</button>
              <button type="button" className="as-btn as-btn--ghost as-btn--sm" disabled=${!canAdmin} onClick=${() => { setText(CSV_TEMPLATE); setFname('contoh.csv'); }}>Isi contoh</button>
              ${fname ? html`<span className="muted">${fname}</span>` : null}
            </div>
          </div>
        <//>
      </div>
      <${Card} flush title="Baris perlu dicek" sub="Baris yang ditolak saat sinkronisasi atau import. Baris lain tetap diproses.">
        ${db.rejectedRows.length ? html`<div className="tbl-wrap"><table className="sis"><thead><tr><th>Waktu</th><th>Sumber</th><th>Baris</th><th>Alasan</th><th></th></tr></thead><tbody>
          ${db.rejectedRows.map((x, i) => html`<tr key=${i}><td className="muted">${U.fmtDT(x.at)}</td><td>${x.source}</td><td className="mono">${x.row}</td><td className="t-bad">${x.reason}</td>
            <td className="r">${canAdmin ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => toast(core.act.resolveRejected(i))}>Tandai selesai</button>` : null}</td></tr>`)}
        </tbody></table></div>` : html`<${Empty} icon="checkCircle" title="Tidak ada baris ditolak" />`}
      <//>
      <${Card} flush title="Lokasi & unit" sub="Project › Cluster › Blok › Unit. Hierarki hanya berubah lewat sinkronisasi, tidak diedit di SIS.">
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Cluster</th><th>Blok</th><th className="r">Unit</th><th>SPK</th><th>Kontraktor</th><th>QC Supervisor</th><th></th></tr></thead><tbody>
          ${db.clusters.map(c => c.blocks.length ? c.blocks.map((b, i) => { const bid = c.id + '-' + b; const units = db.units.filter(u => u.blockId === bid); const spk = db.spks.find(s => s.blockId === bid); const sup = core.supervisorsOf(bid); return html`<tr key=${bid}>
            <td>${i === 0 ? html`<b>${c.name}</b> <span className="mono muted">${c.id}</span>` : null}</td><td className="mono">${bid}</td><td className="r mono">${units.length}</td>
            <td className="mono">${spk ? spk.id : '—'}</td><td className="muted">${spk ? core.contractorById(spk.contractorId).name : '—'}</td>
            <td>${sup.length ? sup.map(s => s.name).join(', ') : html`<${Chip} tone="bad" sm>Belum ada<//>`}</td>
            <td className="r"><button type="button" className="linkish" onClick=${() => go('units', null, { block: bid, cluster: c.id })}>Unit</button></td>
          </tr>`; }) : html`<tr key=${c.id}><td><b>${c.name}</b> <span className="mono muted">${c.id}</span></td><td colspan="6" className="muted">Direncanakan · belum ada SPK. Coba tombol Sync sekarang.</td></tr>`)}
        </tbody></table></div>
      <//>
    </div>`;
  }

  /* ——————————————————— Assignment & parameter ——————————————————— */
  function AdminAssign() {
    const { db, d, toast } = useApp();
    const canAdmin = core.can('sis.admin');
    const blocks = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []);
    const people = db.users.filter(u => u.persona === 'supervisor' || u.persona === 'inspector');
    const pool = (db.inspectorsPool || []).concat(db.users.filter(u => u.persona === 'inspector').map(u => ({ id: u.id, name: u.name, login: true })));
    const load = pool.map(p => ({ p, units: db.units.filter(u => u.inspectorId === p.id) })).sort((a, b) => b.units.length - a.units.length);
    const [ua, setUa] = useState({ block: blocks[0], from: 1, to: 10, insp: pool[0] ? pool[0].id : '' });
    const [form, setForm] = useState(() => JSON.parse(JSON.stringify(db.params)));
    const [remText, setRemText] = useState(db.params.reminderDays.join(', '));
    const set = (k, v) => setForm(Object.assign({}, form, { [k]: v }));
    const [siteTxt, setSiteTxt] = useState(() => ({ lat: db.params.site ? String(db.params.site.lat) : '', lng: db.params.site ? String(db.params.site.lng) : '' }));
    const [locating, setLocating] = useState(false);
    function useMyLocation() {
      setLocating(true);
      SIS.ui.getPosition().then(p => {
        setLocating(false);
        if (p.lat == null) { toast(p.gps === 'denied' ? 'Izin lokasi ditolak. Izinkan lokasi untuk situs ini di pengaturan browser.' : 'Lokasi perangkat tidak tersedia. Coba di luar ruangan atau isi koordinat manual.', 'bad'); return; }
        setSiteTxt({ lat: p.lat.toFixed(6), lng: p.lng.toFixed(6) });
        toast('Lokasi terbaca (±' + Math.round(p.acc || 0) + ' m). Klik Simpan parameter untuk menjadikannya titik proyek.', 'ok');
      });
    }
    function save() {
      const rem = remText.split(/[,\s]+/).map(Number).filter(n => n > 0 && n <= 120);
      if (!rem.length) { toast('Isi minimal satu hari pengingat.', 'bad'); return; }
      let site = null;
      if (siteTxt.lat.trim() || siteTxt.lng.trim()) {
        const lat = Number(siteTxt.lat.replace(',', '.')), lng = Number(siteTxt.lng.replace(',', '.'));
        if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { toast('Koordinat titik proyek tidak valid. Contoh: -6.200000 dan 106.600000', 'bad'); return; }
        site = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
      }
      form.site = site;
      const keys = ['hseThreshold', 'hseFormula', 'hsePenalty', 'hseWindowDays', 'hseWeights', 'defectProgress', 'holdSeverities', 'billing', 'notifChannel', 'photoMaxPx', 'photoQuality', 'undoSeconds', 'gpsRadiusM', 'siteRadiusM', 'site', 'reviewSlaHours', 'dueDays', 'escalateAttempts'];
      let changed = 0;
      keys.forEach(k => { if (JSON.stringify(form[k]) !== JSON.stringify(db.params[k])) { core.act.setParam(k, form[k]); changed++; } });
      if (JSON.stringify(rem) !== JSON.stringify(db.params.reminderDays)) { core.act.setParam('reminderDays', rem); changed++; }
      toast(changed ? changed + ' parameter disimpan. Progres diakui, skor HSE, dan sinyal termin SPK dihitung ulang.' : 'Tidak ada perubahan.', changed ? 'ok' : 'ink');
    }
    function assignRange() {
      const ids = db.units.filter(u => u.blockId === ua.block && Number(u.no) >= Number(ua.from) && Number(u.no) <= Number(ua.to)).map(u => u.id);
      if (!ids.length) { toast('Tidak ada unit di rentang itu.', 'bad'); return; }
      toast(core.act.assignUnits(ids, ua.insp));
    }
    const num = (k, min, max, stp) => html`<input className="inp" type="number" min=${min} max=${max} step=${stp || 1} value=${form[k]} disabled=${!canAdmin} onInput=${e => set(k, Number(e.target.value))} />`;
    const b = form.billing;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin" title="Assignment & parameter" sub="Permission dari Keycloak menentukan aksi; assignment blok & unit menentukan cakupan. Parameter aturan yang masih contoh bisa dicoba di sini dan langsung berlaku ke seluruh perhitungan." />
      ${!canAdmin ? html`<${NoAdmin} />` : null}
      <div className="grid2">
        <${Card} tour="load" flush title="Beban unit per inspector" sub="Inspector biasanya memegang 10–20 unit. Merah = di atas 20.">
          <div className="tbl-wrap" style=${{ maxHeight: '360px' }}><table className="sis"><thead><tr><th>Inspector</th><th className="r">Unit</th><th>Blok</th></tr></thead><tbody>
            ${load.map(l => html`<tr key=${l.p.id}><td>${l.p.name}${l.p.login ? html` <${Chip} tone="info" sm icon=${false}>akun demo<//>` : null}</td><td className=${'r mono ' + (l.units.length > 20 ? 't-bad' : l.units.length < 10 ? 'muted' : '')}>${l.units.length}</td><td className="muted">${Array.from(new Set(l.units.map(u => u.blockId))).join(', ') || '—'}</td></tr>`)}
          </tbody></table></div>
        <//>
        <${Card} title="Tugaskan unit ke inspector" sub="Pilih blok dan rentang nomor unit.">
          <div className="form-grid">
            <${Field} label="Blok"><${Select} className="inp" value=${ua.block} disabled=${!canAdmin} onChange=${e => setUa(Object.assign({}, ua, { block: e.target.value }))}>${blocks.map(x => html`<option key=${x} value=${x}>${x}</option>`)}<//><//>
            <${Field} label="Inspector"><${Select} className="inp" value=${ua.insp} disabled=${!canAdmin} onChange=${e => setUa(Object.assign({}, ua, { insp: e.target.value }))}>${pool.map(p => html`<option key=${p.id} value=${p.id}>${p.name}</option>`)}<//><//>
            <${Field} label="Dari nomor"><input className="inp" type="number" min="1" value=${ua.from} disabled=${!canAdmin} onInput=${e => setUa(Object.assign({}, ua, { from: e.target.value }))} /><//>
            <${Field} label="Sampai nomor"><input className="inp" type="number" min="1" value=${ua.to} disabled=${!canAdmin} onInput=${e => setUa(Object.assign({}, ua, { to: e.target.value }))} /><//>
          </div>
          <button type="button" className="as-btn as-btn--primary as-btn--sm" disabled=${!canAdmin} onClick=${assignRange}><${Icon} n="check" /> Tugaskan ${Math.max(0, Number(ua.to) - Number(ua.from) + 1)} unit</button>
        <//>
      </div>
      <${Card} flush title="Assignment blok (QC Supervisor & Inspector)" sub="Klik sel untuk menambah atau melepas blok. Blok tanpa QC Supervisor tidak punya pe-review.">
        <div className="tbl-wrap"><table className="sis assign"><thead><tr><th>Pengguna</th>${blocks.map(x => html`<th key=${x} className="c">${x}${!core.supervisorsOf(x).length ? html`<span className="t-bad"> !</span>` : null}</th>`)}</tr></thead><tbody>
          ${people.map(u => html`<tr key=${u.id}><td><div className="row" style=${{ gap: '8px', flexWrap: 'nowrap' }}><${Avatar} name=${u.name} sm /><div className="stack"><b>${u.name}</b><span className="muted">${core.PERSONA_LABEL[u.persona]}</span></div></div></td>
            ${blocks.map(x => { const on = (u.blocks || []).indexOf(x) >= 0; return html`<td key=${x} className="c"><button type="button" className=${'acell' + (on ? ' is-on' : '')} disabled=${!canAdmin} aria-pressed=${on} aria-label=${(on ? 'Lepas ' : 'Tugaskan ') + x + ' untuk ' + u.name} onClick=${() => toast(core.act.toggleBlock(u.id, x))}>${on ? '✓' : ''}</button></td>`; })}
          </tr>`)}
        </tbody></table></div>
      <//>
      <${Card} tour="params" title="Parameter aturan (masih contoh)" sub="Hal-hal yang belum diputuskan Asthara dibuat bisa diatur supaya bisa didemokan dan dibandingkan. Perubahan tercatat di audit log."
        actions=${canAdmin ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${save}><${Icon} n="check" /> Simpan parameter</button>` : null}>
        <div className="paramgrid">
          <fieldset className="pset"><legend>Defect & progres diakui</legend>
            <div className="field"><span className="field__label">Progres tahap dengan defect terbuka</span>
              <label className="radio"><input type="radio" name="dp" checked=${form.defectProgress === 'hold'} disabled=${!canAdmin} onChange=${() => set('defectProgress', 'hold')} /> Tidak diakui (dihitung 0) sampai defect ditutup</label>
              <label className="radio"><input type="radio" name="dp" checked=${form.defectProgress === 'count'} disabled=${!canAdmin} onChange=${() => set('defectProgress', 'count')} /> Tetap diakui penuh</label>
            </div>
            ${form.defectProgress === 'hold' ? html`<div className="field"><span className="field__label">Severity yang menahan</span><div className="row">${['Critical', 'Major', 'Minor'].map(sv => html`<label key=${sv} className="toggle"><input type="checkbox" disabled=${!canAdmin} checked=${form.holdSeverities.indexOf(sv) >= 0} onChange=${e => set('holdSeverities', e.target.checked ? form.holdSeverities.concat([sv]) : form.holdSeverities.filter(x => x !== sv))} /> ${sv}</label>`)}</div></div>` : null}
            <span className="field__hint">Belum jelas di meeting: hubungan progres yang tidak diakui dengan penagihan yang tidak mensyaratkan semua defect selesai.</span>
          </fieldset>
          <fieldset className="pset"><legend>Syarat penagihan per SPK</legend>
            <div className="row">
              <${Field} label="Maks. Critical terbuka"><input className="inp" type="number" min="0" value=${b.maxCritical} disabled=${!canAdmin} onInput=${e => set('billing', Object.assign({}, b, { maxCritical: Number(e.target.value) }))} /><//>
              <${Field} label="Maks. Major terbuka"><input className="inp" type="number" min="0" value=${b.maxMajor} disabled=${!canAdmin} onInput=${e => set('billing', Object.assign({}, b, { maxMajor: Number(e.target.value) }))} /><//>
            </div>
            <label className="toggle"><input type="checkbox" checked=${b.needHse !== false} disabled=${!canAdmin} onChange=${e => set('billing', Object.assign({}, b, { needHse: e.target.checked }))} /> Skor HSE kontraktor harus ≥ ambang</label>
            <span className="field__hint">Batas termin per SPK (25/50/75/100%) dibaca dari SPK. Angka di meeting masih contoh.</span>
          </fieldset>
          <fieldset className="pset"><legend>HSE kontraktor</legend>
            <div className="row"><${Field} label="Ambang skor">${num('hseThreshold', 0, 100)}<//><${Field} label="Jendela (hari)">${num('hseWindowDays', 7, 120)}<//></div>
            <div className="field"><span className="field__label">Rumus skor</span>
              <label className="radio"><input type="radio" name="hf" checked=${form.hseFormula === 'A'} disabled=${!canAdmin} onChange=${() => set('hseFormula', 'A')} /> A · rata-rata skor checklist berbobot</label>
              <label className="radio"><input type="radio" name="hf" checked=${form.hseFormula === 'B'} disabled=${!canAdmin} onChange=${() => set('hseFormula', 'B')} /> B · 100 − Σ penalti temuan terbuka</label>
            </div>
            ${form.hseFormula === 'B' ? html`<div className="row">${['Critical', 'Major', 'Minor'].map(sv => html`<${Field} key=${sv} label=${'Penalti ' + sv}><input className="inp" type="number" min="0" max="100" value=${form.hsePenalty[sv]} disabled=${!canAdmin} onInput=${e => set('hsePenalty', Object.assign({}, form.hsePenalty, { [sv]: Number(e.target.value) }))} /><//>`)}</div>` : null}
            <details className="weights"><summary>Bobot checklist (${Object.keys(form.hseWeights).length} item)</summary>
              <div className="wgrid">${Object.keys(form.hseWeights).map(c => html`<label key=${c} className="wrow"><span>${core.hseName(c)}</span><input className="vol-input" type="number" min="0" max="10" value=${form.hseWeights[c]} disabled=${!canAdmin} onInput=${e => set('hseWeights', Object.assign({}, form.hseWeights, { [c]: Number(e.target.value) }))} /></label>`)}</div>
            </details>
          </fieldset>
          <fieldset className="pset"><legend>Temuan & review</legend>
            <div className="row">${['Critical', 'Major', 'Minor'].map(sv => html`<${Field} key=${sv} label=${'Due ' + sv + ' (hari)'}><input className="inp" type="number" min="1" max="60" value=${form.dueDays[sv]} disabled=${!canAdmin} onInput=${e => set('dueDays', Object.assign({}, form.dueDays, { [sv]: Number(e.target.value) }))} /><//>`)}</div>
            <${Field} label="Eskalasi setelah gagal re-inspeksi (kali)">${num('escalateAttempts', 1, 10)}<//>
            <${Field} label="SLA review supervisor (jam)">${num('reviewSlaHours', 1, 168)}<//>
          </fieldset>
          <fieldset className="pset"><legend>Notifikasi & permit</legend>
            <${Field} label="Kanal eksternal (belum diputuskan)"><${Select} className="inp" value=${form.notifChannel} disabled=${!canAdmin} onChange=${e => set('notifChannel', e.target.value)}>${Object.keys(core.CHANNEL_LABEL).map(k => html`<option key=${k} value=${k}>${core.CHANNEL_LABEL[k]}</option>`)}<//><//>
            <${Field} label="Pengingat expiry (hari sebelum, pisahkan koma)"><input className="inp" value=${remText} disabled=${!canAdmin} onInput=${e => setRemText(e.target.value)} /><//>
          </fieldset>
          <fieldset className="pset"><legend>Lapangan & foto</legend>
            <div className="row"><${Field} label="Foto maks. (px)">${num('photoMaxPx', 640, 4000, 160)}<//><${Field} label="Kualitas JPEG">${num('photoQuality', 0.5, 0.95, 0.05)}<//></div>
            <span className="field__hint">Kompresi harus tetap memperlihatkan retak rambut dan beda warna. Uji dengan foto nyata saat pilot.</span>
            <div className="row"><${Field} label="Undo (detik)">${num('undoSeconds', 3, 60)}<//><${Field} label="Radius patok unit (m)">${num('gpsRadiusM', 10, 500)}<//></div>
          </fieldset>
          <fieldset className="pset" data-tour="site-point"><legend>Titik lokasi proyek (GPS)</legend>
            <span className="field__hint">Foto kamera dicocokkan dengan titik ini. Atur sekali di gerbang proyek dengan <b>Pakai lokasi saya</b>, atau isi koordinat. Koordinat patok per unit menyusul dari master data.</span>
            <div className="row">
              <${Field} label="Latitude"><input className="inp" inputMode="decimal" value=${siteTxt.lat} placeholder="-6.200000" disabled=${!canAdmin} onInput=${e => setSiteTxt(Object.assign({}, siteTxt, { lat: e.target.value }))} /><//>
              <${Field} label="Longitude"><input className="inp" inputMode="decimal" value=${siteTxt.lng} placeholder="106.600000" disabled=${!canAdmin} onInput=${e => setSiteTxt(Object.assign({}, siteTxt, { lng: e.target.value }))} /><//>
            </div>
            <div className="row">
              <${Field} label="Radius area proyek (m)">${num('siteRadiusM', 50, 5000, 50)}<//>
              <div className="row site-acts">
                <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${!canAdmin || locating} aria-busy=${locating ? 'true' : 'false'} onClick=${useMyLocation}>${locating ? html`<${SIS.ui.Trio} label="Membaca lokasi" /> Membaca lokasi…` : html`<${Icon} n="pin" /> Pakai lokasi saya`}</button>
                ${siteTxt.lat || siteTxt.lng ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" disabled=${!canAdmin} onClick=${() => setSiteTxt({ lat: '', lng: '' })}>Kosongkan</button>` : null}
              </div>
            </div>
            ${db.params.site ? html`<span className="field__hint">Tersimpan: ${db.params.site.lat}, ${db.params.site.lng} · <a className="linkish" href=${'https://www.google.com/maps?q=' + db.params.site.lat + ',' + db.params.site.lng} target="_blank" rel="noopener noreferrer">lihat di peta</a></span>` : html`<span className="field__hint t-wait">Belum diatur: foto kamera ditandai "titik proyek belum diatur".</span>`}
          </fieldset>
        </div>
      <//>
    </div>`;
  }

  /* ——————————————————— Users & akses ——————————————————— */
  function scopeText(u) {
    if (u.persona === 'contractor') return 'SPK ' + core.contractorById(u.contractorId).name;
    if ((u.blocks || []).indexOf('*') >= 0) return 'Semua blok';
    return (u.blocks || []).join(', ');
  }
  function UsersPage() {
    const { db, user, switchUser, toast } = useApp();
    const [inv, setInv] = useState(null);
    const [edit, setEdit] = useState(null);
    const [editPk, setEditPk] = useState(false);
    const [q, setQ] = useState('');
    const [role, setRole] = useState('all');
    const isSuper = user.persona === 'superadmin';
    const canAdmin = core.can('sis.admin');
    const personas = Object.keys(core.PACKS);
    const grantable = personas.filter(p => isSuper || ['admin', 'superadmin'].indexOf(p) < 0);
    const perms = Object.keys(core.PERM_LABEL);
    const needle = q.trim().toLowerCase();
    const rows = db.users.filter(u => (role === 'all' || u.persona === role) && (!needle || (u.name + ' ' + u.title + ' ' + u.company + ' ' + core.PERSONA_LABEL[u.persona]).toLowerCase().indexOf(needle) >= 0));
    const changedPk = personas.filter(p => core.packChanged(p));
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin" title="Users & akses" sub="Login lewat SSO Keycloak Asthara. Role menentukan paket permission (RBAC); cakupan blok/kontraktor dan pemisahan tugas dicek dari atribut (ABAC). Admin mengatur role & cakupan pengguna operasional; Super Admin juga mengatur akun Admin, permission kustom, dan paket permission tiap role.">
        ${canAdmin ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => setInv({ name: '', persona: 'inspector', company: 'Asthara', contractorId: 'CTR-01' })}><${Icon} n="plus" /> Tambah user</button>` : null}
      <//>
      <section className="card" data-tour="users">
        <div className="card-h"><div className="card-h__text"><h2>Pengguna</h2><p>${rows.length} dari ${db.users.length} pengguna${canAdmin ? ' · klik ikon pensil untuk mengubah role, cakupan, dan permission' : ''}</p></div></div>
        <div className="card-tools"><div className="filter-bar">
          <${Field} label="Cari"><input className="inp" value=${q} placeholder="Nama, jabatan, perusahaan" onInput=${e => setQ(e.target.value)} /><//>
          <${Field} label="Role"><${Select} className="inp" value=${role} onChange=${e => setRole(e.target.value)}><option value="all">Semua role</option>${personas.map(p => html`<option key=${p} value=${p}>${core.PERSONA_LABEL[p]}</option>`)}<//><//>
        </div></div>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Nama</th><th>Role</th><th>Perusahaan</th><th>Cakupan</th><th>Permission</th><th></th></tr></thead><tbody>
          ${rows.map(u => {
            const why = canAdmin ? core.accessBlockReason(u) : null;
            const pl = core.permsOf(u);
            return html`<tr key=${u.id}>
              <td><div className="row" style=${{ gap: '8px', flexWrap: 'nowrap' }}><${Avatar} name=${u.name} src=${u.avatar || null} sm /><div className="stack"><b>${u.name}</b><span className="muted">${u.title}</span></div></div></td>
              <td><span className=${'rolechip role-' + u.persona}>${core.PERSONA_LABEL[u.persona]}</span></td>
              <td className="muted">${u.company}</td>
              <td className="muted">${scopeText(u) || html`<span className="t-bad">Belum ada blok</span>`}</td>
              <td><div className="permchips">${u.perms ? html`<span className="permchip permchip--custom" title="Permission diatur khusus untuk pengguna ini">kustom</span>` : null}${pl.map(pp => html`<span key=${pp} className="permchip" title=${core.PERM_LABEL[pp]}>${pp.replace('sis.', '')}</span>`)}</div></td>
              <td className="r"><span className="row" style=${{ gap: '6px', justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                ${canAdmin ? html`<button type="button" className="icon-btn has-border" data-tour=${u.id === db.users[0].id ? 'edit-access' : null} disabled=${!!why} title=${why || 'Ubah role, cakupan & permission ' + u.name} aria-label=${'Edit akses ' + u.name} onClick=${() => setEdit(u.id)}><${Icon} n="edit" s=${15} /></button>` : null}
                ${canAdmin && u.id !== user.id ? html`<button type="button" className="icon-btn has-border" title=${'Kirim reset password ke ' + u.name} aria-label=${'Reset password ' + u.name} onClick=${() => toast(core.act.adminResetPassword(u.id))}><${Icon} n="key" s=${15} /></button>` : null}
                ${u.id === user.id ? html`<${Chip} tone="ok" sm>Aktif<//>` : html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => switchUser(u.id)}>Lihat sebagai</button>`}
              </span></td>
            </tr>`;
          })}
        </tbody></table></div>
        ${!rows.length ? html`<${Empty} icon="users" title="Tidak ada pengguna yang cocok" />` : null}
      </section>

      <section className="card" data-tour="perm-matrix">
        <div className="card-h">
          <div className="card-h__text" style=${{ flex: 1, minWidth: 0 }}><h2>Paket permission per role</h2><p>${editPk ? 'Mode edit: klik sel untuk memberi atau mencabut permission. Perubahan langsung berlaku ke semua pengguna role itu (kecuali yang memakai permission kustom).' : 'Usulan nama atribut sis.* untuk dikonfigurasi Admin Keycloak Asthara.' + (changedPk.length ? ' ' + changedPk.length + ' role sudah diubah dari default.' : '')}</p></div>
          ${isSuper ? html`<div className="row" style=${{ gap: '8px' }}>
            ${editPk && changedPk.length ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => { if (confirm('Kembalikan paket permission semua role ke default?')) toast(core.act.resetPacks()); }}><${Icon} n="undo" /> Reset default</button>` : null}
            <button type="button" className=${'as-btn as-btn--sm ' + (editPk ? 'as-btn--primary' : 'as-btn--secondary')} data-tour="perm-edit" onClick=${() => setEditPk(!editPk)}><${Icon} n=${editPk ? 'check' : 'edit'} /> ${editPk ? 'Selesai' : 'Edit paket'}</button>
          </div>` : null}
        </div>
        ${!isSuper && canAdmin ? html`<div className="card-tools"><${Note} tone="gold" icon="lock">Hanya Super Admin yang bisa mengubah paket permission role.<//></div>` : null}
        <div className="tbl-wrap"><table className=${'sis permtbl' + (editPk ? ' is-edit' : '')}><thead><tr><th>Permission</th>${personas.map(p => html`<th key=${p} className="c">${core.PERSONA_LABEL[p]}${core.packChanged(p) ? html`<span className="pk-dot" title="Diubah dari default"></span>` : null}</th>`)}</tr></thead><tbody>
          ${perms.map(pp => html`<tr key=${pp}><td><div className="stack"><span className="mono">${pp}</span><span className="muted">${core.PERM_LABEL[pp]}</span></div></td>${personas.map(p => {
            const on = core.packOf(p).indexOf(pp) >= 0;
            const def = core.PACKS[p].indexOf(pp) >= 0;
            if (editPk && p !== 'superadmin') return html`<td key=${p} className="c"><button type="button" className=${'acell' + (on ? ' is-on' : '') + (on !== def ? ' is-diff' : '')} aria-pressed=${on} title=${(on ? 'Cabut ' : 'Beri ') + pp + ' untuk ' + core.PERSONA_LABEL[p] + (on !== def ? ' (berbeda dari default)' : '')} onClick=${() => toast(core.act.setPackPerm(p, pp, !on))}>${on ? '✓' : ''}</button></td>`;
            return html`<td key=${p} className="c">${on ? html`<span className=${'t-ok' + (on !== def ? ' pk-diff' : '')}>✓</span>` : html`<span className=${'muted' + (on !== def ? ' pk-diff' : '')}>·</span>`}</td>`;
          })}</tr>`)}
        </tbody></table></div>
      </section>

      ${edit ? html`<${EditAccessModal} key=${edit} uid=${edit} onClose=${() => setEdit(null)} />` : null}
      ${inv ? html`<${Modal} title="Tambah user" eyebrow="Users & akses" onClose=${() => setInv(null)} foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${() => setInv(null)}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${() => { const r = core.act.inviteUser(inv); toast(r); if (r.ok) setInv(null); }}>Tambah</button><//>`}>
        <div className="stack" style=${{ gap: '12px' }}>
          <${Field} label="Nama lengkap"><input className="inp" value=${inv.name} onInput=${e => setInv(Object.assign({}, inv, { name: e.target.value }))} /><//>
          <${Field} label="Role (paket permission)"><${Select} className="inp" value=${inv.persona} onChange=${e => setInv(Object.assign({}, inv, { persona: e.target.value }))}>${grantable.map(p => html`<option key=${p} value=${p}>${core.PERSONA_LABEL[p]}</option>`)}<//><//>
          ${inv.persona === 'contractor' ? html`<${Field} label="Kontraktor"><${Select} className="inp" value=${inv.contractorId} onChange=${e => setInv(Object.assign({}, inv, { contractorId: e.target.value, company: core.contractorById(e.target.value).name }))}>${db.contractors.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}<//><//>` : html`<${Field} label="Perusahaan"><input className="inp" value=${inv.company} onInput=${e => setInv(Object.assign({}, inv, { company: e.target.value }))} /><//>`}
          <span className="muted">Akun dibuat di Keycloak Asthara oleh Admin Keycloak. Setelah ditambahkan, atur cakupan blok lewat tombol pensil di daftar pengguna.</span>
        </div>
      <//>` : null}
    </div>`;
  }

  /* ——— modal: ubah role, cakupan (ABAC) & permission (RBAC) satu pengguna ——— */
  function EditAccessModal({ uid, onClose }) {
    const { db, user, toast } = useApp();
    const u = db.users.find(x => x.id === uid);
    const isSuper = user.persona === 'superadmin';
    const self = u.id === user.id;
    const allBlocks = core.allBlockIds();
    const [f, setF] = useState(() => ({
      persona: u.persona, title: u.title || '', company: u.company || 'Asthara', contractorId: u.contractorId || (db.contractors[0] || {}).id,
      scope: (u.blocks || []).indexOf('*') >= 0 ? 'all' : 'blocks', blocks: (u.blocks || []).filter(b => b !== '*'),
      permMode: u.perms ? 'custom' : 'pack', perms: (u.perms || core.packOf(u.persona)).slice()
    }));
    const set = (o) => setF(Object.assign({}, f, o));
    const personas = Object.keys(core.PACKS).filter(p => isSuper || ['admin', 'superadmin'].indexOf(p) < 0);
    const pack = core.packOf(f.persona);
    const isSA = f.persona === 'superadmin';
    const isCtr = f.persona === 'contractor';
    const eff = isSA ? core.PACKS.superadmin : f.permMode === 'custom' ? f.perms : pack;
    const togBlock = (b) => set({ blocks: f.blocks.indexOf(b) >= 0 ? f.blocks.filter(x => x !== b) : f.blocks.concat([b]) });
    const togCluster = (c) => { const ids = c.blocks.map(b => c.id + '-' + b); const allOn = ids.every(id => f.blocks.indexOf(id) >= 0); set({ blocks: allOn ? f.blocks.filter(x => ids.indexOf(x) < 0) : Array.from(new Set(f.blocks.concat(ids))) }); };
    const togPerm = (pp) => set({ perms: f.perms.indexOf(pp) >= 0 ? f.perms.filter(x => x !== pp) : f.perms.concat([pp]) });
    function save() {
      const r = core.act.updateUserAccess(u.id, f);
      toast(r);
      if (r.ok) onClose();
    }
    const scopeWarn = !isCtr && !isSA && f.scope === 'blocks' && !f.blocks.length;
    return html`<${Modal} wide title=${'Edit akses · ' + u.name} eyebrow="Users & akses" onClose=${onClose} foot=${html`<${Fragment}>
        <span className="muted acc-foot">Di produksi, perubahan role & permission disinkronkan ke Keycloak Asthara dan tercatat di audit log.</span>
        <button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Batal</button>
        <button type="button" className="as-btn as-btn--primary" onClick=${save}><${Icon} n="check" /> Simpan perubahan</button>
      <//>`}>
      <div className="acc">
        <div className="acc-who">
          <${Avatar} name=${u.name} src=${u.avatar || null} />
          <div className="stack" style=${{ gap: '2px', minWidth: 0 }}><b>${u.name}</b><span className="muted">${u.title} · ${u.company}</span></div>
          ${self ? html`<${Chip} tone="info" sm icon=${false}>Akun Anda<//>` : null}
        </div>

        <section className="acc-sec">
          <div className="acc-sec__h"><span className="acc-sec__n">1</span><div><b>Role</b><span>Menentukan menu, antrean kerja, dan paket permission bawaan.</span></div></div>
          <div className="grid2 acc-grid">
            <${Field} label="Role" hint=${self ? 'Role akun sendiri tidak bisa diubah, supaya tidak terkunci dari halaman ini.' : !isSuper ? 'Role Admin dan Super Admin hanya bisa diberikan Super Admin.' : null}>
              <${Select} className="inp" value=${f.persona} disabled=${self} onChange=${e => { const np = e.target.value, ol = core.PERSONA_LABEL[f.persona]; set({ persona: np, title: !f.title.trim() || f.title.indexOf(ol) === 0 ? core.PERSONA_LABEL[np] + f.title.slice(ol.length) : f.title, perms: core.packOf(np).slice(), permMode: f.permMode === 'custom' && np !== 'superadmin' ? 'custom' : 'pack' }); }}>${personas.map(p => html`<option key=${p} value=${p}>${core.PERSONA_LABEL[p]}</option>`)}<//>
            <//>
            <${Field} label="Jabatan"><input className="inp" value=${f.title} placeholder=${core.PERSONA_LABEL[f.persona]} onInput=${e => set({ title: e.target.value })} /><//>
            ${isCtr ? html`<${Field} label="Kontraktor"><${Select} className="inp" value=${f.contractorId} onChange=${e => set({ contractorId: e.target.value })}>${db.contractors.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}<//><//>`
              : html`<${Field} label="Perusahaan"><input className="inp" value=${f.company} onInput=${e => set({ company: e.target.value })} /><//>`}
          </div>
        </section>

        <section className="acc-sec">
          <div className="acc-sec__h"><span className="acc-sec__n">2</span><div><b>Cakupan (ABAC)</b><span>Blok mana yang bisa dilihat dan diproses pengguna ini.</span></div></div>
          ${isCtr ? html`<${Note} tone="gold" icon="hardhat">Kontraktor otomatis hanya melihat unit, temuan, dan SPK milik <b>${core.contractorById(f.contractorId).name}</b>. Tidak perlu memilih blok.<//>`
            : isSA ? html`<${Note} tone="gold" icon="shield">Super Admin selalu mencakup semua blok.<//>`
            : html`<${Fragment}>
              <div className="seg2 seg2--sm acc-seg" role="radiogroup" aria-label="Cakupan">
                <button type="button" role="radio" aria-checked=${f.scope === 'all'} className=${'seg2__b' + (f.scope === 'all' ? ' is-on-gold' : '')} onClick=${() => set({ scope: 'all' })}><${Icon} n="layers" s=${14} /> Semua blok</button>
                <button type="button" role="radio" aria-checked=${f.scope === 'blocks'} className=${'seg2__b' + (f.scope === 'blocks' ? ' is-on-gold' : '')} onClick=${() => set({ scope: 'blocks' })}><${Icon} n="grid" s=${14} /> Blok tertentu</button>
              </div>
              ${f.scope === 'blocks' ? html`<div className="acc-blocks">
                ${db.clusters.filter(c => c.blocks.length).map(c => {
                  const ids = c.blocks.map(b => c.id + '-' + b);
                  const n = ids.filter(id => f.blocks.indexOf(id) >= 0).length;
                  return html`<div key=${c.id} className="acc-cl">
                    <div className="acc-cl__h"><b>${c.name}</b><span className="muted">${n}/${ids.length} blok</span><button type="button" className="linkish" onClick=${() => togCluster(c)}>${n === ids.length ? 'Lepas semua' : 'Pilih semua'}</button></div>
                    <div className="acc-cl__b">${ids.map(id => { const on = f.blocks.indexOf(id) >= 0; return html`<button key=${id} type="button" className=${'blkchip' + (on ? ' is-on' : '')} aria-pressed=${on} onClick=${() => togBlock(id)}>${on ? html`<${Icon} n="check" s=${13} />` : null}${id}</button>`; })}</div>
                  </div>`;
                })}
                <div className="acc-sum">${f.blocks.length ? f.blocks.length + ' dari ' + allBlocks.length + ' blok dipilih' : ''}</div>
              </div>` : null}
              ${scopeWarn ? html`<${Note} tone="bad" icon="alert">Belum ada blok dipilih: pengguna ini tidak akan melihat antrean apa pun sampai diberi blok.<//>` : null}
            <//>`}
        </section>

        <section className="acc-sec">
          <div className="acc-sec__h"><span className="acc-sec__n">3</span><div><b>Permission (RBAC)</b><span>Aksi yang boleh dilakukan. Biasanya cukup ikut paket role.</span></div></div>
          ${isSA ? html`<${Note} tone="gold" icon="shield">Super Admin memegang semua ${eff.length} permission, termasuk permission baru di masa depan.<//>`
            : html`<${Fragment}>
              <div className="acc-modes">
                <button type="button" className=${'acc-mode' + (f.permMode === 'pack' ? ' is-on' : '')} aria-pressed=${f.permMode === 'pack'} onClick=${() => set({ permMode: 'pack', perms: pack.slice() })}>
                  <span className="acc-mode__r"></span><span><b>Ikut paket ${core.PERSONA_LABEL[f.persona]}</b><span>${pack.length} permission · ikut berubah bila paket role diubah</span></span>
                </button>
                <button type="button" className=${'acc-mode' + (f.permMode === 'custom' ? ' is-on' : '')} aria-pressed=${f.permMode === 'custom'} disabled=${!isSuper || self} title=${!isSuper ? 'Hanya Super Admin' : self ? 'Tidak bisa untuk akun sendiri' : ''} onClick=${() => set({ permMode: 'custom' })}>
                  <span className="acc-mode__r"></span><span><b>Kustom untuk pengguna ini</b><span>${!isSuper ? 'Hanya Super Admin' : self ? 'Tidak bisa untuk akun sendiri' : 'Tambah atau cabut permission tertentu saja'}</span></span>
                </button>
              </div>
              <div className=${'acc-perms' + (f.permMode === 'custom' ? '' : ' is-ro')}>
                ${Object.keys(core.PERM_LABEL).map(pp => {
                  const on = eff.indexOf(pp) >= 0, inPack = pack.indexOf(pp) >= 0;
                  const diff = f.permMode === 'custom' && on !== inPack;
                  return html`<label key=${pp} className=${'acc-perm' + (on ? ' is-on' : '') + (diff ? ' is-diff' : '')}>
                    <input type="checkbox" className="chk" checked=${on} disabled=${f.permMode !== 'custom'} onChange=${() => togPerm(pp)} />
                    <span className="stack" style=${{ gap: '1px', minWidth: 0 }}><span className="mono">${pp}</span><span className="muted">${core.PERM_LABEL[pp]}</span></span>
                    ${diff ? html`<span className="acc-perm__tag">${on ? 'ditambah' : 'dicabut'}</span>` : null}
                  </label>`;
                })}
              </div>
            <//>`}
        </section>
      </div>
    <//>`;
  }

  /* ——————————————————— Audit log ——————————————————— */
  function AuditPage() {
    const { db, toast } = useApp();
    const [q, setQ] = useState('');
    const [act, setAct] = useState('all');
    const [page, setPage] = useState(0);
    if (!core.can('sis.audit.read')) return html`<${Empty} icon="lock" title="Tidak ada akses">Audit log dibaca Admin dan Management.<//>`;
    const actions = Array.from(new Set(db.audit.map(a => a.action))).sort();
    const rows = db.audit.filter(a => (act === 'all' || a.action === act) && (!q || (a.who + ' ' + a.entity + ' ' + a.detail).toLowerCase().indexOf(q.toLowerCase()) >= 0));
    const pg = paginate(rows, page, 30);
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin" title="Audit log" sub="Append-only: setiap perubahan status, koreksi unit, override, perubahan parameter, dan export tercatat dengan pelaku dan waktu. Tidak bisa diubah dari aplikasi.">
        <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => { downloadCsv('sis-audit.csv', ['id', 'waktu', 'pelaku', 'aksi', 'entitas', 'detail'], rows.map(a => [a.id, a.at, a.who, a.action, a.entity, a.detail])); core.act.logExport('audit', rows.length); toast('Export audit ' + rows.length + ' baris.', 'ok'); }}><${Icon} n="download" /> Export CSV</button>
      <//>
      <section className="card">
        <div className="card-tools"><div className="filter-bar">
          <${Field} label="Cari"><input className="inp" value=${q} placeholder="Pelaku, entitas, detail" onInput=${e => { setQ(e.target.value); setPage(0); }} /><//>
          <${Field} label="Aksi"><${Select} className="inp" value=${act} onChange=${e => { setAct(e.target.value); setPage(0); }}><option value="all">Semua</option>${actions.map(a => html`<option key=${a} value=${a}>${a}</option>`)}<//><//>
        </div></div>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Waktu</th><th>Pelaku</th><th>Aksi</th><th>Entitas</th><th>Detail</th></tr></thead><tbody>
          ${pg.rows.map(a => html`<tr key=${a.id}><td className="muted nowrap">${U.fmtDT(a.at)}</td><td>${a.who}</td><td><span className="mono permchip">${a.action}</span></td><td className="mono">${a.entity}</td><td>${a.detail}</td></tr>`)}
        </tbody></table></div>
        ${!pg.rows.length ? html`<${Empty} icon="history" title="Belum ada aktivitas" />` : null}
        <${Pager} pg=${pg} label="kejadian" onChange=${setPage} />
      </section>
    </div>`;
  }

  /* ——————————————————— Panduan demo & simulasi ——————————————————— */
  const FLOW = [
    { phase: '01 Siapkan', steps: [
      ['01', 'Tipe rumah & template', 'Prasyarat master inspeksi, bobot total 100%', 'u9', 'admin-template'],
      ['02', 'SPK & unit masuk SIS', 'Tarik otomatis tiap malam atau import Excel', 'u9', 'admin-sync'],
      ['03', 'Unit muncul di dashboard', 'Dibagi ke inspector 10–20 unit', 'u6', 'dashboard']] },
    { phase: '02 Permit tahap (gate)', steps: [
      ['04', 'Serahkan & unggah permit', 'Semi-paralel dengan persiapan', 'u1', 'permits', { tab: 'gate' }],
      ['05', 'Verifikasi & tanggal expiry', 'Tahap terbuka untuk inspeksi', 'u5', 'permits', { tab: 'gate' }],
      ['06', 'Pengingat & penguncian', 'H-30/14/7, expired → tahap terkunci', 'u5', 'permits', { tab: 'soon' }]] },
    { phase: '03 Inspeksi progres & quality', steps: [
      ['07', 'Pilih unit saya', 'Gate permit terlihat per unit', 'u1', 'inspect'],
      ['08', 'Checklist kuantitas & quality', 'Volume → persen, foto bukti, undo', 'u1', 'inspect'],
      ['09', 'Mode offline', 'Antrean di perangkat, sinkron saat online', 'u1', 'inspect']] },
    { phase: '04 Review', steps: [
      ['10', 'Review inspeksi', 'Approve hanya bila permit valid', 'u2', 'review'],
      ['11', 'Matrix & progres diakui', 'Defect menahan pengakuan progres', 'u2', 'units']] },
    { phase: '05 Perbaikan defect', steps: [
      ['12', 'Cetak daftar defect', 'QC Supervisor → kontraktor', 'u2', 'findings', { status: 'Open' }],
      ['13', 'Kontraktor menerima temuan', 'Email/WhatsApp (belum diputuskan)', 'u8', 'notifications'],
      ['14', 'Catat perbaikan', 'Atas nama kontraktor', 'u1', 'findings', { status: 'Assigned' }],
      ['15', 'Re-inspeksi', 'Pass menutup, Fail kembali', 'u2', 'review', { tab: 'reinspect' }]] },
    { phase: '06 HSE paralel', steps: [
      ['16', 'Inspeksi HSE', 'Terjadwal/mendadak, checklist berbobot', 'u4', 'inspect'],
      ['17', 'Skor HSE kontraktor', 'Rata-rata 30 hari, ambang', 'u4', 'hse']] },
    { phase: '07 Termin SPK & ST1', steps: [
      ['18', 'Status termin per SPK', 'Progres, defect, skor HSE', 'u7', 'termin', { tab: 'blocked' }],
      ['19', 'Catat sertifikat QS', 'Sertifikat terbit di luar SIS', 'u7', 'termin', { tab: 'ready' }],
      ['20', 'Unit siap ST1', '100%, nol defect, permit lengkap', 'u6', 'units', { status: 'ready_st1' }],
      ['21', 'Handovery ST1', 'Dikirim otomatis di Phase 2', 'u6', 'units', { status: 'ready_st1' }]] }
  ];
  function DemoModal({ onClose }) {
    const { db, user, switchUser, go, toast, setUnitFilter } = useApp();
    const [days, setDays] = useState(1);
    function open(st) {
      switchUser(st[3], true);
      onClose();
      if (st[4] === 'units' && st[5] && st[5].status) { setUnitFilter({ status: st[5].status }); go('units'); return; }
      go(st[4], null, st[5] || null);
    }
    return html`<${Modal} title="Panduan demo & simulasi" eyebrow="Prototype Synetica" onClose=${onClose} xwide>
      <div className="demo-grid">
        <div className="stack" style=${{ gap: '14px' }}>
          <${Card} title="Waktu simulasi" sub="Majukan tanggal untuk mendemokan pengingat expiry, permit expired, temuan lewat due date, dan eskalasi review.">
            <div className="simclock"><${Icon} n="calendar" s=${18} /><b>${U.fmtDate(db.today)}</b><span className="muted">job terakhir ${U.fmtDT(db.meta.lastJob)}</span></div>
            <div className="row" style=${{ marginTop: '10px' }}>
              <${Select} className="select-sm" value=${days} onChange=${e => setDays(Number(e.target.value))}><option value="1">+1 hari</option><option value="3">+3 hari</option><option value="7">+7 hari</option><option value="14">+14 hari</option><//>
              <button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => toast(core.act.advanceDays(days))}><${Icon} n="play" /> Majukan & jalankan job</button>
              <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.runDailyJob())}>Jalankan job hari ini</button>
            </div>
          <//>
          <${Card} title="Data demo" sub="Semua perubahan tersimpan di browser ini (localStorage) dan tetap ada setelah refresh.">
            <button type="button" className="as-btn as-btn--danger as-btn--sm" onClick=${() => { if (window.confirm('Reset semua data demo ke kondisi awal? Draft inspeksi di perangkat ikut dihapus.')) { Object.keys(localStorage).filter(k => k.indexOf('sis_draft') === 0 || k.indexOf('sis_recent') === 0 || k.indexOf('sis_outbox') === 0 || k === 'sis_offline_sim').forEach(k => localStorage.removeItem(k)); core.resetDemo(); toast('Data demo direset.', 'ok'); onClose(); } }}><${Icon} n="refresh" /> Reset data demo</button>
          <//>
          <${Note} tone="info">Persona aktif: <b>${user.name}</b> · ${core.PERSONA_LABEL[user.persona]}. Klik langkah di kanan untuk otomatis berganti persona dan membuka layar yang tepat.<//>
        </div>
        <div className="flowguide">
          ${FLOW.map(ph => html`<div key=${ph.phase} className="flowguide__ph"><span className="cap">${ph.phase}</span>
            ${ph.steps.map(st => { const u = db.users.find(x => x.id === st[3]); return html`<button key=${st[0]} type="button" className="flowstep" onClick=${() => open(st)}>
              <span className="flowstep__n">${st[0]}</span>
              <span className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}><b>${st[1]}</b><span className="muted">${st[2]}</span></span>
              <span className="flowstep__who">${u ? core.PERSONA_LABEL[u.persona] : ''}</span>
              <${Icon} n="chevR" s=${14} />
            </button>`; })}
          </div>`)}
        </div>
      </div>
    <//>`;
  }

  SIS.pages = Object.assign(SIS.pages || {}, { AdminTemplate, AdminSync, AdminAssign, UsersPage, AuditPage, DemoModal });
})(typeof window !== 'undefined' ? window : globalThis);
