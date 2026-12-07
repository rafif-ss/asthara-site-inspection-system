/* Asthara SIS · shell aplikasi: login SSO (preview persona), sidebar, topbar, bottom nav, router, overlay */
(function (g) {
  'use strict';
  const SIS = g.SIS;
  const core = SIS.core;
  const { html, Icon, AppCtx, Chip, Toasts, Avatar, Empty } = SIS.ui;
  const P = SIS.pages;
  const { useState, useEffect, useRef, useCallback, Fragment } = React;
  const U = core.util;
  const SESSION_KEY = 'sis_asthara_session_v4';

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
    permits: 'Permit vault', spk: 'SPK', termin: 'Status termin', reports: 'Laporan', notifications: 'Notifikasi',
    'admin-template': 'Template & bobot', 'admin-sync': 'Sinkronisasi & unit', 'admin-assign': 'Assignment & parameter', users: 'Users & akses', audit: 'Audit log'
  };

  /* ——————————————————— Login ——————————————————— */
  function Login({ onEnter }) {
    const db = core.db;
    const [sel, setSel] = useState(loadSession().userId || 'u1');
    const groups = [
      ['Lapangan', ['inspector', 'hse']], ['Review & dokumen', ['supervisor', 'permit']],
      ['Pemantauan & keuangan', ['management', 'finance', 'contractor']], ['Administrasi', ['admin']]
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
            <div className="login-hero-stat"><b>21</b><span>Tahapan kerja</span></div>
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
          <button type="button" className="as-btn as-btn--primary as-btn--lg" style=${{ width: '100%', justifyContent: 'center' }} onClick=${() => onEnter(sel)}><${Icon} n="lock" /> Masuk dengan SSO Asthara</button>
          <div className="login-sep"><span>Persona prototype</span></div>
          ${groups.map(([label, ps]) => html`<div key=${label} className="pgroup"><span className="cap">${label}</span>
            ${db.users.filter(u => ps.indexOf(u.persona) >= 0).map(u => html`<button key=${u.id} type="button" className="person-card" aria-pressed=${sel === u.id} onClick=${() => setSel(u.id)} onDoubleClick=${() => onEnter(u.id)}>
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

  /* ——————————————————— Sidebar ——————————————————— */
  function Sidebar({ route, go, user, counts, open, onClose }) {
    const can = core.can;
    const link = (r, icon, label, count, hot) => html`<button type="button" className="as-sidebar__link" aria-current=${route === r || (r === 'units' && route === 'unit') ? 'page' : undefined} onClick=${() => { go(r); onClose(); }}>
      <${Icon} n=${icon} s=${16} /><span className="as-sidebar__label">${label}</span>${count ? html`<span className=${'as-sidebar__count' + (hot ? ' hot' : '')}>${count > 999 ? '999+' : count}</span>` : null}
    </button>`;
    const sub = (r, label, count, hot) => html`<button type="button" className="as-sidebar__sublink" aria-current=${route === r ? 'page' : undefined} onClick=${() => { go(r); onClose(); }}>
      <span style=${{ flex: 1 }}>${label}</span>${count ? html`<span className=${'as-sidebar__count' + (hot ? ' hot' : '')}>${count}</span>` : null}
    </button>`;
    const showAdmin = can('sis.admin') || can('sis.template.manage') || can('sis.audit.read');
    return html`<${Fragment}>
      ${open ? html`<button type="button" className="side-scrim" aria-label="Tutup menu" onClick=${onClose}></button>` : null}
      <aside className=${'as-sidebar' + (open ? ' is-open' : '')} aria-label="Navigasi utama">
        <div className="as-sidebar__brand">
          <img className="as-sidebar__mark" src="./assets/logo-mark-color.png" alt="" width="32" height="32" />
          <div className="as-sidebar__brand-text"><span className="as-sidebar__wordmark">ASTHARA</span><span className="as-sidebar__product">Site Inspection</span></div>
        </div>
        <nav className="as-sidebar__nav">
          ${link('dashboard', 'dashboard', 'Dashboard')}
          ${link('units', 'layers', 'Units', counts.units)}
          ${can('sis.inspection.pq') || can('sis.inspection.hse') ? link('inspect', 'camera', 'Inspeksi lapangan', counts.myRejected, counts.myRejected > 0) : null}
        </nav>
        <button type="button" className="as-sidebar__context" onClick=${() => { go('dashboard'); onClose(); }}>
          <${Icon} n="building" s=${16} />
          <span className="as-sidebar__context-text"><span className="as-sidebar__context-caption">Project · township</span><span className="as-sidebar__context-name">${core.db.meta.project}</span></span>
        </button>
        <nav className="as-sidebar__scroll" aria-label="Modul">
          <div className="as-sidebar__section">
            <div className="as-sidebar__section-head"><${Icon} n="clipboard" s=${16} /><span className="as-sidebar__label">Alur inspeksi</span></div>
            <div className="as-sidebar__section-body">
              ${sub('review', 'Review queue', counts.review, counts.review > 0)}
              ${sub('findings', 'Temuan', counts.findings, counts.findingsHot)}
              ${sub('permits', 'Permit vault', counts.permits, counts.permits > 0 && user.persona === 'permit')}
            </div>
          </div>
          <div className="as-sidebar__section">
            <div className="as-sidebar__section-head"><${Icon} n="coins" s=${16} /><span className="as-sidebar__label">Kontrak & laporan</span></div>
            <div className="as-sidebar__section-body">
              ${sub('spk', 'SPK')}
              ${can('sis.termin.read') ? sub('termin', 'Status termin', counts.termin, user.persona === 'finance' && counts.termin > 0) : null}
              ${sub('reports', 'Laporan & export')}
              ${sub('notifications', 'Notifikasi', counts.unread, counts.unread > 0)}
            </div>
          </div>
          ${showAdmin ? html`<div className="as-sidebar__section">
            <div className="as-sidebar__section-head"><${Icon} n="settings" s=${16} /><span className="as-sidebar__label">Admin</span></div>
            <div className="as-sidebar__section-body">
              ${can('sis.template.manage') || can('sis.admin') ? sub('admin-template', 'Tipe rumah & template', counts.drafts, counts.drafts > 0) : null}
              ${can('sis.admin') ? sub('admin-sync', 'Sinkronisasi & unit', counts.rejected, counts.rejected > 0) : null}
              ${can('sis.admin') ? sub('admin-assign', 'Assignment & parameter', counts.noSup, counts.noSup > 0) : null}
              ${sub('users', 'Users & akses')}
              ${can('sis.audit.read') ? sub('audit', 'Audit log') : null}
            </div>
          </div>` : null}
        </nav>
        <div className="as-sidebar__divider"></div>
        <button type="button" className="as-sidebar__user" onClick=${() => { go('users'); onClose(); }}>
          <${Avatar} name=${user.name} sm />
          <span className="as-sidebar__user-text"><span className="as-sidebar__user-name">${user.name}</span><span className="as-sidebar__user-role">${core.PERSONA_LABEL[user.persona]}</span></span>
        </button>
      </aside>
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
      { label: 'Temuan', rows: db.findings.filter(f => f.status !== 'Voided' && core.visibleUnit(core.unitById(f.unitId)) && hit(f.id + ' ' + f.title + ' ' + f.unitId)).slice(0, 5).map(f => ({ id: f.id, icon: 'alert', title: f.id + ' · ' + f.title, sub: f.unitId + ' · ' + f.severity + ' · ' + f.status, run: () => openFinding(f.id) })) },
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
    const [toasts, setToasts] = useState([]);
    const contentRef = useRef(null);

    useEffect(() => {
      const h = () => { if (location.hash === lastHash.current) return; lastHash.current = location.hash; setLoc(parseHash()); setFindingId(null); setStage(null); };
      window.addEventListener('hashchange', h);
      return () => window.removeEventListener('hashchange', h);
    }, []);
    useEffect(() => {
      const h = (e) => {
        if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setBell(false); setMenu(false); setSearch(true); }
      };
      window.addEventListener('keydown', h);
      return () => window.removeEventListener('keydown', h);
    }, []);
    useEffect(() => { if (contentRef.current) contentRef.current.scrollTop = 0; }, [loc.route, loc.rid]);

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
    function switchUser(id, silent) {
      core.setUser(id);
      setUserId(id);
      saveSession({ authed: true, userId: id });
      setMenu(false); setBell(false);
      if (!silent) toast('Sekarang melihat sebagai ' + core.user().name + ' · ' + core.PERSONA_LABEL[core.user().persona] + '.', 'ink');
    }
    function enter(id) {
      core.setUser(id);
      setUserId(id); setAuthed(true);
      saveSession({ authed: true, userId: id });
      toast('Masuk sebagai ' + core.user().name + '.', 'ok');
    }
    function logout() {
      setAuthed(false); setMenu(false);
      saveSession({ authed: false, userId });
    }

    if (!authed) return html`<${Fragment}><${Login} onEnter=${enter} /><${Toasts} items=${toasts} dismiss=${dismiss} /><//>`;

    const db = core.db;
    const user = core.user();
    const d = core.derive();
    const openFinding = (id) => { setBell(false); setFindingId(id); };
    const openStage = (unitId, code) => setStage({ unitId, code });
    const openModal = (type, props) => setModal({ type, props: props || {} });
    const ctx = { db, d, user, route: loc.route, rid: loc.rid, ropts: loc.ropts, go, toast, openFinding, openStage, openModal, switchUser, unitFilter, setUnitFilter };

    const rejectedRows = db.rejectedRows.length;
    const blocksAll = db.clusters.reduce((a, c) => a.concat(c.blocks.map(b => c.id + '-' + b)), []);
    const canRev = core.can('sis.inspection.review');
    const counts = {
      units: core.visibleUnits().length,
      review: db.inspections.filter(i => i.status === 'Submitted' && (canRev ? !core.canReview(i) : core.visibleUnit(core.unitById(i.unitId)))).length,
      findings: db.findings.filter(f => (f.status === 'Open' || f.status === 'Assigned' || f.status === 'Rectified') && core.visibleUnit(core.unitById(f.unitId))).length,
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
    const bottom = [
      canInspect ? { k: 'inspect', icon: 'camera', label: 'Inspeksi' } : { k: 'dashboard', icon: 'dashboard', label: 'Dashboard' },
      canRev ? { k: 'review', icon: 'clipboard', label: 'Review', n: counts.review } : { k: 'findings', icon: 'alert', label: 'Temuan', n: counts.findings },
      { k: 'notifications', icon: 'bell', label: 'Notifikasi', n: counts.unread },
      { k: 'units', icon: 'layers', label: 'Unit' }
    ];

    return html`<${AppCtx.Provider} value=${ctx}>
      <div className="app">
        <${Sidebar} route=${r} go=${go} user=${user} counts=${counts} open=${nav} onClose=${() => setNav(false)} />
        <div className="main">
          <header className="topbar">
            <button type="button" className="icon-btn nav-btn" aria-label="Buka menu" onClick=${() => setNav(true)}><${Icon} n="menu" s=${20} /></button>
            <ol className="crumbs" aria-label="Breadcrumb">
              <li className="crumb-root"><button type="button" onClick=${() => go('dashboard')}>${db.meta.project}</button></li>
              <li aria-hidden="true" className="crumb-root"><${Icon} n="chevR" s=${12} /></li>
              ${r === 'unit' ? html`<${Fragment}><li><button type="button" onClick=${() => go('units')}>Units</button></li><li aria-hidden="true"><${Icon} n="chevR" s=${12} /></li><li><b className="mono">${loc.rid}</b></li><//>` : html`<li><b aria-current="page">${TITLES[r] || 'SIS'}</b></li>`}
            </ol>
            <div className="topbar-right">
              <button type="button" className="top-search" onClick=${() => { setBell(false); setMenu(false); setSearch(true); }} aria-label="Cari">
                <${Icon} n="search" s=${16} /><span>Cari unit, temuan, SPK…</span><kbd>${isMac ? '⌘K' : 'Ctrl K'}</kbd>
              </button>
              <button type="button" className="simchip" onClick=${() => setDemo(true)} title="Panduan demo & tanggal simulasi"><${Icon} n="calendar" s=${14} /><span>${U.fmtDate(db.today)}</span><span className="simchip__tag">Demo</span></button>
              ${canInspect ? html`<button type="button" className="as-btn as-btn--primary as-btn--sm top-cta" onClick=${() => go('inspect')}><${Icon} n="camera" /> Inspeksi</button>` : null}
              <div className="pop-wrap">
                <button type="button" className="icon-btn has-border" aria-label=${'Notifikasi, ' + counts.unread + ' belum dibaca'} aria-expanded=${bell} onClick=${() => { setMenu(false); setBell(!bell); }}>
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
                  <${Avatar} name=${user.name} />
                  <span className="userbtn__t"><b>${user.name}</b><span>${core.PERSONA_LABEL[user.persona]}</span></span>
                  <${Icon} n="chevD" s=${14} />
                </button>
                ${menu ? html`<div className="popover user-pop" role="menu">
                  <div className="popover-h"><b>Lihat sebagai persona</b></div>
                  <div className="popover-b">
                    ${db.users.map(u => html`<button key=${u.id} type="button" className=${'urow' + (u.id === user.id ? ' is-on' : '')} onClick=${() => switchUser(u.id)}>
                      <${Avatar} name=${u.name} sm tone=${u.id === user.id ? 'solid' : 'gold'} /><span className="stack" style=${{ flex: 1, minWidth: 0, gap: '1px' }}><b>${u.name}</b><span className="muted">${core.PERSONA_LABEL[u.persona]}</span></span>${u.id === user.id ? html`<${Icon} n="check" s=${14} />` : null}
                    </button>`)}
                  </div>
                  <div className="popover-f row" style=${{ justifyContent: 'space-between' }}>
                    <button type="button" className="linkish" onClick=${() => { setMenu(false); setDemo(true); }}><${Icon} n="wand" s=${13} /> Panduan demo</button>
                    <button type="button" className="linkish t-bad" onClick=${logout}><${Icon} n="logout" s=${13} /> Keluar</button>
                  </div>
                </div>` : null}
              </div>
            </div>
          </header>
          ${bell || menu ? html`<button type="button" className="pop-scrim" aria-label="Tutup" onClick=${() => { setBell(false); setMenu(false); }}></button>` : null}
          <main className="content" ref=${contentRef}>${body}</main>
          <nav className="bottomnav" aria-label="Navigasi cepat">
            ${bottom.map(b => html`<button key=${b.k} type="button" className=${'bottomnav__i' + (r === b.k ? ' is-on' : '')} onClick=${() => go(b.k)}><span className="bottomnav__ic"><${Icon} n=${b.icon} s=${20} />${b.n ? html`<span className="cnt">${b.n > 99 ? '99+' : b.n}</span>` : null}</span><span>${b.label}</span></button>`)}
            <button type="button" className="bottomnav__i" onClick=${() => setNav(true)}><span className="bottomnav__ic"><${Icon} n="menu" s=${20} /></span><span>Menu</span></button>
          </nav>
        </div>
        ${findingId ? html`<${P.FindingDrawer} id=${findingId} onClose=${() => setFindingId(null)} />` : null}
        ${stage ? html`<${P.StagePanel} key=${stage.unitId + stage.code} unitId=${stage.unitId} code=${stage.code} onClose=${() => setStage(null)} />` : null}
        ${ModalCmp ? html`<${ModalCmp} props=${modal.props} onClose=${() => setModal(null)} />` : null}
        ${demo ? html`<${P.DemoModal} onClose=${() => setDemo(false)} />` : null}
        ${search ? html`<${SearchPalette} onClose=${() => setSearch(false)} go=${go} openFinding=${openFinding} />` : null}
        <${Toasts} items=${toasts} dismiss=${dismiss} />
      </div>
    <//>`;
  }

  class BootError extends React.Component {
    constructor(p) { super(p); this.state = { err: null }; }
    static getDerivedStateFromError(err) { return { err }; }
    componentDidCatch(err) { console.error('[SIS]', err); }
    render() {
      if (this.state.err) {
        return html`<div style=${{ padding: '32px', fontFamily: 'sans-serif' }}>
          <h2>Terjadi kesalahan di prototype</h2>
          <pre style=${{ whiteSpace: 'pre-wrap', color: '#b00020', fontSize: '12px' }}>${String(this.state.err && this.state.err.stack || this.state.err)}</pre>
          <button type="button" onClick=${() => { try { localStorage.removeItem('sis_asthara_db_v4'); } catch (e) { /* */ } location.reload(); }}>Reset data demo & muat ulang</button>
        </div>`;
      }
      return this.props.children;
    }
  }
  ReactDOM.createRoot(document.getElementById('root')).render(html`<${BootError}><${App} /><//>`);
  g.__SIS_BOOTED = true;
})(typeof window !== 'undefined' ? window : globalThis);
