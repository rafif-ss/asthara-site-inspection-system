/* Asthara SIS · Admin: template & bobot, sinkronisasi/import, assignment & parameter, users, audit, panduan demo */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, useApp, Chip, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Modal, Field, downloadCsv, Avatar } = SIS.ui;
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
      <${PageHead} eyebrow="Admin · langkah 01" title="Tipe rumah & template" sub="Tipe rumah menentukan tahapan, bobot, item WBS, checklist quality, kontrol HSE, dan permit wajib. Template berversi: unit yang sedang berjalan tetap memakai versi saat SPK ditarik." />
      ${!canEdit ? html`<${NoAdmin} perm="sis.template.manage" />` : null}
      <${Pills} value=${ht} onChange=${setHt} items=${db.houseTypes.map(h => ({ k: h.id, label: h.name, count: db.units.filter(u => u.houseTypeId === h.id).length }))} />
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
              <button type="button" className="as-btn as-btn--primary as-btn--sm" disabled=${!ok} title=${ok ? 'Publikasikan template' : 'Total bobot harus tepat 100%'} onClick=${() => toast(core.act.publishTemplate(t.id))}><${Icon} n="send" /> Publish v${t.version}</button>` : null}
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
          actions=${canAdmin ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => toast(core.act.runSync())}><${Icon} n="refresh" /> Sync sekarang</button>` : null}>
          <dl className="attrs">
            <dt>Terakhir sinkron</dt><dd>${U.fmtDT(db.meta.lastSync)}</dd>
            <dt>Hasil</dt><dd>${r.accepted || 0} unit diterima · ${r.rejected || 0} ditolak · ${r.spk || 0} SPK baru</dd>
            <dt>Jadwal</dt><dd>Harian 02.00 WIB + tombol manual</dd>
            <dt>Aturan</dt><dd>Upsert idempoten per kode unit & nomor SPK. Data yang hilang dari sumber ditandai tidak aktif, tidak dihapus.</dd>
          </dl>
        <//>
        <${Card} title="Import CSV (cadangan)" sub="Kolom: spk_no, kontraktor, kode_unit, cluster, blok, tipe_rumah."
          actions=${html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${dlTemplate}><${Icon} n="download" /> Template CSV</button>`}>
          <div className="stack" style=${{ gap: '10px' }}>
            <input className="inp inp-file" type="file" accept=".csv,text/csv" disabled=${!canAdmin} onChange=${onFile} />
            <textarea className="as-textarea mono" style=${{ minHeight: '110px' }} value=${text} disabled=${!canAdmin} placeholder=${'Atau tempel isi CSV di sini\n' + CSV_TEMPLATE} onInput=${e => setText(e.target.value)}></textarea>
            <div className="row">
              <button type="button" className="as-btn as-btn--primary as-btn--sm" disabled=${!canAdmin || !text.trim()} onClick=${() => { const res = core.act.importCsv(text, fname || 'Tempel CSV'); toast(res); if (res.ok) { setText(''); setFname(''); } }}><${Icon} n="upload" /> Proses import</button>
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
    const { db, toast } = useApp();
    const canAdmin = core.can('sis.admin');
    const blocks = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []);
    const people = db.users.filter(u => u.persona === 'supervisor' || u.persona === 'inspector');
    const p = db.params;
    const [form, setForm] = useState(() => JSON.parse(JSON.stringify(p)));
    const [remText, setRemText] = useState(p.reminderDays.join(', '));
    const set = (k, v) => setForm(Object.assign({}, form, { [k]: v }));
    function save() {
      const rem = remText.split(/[,\s]+/).map(Number).filter(n => n > 0 && n <= 120);
      if (!rem.length) { toast('Isi minimal satu hari pengingat.', 'bad'); return; }
      const keys = ['hseThreshold', 'hseFormula', 'hsePenalty', 'undoSeconds', 'gpsRadiusM', 'reviewSlaHours', 'dueDays', 'escalateAttempts'];
      let changed = 0;
      keys.forEach(k => { if (JSON.stringify(form[k]) !== JSON.stringify(db.params[k])) { core.act.setParam(k, form[k]); changed++; } });
      if (JSON.stringify(rem) !== JSON.stringify(db.params.reminderDays)) { core.act.setParam('reminderDays', rem); changed++; }
      toast(changed ? changed + ' parameter disimpan. Status tahapan dan sinyal termin dihitung ulang.' : 'Tidak ada perubahan.', changed ? 'ok' : 'ink');
    }
    const num = (k, min, max) => html`<input className="inp" type="number" min=${min} max=${max} value=${form[k]} disabled=${!canAdmin} onInput=${e => set(k, Number(e.target.value))} />`;
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin" title="Assignment blok & parameter" sub="Lapisan kedua akses: permission dari Keycloak menentukan aksi, assignment blok menentukan cakupan. QC Supervisor hanya mereview blok yang ditugaskan." />
      ${!canAdmin ? html`<${NoAdmin} />` : null}
      <${Card} flush title="Assignment blok" sub="Klik sel untuk menambah atau melepas blok. Blok tanpa QC Supervisor tidak punya pe-review.">
        <div className="tbl-wrap"><table className="sis assign"><thead><tr><th>Pengguna</th>${blocks.map(b => html`<th key=${b} className="c">${b}${!core.supervisorsOf(b).length ? html`<span className="t-bad"> !</span>` : null}</th>`)}</tr></thead><tbody>
          ${people.map(u => html`<tr key=${u.id}><td><div className="row" style=${{ gap: '8px', flexWrap: 'nowrap' }}><${Avatar} name=${u.name} sm /><div className="stack"><b>${u.name}</b><span className="muted">${core.PERSONA_LABEL[u.persona]}</span></div></div></td>
            ${blocks.map(b => { const on = (u.blocks || []).indexOf(b) >= 0; return html`<td key=${b} className="c"><button type="button" className=${'acell' + (on ? ' is-on' : '')} disabled=${!canAdmin} aria-pressed=${on} aria-label=${(on ? 'Lepas ' : 'Tugaskan ') + b + ' untuk ' + u.name} onClick=${() => toast(core.act.toggleBlock(u.id, b))}>${on ? '✓' : ''}</button></td>`; })}
          </tr>`)}
        </tbody></table></div>
      <//>
      <${Card} title="Parameter aturan" sub="Nilai di bawah adalah usulan Synetica dan menunggu keputusan tim Project dan HSE. Perubahan tercatat di audit log."
        actions=${canAdmin ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${save}><${Icon} n="check" /> Simpan parameter</button>` : null}>
        <div className="paramgrid">
          <fieldset className="pset"><legend>HSE</legend>
            <${Field} label="Ambang skor HSE (penahan termin)">${num('hseThreshold', 0, 100)}<//>
            <div className="field"><span className="field__label">Rumus skor</span>
              <label className="radio"><input type="radio" name="hf" checked=${form.hseFormula === 'A'} disabled=${!canAdmin} onChange=${() => set('hseFormula', 'A')} /> A · kontrol Aman ÷ kontrol diperiksa × 100</label>
              <label className="radio"><input type="radio" name="hf" checked=${form.hseFormula === 'B'} disabled=${!canAdmin} onChange=${() => set('hseFormula', 'B')} /> B · 100 − Σ penalti temuan HSE terbuka</label>
            </div>
            ${form.hseFormula === 'B' ? html`<div className="row">${['Critical', 'Major', 'Minor'].map(s => html`<${Field} key=${s} label=${'Penalti ' + s}><input className="inp" type="number" min="0" max="100" value=${form.hsePenalty[s]} disabled=${!canAdmin} onInput=${e => set('hsePenalty', Object.assign({}, form.hsePenalty, { [s]: Number(e.target.value) }))} /><//>`)}</div>` : null}
          </fieldset>
          <fieldset className="pset"><legend>Temuan & review</legend>
            <div className="row">${['Critical', 'Major', 'Minor'].map(s => html`<${Field} key=${s} label=${'Due ' + s + ' (hari)'}><input className="inp" type="number" min="1" max="60" value=${form.dueDays[s]} disabled=${!canAdmin} onInput=${e => set('dueDays', Object.assign({}, form.dueDays, { [s]: Number(e.target.value) }))} /><//>`)}</div>
            <${Field} label="Eskalasi ke Management setelah gagal re-inspeksi (kali)">${num('escalateAttempts', 1, 10)}<//>
            <${Field} label="SLA review supervisor (jam)">${num('reviewSlaHours', 1, 168)}<//>
          </fieldset>
          <fieldset className="pset"><legend>Lapangan & permit</legend>
            <${Field} label="Pengingat expiry (hari sebelum, pisahkan koma)"><input className="inp" value=${remText} disabled=${!canAdmin} onInput=${e => setRemText(e.target.value)} /><//>
            <${Field} label="Jendela undo setelah submit (detik)">${num('undoSeconds', 3, 60)}<//>
            <${Field} label="Radius GPS foto dari patok (meter)">${num('gpsRadiusM', 10, 500)}<//>
          </fieldset>
        </div>
      <//>
    </div>`;
  }

  /* ——————————————————— Users & akses ——————————————————— */
  function UsersPage() {
    const { db, user, switchUser, toast } = useApp();
    const [inv, setInv] = useState(null);
    const personas = Object.keys(core.PACKS);
    const perms = Object.keys(core.PERM_LABEL);
    return html`<div className="page-stack">
      <${PageHead} eyebrow="Admin" title="Users & akses" sub="Login lewat SSO Keycloak Asthara. Role adalah paket permission (ABAC), akses sebenarnya dibaca dari atribut token. Pakai Lihat sebagai untuk mendemokan tiap persona.">
        ${core.can('sis.admin') ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => setInv({ name: '', persona: 'inspector', company: 'Asthara', contractorId: 'CTR-01' })}><${Icon} n="plus" /> Tambah user</button>` : null}
      <//>
      <${Card} flush title="Pengguna" sub=${db.users.length + ' pengguna'}>
        <div className="tbl-wrap"><table className="sis"><thead><tr><th>Nama</th><th>Persona</th><th>Perusahaan</th><th>Cakupan</th><th>Permission</th><th></th></tr></thead><tbody>
          ${db.users.map(u => html`<tr key=${u.id}>
            <td><div className="row" style=${{ gap: '8px', flexWrap: 'nowrap' }}><${Avatar} name=${u.name} sm /><div className="stack"><b>${u.name}</b><span className="muted">${u.title}</span></div></div></td>
            <td>${core.PERSONA_LABEL[u.persona]}</td><td className="muted">${u.company}</td>
            <td className="muted">${u.persona === 'contractor' ? 'SPK ' + core.contractorById(u.contractorId).name : (u.blocks || []).indexOf('*') >= 0 ? 'Semua blok' : (u.blocks || []).join(', ') || html`<span className="t-bad">Belum ada blok</span>`}</td>
            <td><div className="permchips">${core.permsOf(u).map(pp => html`<span key=${pp} className="permchip" title=${core.PERM_LABEL[pp]}>${pp.replace('sis.', '')}</span>`)}</div></td>
            <td className="r">${u.id === user.id ? html`<${Chip} tone="ok" sm>Aktif<//>` : html`<button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => switchUser(u.id)}>Lihat sebagai</button>`}</td>
          </tr>`)}
        </tbody></table></div>
      <//>
      <${Card} flush title="Paket permission per persona" sub="Usulan nama atribut sis.* untuk dikonfigurasi Admin Keycloak Asthara.">
        <div className="tbl-wrap"><table className="sis permtbl"><thead><tr><th>Permission</th>${personas.map(p => html`<th key=${p} className="c">${core.PERSONA_LABEL[p]}</th>`)}</tr></thead><tbody>
          ${perms.map(pp => html`<tr key=${pp}><td><div className="stack"><span className="mono">${pp}</span><span className="muted">${core.PERM_LABEL[pp]}</span></div></td>${personas.map(p => html`<td key=${p} className="c">${core.PACKS[p].indexOf(pp) >= 0 ? html`<span className="t-ok">✓</span>` : html`<span className="muted">·</span>`}</td>`)}</tr>`)}
        </tbody></table></div>
      <//>
      ${inv ? html`<${Modal} title="Tambah user" eyebrow="Users & akses" onClose=${() => setInv(null)} foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${() => setInv(null)}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${() => { const r = core.act.inviteUser(inv); toast(r); if (r.ok) setInv(null); }}>Tambah</button><//>`}>
        <div className="stack" style=${{ gap: '12px' }}>
          <${Field} label="Nama lengkap"><input className="inp" value=${inv.name} onInput=${e => setInv(Object.assign({}, inv, { name: e.target.value }))} /><//>
          <${Field} label="Persona (paket permission)"><select className="inp" value=${inv.persona} onChange=${e => setInv(Object.assign({}, inv, { persona: e.target.value }))}>${personas.map(p => html`<option key=${p} value=${p}>${core.PERSONA_LABEL[p]}</option>`)}</select><//>
          ${inv.persona === 'contractor' ? html`<${Field} label="Kontraktor"><select className="inp" value=${inv.contractorId} onChange=${e => setInv(Object.assign({}, inv, { contractorId: e.target.value, company: core.contractorById(e.target.value).name }))}>${db.contractors.map(c => html`<option key=${c.id} value=${c.id}>${c.name}</option>`)}</select><//>` : html`<${Field} label="Perusahaan"><input className="inp" value=${inv.company} onInput=${e => setInv(Object.assign({}, inv, { company: e.target.value }))} /><//>`}
          <span className="muted">Akun dibuat di Keycloak Asthara oleh Admin Keycloak. Untuk Inspector dan QC Supervisor, atur blok di Assignment.</span>
        </div>
      <//>` : null}
    </div>`;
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
          <${Field} label="Aksi"><select className="inp" value=${act} onChange=${e => { setAct(e.target.value); setPage(0); }}><option value="all">Semua</option>${actions.map(a => html`<option key=${a} value=${a}>${a}</option>`)}</select><//>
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
      ['01', 'Publikasikan template', 'Tipe rumah, 21 tahapan, bobot total 100%', 'u9', 'admin-template'],
      ['02', 'SPK terbit', 'Sistem SPK Asthara (disimulasikan oleh Sync)', 'u9', 'admin-sync'],
      ['03', 'Tarik SPK dan unit', 'Tiap malam, atau import Excel/CSV', 'u9', 'admin-sync'],
      ['04', 'Unit muncul di dashboard', 'Semua tahapan Not started', 'u6', 'dashboard']] },
    { phase: '02 Inspeksi', steps: [
      ['05', 'Pilih dan konfirmasi unit', 'Cek GPS foto, bisa dibatalkan', 'u1', 'inspect'],
      ['06', 'Catat progress dan quality', 'Persen tahapan, checklist, foto', 'u1', 'inspect'],
      ['08', 'Inspeksi HSE', 'Temuan menurunkan skor', 'u4', 'inspect'],
      ['09', 'Simpan ke antrean review', 'Log audit, belum masuk progress', 'u9', 'audit']] },
    { phase: '03 Review', steps: [
      ['07', 'Antrean review masuk', 'Per blok yang dipegang', 'u2', 'review'],
      ['10', 'Review inspeksi', 'Approve, atau tolak dengan alasan', 'u2', 'review'],
      ['11', 'Matrix unit diperbarui', 'Progress unit dari bobot', 'u2', 'units']] },
    { phase: '04 Perbaikan', steps: [
      ['12', 'Kontraktor terima notifikasi temuan', 'Email, foto, dan lokasi', 'u8', 'notifications'],
      ['13', 'Perbaiki di lapangan', 'Kontraktor melihat temuan (view-only)', 'u8', 'findings'],
      ['14', 'Catat perbaikan', 'Inspector atas nama kontraktor', 'u1', 'findings', { status: 'Assigned' }],
      ['15', 'Re-inspeksi', 'Pass menutup, Fail kembali', 'u2', 'review', { tab: 'reinspect' }],
      ['16', 'Temuan ditutup', 'Status tahapan dihitung ulang', 'u2', 'findings', { status: 'Closed' }]] },
    { phase: '05 Permit dan HSE', steps: [
      ['17', 'Serahkan dokumen permit', 'Diunggah tim Asthara sesuai mapping', 'u1', 'permits', { tab: 'missing' }],
      ['18', 'Unggah dan verifikasi', 'Validitas dan tanggal expiry', 'u5', 'permits', { tab: 'queue' }],
      ['19', 'Pengingat expiry', 'Job harian H-30, H-14, H-7', 'u5', 'permits', { tab: 'soon' }],
      ['20', 'Pantau dan eskalasi', 'HSE, permit, temuan Critical', 'u6', 'notifications']] },
    { phase: '06 Termin dan ST1', steps: [
      ['21', 'Cek status termin', 'Progress, skor HSE, permit', 'u7', 'termin', { tab: 'blocked' }],
      ['22', 'Lihat termin siap diajukan', 'QS terbitkan sertifikat di luar SIS', 'u7', 'termin', { tab: 'ready' }],
      ['23', 'Unit siap ST1', '100%, nol temuan, permit valid', 'u6', 'units', { status: 'ready_st1' }],
      ['24', 'Handovery ST1', 'Dikirim otomatis di Phase 2', 'u6', 'units', { status: 'ready_st1' }]] }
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
              <select className="select-sm" value=${days} onChange=${e => setDays(Number(e.target.value))}><option value="1">+1 hari</option><option value="3">+3 hari</option><option value="7">+7 hari</option><option value="14">+14 hari</option></select>
              <button type="button" className="as-btn as-btn--primary as-btn--sm" onClick=${() => toast(core.act.advanceDays(days))}><${Icon} n="play" /> Majukan & jalankan job</button>
              <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.runDailyJob())}>Jalankan job hari ini</button>
            </div>
          <//>
          <${Card} title="Data demo" sub="Semua perubahan tersimpan di browser ini (localStorage) dan tetap ada setelah refresh.">
            <button type="button" className="as-btn as-btn--danger as-btn--sm" onClick=${() => { if (window.confirm('Reset semua data demo ke kondisi awal? Draft inspeksi di perangkat ikut dihapus.')) { Object.keys(localStorage).filter(k => k.indexOf('sis_draft') === 0 || k.indexOf('sis_recent') === 0).forEach(k => localStorage.removeItem(k)); core.resetDemo(); toast('Data demo direset.', 'ok'); onClose(); } }}><${Icon} n="refresh" /> Reset data demo</button>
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
