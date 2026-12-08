/* Asthara SIS · komponen UI bersama (React + htm, Asthara Design System) */
(function (g) {
  'use strict';
  const SIS = g.SIS = g.SIS || {};
  const html = htm.bind(React.createElement);
  const { useState, useEffect, useRef, useContext, createContext, Fragment } = React;
  const core = () => SIS.core;

  /* ——— ikon (Lucide, stroke 1.75) ——— */
  const P = {
    check: ['M20 6 9 17l-5-5'], plus: ['M5 12h14', 'M12 5v14'], x: ['M18 6 6 18', 'm6 6 12 12'],
    chevR: ['m9 18 6-6-6-6'], chevL: ['m15 18-6-6 6-6'], chevD: ['m6 9 6 6 6-6'],
    dashboard: [{ r: [3, 3, 7, 9, 1] }, { r: [14, 3, 7, 5, 1] }, { r: [14, 12, 7, 9, 1] }, { r: [3, 16, 7, 5, 1] }],
    grid: [{ r: [3, 3, 18, 18, 2] }, 'M3 9h18', 'M3 15h18', 'M9 3v18', 'M15 3v18'],
    home: ['M3 9.5 12 3l9 6.5', 'M5 10v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V10', 'M9 21v-6h6v6'],
    layers: ['m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z', 'm22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65', 'm22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65'],
    building: ['M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z', 'M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2', 'M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2', 'M10 6h4', 'M10 10h4', 'M10 14h4', 'M10 18h4'],
    alert: ['m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3', 'M12 9v4', 'M12 17h.01'],
    clipboard: [{ r: [8, 2, 8, 4, 1] }, 'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2', 'm9 14 2 2 4-4'],
    file: ['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z', 'M14 2v4a2 2 0 0 0 2 2h4'],
    fileText: ['M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z', 'M14 2v4a2 2 0 0 0 2 2h4', 'M10 9H8', 'M16 13H8', 'M16 17H8'],
    folder: ['M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z'],
    chart: ['M3 3v18h18', 'M18 17V9', 'M13 17V5', 'M8 17v-3'],
    users: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', { c: [9, 7, 4] }, 'M22 21v-2a4 4 0 0 0-3-3.87', 'M16 3.13a4 4 0 0 1 0 7.75'],
    sliders: ['M20 7h-9', 'M14 17H5', { c: [17, 17, 3] }, { c: [7, 7, 3] }],
    bell: ['M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9', 'M10.3 21a1.94 1.94 0 0 0 3.4 0'],
    search: [{ c: [11, 11, 8] }, 'm21 21-4.3-4.3'],
    logout: ['M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4', 'M16 17l5-5-5-5', 'M21 12H9'],
    lock: [{ r: [3, 11, 18, 11, 2] }, 'M7 11V7a5 5 0 0 1 10 0v4'],
    refresh: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
    camera: ['M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z', { c: [12, 13, 3] }],
    image: [{ r: [3, 3, 18, 18, 2] }, { c: [9, 9, 2] }, 'm21 15-3.09-3.09a2 2 0 0 0-2.82 0L6 21'],
    pin: ['M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z', { c: [12, 10, 3] }],
    undo: ['M3 7v6h6', 'M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13'],
    upload: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm17 8-5-5-5 5', 'M12 3v12'],
    download: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'm7 10 5 5 5-5', 'M12 15V3'],
    calendar: [{ r: [3, 4, 18, 18, 2] }, 'M16 2v4', 'M8 2v4', 'M3 10h18'],
    clock: [{ c: [12, 12, 10] }, 'M12 6v6l4 2'],
    shield: ['M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z'],
    hardhat: ['M2 18a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v2z', 'M10 10V5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5', 'M4 15v-3a6 6 0 0 1 6-6', 'M14 6a6 6 0 0 1 6 6v3'],
    send: ['m22 2-7 20-4-9-9-4Z', 'M22 2 11 13'],
    eye: ['M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z', { c: [12, 12, 3] }],
    edit: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z'],
    trash: ['M3 6h18', 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6', 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2'],
    menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
    swap: ['m16 3 4 4-4 4', 'M20 7H4', 'm8 21-4-4 4-4', 'M4 17h16'],
    checkCircle: [{ c: [12, 12, 10] }, 'm9 12 2 2 4-4'],
    xCircle: [{ c: [12, 12, 10] }, 'm15 9-6 6', 'm9 9 6 6'],
    arrowR: ['M5 12h14', 'm12 5 7 7-7 7'],
    history: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5', 'M12 7v5l4 2'],
    settings: ['M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z', { c: [12, 12, 3] }],
    list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
    play: ['m6 3 14 9-14 9V3z'],
    unlock: [{ r: [3, 11, 18, 11, 2] }, 'M7 11V7a5 5 0 0 1 9.9-1'],
    printer: ['M6 9V2h12v7', 'M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2', { r: [6, 14, 12, 8, 0] }],
    wifiOff: ['M12 20h.01', 'M8.5 16.43a5 5 0 0 1 7 0', 'M5 12.86a10 10 0 0 1 5.17-2.69', 'M19 12.86a10 10 0 0 0-2.01-1.48', 'M2 8.82a15 15 0 0 1 4.18-2.65', 'M22 8.82a15 15 0 0 0-11.29-3.76', 'm2 2 20 20'],
    cloud: ['M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z'],
    flag: ['M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z', 'M4 22v-7'],
    coins: [{ c: [8, 8, 6] }, 'M18.09 10.37A6 6 0 1 1 10.34 18', 'M7 6h1v4', 'm16.71 13.88.7.71-2.82 2.82'],
    info: [{ c: [12, 12, 10] }, 'M12 16v-4', 'M12 8h.01'],
    help: [{ c: [12, 12, 10] }, 'M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3', 'M12 17h.01'],
    panelLeft: [{ r: [3, 3, 18, 18, 2] }, 'M9 3v18', 'm16 15-3-3 3-3'],
    panelRight: [{ r: [3, 3, 18, 18, 2] }, 'M9 3v18', 'm14 9 3 3-3 3'],
    user: [{ c: [12, 8, 4] }, 'M4 21a8 8 0 0 1 16 0'],
    key: [{ c: [7.5, 15.5, 4.5] }, 'm10.7 12.3 9.3-9.3', 'm16 6 3 3', 'm19 3 2 2'],
    mail: [{ r: [2, 4, 20, 16, 2] }, 'm22 7-10 6L2 7'],
    chevsUD: ['m7 15 5 5 5-5', 'm7 9 5-5 5 5'],
    inbox: ['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z'],
    link: ['M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71', 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71'],
    wand: ['m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72Z', 'm14 7 3 3', 'M5 6v4', 'M19 14v4', 'M10 2v2', 'M7 8H3', 'M21 16h-4', 'M11 3H9']
  };
  function Icon({ n, s, w, className, style }) {
    const def = P[n] || P.file;
    const sz = s || 16;
    return html`<svg width=${sz} height=${sz} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=${w || 1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className=${className} style=${style}>${def.map((d, i) => {
      if (typeof d === 'string') return html`<path key=${i} d=${d} />`;
      if (d.c) return html`<circle key=${i} cx=${d.c[0]} cy=${d.c[1]} r=${d.c[2]} />`;
      return html`<rect key=${i} x=${d.r[0]} y=${d.r[1]} width=${d.r[2]} height=${d.r[3]} rx=${d.r[4] || 0} />`;
    })}</svg>`;
  }

  /* ——— konteks aplikasi ——— */
  const AppCtx = createContext(null);
  const useApp = () => useContext(AppCtx);

  /* ——— chip & status ——— */
  const TONE_ICON = { ok: 'check', bad: 'alert', wait: 'clock', ready: 'flag', active: null, draft: null, info: 'info', perm: 'lock' };
  function Chip({ tone, children, icon, sm, title }) {
    const ic = icon === false ? null : (icon || TONE_ICON[tone]);
    return html`<span className=${'chip chip-' + (tone || 'draft') + (sm ? ' chip-sm' : '')} title=${title}>${ic ? html`<${Icon} n=${ic} s=${sm ? 10 : 11} w=${2.2} />` : null}${children}</span>`;
  }
  function StatusChip({ id, sm }) {
    const s = core().STATUS[id] || { label: id, tone: 'draft' };
    return html`<${Chip} tone=${s.tone} sm=${sm}>${s.label}<//>`;
  }
  const PIL_TONE = { ok: 'ok', wait: 'wait', bad: 'bad', none: 'none' };
  function PillarDots({ pil }) {
    const L = [['permit', 'D', 'Permit tahap aktif'], ['progress', 'P', 'Progres'], ['quality', 'Q', 'Quality/defect'], ['hse', 'H', 'HSE kontraktor']];
    const word = { ok: 'aman', wait: 'perlu perhatian', bad: 'bermasalah', none: 'belum ada data' };
    return html`<span className="pdots" role="img" aria-label=${L.map(l => l[2] + ' ' + word[pil[l[0]]]).join(', ')}>${L.map(l => html`<span key=${l[0]} className=${'pdot pdot-' + PIL_TONE[pil[l[0]]]} title=${l[2] + ': ' + word[pil[l[0]]]}>${l[1]}</span>`)}</span>`;
  }
  /* sel matrix: teks + warna, tidak pernah warna saja */
  function ProgCell({ st }) {
    if (!st.active) return html`<span className="cell cell-na">Tidak aktif</span>`;
    const pct = core().util.fmtPct(st.pct);
    const locked = st.pct < 99.95 && !st.p.gate;
    if (st.status === 'none' && locked) return html`<span className="cell cell-perm"><${Icon} n="lock" s=${11} /> Menunggu permit</span>`;
    const map = { none: ['cell-none', 'Not started'], prog: ['cell-active', 'In progress · ' + pct], done: ['cell-ok', 'Complete · 100%'], rect: ['cell-wait', '100% · defect terbuka'] };
    const m = map[st.status];
    return html`<span className="stack" style=${{ gap: '4px' }}><span className=${'cell ' + m[0]}>${m[1]}</span>
      ${st.held ? html`<span className="cell cell-bad cell-xs" title="Progres tahap ini tidak diakui selama ada defect terbuka (aturan contoh)">Diakui 0% · defect</span>` : null}
      ${locked && st.status === 'prog' ? html`<span className="cell cell-perm cell-xs"><${Icon} n="lock" s=${10} /> Terkunci permit</span>` : null}
      ${st.pending ? html`<span className="cell cell-wait cell-xs"><${Icon} n="clock" s=${10} /> Menunggu review</span>` : null}</span>`;
  }
  function QCell({ st }) {
    if (!st.active) return html`<span className="cell cell-na">—</span>`;
    const q = st.q;
    if (q.status === 'crit') return html`<span className="cell cell-bad"><${Icon} n="alert" s=${11} /> Critical (${q.open})</span>`;
    if (q.status === 'warn') return html`<span className="cell cell-wait">Warning (${q.open})</span>`;
    if (q.status === 'pass') return html`<span className="cell cell-ok"><${Icon} n="check" s=${11} /> Pass</span>`;
    return html`<span className="cell cell-none">—</span>`;
  }
  function PCell({ st }) {
    if (!st.active) return html`<span className="cell cell-na">—</span>`;
    const p = st.p;
    if (p.status === 'closed') return html`<span className="cell cell-ok"><${Icon} n="check" s=${11} /> Closed</span>`;
    if (p.status === 'complete') return html`<span className="cell cell-ok"><${Icon} n="unlock" s=${11} /> Valid · terbuka</span>`;
    if (p.status === 'expired') return html`<span className="cell cell-bad"><${Icon} n="lock" s=${11} /> Expired/ditolak (${p.bad})</span>`;
    if (!p.anyDoc && st.pct <= 0.05) return html`<span className="cell cell-none"><${Icon} n="lock" s=${11} /> Belum diajukan</span>`;
    return html`<span className="cell cell-perm"><${Icon} n="lock" s=${11} /> Belum lengkap (${p.wait})</span>`;
  }
  function HseChip({ h, sm }) {
    if (!h || h.score == null) return html`<${Chip} tone="draft" sm=${sm}>Belum ada inspeksi HSE<//>`;
    const thr = core().db.params.hseThreshold;
    return html`<${Chip} tone=${h.score < thr ? 'bad' : h.open ? 'wait' : 'ok'} sm=${sm} icon="shield">HSE ${h.score} / ambang ${thr}<//>`;
  }
  function GateChip({ x, sm }) {
    if (!x || !x.cur) return null;
    if (x.cur.pct >= 99.95) return html`<${Chip} tone="ok" sm=${sm}>Selesai<//>`;
    if (x.curGate) return html`<${Chip} tone="ok" sm=${sm} icon="unlock">Permit valid<//>`;
    return html`<${Chip} tone=${x.cur.p.status === 'expired' ? 'bad' : 'perm'} sm=${sm} icon="lock">${x.cur.p.status === 'expired' ? 'Permit expired' : 'Menunggu permit'}<//>`;
  }
  function TerminChip({ t, sm }) {
    const m = { ready: 'ok', blocked: 'bad', notyet: 'draft', done: 'ready', nospk: 'draft' };
    return html`<${Chip} tone=${m[t.state]} sm=${sm} icon=${t.state === 'ready' ? 'coins' : undefined}>${t.label}<//>`;
  }
  const SEV_TONE = { Critical: 'bad', Major: 'wait', Minor: 'draft' };
  function SevChip({ sev, sm }) { return html`<${Chip} tone=${SEV_TONE[sev] || 'draft'} sm=${sm} icon=${sev === 'Critical' ? 'alert' : false}>${sev}<//>`; }
  const F_TONE = { Open: 'bad', Assigned: 'wait', Rectified: 'active', Closed: 'ok', Voided: 'draft' };
  function FindingStatus({ f, sm }) {
    const label = f.status === 'Rectified' ? 'Rectified · menunggu re-inspeksi' : f.status === 'Assigned' && f.attempt ? 'Assigned · percobaan ' + (f.attempt + 1) : f.status;
    return html`<${Chip} tone=${F_TONE[f.status]} sm=${sm} icon=${false}>${label}<//>`;
  }
  function EffChip({ eff, sm }) {
    const L = core().EFF_LABEL[eff] || [eff, 'draft'];
    return html`<${Chip} tone=${L[1]} sm=${sm}>${L[0]}<//>`;
  }

  function ProgressBar({ pct, tone }) {
    const v = Math.max(0, Math.min(100, pct || 0));
    return html`<div className="pbar"><div className="bar"><i style=${{ width: v + '%' }} className=${tone ? 'bar-' + tone : ''}></i></div><span className="mono">${core().util.fmtPct(v)}</span></div>`;
  }

  function PageHead({ eyebrow, title, sub, children }) {
    const [more, setMore] = useState(false);
    const long = typeof sub === 'string' && sub.length > 90;
    return html`<div className="page-h">
      <div className="page-h__text">
        ${eyebrow ? html`<div className="eyebrow">${eyebrow}</div>` : null}
        <h1>${title}</h1>
        ${sub ? html`<p className=${'page-h__sub' + (long ? ' is-long' : '') + (more ? ' is-open' : '')}>${sub}</p>` : null}
        ${long ? html`<button type="button" className="linkish page-h__more" aria-expanded=${more ? 'true' : 'false'} onClick=${() => setMore(!more)}>${more ? 'Ringkas' : 'Selengkapnya'}</button>` : null}
      </div>
      ${children ? html`<div className="page-h__actions">${children}</div>` : null}
    </div>`;
  }
  function Kpi({ label, value, sub, tone, onClick, icon }) {
    const delta = tone === 'warn' ? 'as-kpi__delta--warn' : tone === 'up' ? 'as-kpi__delta--up' : tone === 'bad' ? 'as-kpi__delta--bad' : 'as-kpi__delta--mute';
    const inner = html`<${Fragment}>
      <span className="as-kpi__label">${icon ? html`<${Icon} n=${icon} s=${13} />` : null}${label}</span>
      <span className="as-kpi__value">${value}</span>
      ${sub ? html`<span className=${'as-kpi__delta ' + delta}>${sub}</span>` : null}
    <//>`;
    return onClick
      ? html`<button type="button" className="as-kpi is-click" onClick=${onClick}>${inner}</button>`
      : html`<div className="as-kpi">${inner}</div>`;
  }
  function Card({ title, sub, actions, children, flush, className, id, tour }) {
    return html`<section className=${'card ' + (className || '')} id=${id} data-tour=${tour}>
      ${title || actions ? html`<div className="card-h">
        <div className="card-h__text">${title ? html`<h2>${title}</h2>` : null}${sub ? html`<p>${sub}</p>` : null}</div>
        ${actions ? html`<div className="row">${actions}</div>` : null}
      </div>` : null}
      ${flush ? children : html`<div className="card-b">${children}</div>`}
    </section>`;
  }
  function Empty({ icon, title, children }) {
    return html`<div className="empty"><span className="empty__ico"><${Icon} n=${icon || 'inbox'} s=${22} /></span>${title ? html`<b>${title}</b>` : null}${children ? html`<span>${children}</span>` : null}</div>`;
  }
  function Note({ tone, icon, children }) {
    return html`<div className=${'note note-' + (tone || 'gold')}>${icon !== false ? html`<${Icon} n=${icon || 'info'} s=${15} />` : null}<div className="note__body">${children}</div></div>`;
  }

  function Tabs({ value, onChange, items, label }) {
    return html`<div className="as-tabs" role="tablist" aria-label=${label || 'Bagian'}>
      ${items.map(it => html`<button key=${it.k} type="button" role="tab" className="as-tab" aria-selected=${value === it.k ? 'true' : 'false'} onClick=${() => onChange(it.k)}>
        ${it.icon ? html`<${Icon} n=${it.icon} s=${14} />` : null}${it.label}${it.count != null ? html`<span className="as-tab__count">${it.count}</span>` : null}
      </button>`)}
    </div>`;
  }
  function Pills({ value, onChange, items, label }) {
    return html`<div className="as-pills" role="tablist" aria-label=${label || 'Filter'}>
      ${items.map(it => html`<button key=${it.k} type="button" role="tab" className="as-pill" aria-selected=${value === it.k ? 'true' : 'false'} onClick=${() => onChange(it.k)}>
        ${it.tone ? html`<i className=${'pill-dot dot-' + it.tone}></i>` : null}<span className="pl">${it.label}</span>${it.count != null ? html`<span className="pc">${it.count}</span>` : null}
      </button>`)}
    </div>`;
  }
  function paginate(rows, page, size) {
    size = size || 20;
    const pages = Math.max(1, Math.ceil(rows.length / size));
    const p = Math.min(Math.max(0, page || 0), pages - 1);
    return { rows: rows.slice(p * size, p * size + size), page: p, pages, total: rows.length, size };
  }
  function Pager({ pg, onChange, label }) {
    if (!pg.total) return null;
    if (pg.pages <= 1) return html`<div className="pager"><span>${pg.total} ${label || 'baris'}</span></div>`;
    return html`<div className="pager">
      <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${pg.page <= 0} onClick=${() => onChange(pg.page - 1)}><${Icon} n="chevL" s=${14} /> Sebelumnya</button>
      <span>${pg.page * pg.size + 1}–${Math.min(pg.total, (pg.page + 1) * pg.size)} dari ${pg.total} ${label || 'baris'}</span>
      <button type="button" className="as-btn as-btn--secondary as-btn--sm" disabled=${pg.page >= pg.pages - 1} onClick=${() => onChange(pg.page + 1)}>Berikutnya <${Icon} n="chevR" s=${14} /></button>
    </div>`;
  }

  function useEsc(fn) {
    useEffect(() => {
      const h = (e) => { if (e.key === 'Escape') fn(); };
      window.addEventListener('keydown', h);
      return () => window.removeEventListener('keydown', h);
    }, [fn]);
  }
  function Modal({ title, eyebrow, onClose, children, foot, wide, xwide }) {
    useEsc(onClose);
    return html`<div className="ov center" style=${{ zIndex: 85 }}>
      <button type="button" className="ov-back" aria-label="Tutup" onClick=${onClose}></button>
      <section className=${'modal' + (wide ? ' wide' : '') + (xwide ? ' xwide' : '')} role="dialog" aria-modal="true" aria-label=${title}>
        <div className="modal-h">
          <div className="stack" style=${{ gap: '2px', flex: 1, minWidth: 0 }}>
            ${eyebrow ? html`<span className="eyebrow" style=${{ margin: 0 }}>${eyebrow}</span>` : null}
            <h2>${title}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick=${onClose}><${Icon} n="x" s=${18} /></button>
        </div>
        <div className="modal-b">${children}</div>
        ${foot ? html`<div className="modal-f">${foot}</div>` : null}
      </section>
    </div>`;
  }
  function Drawer({ title, eyebrow, onClose, children, foot, head, width }) {
    useEsc(onClose);
    return html`<div className="ov drawer-ov">
      <button type="button" className="ov-back" aria-label="Tutup panel" onClick=${onClose}></button>
      <section className="drawer" style=${width ? { width: 'min(' + width + 'px, 100%)' } : null} role="dialog" aria-modal="true" aria-label=${title}>
        <div className="drawer-h">
          <div className="row" style=${{ alignItems: 'flex-start', flexWrap: 'nowrap', gap: '12px' }}>
            <div className="stack" style=${{ flex: 1, gap: '4px', minWidth: 0 }}>
              ${eyebrow ? html`<span className="eyebrow" style=${{ margin: 0 }}>${eyebrow}</span>` : null}
              <h2>${title}</h2>
            </div>
            <button type="button" className="icon-btn" aria-label="Tutup" onClick=${onClose}><${Icon} n="x" s=${18} /></button>
          </div>
          ${head || null}
        </div>
        <div className="drawer-b">${children}</div>
        ${foot ? html`<div className="drawer-f">${foot}</div>` : null}
      </section>
    </div>`;
  }

  /* ——— toast dengan aksi + hitung mundur (undo) ——— */
  function Toasts({ items, dismiss }) {
    return html`<div className="toasts" aria-live="polite">${items.map(t => html`<${ToastItem} key=${t.id} t=${t} dismiss=${dismiss} />`)}</div>`;
  }
  function ToastItem({ t, dismiss }) {
    const [left, setLeft] = useState(t.countdown || 0);
    useEffect(() => {
      const dur = t.countdown ? t.countdown * 1000 : (t.duration || 4200);
      const to = setTimeout(() => dismiss(t.id), dur);
      let iv = null;
      if (t.countdown) iv = setInterval(() => setLeft(x => Math.max(0, x - 1)), 1000);
      return () => { clearTimeout(to); if (iv) clearInterval(iv); };
    }, [t.id]);
    return html`<div className=${'toast toast-' + (t.tone || 'ink')} role="status">
      <${Icon} n=${t.tone === 'bad' ? 'alert' : t.tone === 'ok' ? 'checkCircle' : 'info'} s=${16} />
      <span className="toast__msg">${t.msg}</span>
      ${t.action ? html`<button type="button" className="toast__act" onClick=${() => { t.action.fn(); dismiss(t.id); }}>${t.action.label}${t.countdown ? ' (' + left + ')' : ''}</button>` : null}
      <button type="button" className="toast__x" aria-label="Tutup" onClick=${() => dismiss(t.id)}><${Icon} n="x" s=${14} /></button>
    </div>`;
  }

  /* ——— field ——— */
  function Field({ label, hint, children, error }) {
    return html`<label className="field">${label ? html`<span className="field__label">${label}</span>` : null}${children}${hint ? html`<span className="field__hint">${hint}</span>` : null}${error ? html`<span className="field__err">${error}</span>` : null}</label>`;
  }

  /* ——— Loader Asthara Design System (components/loader + components/app-boot) ———
     Eightcellent: halaman penuh, drawer, modal · Linear: tepi atas panel · Mark: splash/boot · Trio: di dalam tombol.
     Satu loader per permukaan; teks status muncul setelah 400 ms (lihat .load-status di sis.css). */
  const MARK_SRC = './asthara-design-system-and-components/asthara-design-system-and-components/components/loader/asthara-mark.png';
  function Eight({ label, status }) {
    return html`<div className="load-block" role="status" aria-label=${label || 'Memuat'}>
      <div className="as-loader-eight" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      ${status ? html`<p className="load-status">${status}</p>` : null}
    </div>`;
  }
  function Linear({ label, className }) {
    return html`<div className=${'as-loader-linear ' + (className || '')} role="status" aria-label=${label || 'Memuat'}></div>`;
  }
  function Trio({ label }) {
    return html`<span className="as-loader-trio" role="status" aria-label=${label || 'Memproses'}><i></i><i></i><i></i></span>`;
  }
  function MarkLoader({ lg, label }) {
    return html`<div className=${'as-loader-mark' + (lg ? ' as-loader-mark--lg' : '')} role=${label ? 'status' : null} aria-label=${label || null} aria-hidden=${label ? null : 'true'}><img src=${MARK_SRC} alt="" /></div>`;
  }
  function BootScreen({ name, desc, status }) {
    return html`<div className="as-boot sis-boot" role="status" aria-label=${'Memuat ' + (name || 'Site Inspection')}>
      <${MarkLoader} lg />
      <p className="as-boot__name">${name || 'Site Inspection'}</p>
      <p className="as-boot__desc">${desc || 'Asthara Site Inspection System'}</p>
      ${status ? html`<p className="load-status">${status}</p>` : null}
    </div>`;
  }
  /* aksi singkat dengan status sibuk: tombol menampilkan Trio selama ms, lalu fn dijalankan */
  function useBusy() {
    const [busy, setBusy] = useState(null);
    const alive = useRef(true);
    useEffect(() => () => { alive.current = false; }, []);
    const run = (key, fn, ms) => {
      if (busy) return;
      setBusy(key);
      setTimeout(() => { try { fn(); } finally { if (alive.current) setBusy(null); } }, ms == null ? 800 : ms);
    };
    return [busy, run];
  }

  /* ——— Select kustom: pengganti <select> native (daftar pilihan bawaan browser tidak bisa di-style).
     Pemakaian sama seperti <select>: anak <option value>, onChange menerima { target: { value } }.
     Daftar dirender lewat portal ke <body> supaya tidak terpotong card/tabel/modal, dan membalik ke atas bila ruang bawah sempit. ——— */
  function textOf(ch) {
    if (ch == null || ch === false || ch === true) return '';
    if (Array.isArray(ch)) return ch.map(textOf).join('');
    if (typeof ch === 'object') return textOf(ch.props && ch.props.children);
    return String(ch);
  }
  function flatOpts(children, out) {
    React.Children.forEach(children, ch => {
      if (!ch || typeof ch !== 'object') return;
      if (ch.type === Fragment) { flatOpts(ch.props.children, out); return; }
      if (ch.type === 'option') {
        const label = textOf(ch.props.children);
        out.push({ value: ch.props.value != null ? String(ch.props.value) : label, label, disabled: !!ch.props.disabled });
      }
    });
    return out;
  }
  function Select(props) {
    const opts = flatOpts(props.children, []);
    const val = props.value == null ? '' : String(props.value);
    const cur = opts.find(o => o.value === val) || opts[0];
    const pill = /select-sm/.test(props.className || '');
    const doSearch = props.searchable != null ? props.searchable : opts.length > 8;
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const [act, setAct] = useState(-1);
    const [pos, setPos] = useState(null);
    const btn = useRef(null), pop = useRef(null), list = useRef(null), qRef = useRef(null), typed = useRef({ s: '', t: 0 }), pressed = useRef(false);
    const needle = q.trim().toLowerCase();
    const shown = doSearch && needle ? opts.filter(o => o.label.toLowerCase().indexOf(needle) >= 0) : opts;

    const place = () => {
      const b = btn.current; if (!b) return;
      const r = b.getBoundingClientRect();
      const vh = window.innerHeight, vw = window.innerWidth;
      const want = Math.min(340, 14 + (doSearch ? 46 : 0) + opts.length * 38);
      const below = vh - r.bottom - 12, above = r.top - 12;
      const up = below < Math.min(want, 240) && above > below;
      const w = Math.min(vw - 16, Math.max(r.width, pill ? 220 : 180));
      let left = r.left;
      if (left + w > vw - 8) left = r.right - w;
      left = Math.max(8, left);
      setPos({ left, width: w, top: up ? null : r.bottom + 6, bottom: up ? vh - r.top + 6 : null, maxH: Math.max(150, Math.min(340, (up ? above : below) - 6)), up });
    };
    const close = (refocus) => { setOpen(false); setQ(''); if (refocus && btn.current) btn.current.focus(); };
    const openIt = () => {
      if (props.disabled) return;
      setAct(Math.max(0, opts.findIndex(o => o.value === val)));
      place(); setOpen(true);
    };
    const pick = (o) => {
      if (!o || o.disabled) return;
      close(true);
      if (o.value !== val && props.onChange) props.onChange({ target: { value: o.value, name: props.name }, currentTarget: { value: o.value }, preventDefault() {}, stopPropagation() {} });
    };
    const move = (d) => {
      if (!shown.length) return;
      let i = act;
      for (let n = 0; n < shown.length; n++) {
        i = d === 'home' ? n : d === 'end' ? shown.length - 1 - n : Math.min(shown.length - 1, Math.max(0, i + d));
        if (!shown[i].disabled) break;
      }
      setAct(i);
    };
    const onKey = (e) => {
      const k = e.key;
      if (!open) {
        /* Enter/Spasi dibiarkan memicu click (detail 0) supaya tidak terbuka-tutup dua kali */
        if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); openIt(); }
        return;
      }
      if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (k === 'Tab') close(false);
      else if (k === 'ArrowDown') { e.preventDefault(); move(1); }
      else if (k === 'ArrowUp') { e.preventDefault(); move(-1); }
      else if (k === 'Home' && !doSearch) { e.preventDefault(); move('home'); }
      else if (k === 'End' && !doSearch) { e.preventDefault(); move('end'); }
      else if (k === 'Enter' || (k === ' ' && !doSearch)) { e.preventDefault(); pick(shown[act]); }
      else if (!doSearch && k.length === 1 && !e.metaKey && !e.ctrlKey) {
        const now = Date.now(), t = typed.current;
        t.s = (now - t.t > 700 ? '' : t.s) + k.toLowerCase(); t.t = now;
        const i = shown.findIndex(o => !o.disabled && o.label.toLowerCase().indexOf(t.s) === 0);
        if (i >= 0) setAct(i);
      }
    };
    useEffect(() => {
      if (!open) return;
      const down = (e) => { if (btn.current && btn.current.contains(e.target)) return; if (pop.current && pop.current.contains(e.target)) return; close(false); };
      const scroll = (e) => { if (pop.current && pop.current.contains(e.target)) return; place(); };
      document.addEventListener('mousedown', down);
      document.addEventListener('touchstart', down, { passive: true });
      window.addEventListener('scroll', scroll, true);
      window.addEventListener('resize', place);
      if (doSearch) setTimeout(() => qRef.current && qRef.current.focus(), 10);
      return () => {
        document.removeEventListener('mousedown', down);
        document.removeEventListener('touchstart', down);
        window.removeEventListener('scroll', scroll, true);
        window.removeEventListener('resize', place);
      };
    }, [open]);
    useEffect(() => {
      if (!open || act < 0 || !list.current) return;
      const li = list.current.children[act];
      if (li && li.scrollIntoView) li.scrollIntoView({ block: 'nearest' });
    }, [open, act]);

    const listMax = pos ? pos.maxH - (doSearch ? 46 : 0) - 12 : 300;
    return html`<${Fragment}>
      <button type="button" ref=${btn} id=${props.id} name=${props.name} className=${'sel ' + (props.className || 'inp') + (open ? ' is-open' : '')} style=${props.style}
        disabled=${props.disabled} aria-haspopup="listbox" aria-expanded=${open ? 'true' : 'false'} aria-label=${props['aria-label']} title=${cur ? cur.label : ''} data-value=${val}
        onPointerDown=${() => { pressed.current = true; }}
        onClick=${(e) => {
          e.preventDefault();
          /* klik yang diteruskan dari teks <label> (Field) tidak diawali pointerdown di tombol: cukup fokus, jangan buka-tutup */
          const direct = pressed.current || e.detail === 0; pressed.current = false;
          if (!direct) { btn.current && btn.current.focus(); return; }
          open ? close(false) : openIt();
        }} onKeyDown=${onKey}>
        <span className="sel__v">${cur ? cur.label : '—'}</span><span className="sel__caret"><${Icon} n="chevD" s=${16} /></span>
      </button>
      ${open && pos ? ReactDOM.createPortal(html`<div ref=${pop} className=${'sel-pop' + (pos.up ? ' is-up' : '')} style=${{ left: pos.left + 'px', width: pos.width + 'px', top: pos.top != null ? pos.top + 'px' : 'auto', bottom: pos.bottom != null ? pos.bottom + 'px' : 'auto' }} onClick=${e => e.stopPropagation()}>
        ${doSearch ? html`<div className="sel-pop__q"><${Icon} n="search" s=${14} /><input ref=${qRef} value=${q} placeholder="Cari pilihan…" aria-label="Cari pilihan" onInput=${e => { setQ(e.target.value); setAct(0); }} onKeyDown=${onKey} /></div>` : null}
        <ul ref=${list} className="sel-pop__list" role="listbox" aria-label=${props['aria-label']} style=${{ maxHeight: listMax + 'px' }} onMouseDown=${e => e.preventDefault()}>
          ${shown.length ? shown.map((o, i) => html`<li key=${o.value + '|' + i} data-value=${o.value} role="option" aria-selected=${o.value === val ? 'true' : 'false'} aria-disabled=${o.disabled ? 'true' : null}
            className=${'sel-opt' + (i === act ? ' is-act' : '') + (o.value === val ? ' is-sel' : '') + (o.disabled ? ' is-dis' : '')}
            onMouseEnter=${() => setAct(i)} onClick=${() => pick(o)}><span className="sel-opt__t">${o.label}</span><span className="sel-opt__ck">${o.value === val ? html`<${Icon} n="check" s=${15} />` : null}</span></li>`)
          : html`<li className="sel-empty">Tidak ada pilihan yang cocok</li>`}
        </ul>
      </div>`, document.body) : null}
    <//>`;
  }

  /* ——— foto: picker, strip, lightbox ——— */
  /* GPS foto. Foto kamera (idb:) memakai lokasi asli perangkat saat foto diambil, dinilai terhadap titik proyek
     (params.site, radius params.siteRadiusM). Koordinat patok per unit menyusul dari master data produksi.
     Foto contoh (assets/site-photos) memakai nilai simulasi agar alur "ditandai" tetap bisa didemokan. */
  const PH = () => SIS.photos;
  function haversine(a, b) {
    const R = 6371000, rad = (x) => x * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function fmtDist(m) { return m == null ? '—' : m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1).replace('.', ',') + ' km'; }
  function photoSrc(u) { return PH() ? PH().src(u) : u; }
  function photoGps(url) {
    if (!url) return { distM: null, ok: false, missing: true };
    if (PH() && PH().isRef(url)) {
      const m = PH().meta(url) || {};
      if (m.gps === 'legacy') return { distM: 12, ok: true, sim: true };
      if (m.lat == null) return { distM: null, ok: false, missing: true, real: true, reason: m.gps || 'unavailable' };
      const prm = core().db.params, site = prm.site, R = prm.siteRadiusM || 500, acc = Math.round(m.acc || 0);
      if (!site || site.lat == null) return { real: true, scope: 'site', ok: true, unverified: true, distM: null, acc, lat: m.lat, lng: m.lng };
      const d = Math.round(haversine(site, m));
      return { real: true, scope: 'site', distM: d, ok: d - Math.min(acc, 100) <= R, acc, radius: R, lat: m.lat, lng: m.lng };
    }
    if (url.indexOf('data:') === 0) return { distM: 12, ok: true, sim: true };
    const m = url.match(/site-(\d+)/);
    const n = m ? Number(m[1]) : 1;
    if (n === 7) return { distM: null, ok: false, missing: true };
    if (n === 11) return { distM: 230, ok: false };
    return { distM: 4 + (n * 7) % 26, ok: true };
  }
  function gpsSummary(urls) {
    const list = (urls || []).map(photoGps);
    if (!list.length) return null;
    const missing = list.find(x => x.missing);
    const far = list.filter(x => !x.missing && !x.ok).sort((a, b) => b.distM - a.distM)[0];
    if (far) return { distM: far.distM, ok: false, scope: far.scope, acc: far.acc, radius: far.radius };
    if (missing) return { distM: null, ok: false, missing: true, real: !!missing.real, reason: missing.reason };
    const unv = list.find(x => x.unverified);
    if (unv) return { distM: null, ok: true, unverified: true, scope: 'site', acc: unv.acc };
    const site = list.some(x => x.scope === 'site');
    return { distM: Math.max.apply(null, list.map(x => x.distM || 0)), ok: true, scope: site ? 'site' : undefined };
  }
  function gpsText(gps) {
    if (!gps) return '';
    if (gps.missing) return gps.reason === 'denied' ? 'Izin lokasi ditolak' : gps.real ? 'Lokasi GPS tidak tersedia' : 'GPS EXIF tidak ada';
    if (gps.unverified) return 'GPS tercatat' + (gps.acc ? ' ±' + gps.acc + ' m' : '') + ' · titik proyek belum diatur';
    if (gps.scope === 'site') return gps.ok ? 'Di area proyek · ' + fmtDist(gps.distM) + ' dari titik proyek' : fmtDist(gps.distM) + ' dari area proyek';
    return gps.ok ? 'GPS cocok · ' + gps.distM + ' m dari patok' : 'GPS ' + gps.distM + ' m dari patok';
  }
  function GpsBadge({ gps, sm }) {
    if (!gps) return null;
    if (gps.missing) return html`<${Chip} tone="wait" sm=${sm} icon="pin">${gpsText(gps)} · ditandai<//>`;
    if (gps.unverified) return html`<${Chip} tone="info" sm=${sm} icon="pin">${gpsText(gps)}<//>`;
    if (!gps.ok) return html`<${Chip} tone="bad" sm=${sm} icon="pin">${gpsText(gps)} · ditandai<//>`;
    return html`<${Chip} tone="ok" sm=${sm} icon="pin">${gpsText(gps)}<//>`;
  }
  /* lokasi perangkat saat foto diambil (butuh HTTPS/localhost dan izin lokasi) */
  function getPosition() {
    return new Promise((resolve) => {
      if (!navigator.geolocation) { resolve({ gps: 'unsupported' }); return; }
      let done = false;
      const fin = (v) => { if (!done) { done = true; resolve(v); } };
      setTimeout(() => fin({ gps: 'timeout' }), 12000);
      try {
        navigator.geolocation.getCurrentPosition(
          (p) => fin({ gps: 'ok', lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, at: Date.now() }),
          (e) => fin({ gps: e && e.code === 1 ? 'denied' : e && e.code === 3 ? 'timeout' : 'unavailable' }),
          { enableHighAccuracy: true, timeout: 10000, maximumAge: 5000 });
      } catch (e) { fin({ gps: 'unavailable' }); }
    });
  }
  function downscale(file) {
    const prm = (core().db && core().db.params) || {};
    const MAX = prm.photoMaxPx || 1600, Q = prm.photoQuality || 0.85;
    return new Promise((resolve) => {
      const fr = new FileReader();
      fr.onload = () => {
        const img = new Image();
        img.onload = () => {
          const k = Math.min(1, MAX / Math.max(img.width, img.height));
          const cv = document.createElement('canvas');
          cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
          cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
          if (cv.toBlob) cv.toBlob((b) => resolve(b || cv.toDataURL('image/jpeg', Q)), 'image/jpeg', Q);
          else resolve(cv.toDataURL('image/jpeg', Q));
        };
        img.onerror = () => resolve(null);
        img.src = fr.result;
      };
      fr.onerror = () => resolve(null);
      fr.readAsDataURL(file);
    });
  }
  function PhotoPicker({ value, onChange, max, label, compact }) {
    const [lb, setLb] = useState(null);
    const [sample, setSample] = useState(false);
    const [busy, setBusy] = useState(false);
    const inp = useRef(null);
    const list = value || [];
    const cap = max || 6;
    async function onFiles(e) {
      const files = Array.from(e.target.files || []).slice(0, cap - list.length);
      e.target.value = '';
      if (!files.length) return;
      setBusy(true);
      try {
        const posP = getPosition();   // diminta paralel dengan kompresi foto
        const shots = [];
        for (const f of files) { const d = await downscale(f); if (d) shots.push(d); }
        const pos = await posP;
        const out = [];
        for (const b of shots) { const ref = PH() ? await PH().put(b, pos) : (typeof b === 'string' ? b : null); if (ref) out.push(ref); }
        if (out.length) onChange(list.concat(out).slice(0, cap));
      } finally { setBusy(false); }
    }
    return html`<div className="photo-picker">
      <div className="photo-grid">
        ${list.map((u, i) => html`<div key=${i} className="photo-thumb">
          <button type="button" className="photo-thumb__img" onClick=${() => setLb({ urls: list, index: i, title: label || 'Foto bukti' })} aria-label=${'Lihat foto ' + (i + 1)}><img src=${photoSrc(u)} alt="" /></button>
          ${(() => { const gp = photoGps(u); return html`<span className=${'photo-thumb__gps ' + (gp.unverified ? 'is-info' : gp.ok ? 'is-ok' : 'is-bad')} title=${gpsText(gp)}><${Icon} n="pin" s=${10} /></span>`; })()}
          <button type="button" className="photo-thumb__x" aria-label=${'Hapus foto ' + (i + 1)} onClick=${() => onChange(list.filter((_, j) => j !== i))}><${Icon} n="x" s=${12} /></button>
        </div>`)}
        ${list.length < cap ? html`<button type="button" className=${'photo-add' + (compact ? ' is-compact' : '')} disabled=${busy} aria-busy=${busy ? 'true' : 'false'} onClick=${() => inp.current && inp.current.click()}>
          ${busy ? html`<${Trio} label="Menyimpan foto & lokasi" /><span>Mencatat lokasi…</span>` : html`<${Icon} n="camera" s=${20} /><span>Ambil foto</span>`}
        </button>` : null}
        ${list.length < cap ? html`<button type="button" className=${'photo-add photo-add--alt' + (compact ? ' is-compact' : '')} onClick=${() => setSample(!sample)} aria-expanded=${sample}>
          <${Icon} n="image" s=${20} /><span>Foto contoh</span>
        </button>` : null}
      </div>
      <input ref=${inp} type="file" accept="image/*" capture="environment" multiple hidden onChange=${onFiles} />
      <span className="field__hint photo-hint"><${Icon} n="image" s=${11} /> Foto dari kamera dikompres ke maks ${(core().db.params.photoMaxPx || 1600)} px, kualitas ${Math.round((core().db.params.photoQuality || 0.85) * 100)}% supaya retak rambut & perbedaan warna tetap terlihat. Lokasi GPS perangkat dicatat saat foto diambil; foto disimpan di perangkat dan diunggah saat sinyal tersedia.</span>
      ${sample ? html`<div className="sample-tray">
        <span className="field__hint">Prototype: pilih foto contoh dari lokasi proyek (GPS simulasi). Foto 07 tanpa GPS EXIF dan foto 11 diambil 230 m dari patok, jadi akan ditandai untuk supervisor.</span>
        <div className="sample-grid">${(g.SIS_PHOTOS || []).map((u, i) => html`<button key=${u} type="button" className="sample-thumb" disabled=${list.length >= cap} onClick=${() => { onChange(list.concat([u]).slice(0, cap)); }}>
          <img src=${u} alt="" /><span>${String(i + 1).padStart(2, '0')}</span>
        </button>`)}</div>
      </div>` : null}
      ${lb ? html`<${Lightbox} gallery=${lb} onClose=${() => setLb(null)} />` : null}
    </div>`;
  }
  function PhotoStrip({ urls, title, size }) {
    const [lb, setLb] = useState(null);
    if (!urls || !urls.length) return html`<span className="muted">Belum ada foto</span>`;
    return html`<div className="photo-strip">
      ${urls.map((u, i) => html`<button key=${i} type="button" className=${'photo-tile' + (size === 'sm' ? ' is-sm' : '')} onClick=${() => setLb({ urls, index: i, title: title || 'Foto bukti' })} aria-label=${'Lihat foto ' + (i + 1)}><img src=${photoSrc(u)} alt="" /></button>`)}
      ${lb ? html`<${Lightbox} gallery=${lb} onClose=${() => setLb(null)} />` : null}
    </div>`;
  }
  function Lightbox({ gallery, onClose }) {
    const [idx, setIdx] = useState(gallery.index || 0);
    const urls = gallery.urls;
    const i = ((idx % urls.length) + urls.length) % urls.length;
    useEffect(() => {
      const h = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } if (e.key === 'ArrowRight') setIdx(x => x + 1); if (e.key === 'ArrowLeft') setIdx(x => x - 1); };
      window.addEventListener('keydown', h, true);
      return () => window.removeEventListener('keydown', h, true);
    }, []);
    const gps = photoGps(urls[i]);
    return html`<div className="ov center" style=${{ zIndex: 95 }}>
      <button type="button" className="ov-back" aria-label="Tutup foto" onClick=${onClose}></button>
      <section className="lightbox" role="dialog" aria-modal="true" aria-label=${gallery.title}>
        <div className="lightbox__h">
          <div className="stack" style=${{ gap: '4px', flex: 1, minWidth: 0 }}>
            <b>${gallery.title}</b>
            <span className="row" style=${{ gap: '8px' }}><span className="muted">${i + 1} dari ${urls.length}</span><${GpsBadge} gps=${gps} sm />
              ${gps.real && gps.lat != null ? html`<span className="muted mono lb-coord">${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)}${gps.acc ? ' · ±' + gps.acc + ' m' : ''}</span><a className="linkish" href=${'https://www.google.com/maps?q=' + gps.lat + ',' + gps.lng} target="_blank" rel="noopener noreferrer"><${Icon} n="pin" s=${12} /> Buka di peta</a>` : null}</span>
          </div>
          <button type="button" className="icon-btn" disabled=${urls.length < 2} onClick=${() => setIdx(i - 1)} aria-label="Sebelumnya"><${Icon} n="chevL" /></button>
          <button type="button" className="icon-btn" disabled=${urls.length < 2} onClick=${() => setIdx(i + 1)} aria-label="Berikutnya"><${Icon} n="chevR" /></button>
          <button type="button" className="icon-btn" onClick=${onClose} aria-label="Tutup"><${Icon} n="x" /></button>
        </div>
        <div className="lightbox__b"><img src=${photoSrc(urls[i])} alt="" /></div>
      </section>
    </div>`;
  }

  /* ——— stepper & timeline ——— */
  function FindingStepper({ f }) {
    const steps = ['Open', 'Assigned', 'Rectified', 'Re-inspeksi', 'Closed'];
    const pos = f.status === 'Open' ? 0 : f.status === 'Assigned' ? 1 : f.status === 'Rectified' ? 3 : f.status === 'Closed' ? 4 : 0;
    const reopened = (f.events || []).some(e => e.to === 'Reopened');
    return html`<ol className="as-stepper fstepper">
      ${steps.map((s, i) => html`<${Fragment} key=${s}>
        ${i ? html`<li className=${'as-stepper__conn' + (i <= pos ? ' as-stepper__conn--done' : '')} aria-hidden="true"></li>` : null}
        <li className=${'as-step' + (i < pos || (pos === 4 && i === 4) ? ' as-step--done' : i === pos ? ' as-step--active' : '')}>
          <span className="as-step__n">${i < pos || (pos === 4 && i === 4) ? html`<${Icon} n="check" s=${12} w=${2.5} />` : i + 1}</span>${s}
        </li>
      <//>`)}
      ${reopened ? html`<li className="fstepper__re"><${Chip} tone="wait" sm icon="refresh">Pernah Reopened · ${f.attempt}x<//></li>` : null}
    </ol>`;
  }
  function Timeline({ items }) {
    if (!items || !items.length) return html`<span className="muted">Belum ada riwayat.</span>`;
    return html`<ol className="tl">${items.map((e, i) => html`<li key=${i} className=${'tl__i tl-' + (e.tone || 'info')}>
      <span className="tl__dot"></span>
      <div className="tl__body"><b>${e.title}</b>${e.sub ? html`<span>${e.sub}</span>` : null}</div>
      <time>${e.at}</time>
    </li>`)}</ol>`;
  }

  /* ——— export CSV ——— */
  function downloadCsv(name, header, rows) {
    const esc = (v) => { const s = v == null ? '' : String(v); return /[",;\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const body = [header.map(esc).join(',')].concat(rows.map(r => r.map(esc).join(','))).join('\n');
    const blob = new Blob(['﻿' + body], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }

  /* Avatar: foto profil bila pengguna sudah mengunggah, selain itu inisial */
  function Avatar({ name, sm, lg, tone, src }) {
    const ini = (name || '?').split(' ').map(x => x[0]).slice(0, 2).join('');
    let photo = src;
    if (photo === undefined && name && SIS.core && SIS.core.db) { const u = SIS.core.db.users.find(x => x.name === name); photo = u && u.avatar; }
    const cls = 'as-avatar ' + (sm ? 'as-avatar--sm ' : '') + (lg ? 'as-avatar--lg ' : '') + (tone ? 'as-avatar--' + tone : 'as-avatar--solid') + (photo ? ' has-photo' : '');
    return html`<span className=${cls} aria-hidden="true">${photo ? html`<img src=${photo} alt="" />` : ini}</span>`;
  }

  SIS.ui = {
    html, Icon, AppCtx, useApp, Chip, StatusChip, PillarDots, ProgCell, QCell, PCell, HseChip, GateChip, TerminChip, SevChip, FindingStatus, EffChip,
    ProgressBar, PageHead, Kpi, Card, Empty, Note, Tabs, Pills, paginate, Pager, Modal, Drawer, Toasts, Field, Select, photoSrc, gpsText, getPosition, fmtDist, Eight, Linear, Trio, MarkLoader, BootScreen, useBusy, MARK_SRC,
    PhotoPicker, PhotoStrip, Lightbox, GpsBadge, gpsSummary, photoGps, FindingStepper, Timeline, downloadCsv, Avatar, useEsc
  };
})(typeof window !== 'undefined' ? window : globalThis);
