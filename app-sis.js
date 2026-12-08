/* Asthara SIS · shell aplikasi: login SSO (preview persona), sidebar, topbar, bottom nav, router, overlay */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, AppCtx, Chip, Toasts, Avatar, Empty, Modal, Tabs, Field, Note, Trio, Linear, BootScreen, useBusy } = SIS.ui;
  /* layar boot statis (#sis-boot di HTML) dilepas setelah React siap, minimal ~0,9 dtk agar tidak berkedip */
  function releaseBoot() {
    const el = document.getElementById('sis-boot');
    if (!el || el.classList.contains('is-out')) return;
    const wait = Math.max(0, 900 - (g.performance ? g.performance.now() : 0));
    setTimeout(() => { el.classList.add('is-out'); setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 360); }, wait);
  }
  const P = SIS.pages;
  const { useState, useEffect, useRef, useCallback, Fragment } = React;
  const U = core.util;
  const SESSION_KEY = 'sis_asthara_session_v4';
  const OUTBOX_KEY = 'sis_outbox_v5';

  function loadSession() { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null') || {}; } catch (e) { return {}; } }
  function saveSession(s) { try { localStorage.setItem(SESSION_KEY, JSON.stringify(s)); } catch (e) { /* ignore */ } }
  function parseHash() {
    const h = (location.hash || '').replace(/^#\/?/, '');
    if (!h) return { route: 'dashboard', rid: null, ropts: null };
    const [path, qs] = h.split('?');
    const parts = path.split('/').map(decodeURIComponent);
    const ropts = {};
    (qs || '').split('&').filter(Boolean).forEach(kv => { const [k, v] = kv.split('='); ropts[decodeURIComponent(k)] = decodeURIComponent(v || ''); });
    return { route: parts[0] || 'dashboard', rid: parts[1] || null, ropts: Object.keys(ropts).length ? ropts : null };
  }
  function buildHash(route, rid, opts) {
    let h = '#/' + route + (rid ? '/' + encodeURIComponent(rid) : '');
    const q = opts ? Object.keys(opts).filter(k => opts[k] != null && opts[k] !== '').map(k => encodeURIComponent(k) + '=' + encodeURIComponent(opts[k])) : [];
    return h + (q.length ? '?' + q.join('&') : '');
  }
  const TITLES = {
    dashboard: 'Dashboard', units: 'Units', unit: 'Unit', inspect: 'Inspeksi lapangan', review: 'Review queue', findings: 'Temuan',
    permits: 'Permit vault', spk: 'SPK', termin: 'Status termin', hse: 'HSE kontraktor', reports: 'Laporan', notifications: 'Notifikasi',
    'admin-template': 'Template & bobot', 'admin-sync': 'Sinkronisasi & unit', 'admin-assign': 'Assignment & parameter', users: 'Users & akses', audit: 'Audit log'
  };

  /* ——————————————————— Login ——————————————————— */
  function Login({ onEnter, onForgot, signing }) {
    const db = core.db;
    const [sel, setSel] = useState(loadSession().userId || 'u1');
    const groups = [
      ['Lapangan', ['inspector', 'hse']], ['Review & dokumen', ['supervisor', 'permit']],
      ['Pemantauan & keuangan', ['management', 'finance', 'contractor']], ['Administrasi', ['admin', 'superadmin']]
    ];
    const units = db.units.length, spk = db.spks.length;
    return html`<div className="login">
      <div className="login-hero" style=${{ backgroundImage: 'url(./assets/skyscraper2.jpg)' }}>
        <div className="row" style=${{ gap: '12px' }}>
          <img src="./assets/logo-mark-color.png" alt="" width="42" height="42" />
          <div><div className="lh-word">ASTHARA</div><div className="lh-script">Site Inspection</div></div>
        </div>
        <div>
          <div className="lh-eyebrow">Site Inspection System</div>
          <div className="lh-title">Satu catatan per unit, dari SPK terbit sampai siap ST1.</div>
          <p className="lh-sub">Progress, quality, HSE, dan permit per tahapan dalam satu layar. Pembayaran kontraktor mengikuti bukti, bukan klaim progress.</p>
          <div className="login-hero-stats">
            <div className="login-hero-stat"><b>${units}</b><span>Unit di SIS</span></div>
            <div className="login-hero-stat"><b>${spk}</b><span>SPK aktif</span></div>
            <div className="login-hero-stat"><b>${db.houseTypes.length}</b><span>Tipe rumah</span></div>
          </div>
        </div>
        <div className="lh-foot">${db.meta.project} · ${db.meta.city} · Prototype Synetica</div>
      </div>
      <div className="login-panel">
        <div className="login-box">
          <div className="row" style=${{ gap: '10px', marginBottom: '22px' }}>
            <img src="./assets/logo-mark-color.png" alt="" width="36" />
            <div><div className="lh-word" style=${{ color: 'var(--as-ink)', fontSize: '12px' }}>ASTHARA</div><div className="lh-script" style=${{ color: 'var(--as-gold-deep)', fontSize: '22px' }}>Site Inspection</div></div>
          </div>
          <h1 className="login-h">Masuk</h1>
          <p className="muted" style=${{ margin: '0 0 16px' }}>Login memakai akun SSO Keycloak Asthara yang sama dengan Handovery. Di prototype ini, pilih persona dulu.</p>
          <button type="button" className="as-btn as-btn--primary as-btn--lg" style=${{ width: '100%', justifyContent: 'center' }} disabled=${!!signing} aria-busy=${signing ? 'true' : 'false'} onClick=${() => onEnter(sel)}>${signing ? html`<${Trio} label="Menghubungkan SSO" /> Menghubungkan SSO Asthara…` : html`<${Icon} n="lock" /> Masuk dengan SSO Asthara`}</button>
          <div className="login-forgot"><button type="button" className="linkish" onClick=${onForgot}>Lupa password?</button></div>
          <div className="login-sep"><span>Persona prototype</span></div>
          ${groups.map(([label, ps]) => html`<div key=${label} className="pgroup"><span className="cap">${label}</span>
            ${db.users.filter(u => ps.indexOf(u.persona) >= 0).map(u => html`<button key=${u.id} type="button" className="person-card" aria-pressed=${sel === u.id} onClick=${() => setSel(u.id)} onDoubleClick=${() => !signing && onEnter(u.id)}>
              <${Avatar} name=${u.name} tone=${sel === u.id ? 'solid' : 'gold'} />
              <span className="stack" style=${{ flex: 1, minWidth: 0, gap: '1px' }}><b>${u.name}</b><span className="muted">${u.title}</span></span>
              <span className="permchip">${core.PERSONA_LABEL[u.persona]}</span>
            </button>`)}
          </div>`)}
          <div className="footer-note">Kontraktor view-only di MVP · Data demo tersimpan di browser ini sampai di-reset.</div>
        </div>
      </div>
    </div>`;
  }

  /* ——————————————————— Sidebar ———————————————————
     Urutan: brand → project (township) → menu utama → modul → kartu pengguna (menu akun & keluar).
     Bisa diciutkan menjadi ikon saja di laptop (tombol di header); di ponsel tetap berupa drawer. */
  function Sidebar({ route, go, user, counts, open, onClose, collapsed, onAccount, onLogout, onHelp, onInstall }) {
    const can = core.can;
    const db = core.db;
    const [um, setUm] = useState(false);
    const [pm, setPm] = useState(false);
    const tip = (label) => (collapsed ? label : undefined);
    const badge = (count, hot) => (count ? html`<span className=${'as-sidebar__count' + (hot ? ' hot' : '')}>${count > 999 ? '999+' : count}</span>` : null);
    const link = (r, icon, label, count, hot) => html`<button type="button" data-tour=${'nav-' + r} className="as-sidebar__link" title=${tip(label)} aria-label=${collapsed ? label : undefined} aria-current=${route === r || (r === 'units' && route === 'unit') ? 'page' : undefined} onClick=${() => { go(r); onClose(); }}>
      <${Icon} n=${icon} s=${16} /><span className="as-sidebar__label">${label}</span>${badge(count, hot)}
    </button>`;
    const sub = (r, icon, label, count, hot) => html`<button type="button" data-tour=${'nav-' + r} className="as-sidebar__sublink" title=${tip(label)} aria-label=${collapsed ? label : undefined} aria-current=${route === r ? 'page' : undefined} onClick=${() => { go(r); onClose(); }}>
      <span className="sb-ic"><${Icon} n=${icon} s=${16} /></span><span className="sb-t">${label}</span>${badge(count, hot)}
    </button>`;
    const section = (icon, label, body) => html`<div className="as-sidebar__section">
      <div className="as-sidebar__section-head"><${Icon} n=${icon} s=${16} /><span className="as-sidebar__label">${label}</span></div>
      <div className="as-sidebar__section-body">${body}</div>
    </div>`;
    const showAdmin = can('sis.admin') || can('sis.template.manage') || can('sis.audit.read');
    const unitsOf = (cid) => db.units.filter(u => u.clusterId === cid).length;
    const closeMenus = () => { setUm(false); setPm(false); };
    return html`<${Fragment}>
      ${open ? html`<button type="button" className="side-scrim" aria-label="Tutup menu" onClick=${onClose}></button>` : null}
      ${um || pm ? html`<button type="button" className="sb-scrim" aria-label="Tutup menu" onClick=${closeMenus}></button>` : null}
      <aside className=${'as-sidebar' + (open ? ' is-open' : '') + (collapsed ? ' is-collapsed' : '')} aria-label="Navigasi utama">
        <button type="button" className="as-sidebar__brand" title="Asthara Site Inspection · Dashboard" onClick=${() => { go('dashboard'); onClose(); }}>
          <img className="as-sidebar__mark" src="./assets/logo-mark-color.png" alt="" width="40" height="40" />
          <span className="as-sidebar__brand-text"><span className="as-sidebar__wordmark">ASTHARA</span><span className="as-sidebar__product">Site Inspection</span></span>
        </button>

        <div className="sb-pop-wrap">
          <button type="button" className="as-sidebar__context" title=${tip('Project · ' + db.meta.project)} aria-expanded=${pm} onClick=${() => { setUm(false); setPm(!pm); }}>
            <${Icon} n="building" s=${16} />
            <span className="as-sidebar__context-text"><span className="as-sidebar__context-caption">Project · township</span><span className="as-sidebar__context-name">${db.meta.project}</span></span>
            <span className="ctx-chev"><${Icon} n="chevsUD" s=${14} /></span>
          </button>
          ${pm ? html`<div className="sb-pop sb-pop--down" role="menu">
            <div className="sb-pop__h">Pilih project</div>
            <button type="button" className="sb-pop__i is-on" onClick=${() => { closeMenus(); go('dashboard'); onClose(); }}>
              <${Icon} n="building" s=${16} /><span className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}><b>${db.meta.project}</b><span>${db.meta.city} · ${db.units.length} unit</span></span><${Icon} n="check" s=${14} />
            </button>
            <div className="sb-pop__list">${db.clusters.map(c => html`<div key=${c.id} className="sb-pop__row"><span>${c.name}</span><span>${c.status === 'planned' ? 'rencana' : unitsOf(c.id) + ' unit'}</span></div>`)}</div>
            <div className="sb-pop__note">Project lain akan muncul di sini bila akun Anda punya akses.</div>
          </div>` : null}
        </div>

        <nav className="as-sidebar__nav" aria-label="Menu utama">
          ${link('dashboard', 'dashboard', 'Dashboard')}
          ${link('units', 'layers', 'Units', counts.units)}
          ${can('sis.inspection.pq') || can('sis.inspection.hse') ? link('inspect', 'camera', 'Inspeksi lapangan', counts.myRejected, counts.myRejected > 0) : null}
        </nav>
        <nav className="as-sidebar__scroll" aria-label="Modul">
          ${section('clipboard', 'Alur inspeksi', html`<${Fragment}>
            ${sub('review', 'inbox', 'Review queue', counts.review, counts.review > 0)}
            ${sub('findings', 'alert', 'Temuan', counts.findings, counts.findingsHot)}
            ${sub('hse', 'shield', 'HSE kontraktor', counts.hseBelow, counts.hseBelow > 0)}
            ${sub('permits', 'fileText', 'Permit vault', counts.permits, counts.permits > 0 && (user.persona === 'permit' || user.persona === 'superadmin'))}
          <//>`)}
          ${section('coins', 'Kontrak & laporan', html`<${Fragment}>
            ${sub('spk', 'folder', 'SPK')}
            ${can('sis.termin.read') ? sub('termin', 'coins', 'Status termin', counts.termin, (user.persona === 'finance' || user.persona === 'superadmin') && counts.termin > 0) : null}
            ${sub('reports', 'download', 'Laporan & export')}
            ${sub('notifications', 'bell', 'Notifikasi', counts.unread, counts.unread > 0)}
          <//>`)}
          ${showAdmin ? section('settings', 'Admin', html`<${Fragment}>
            ${can('sis.template.manage') || can('sis.admin') ? sub('admin-template', 'home', 'Tipe rumah & template', counts.drafts, counts.drafts > 0) : null}
            ${can('sis.admin') ? sub('admin-sync', 'refresh', 'Sinkronisasi & unit', counts.rejected, counts.rejected > 0) : null}
            ${can('sis.admin') ? sub('admin-assign', 'sliders', 'Assignment & parameter', counts.noSup, counts.noSup > 0) : null}
            ${sub('users', 'users', 'Users & akses')}
            ${can('sis.audit.read') ? sub('audit', 'history', 'Audit log') : null}
          <//>`) : null}
        </nav>
        <div className="as-sidebar__divider"></div>
        <div className="sb-pop-wrap">
          ${um ? html`<div className="sb-pop sb-pop--up" role="menu" aria-label="Menu akun">
            <div className="sb-pop__me">
              <${Avatar} name=${user.name} src=${user.avatar || null} />
              <span className="stack" style=${{ gap: '2px', minWidth: 0 }}><b>${user.name}</b><span>${user.email || core.PERSONA_LABEL[user.persona] + ' · ' + user.company}</span></span>
            </div>
            <button type="button" className="sb-pop__i" role="menuitem" onClick=${() => { closeMenus(); onAccount('profile'); }}><${Icon} n="user" s=${16} /><span>Edit profil</span></button>
            <button type="button" className="sb-pop__i" role="menuitem" onClick=${() => { closeMenus(); onAccount('security'); }}><${Icon} n="key" s=${16} /><span>Keamanan & password</span></button>
            <div className="sb-pop__sep"></div>
            <button type="button" className="sb-pop__i" role="menuitem" onClick=${() => { closeMenus(); onHelp(); }}><${Icon} n="help" s=${16} /><span>Pusat panduan</span></button>
            ${onInstall ? html`<button type="button" className="sb-pop__i" role="menuitem" onClick=${() => { closeMenus(); onInstall(); }}><${Icon} n="download" s=${16} /><span>Pasang aplikasi</span></button>` : null}
            <button type="button" className="sb-pop__i is-bad" role="menuitem" onClick=${() => { closeMenus(); onLogout(); }}><${Icon} n="logout" s=${16} /><span>Keluar</span></button>
          </div>` : null}
          <button type="button" className="as-sidebar__user" title=${tip(user.name + ' · akun')} aria-expanded=${um} aria-haspopup="menu" onClick=${() => { setPm(false); setUm(!um); }}>
            <${Avatar} name=${user.name} src=${user.avatar || null} sm />
            <span className="as-sidebar__user-text"><span className="as-sidebar__user-name">${user.name}</span><span className="as-sidebar__user-role">${core.PERSONA_LABEL[user.persona]}</span></span>
            <span className="ctx-chev"><${Icon} n="chevsUD" s=${14} /></span>
          </button>
        </div>
      </aside>
    <//>`;
  }

  /* ——————————————————— Pengaturan akun ——————————————————— */
  function downscaleAvatar(file, cb) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const S = 256, c = document.createElement('canvas'); c.width = S; c.height = S;
        const m = Math.min(img.width, img.height), sx = (img.width - m) / 2, sy = (img.height - m) / 2;
        c.getContext('2d').drawImage(img, sx, sy, m, m, 0, 0, S, S);
        cb(c.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => cb(null);
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  function pwStrength(pw) {
    let s = 0;
    if (pw.length >= 8) s++; if (pw.length >= 12) s++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
    if (/[0-9]/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
    return pw ? (s <= 2 ? ['Lemah', 'bad', 1] : s <= 3 ? ['Sedang', 'wait', 2] : ['Kuat', 'ok', 3]) : null;
  }
  function AccountModal({ tab: tab0, focus, onClose, toast, onLogout }) {
    const me = core.user();
    const [tab, setTab] = useState(tab0 || 'profile');
    const [f, setF] = useState({ name: me.name, title: me.title || '', email: me.email || '', phone: me.phone || '', avatar: me.avatar || null });
    const [pw, setPw] = useState({ cur: '', next: '', conf: '', show: false });
    const [resetMail, setResetMail] = useState(me.email || '');
    const fileRef = useRef(null);
    const resetRef = useRef(null);
    useEffect(() => {
      if (focus === 'photo' && fileRef.current) fileRef.current.click();
      if (focus === 'reset' && resetRef.current) resetRef.current.scrollIntoView({ block: 'center' });
    }, []);
    const set = (k, v) => setF(Object.assign({}, f, { [k]: v }));
    const strength = pwStrength(pw.next);
    const issues = pw.next ? core.passwordIssues(pw.next) : [];
    function pick(e) {
      const file = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!file) return;
      if (!/^image\//.test(file.type)) { toast('File harus berupa gambar (JPG/PNG).', 'bad'); return; }
      if (file.size > 8 * 1024 * 1024) { toast('Ukuran foto maksimal 8 MB.', 'bad'); return; }
      downscaleAvatar(file, (url) => { if (url) set('avatar', url); else toast('Foto tidak bisa dibaca.', 'bad'); });
    }
    function saveProfile() { const r = core.act.updateProfile(f); toast(r); if (r.ok) onClose(); }
    function savePw() { const r = core.act.changePassword(pw.cur, pw.next, pw.conf); toast(r); if (r.ok) setPw({ cur: '', next: '', conf: '', show: false }); }
    const pwType = pw.show ? 'text' : 'password';
    const foot = tab === 'profile'
      ? html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${saveProfile}><${Icon} n="check" /> Simpan profil</button><//>`
      : html`<${Fragment}><button type="button" className="as-btn as-btn--ghost t-bad" style=${{ marginRight: 'auto' }} onClick=${() => { onClose(); onLogout(); }}><${Icon} n="logout" /> Keluar</button><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Tutup</button><//>`;
    return html`<${Modal} title="Pengaturan akun" eyebrow=${core.PERSONA_LABEL[me.persona] + ' · ' + me.company} onClose=${onClose} wide foot=${foot}>
      <${Tabs} value=${tab} onChange=${setTab} label="Pengaturan akun" items=${[{ k: 'profile', label: 'Edit profil', icon: 'user' }, { k: 'security', label: 'Keamanan & password', icon: 'key' }]} />
      ${tab === 'profile' ? html`<div className="acct">
        <div className="acct-photo">
          <${Avatar} name=${f.name || me.name} src=${f.avatar || null} lg />
          <div className="stack" style=${{ gap: '8px' }}>
            <b>Foto profil</b>
            <span className="muted">JPG atau PNG, maks 8 MB. Foto dipotong persegi 256 × 256 px.</span>
            <div className="row" style=${{ gap: '8px' }}>
              <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => fileRef.current && fileRef.current.click()}><${Icon} n="upload" /> ${f.avatar ? 'Ganti foto' : 'Unggah foto'}</button>
              ${f.avatar ? html`<button type="button" className="as-btn as-btn--ghost as-btn--sm" onClick=${() => set('avatar', null)}><${Icon} n="trash" /> Hapus</button>` : null}
            </div>
            <input ref=${fileRef} type="file" accept="image/*" hidden onChange=${pick} />
          </div>
        </div>
        <div className="form-grid" style=${{ margin: 0 }}>
          <${Field} label="Nama lengkap"><input className="inp" value=${f.name} maxLength="60" onInput=${e => set('name', e.target.value)} /><//>
          <${Field} label="Jabatan"><input className="inp" value=${f.title} maxLength="60" onInput=${e => set('title', e.target.value)} /><//>
          <${Field} label="Email" hint="Dipakai untuk reset password & notifikasi"><input className="inp" type="email" value=${f.email} placeholder="nama@perusahaan.co.id" onInput=${e => set('email', e.target.value)} /><//>
          <${Field} label="No. HP / WhatsApp"><input className="inp" type="tel" value=${f.phone} placeholder="+62 812 3456 7890" onInput=${e => set('phone', e.target.value)} /><//>
        </div>
        <div className="acct-ro">
          <div><span className="cap">Peran</span><b>${core.PERSONA_LABEL[me.persona]}</b></div>
          <div><span className="cap">Perusahaan</span><b>${me.company}</b></div>
          <div><span className="cap">Cakupan</span><b>${me.persona === 'contractor' ? 'SPK ' + core.contractorById(me.contractorId).name : (me.blocks || []).indexOf('*') >= 0 ? 'Semua blok' : (me.blocks || []).join(', ') || '—'}</b></div>
        </div>
        <span className="muted">Peran, perusahaan, dan cakupan blok diatur Admin, bukan oleh pengguna.</span>
      </div>` : html`<div className="acct">
        <${Note} tone="info" icon="lock">Di produksi, password dikelola SSO Keycloak Asthara (akun yang sama dengan Handovery). Prototype hanya memvalidasi; password tidak disimpan.<//>
        <section className="acct-sec">
          <b className="acct-sec__t">Ubah password</b>
          <span className="muted">${me.pwdChangedAt ? 'Terakhir diubah ' + U.fmtDT(me.pwdChangedAt) + '.' : 'Belum pernah diubah dari SIS.'}</span>
          <div className="form-grid" style=${{ margin: 0 }}>
            <${Field} label="Password saat ini"><input className="inp" type=${pwType} autoComplete="current-password" value=${pw.cur} onInput=${e => setPw(Object.assign({}, pw, { cur: e.target.value }))} /><//>
            <span></span>
            <${Field} label="Password baru"><input className="inp" type=${pwType} autoComplete="new-password" value=${pw.next} onInput=${e => setPw(Object.assign({}, pw, { next: e.target.value }))} /><//>
            <${Field} label="Ulangi password baru"><input className="inp" type=${pwType} autoComplete="new-password" value=${pw.conf} onInput=${e => setPw(Object.assign({}, pw, { conf: e.target.value }))} /><//>
          </div>
          ${strength ? html`<div className="pwmeter"><div className=${'pwmeter__bar is-' + strength[1]}><i style=${{ width: (strength[2] / 3 * 100) + '%' }}></i></div><span className=${'t-' + strength[1]}>${strength[0]}</span></div>` : null}
          <ul className="pwrules">${[['minimal 8 karakter', pw.next.length >= 8], ['huruf besar & kecil', /[A-Z]/.test(pw.next) && /[a-z]/.test(pw.next)], ['angka', /[0-9]/.test(pw.next)], ['konfirmasi sama', !!pw.conf && pw.conf === pw.next]].map(([t, okk]) => html`<li key=${t} className=${okk ? 'is-ok' : ''}><${Icon} n=${okk ? 'checkCircle' : 'xCircle'} s=${14} /> ${t}</li>`)}</ul>
          <div className="row" style=${{ gap: '10px' }}>
            <label className="toggle"><input type="checkbox" checked=${pw.show} onChange=${e => setPw(Object.assign({}, pw, { show: e.target.checked }))} /> Tampilkan password</label>
            <button type="button" className="as-btn as-btn--primary as-btn--sm" style=${{ marginLeft: 'auto' }} disabled=${!pw.cur || issues.length > 0 || pw.next !== pw.conf} onClick=${savePw}><${Icon} n="key" /> Simpan password</button>
          </div>
        </section>
        <section className="acct-sec" ref=${resetRef}>
          <b className="acct-sec__t">Lupa password / reset lewat email</b>
          <span className="muted">Kami kirim tautan untuk membuat password baru. Tautan berlaku 30 menit.</span>
          <div className="row" style=${{ gap: '8px', flexWrap: 'nowrap' }}>
            <input className="inp" type="email" style=${{ flex: 1 }} value=${resetMail} placeholder="nama@perusahaan.co.id" onInput=${e => setResetMail(e.target.value)} />
            <button type="button" className="as-btn as-btn--secondary as-btn--sm" onClick=${() => toast(core.act.requestPasswordReset(resetMail))}><${Icon} n="mail" /> Kirim tautan</button>
          </div>
        </section>
      </div>`}
    <//>`;
  }
  function ForgotModal({ onClose, toast }) {
    const [mail, setMail] = useState('');
    const send = () => { const r = core.act.requestPasswordReset(mail); toast(r); if (r.ok) onClose(); };
    return html`<${Modal} title="Lupa password" eyebrow="SSO Asthara" onClose=${onClose} foot=${html`<${Fragment}><button type="button" className="as-btn as-btn--secondary" onClick=${onClose}>Batal</button><button type="button" className="as-btn as-btn--primary" onClick=${send}><${Icon} n="mail" /> Kirim tautan reset</button><//>`}>
      <div className="stack" style=${{ gap: '10px' }}>
        <span className="muted">Masukkan email akun Anda. Bila terdaftar, kami kirim tautan untuk membuat password baru.</span>
        <${Field} label="Email"><input className="inp" type="email" autoFocus value=${mail} placeholder="nama@perusahaan.co.id" onInput=${e => setMail(e.target.value)} onKeyDown=${e => { if (e.key === 'Enter') send(); }} /><//>
        <span className="muted" style=${{ fontSize: '12px' }}>Lupa email yang dipakai? Hubungi Admin tim Project untuk reset password.</span>
      </div>
    <//>`;
  }

  /* ——————————————————— Search palette ——————————————————— */
  function SearchPalette({ onClose, go, openFinding }) {
    const [q, setQ] = useState('');
    const [ix, setIx] = useState(0);
    const db = core.db;
    const n = q.trim().toLowerCase();
    const hit = (s) => !n || String(s).toLowerCase().indexOf(n) >= 0;
    const groups = [
      { label: 'Unit', rows: core.visibleUnits().filter(u => hit(u.id + ' ' + core.clusterById(u.clusterId).name + ' ' + u.spkId)).slice(0, 6).map(u => { const x = core.D(u.id); return { id: 'u' + u.id, icon: 'home', title: u.id, sub: core.clusterById(u.clusterId).name + ' · Blok ' + u.block + ' · ' + U.fmtPct(x.progress) + ' · ' + core.STATUS[x.status].label, run: () => go('unit', u.id) }; }) },
      { label: 'Temuan', rows: db.findings.filter(f => core.findingVisible(f) && hit(f.id + ' ' + f.title + ' ' + (f.unitId || f.blockId))).slice(0, 5).map(f => ({ id: f.id, icon: 'alert', title: f.id + ' · ' + f.title, sub: (f.unitId || 'Area ' + f.blockId + ' · HSE') + ' · ' + f.severity + ' · ' + f.status, run: () => openFinding(f.id) })) },
      { label: 'SPK', rows: db.spks.filter(s => hit(s.id + ' ' + core.contractorById(s.contractorId).name + ' ' + s.blockId)).slice(0, 4).map(s => ({ id: s.id, icon: 'folder', title: s.id, sub: core.contractorById(s.contractorId).name + ' · ' + s.blockId + ' · ' + s.unitIds.length + ' unit', run: () => go('spk', s.id) })) },
      { label: 'Dokumen permit', rows: n ? db.permits.filter(p => p.status !== 'Superseded' && hit(p.id + ' ' + p.no + ' ' + core.permitName(p.key))).slice(0, 4).map(p => ({ id: p.id, icon: 'file', title: core.permitName(p.key), sub: p.no + ' · ' + p.status, run: () => go('permits', null, { tab: 'all' }) })) : [] },
      { label: 'Inspeksi', rows: n ? db.inspections.filter(i => hit(i.id + ' ' + i.unitId)).slice(0, 4).map(i => ({ id: i.id, icon: 'clipboard', title: i.id + ' · ' + i.unitId, sub: 'Tahap ' + i.stage + ' · ' + i.status, run: () => i.status === 'Submitted' ? go('review', i.id) : go('unit', i.unitId, { tab: 'history' }) })) : [] },
      { label: 'Menu', rows: Object.keys(TITLES).filter(k => k !== 'unit' && hit(TITLES[k])).slice(0, n ? 4 : 0).map(k => ({ id: 'm' + k, icon: 'arrowR', title: TITLES[k], sub: 'Buka halaman', run: () => go(k) })) }
    ];
    const flat = groups.reduce((a, gp) => a.concat(gp.rows), []);
    useEffect(() => { setIx(0); }, [q]);
    function key(e) {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') { e.preventDefault(); setIx(Math.min(flat.length - 1, ix + 1)); }
      if (e.key === 'ArrowUp') { e.preventDefault(); setIx(Math.max(0, ix - 1)); }
      if (e.key === 'Enter' && flat[ix]) { flat[ix].run(); onClose(); }
    }
    let k = -1;
    return html`<div className="ov center" style=${{ alignItems: 'flex-start', paddingTop: '10vh', zIndex: 90 }}>
      <button type="button" className="ov-back" aria-label="Tutup pencarian" onClick=${onClose}></button>
      <section className="search-palette" role="dialog" aria-modal="true" aria-label="Cari di SIS">
        <div className="search-palette-h"><${Icon} n="search" s=${18} /><input autoFocus value=${q} placeholder="Cari unit, temuan, SPK, dokumen, inspeksi…" onInput=${e => setQ(e.target.value)} onKeyDown=${key} /><kbd>Esc</kbd></div>
        <div className="search-palette-b">
          ${!flat.length ? html`<div className="search-empty">Tidak ada hasil untuk “${q}”</div>` : null}
          ${groups.filter(gp => gp.rows.length).map(gp => html`<div key=${gp.label} className="search-group"><div className="search-group-h">${gp.label}</div>
            ${gp.rows.map(r => { k++; const me = k; return html`<button key=${r.id} type="button" className=${'search-row' + (me === ix ? ' is-active' : '')} onMouseEnter=${() => setIx(me)} onClick=${() => { r.run(); onClose(); }}>
              <${Icon} n=${r.icon} s=${15} /><span className="stack" style=${{ flex: 1, minWidth: 0, gap: '1px' }}><b>${r.title}</b><span>${r.sub}</span></span>
            </button>`; })}
          </div>`)}
        </div>
        <div className="search-foot"><span><kbd>↑</kbd><kbd>↓</kbd> pilih</span><span><kbd>Enter</kbd> buka</span><span><kbd>Ctrl</kbd>+<kbd>K</kbd> dari mana saja</span></div>
      </section>
    </div>`;
  }

  /* ——————————————————— App ——————————————————— */
  function App() {
    const [, setVer] = useState(core.version);
    useEffect(() => core.subscribe(() => setVer(core.version)), []);
    const boot = loadSession();
    const [authed, setAuthed] = useState(!!boot.authed);
    const [userId, setUserId] = useState(boot.userId || 'u1');
    core.setUser(userId);
    const [loc, setLoc] = useState(parseHash);
    const [signing, setSigning] = useState(null);   // id persona saat tombol SSO memproses
    const [booting, setBooting] = useState(null);   // id persona saat layar App boot tampil
    const [navBusy, setNavBusy] = useState(false);  // loader linear di tepi bawah header saat pindah halaman
    const [netBusy, runNet] = useBusy();
    const firstNav = useRef(true);
    useEffect(() => { releaseBoot(); }, []);
    useEffect(() => {
      if (firstNav.current) { firstNav.current = false; return; }
      setNavBusy(true);
      const t = setTimeout(() => setNavBusy(false), 700);
      return () => clearTimeout(t);
    }, [loc.route, loc.rid]);
    const lastHash = useRef(location.hash);
    const [unitFilter, setUnitFilter] = useState({});
    const [findingId, setFindingId] = useState(null);
    const [stage, setStage] = useState(null);
    const [modal, setModal] = useState(null);
    const [demo, setDemo] = useState(false);
    const [search, setSearch] = useState(false);
    const [bell, setBell] = useState(false);
    const [menu, setMenu] = useState(false);
    const [nav, setNav] = useState(false);
    const [tour, setTour] = useState(null);
    const [account, setAccount] = useState(null);
    const [forgot, setForgot] = useState(false);
    const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('sis_sidebar_collapsed') === '1'; } catch (e) { return false; } });
    const [help, setHelp] = useState(false);
    const silentSwitch = useRef(false);
    const [toasts, setToasts] = useState([]);
    /* offline = simulasi (saklar, disimpan) ATAU koneksi perangkat benar-benar putus (navigator.onLine, tidak disimpan) */
    const [simOff, setSimOff] = useState(() => { try { return localStorage.getItem('sis_offline_sim') === '1'; } catch (e) { return false; } });
    const [netOff, setNetOff] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
    const offline = simOff || netOff;
    /* PWA: status dari skrip pendaftaran service worker di HTML (window.__sisPwa) */
    const [pwa, setPwa] = useState(() => Object.assign({}, g.__sisPwa || {}));
    const [, setOutboxV] = useState(0);
    const contentRef = useRef(null);
    /* koneksi asli: event online/offline + cek ulang berkala (beberapa perangkat telat mengirim event) */
    const netRef = useRef(netOff);
    useEffect(() => {
      const apply = (isOff) => {
        if (netRef.current === isOff) return;
        netRef.current = isOff; setNetOff(isOff);
        let sim = false; try { sim = localStorage.getItem('sis_offline_sim') === '1'; } catch (e) { /* abaikan */ }
        if (isOff) toast('Perangkat offline. Aplikasi tetap bisa dipakai; kiriman inspeksi disimpan di perangkat.', 'ink', { duration: 6000 });
        else { toast('Koneksi kembali' + (sim ? '. Simulasi offline masih aktif.' : '.'), 'ok'); if (!sim) setTimeout(syncOutbox, 300); }
      };
      /* probe: navigator.onLine bisa "true" padahal tidak ada internet (sinyal lemah, WiFi tanpa akses).
         Request kecil ini melewati cache & service worker (?ping), jadi gagal = benar-benar offline. */
      let probing = false;
      const probe = () => {
        if (navigator.onLine === false) { apply(true); return; }
        if (location.protocol === 'file:' || probing || document.visibilityState === 'hidden') return;
        probing = true;
        const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const t = setTimeout(() => { if (ctl) ctl.abort(); }, 5000);
        fetch('./manifest.webmanifest?ping=' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
          .then(() => apply(false), () => apply(true))
          .then(() => { clearTimeout(t); probing = false; });
      };
      const on = () => probe(), off = () => apply(true);
      probe();
      const poll = setInterval(() => { if (navigator.onLine === false) apply(true); }, 4000);
      const slow = setInterval(probe, 15000);
      window.addEventListener('online', on); window.addEventListener('offline', off);
      return () => { clearInterval(poll); clearInterval(slow); window.removeEventListener('online', on); window.removeEventListener('offline', off); };
    }, []);
    useEffect(() => {
      const sync = () => setPwa(Object.assign({}, g.__sisPwa || {}));
      const ready = () => {
        sync();
        try { if (localStorage.getItem('sis_pwa_ready') === '1') return; localStorage.setItem('sis_pwa_ready', '1'); } catch (e) { /* abaikan */ }
        toast('Aplikasi siap dipakai offline. Setelah ini SIS tetap bisa dibuka tanpa sinyal di perangkat ini.', 'ok', { duration: 7000 });
      };
      const update = () => { sync(); toast('Versi baru prototype tersedia.', 'ink', { duration: 20000, action: { label: 'Muat ulang', fn: applyUpdate } }); };
      const full = () => toast('Penyimpanan perangkat penuh. Sebagian foto lama tidak tersimpan; kirim antrean dan kosongkan draft saat online.', 'bad', { duration: 9000 });
      window.addEventListener('sis:storage-full', full);
      window.addEventListener('sis:pwa', sync); window.addEventListener('sis:pwa-ready', ready); window.addEventListener('sis:pwa-update', update);
      if (g.__sisPwa && g.__sisPwa.update) update();
      return () => { window.removeEventListener('sis:storage-full', full); window.removeEventListener('sis:pwa', sync); window.removeEventListener('sis:pwa-ready', ready); window.removeEventListener('sis:pwa-update', update); };
    }, []);

    useEffect(() => {
      const h = () => { if (location.hash === lastHash.current) return; lastHash.current = location.hash; setLoc(parseHash()); setFindingId(null); setStage(null); };
      window.addEventListener('hashchange', h);
      return () => window.removeEventListener('hashchange', h);
    }, []);
    useEffect(() => {
      const h = (e) => {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setBell(false); setMenu(false); setSearch(true); }
        const tg = e.target && e.target.tagName;
        if (e.key === '?' && !e.metaKey && !e.ctrlKey && tg !== 'INPUT' && tg !== 'TEXTAREA' && tg !== 'SELECT' && !(e.target && e.target.isContentEditable)) { e.preventDefault(); setBell(false); setMenu(false); setSearch(false); setHelp(true); }
      };
      window.addEventListener('keydown', h);
      return () => window.removeEventListener('keydown', h);
    }, []);
    useEffect(() => { if (contentRef.current) contentRef.current.scrollTop = 0; }, [loc.route, loc.rid]);
    /* Onboarding: tur otomatis saat pengguna pertama kali masuk (tidak saat persona diganti dari Panduan demo) */
    useEffect(() => {
      if (!authed) return;
      if (silentSwitch.current) { silentSwitch.current = false; return; }
      if (tour || !SIS.tour || !SIS.tour.shouldAuto(userId)) return;
      const t = setTimeout(() => setTour({ persona: core.user().persona, key: Date.now() }), 450);
      return () => clearTimeout(t);
    }, [authed, userId]);

    const toast = useCallback((m, tone, opts) => {
      let msg = m, t = tone;
      if (m && typeof m === 'object') { msg = m.msg; t = m.ok ? (tone || 'ok') : 'bad'; }
      if (!msg) return;
      const id = Date.now() + Math.random();
      setToasts(ts => ts.concat([Object.assign({ id, msg, tone: t || 'ink' }, opts || {})]).slice(-4));
    }, []);
    const dismiss = useCallback((id) => setToasts(ts => ts.filter(x => x.id !== id)), []);

    function go(route, rid, opts) {
      setBell(false); setMenu(false); setSearch(false); setFindingId(null); setStage(null); setNav(false);
      if (route === 'units' && opts) { setUnitFilter(Object.assign({}, opts)); opts = null; }
      const h = buildHash(route, rid, opts);
      lastHash.current = h;
      if (location.hash !== h) history.pushState(null, '', h);
      setLoc({ route, rid: rid || null, ropts: opts || null });
    }
    function readOutbox() { try { return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch (e) { return []; } }
    function writeOutbox(a) { try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(a)); } catch (e) { /* ignore */ } setOutboxV(v => v + 1); }
    function enqueue(item) { const q = Object.assign({ id: 'Q-' + Date.now().toString(36), userId: core.user().id }, item); writeOutbox(readOutbox().concat([q])); return q; }
    function dequeue(id) { writeOutbox(readOutbox().filter(q => q.id !== id)); }
    function syncOutbox() {
      const me = core.user().id;
      const all = readOutbox();
      const mine = all.filter(q => q.userId === me);
      if (!mine.length) return;
      let okN = 0; const keep = all.filter(q => q.userId !== me);
      mine.forEach(q => {
        const r = q.kind === 'hse' ? core.act.submitHseInspection(q.payload) : core.act.submitInspection(q.payload);
        if (r.ok) okN++; else keep.push(Object.assign({}, q, { error: r.msg }));
      });
      writeOutbox(keep);
      toast('Sinkronisasi antrean offline: ' + okN + ' terkirim' + (mine.length - okN ? ', ' + (mine.length - okN) + ' gagal (lihat Inspeksi saya)' : '') + '.', mine.length - okN ? 'bad' : 'ok');
    }
    function setOffline(v) {
      setSimOff(v);
      try { localStorage.setItem('sis_offline_sim', v ? '1' : '0'); } catch (e) { /* ignore */ }
      if (!v && !netOff) setTimeout(syncOutbox, 50);
    }
    function trySync() {
      if (netOff) { toast('Belum ada koneksi. Antrean dikirim otomatis begitu sinyal kembali.', 'ink'); return; }
      runNet('net', syncOutbox, 700);
    }
    function applyUpdate() {
      const P = g.__sisPwa || {};
      const w = P.update && P.update.waiting;
      if (!w) { location.reload(); return; }
      P.reloading = true;
      w.postMessage({ type: 'SKIP_WAITING' });
    }
    function installApp() {
      const P = g.__sisPwa || {};
      if (!P.prompt) { setHelp(true); return; }
      P.prompt.prompt();
      P.prompt.userChoice.then(c => {
        P.prompt = null; setPwa(Object.assign({}, P));
        toast(c && c.outcome === 'accepted' ? 'Asthara SIS dipasang di perangkat ini.' : 'Pemasangan dibatalkan. Bisa dipasang kapan saja dari menu akun.', c && c.outcome === 'accepted' ? 'ok' : 'ink');
      });
      setMenu(false);
    }
    function switchUser(id, silent) {
      if (silent) silentSwitch.current = true;
      core.setUser(id);
      setUserId(id);
      saveSession({ authed: true, userId: id });
      setMenu(false); setBell(false);
      if (!silent) toast('Sekarang melihat sebagai ' + core.user().name + ' · ' + core.PERSONA_LABEL[core.user().persona] + '.', 'ink');
    }
    function enter(id) {
      if (signing || booting) return;
      setSigning(id);
      setTimeout(() => {
        setBooting(id);
        setTimeout(() => {
          core.setUser(id);
          setUserId(id); setAuthed(true);
          saveSession({ authed: true, userId: id });
          setBooting(null); setSigning(null);
          toast('Masuk sebagai ' + core.user().name + '.', 'ok');
        }, 1000);
      }, 550);
    }
    function toggleSidebar() {
      if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) { setNav(true); return; }
      const v = !collapsed; setCollapsed(v);
      try { localStorage.setItem('sis_sidebar_collapsed', v ? '1' : '0'); } catch (e) { /* abaikan */ }
    }
    function logout() {
      setAuthed(false); setMenu(false); setAccount(null); setNav(false);
      saveSession({ authed: false, userId });
    }

    if (booting) {
      const bu = core.db.users.find(u => u.id === booting) || {};
      return html`<${BootScreen} name="Site Inspection" desc=${core.db.meta.project + ' · ' + (core.PERSONA_LABEL[bu.persona] || '')} status=${'Menyiapkan ruang kerja ' + (bu.name || '') + '…'} />`;
    }
    if (!authed) return html`<${Fragment}><${Login} onEnter=${enter} signing=${signing} onForgot=${() => setForgot(true)} />${forgot ? html`<${ForgotModal} onClose=${() => setForgot(false)} toast=${toast} />` : null}<${Toasts} items=${toasts} dismiss=${dismiss} /><//>`;

    const db = core.db;
    const user = core.user();
    const d = core.derive();
    const openFinding = (id) => { setBell(false); setFindingId(id); };
    const openStage = (unitId, code, tab) => setStage({ unitId, code, tab: tab || null });
    const openModal = (type, props) => setModal({ type, props: props || {} });
    const myOutbox = readOutbox().filter(q => q.userId === user.id);
    const startTour = (persona) => { setHelp(false); setDemo(false); setMenu(false); setBell(false); setSearch(false); setTour({ persona: persona || core.user().persona, key: Date.now() }); };
    const endTour = (status, step) => {
      SIS.tour.mark(core.user().id, status, step);
      setTour(null);
      toast(status === 'done' ? 'Panduan selesai. Ulangi kapan saja lewat tombol ? di kanan atas.' : 'Panduan ditutup. Buka lagi kapan saja lewat tombol ? di kanan atas.', status === 'done' ? 'ok' : 'ink');
    };
    const ctx = { db, d, user, route: loc.route, rid: loc.rid, ropts: loc.ropts, go, toast, openFinding, openStage, openModal, switchUser, unitFilter, setUnitFilter, offline, netOff, simOff, setOffline, outbox: myOutbox, pwa, installApp, enqueue, dequeue, syncOutbox, startTour, openHelp: () => setHelp(true) };

    const rejectedRows = db.rejectedRows.length;
    const blocksAll = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []);
    const canRev = core.can('sis.inspection.review');
    const counts = {
      units: core.visibleUnits().length,
      review: db.inspections.filter(i => i.status === 'Submitted' && (canRev ? !core.canReview(i) : core.visibleUnit(core.unitById(i.unitId)))).length,
      findings: db.findings.filter(f => (f.status === 'Open' || f.status === 'Assigned' || f.status === 'Rectified') && core.findingVisible(f)).length,
      findingsTodo: db.findings.filter(f => core.findingTodo(f)).length,
      hseBelow: Object.values(d.hse).filter(h => h.status === 'below' && db.spks.some(sp => sp.contractorId === h.cid) && (user.persona !== 'contractor' || h.cid === user.contractorId)).length,
      findingsHot: db.findings.some(f => f.status === 'Open' && core.findingRole(f)),
      permits: db.permits.filter(p => p.status === 'Pending').length,
      termin: d.counts.terminReady,
      unread: core.unreadCount(),
      myRejected: db.inspections.filter(i => i.status === 'Rejected' && i.inspectorId === user.id && !i.resubmittedAs).length,
      drafts: db.templates.filter(t => t.status === 'Draft').length,
      rejected: rejectedRows,
      noSup: blocksAll.filter(b => !core.supervisorsOf(b).length).length
    };

    const r = loc.route;
    let body;
    if (r === 'dashboard') body = html`<${P.Dashboard} />`;
    else if (r === 'units') body = html`<${P.UnitsPage} />`;
    else if (r === 'unit') body = html`<${P.UnitDetail} key=${loc.rid} />`;
    else if (r === 'inspect') body = html`<${P.InspectPage} key=${user.id} />`;
    else if (r === 'review') body = html`<${P.ReviewPage} key=${user.id} />`;
    else if (r === 'findings') body = html`<${P.FindingsPage} />`;
    else if (r === 'permits') body = html`<${P.PermitsPage} />`;
    else if (r === 'spk') body = html`<${P.SpkPage} key=${loc.rid || 'list'} />`;
    else if (r === 'termin') body = html`<${P.TerminPage} key=${user.id} />`;
    else if (r === 'hse') body = html`<${P.HsePage} key=${user.id} />`;
    else if (r === 'reports') body = html`<${P.ReportsPage} />`;
    else if (r === 'notifications') body = html`<${P.NotificationsPage} key=${user.id} />`;
    else if (r === 'admin-template') body = html`<${P.AdminTemplate} />`;
    else if (r === 'admin-sync') body = html`<${P.AdminSync} />`;
    else if (r === 'admin-assign') body = html`<${P.AdminAssign} />`;
    else if (r === 'users') body = html`<${P.UsersPage} />`;
    else if (r === 'audit') body = html`<${P.AuditPage} />`;
    else body = html`<${Empty} icon="search" title="Halaman tidak ditemukan"><button type="button" className="linkish" onClick=${() => go('dashboard')}>Kembali ke Dashboard</button><//>`;

    const notifs = core.myNotifs().slice(0, 7);
    const canInspect = core.can('sis.inspection.pq') || core.can('sis.inspection.hse');
    const ModalCmp = modal && SIS.modals[modal.type];
    const isMac = /Mac|iPhone/.test(navigator.platform || '');
    const crumbs = [{ label: TITLES[r] || 'SIS', route: r === 'unit' ? 'units' : r }];
    if (r === 'unit') crumbs[0] = { label: 'Units', route: 'units' };
    /* menu bawah ponsel: peran lapangan dapat Beranda + Inspeksi; badge Temuan hanya yang menunggu tindakan pengguna ini */
    const second = canRev ? { k: 'review', icon: 'clipboard', label: 'Review', n: counts.review } : { k: 'findings', icon: 'alert', label: 'Temuan', n: counts.findingsTodo };
    const bottom = canInspect
      ? [{ k: 'dashboard', icon: 'home', label: 'Beranda' }, { k: 'inspect', icon: 'camera', label: 'Inspeksi' }, second, { k: 'notifications', icon: 'bell', label: 'Notifikasi', n: counts.unread }]
      : [{ k: 'dashboard', icon: 'dashboard', label: 'Dashboard' }, second, { k: 'notifications', icon: 'bell', label: 'Notifikasi', n: counts.unread }, { k: 'units', icon: 'layers', label: 'Unit' }];

    return html`<${AppCtx.Provider} value=${ctx}>
      <div className="app">
        <${Sidebar} route=${r} go=${go} user=${user} counts=${counts} open=${nav} onClose=${() => setNav(false)} collapsed=${collapsed} onAccount=${(tab, focus) => { setNav(false); setAccount({ tab, focus, key: Date.now() }); }} onLogout=${logout} onHelp=${() => { setNav(false); setHelp(true); }} onInstall=${pwa.prompt ? installApp : null} />
        <div className="main">
          <header className="topbar">
            <button type="button" className="icon-btn side-toggle" aria-label=${collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} title=${collapsed ? 'Lebarkan sidebar' : 'Ciutkan sidebar'} aria-pressed=${collapsed} onClick=${toggleSidebar}><span className="st-desk"><${Icon} n=${collapsed ? 'panelRight' : 'panelLeft'} s=${20} /></span><span className="st-mob"><${Icon} n="menu" s=${20} /></span></button>
            <ol className="crumbs" aria-label="Breadcrumb">
              <li className="crumb-root"><button type="button" onClick=${() => go('dashboard')}>${db.meta.project}</button></li>
              <li aria-hidden="true" className="crumb-root"><${Icon} n="chevR" s=${12} /></li>
              ${r === 'unit' ? html`<${Fragment}><li><button type="button" onClick=${() => go('units')}>Units</button></li><li aria-hidden="true"><${Icon} n="chevR" s=${12} /></li><li><b className="mono">${loc.rid}</b></li><//>` : html`<li><b aria-current="page">${TITLES[r] || 'SIS'}</b></li>`}
            </ol>
            <div className="topbar-right">
              <button type="button" className="top-search" onClick=${() => { setBell(false); setMenu(false); setSearch(true); }} aria-label="Cari">
                <${Icon} n="search" s=${16} /><span>Cari unit, temuan, SPK…</span><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
              </button>
              ${offline || myOutbox.length ? html`<button type="button" className=${'netchip' + (offline ? ' is-off' : '')} title=${netOff ? 'Perangkat tidak terhubung internet · antrean dikirim otomatis saat sinyal kembali' : offline ? 'Simulasi offline aktif · klik untuk kembali online' : 'Kirim antrean offline'} disabled=${!!netBusy} onClick=${() => (netOff ? trySync() : offline ? setOffline(false) : trySync())}>${netBusy ? html`<${Trio} label="Mengirim antrean" /><span>Mengirim…</span>` : html`<${Icon} n=${offline ? 'wifiOff' : 'cloud'} s=${14} /><span>${offline ? 'Offline' : 'Sinkronkan'}${myOutbox.length ? ' · ' + myOutbox.length : ''}</span>`}</button>` : null}
              <button type="button" className="simchip" onClick=${() => setDemo(true)} title="Panduan demo & tanggal simulasi"><${Icon} n="calendar" s=${14} /><span>${U.fmtDate(db.today)}</span><span className="simchip__tag">Demo</span></button>
              ${canInspect ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm top-cta" onClick=${() => go('inspect')}><${Icon} n="camera" /> Inspeksi</button>` : null}
              <button type="button" className="icon-btn has-border help-btn" data-tour="help" aria-label="Pusat panduan" title="Pusat panduan · ulangi tur (tombol ?)" onClick=${() => { setBell(false); setMenu(false); setHelp(true); }}><${Icon} n="help" s=${18} /></button>
              <div className="pop-wrap">
                <button type="button" data-tour="bell" className="icon-btn has-border" aria-label=${'Notifikasi, ' + counts.unread + ' belum dibaca'} aria-expanded=${bell} onClick=${() => { setMenu(false); setBell(!bell); }}>
                  <${Icon} n="bell" s=${18} />${counts.unread ? html`<span className="cnt">${counts.unread > 99 ? '99+' : counts.unread}</span>` : null}
                </button>
                ${bell ? html`<div className="popover notif-pop" role="menu">
                  <div className="popover-h"><b>Notifikasi</b><button type="button" className="linkish" onClick=${() => core.act.markAllRead()}>Tandai dibaca</button></div>
                  <div className="popover-b">
                    ${!notifs.length ? html`<p className="muted" style=${{ padding: '16px' }}>Tidak ada notifikasi untuk persona ini.</p>` : null}
                    ${notifs.map(n => html`<button key=${n.id} type="button" className=${'nitem' + (core.isRead(n) ? ' is-read' : '')} onClick=${() => { core.act.markRead(n.id); setBell(false); if (n.link) { if (n.link.route === 'finding') openFinding(n.link.id); else go(n.link.route, n.link.id || null); } }}>
                      <i className="nitem__dot"></i><span className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}><b>${n.title}</b><span className="muted ellip2">${n.body}</span></span><time className="muted">${U.fmtDT(n.at)}</time>
                    </button>`)}
                  </div>
                  <div className="popover-f"><button type="button" className="linkish" onClick=${() => go('notifications')}>Lihat semua notifikasi</button></div>
                </div>` : null}
              </div>
              <div className="pop-wrap">
                <button type="button" className="userbtn" aria-expanded=${menu} onClick=${() => { setBell(false); setMenu(!menu); }}>
                  <${Avatar} name=${user.name} src=${user.avatar || null} />
                  <span className="userbtn__t"><b>${user.name}</b><span>${core.PERSONA_LABEL[user.persona]}</span></span>
                  <${Icon} n="chevD" s=${14} />
                </button>
                ${menu ? html`<div className="popover user-pop" role="menu">
                  <div className="up-me">
                    <${Avatar} name=${user.name} src=${user.avatar || null} />
                    <span className="up-me__t"><b>${user.name}</b><span>${core.PERSONA_LABEL[user.persona]}${user.company ? ' · ' + user.company : ''}</span></span>
                    <span className="up-me__tag">Aktif</span>
                  </div>
                  <div className="up-h"><span>Lihat sebagai persona</span><span className="up-h__n">${db.users.length}</span></div>
                  <div className="popover-b up-list">
                    ${db.users.map(u => html`<button key=${u.id} type="button" role="menuitemradio" aria-checked=${u.id === user.id ? 'true' : 'false'} className=${'urow' + (u.id === user.id ? ' is-on' : '')} onClick=${() => switchUser(u.id)}>
                      <${Avatar} name=${u.name} src=${u.avatar || null} sm tone=${u.id === user.id ? 'solid' : 'gold'} /><span className="urow__t"><b>${u.name}</b><span>${core.PERSONA_LABEL[u.persona]}</span></span>${u.id === user.id ? html`<span className="urow__ck"><${Icon} n="check" s=${14} /></span>` : null}
                    </button>`)}
                  </div>
                  <div className="up-acts">
                    <button type="button" role="menuitem" className="up-act" onClick=${() => { setMenu(false); setDemo(true); }}><span className="up-act__i"><${Icon} n="wand" s=${16} /></span>Panduan demo</button>
                    <button type="button" role="menuitem" className="up-act" onClick=${() => startTour()}><span className="up-act__i"><${Icon} n="help" s=${16} /></span>Ulangi tur</button>
                    <button type="button" role="menuitem" className="up-act" onClick=${() => { setMenu(false); setAccount({ tab: 'profile', key: Date.now() }); }}><span className="up-act__i"><${Icon} n="user" s=${16} /></span>Akun saya</button>
                  </div>
                  ${pwa.prompt ? html`<button type="button" role="menuitem" className="up-install" onClick=${installApp}><span className="up-act__i"><${Icon} n="download" s=${16} /></span><span><b>Pasang aplikasi</b><span>Buka dari layar utama, tetap jalan tanpa sinyal</span></span></button>` : null}
                  <button type="button" role="menuitem" className="up-out" onClick=${logout}><${Icon} n="logout" s=${16} /><span>Keluar</span></button>
                </div>` : null}
              </div>
            </div>
            ${navBusy ? html`<${Linear} className="route-load" label="Memuat halaman" />` : null}
          </header>
          ${bell || menu ? html`<button type="button" className="pop-scrim" aria-label="Tutup" onClick=${() => { setBell(false); setMenu(false); }}></button>` : null}
          <main className="content" ref=${contentRef}>${body}</main>
          <nav className="bottomnav" aria-label="Navigasi cepat">
            ${bottom.map(b => html`<button key=${b.k} type="button" data-k=${b.k} className=${'bottomnav__i' + (r === b.k ? ' is-on' : '')} aria-current=${r === b.k ? 'page' : null} aria-label=${b.label + (b.n ? ', ' + b.n + ' baru' : '')} onClick=${() => go(b.k)}>
              <span className="bottomnav__ic"><${Icon} n=${b.icon} s=${21} />${b.n ? html`<span className="bn-badge" aria-hidden="true">${b.n > 99 ? '99+' : b.n}</span>` : null}</span>
              <span className="bottomnav__t">${b.label}</span>
            </button>`)}
            <button type="button" data-k="menu" className=${'bottomnav__i' + (nav ? ' is-on' : '')} aria-label="Buka semua menu" aria-expanded=${nav ? 'true' : 'false'} onClick=${() => setNav(true)}>
              <span className="bottomnav__ic"><${Icon} n="menu" s=${21} /></span>
              <span className="bottomnav__t">Menu</span>
            </button>
          </nav>
        </div>
        ${findingId ? html`<${P.FindingDrawer} id=${findingId} onClose=${() => setFindingId(null)} />` : null}
        ${stage ? html`<${P.StagePanel} key=${stage.unitId + stage.code + (stage.tab || '')} unitId=${stage.unitId} code=${stage.code} initialTab=${stage.tab} onClose=${() => setStage(null)} />` : null}
        ${ModalCmp ? html`<${ModalCmp} props=${modal.props} onClose=${() => setModal(null)} />` : null}
        ${demo ? html`<${P.DemoModal} onClose=${() => setDemo(false)} />` : null}
        ${search ? html`<${SearchPalette} onClose=${() => setSearch(false)} go=${go} openFinding=${openFinding} />` : null}
        ${help ? html`<${SIS.tour.HelpCenter} onClose=${() => setHelp(false)} onStart=${startTour} switchUser=${switchUser} toast=${toast} openDemo=${() => { setHelp(false); setDemo(true); }} onInstall=${pwa.prompt ? () => { setHelp(false); installApp(); } : null} />` : null}
        ${account ? html`<${AccountModal} key=${account.key} tab=${account.tab} focus=${account.focus} onClose=${() => setAccount(null)} toast=${toast} onLogout=${logout} />` : null}
        ${tour ? html`<${SIS.tour.Tour} key=${tour.key} persona=${tour.persona} go=${go} loc=${loc} onEnd=${endTour} />` : null}
        <${Toasts} items=${toasts} dismiss=${dismiss} />
      </div>
    <//>`;
  }

  class BootError extends React.Component {
    constructor(p) { super(p); this.state = { err: null }; }
    static getDerivedStateFromError(err) { return { err }; }
    componentDidCatch(err) { console.error('[SIS]', err); releaseBoot(); }
    render() {
      if (this.state.err) {
        return html`<div style=${{ padding: '32px', fontFamily: 'sans-serif' }}>
          <h2>Terjadi kesalahan di prototype</h2>
          <pre style=${{ whiteSpace: 'pre-wrap', color: '#b00020', fontSize: '12px' }}>${String(this.state.err && this.state.err.stack || this.state.err)}</pre>
          <button type="button" onClick=${() => { try { localStorage.removeItem('sis_asthara_db_v5'); } catch (e) { /* */ } location.reload(); }}>Reset data demo & muat ulang</button>
        </div>`;
      }
      return this.props.children;
    }
  }
  /* render setelah foto IndexedDB dimuat (agar idb:… langsung tampil), data-URL lama dipindahkan, dan foto yatim dibersihkan.
     Batas 4 dtk supaya aplikasi tetap terbuka bila IndexedDB lambat. */
  let mounted = false;
  function mount() {
    if (mounted) return; mounted = true;
    ReactDOM.createRoot(document.getElementById('root')).render(html`<${BootError}><${App} /><//>`);
    g.__SIS_BOOTED = true;
  }
  if (SIS.photos) {
    SIS.photos.ready.then(() => SIS.photos.migrateAll()).then(() => SIS.photos.gc()).catch(e => console.warn('[SIS] foto', e)).then(mount);
    setTimeout(mount, 4000);
  } else mount();
})(typeof window !== 'undefined' ? window : globalThis);
