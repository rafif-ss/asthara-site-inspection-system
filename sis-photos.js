/* Asthara SIS · penyimpanan foto di IndexedDB
   Foto inspeksi tidak lagi disimpan sebagai data-URL di localStorage (batas ±5 MB, cepat penuh setelah
   ±10 foto). Foto disimpan sebagai Blob di IndexedDB (kapasitas ratusan MB) bersama metadata GPS-nya.
   Data aplikasi, draft, dan antrean offline hanya memegang referensi pendek "idb:<id>".

   API (window.SIS.photos):
     ready            Promise: IndexedDB dibuka dan semua foto dimuat ke memori (object URL)
     available        false bila IndexedDB tidak tersedia (mis. mode privat tertentu): foto kembali ke data-URL
     put(blob, meta)  simpan foto → Promise<ref>; meta = { lat, lng, acc, at, gps: 'ok'|'denied'|'unavailable'|'timeout'|'unsupported' }
     src(ref)         URL untuk <img>; ref non-idb (foto contoh, data-URL lama) dikembalikan apa adanya
     meta(ref)        metadata GPS foto (atau null)
     isRef(x)         true untuk "idb:<id>"
     migrateAll()     pindahkan data-URL lama (db, antrean, draft) ke IndexedDB
     gc()             hapus foto yang tidak lagi dirujuk db/antrean/draft
     clear()          hapus semua foto (reset data demo)
     stats()          { count, bytes } */
(function (g) {
  'use strict';
  const SIS = g.SIS = g.SIS || {};
  const DB_NAME = 'sis-asthara', STORE = 'photos', PREFIX = 'idb:';
  const mem = new Map();   // id → { url, meta, size }
  let idb = null;

  const isRef = (x) => typeof x === 'string' && x.indexOf(PREFIX) === 0;
  const idOf = (ref) => ref.slice(PREFIX.length);
  const newId = () => 'ph-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

  function open() {
    return new Promise((resolve) => {
      if (!g.indexedDB) { resolve(null); return; }
      let req;
      try { req = g.indexedDB.open(DB_NAME, 1); } catch (e) { resolve(null); return; }
      req.onupgradeneeded = () => { const d = req.result; if (!d.objectStoreNames.contains(STORE)) d.createObjectStore(STORE, { keyPath: 'id' }); };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
      req.onblocked = () => resolve(null);
    });
  }
  function tx(mode, fn) {
    return new Promise((resolve, reject) => {
      const t = idb.transaction(STORE, mode);
      const st = t.objectStore(STORE);
      let out;
      Promise.resolve(fn(st)).then(v => { out = v; });
      t.oncomplete = () => resolve(out);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  function reqP(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }

  function dataUrlToBlob(u) {
    const i = u.indexOf(',');
    const head = u.slice(5, i), b64 = head.indexOf(';base64') >= 0;
    const type = head.split(';')[0] || 'image/jpeg';
    const raw = b64 ? atob(u.slice(i + 1)) : decodeURIComponent(u.slice(i + 1));
    const arr = new Uint8Array(raw.length);
    for (let k = 0; k < raw.length; k++) arr[k] = raw.charCodeAt(k);
    return new Blob([arr], { type });
  }
  function blobToDataUrl(b) {
    return new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => res(null); fr.readAsDataURL(b); });
  }

  const ready = open().then(async (d) => {
    idb = d;
    if (!idb) return false;
    try {
      const all = await tx('readonly', st => reqP(st.getAll()));
      (all || []).forEach(r => { mem.set(r.id, { url: URL.createObjectURL(r.blob), meta: r.meta || null, size: r.blob.size || 0 }); });
      return true;
    } catch (e) { idb = null; return false; }
  });

  let persistAsked = false;
  async function put(blob, meta) {
    await ready;
    if (typeof blob === 'string') blob = blob.indexOf('data:') === 0 ? dataUrlToBlob(blob) : null;
    if (!blob) return null;
    if (!idb) return blobToDataUrl(blob);   // tanpa IndexedDB: perilaku lama (data-URL)
    const id = newId();
    try {
      await tx('readwrite', st => st.put({ id, blob, meta: meta || null, at: Date.now() }));
    } catch (e) {
      console.warn('[SIS] gagal menyimpan foto ke IndexedDB', e);
      return blobToDataUrl(blob);
    }
    mem.set(id, { url: URL.createObjectURL(blob), meta: meta || null, size: blob.size || 0 });
    // minta browser tidak menghapus penyimpanan saat ruang disk menipis
    if (!persistAsked && navigator.storage && navigator.storage.persist) { persistAsked = true; navigator.storage.persist().catch(() => {}); }
    return PREFIX + id;
  }
  function src(ref) {
    if (!isRef(ref)) return ref;
    const m = mem.get(idOf(ref));
    return m ? m.url : '';
  }
  function meta(ref) {
    if (!isRef(ref)) return null;
    const m = mem.get(idOf(ref));
    return m ? m.meta : null;
  }

  /* ——— migrasi & pembersihan: menyentuh db aplikasi, antrean offline, dan draft per pengguna ——— */
  const OUTBOX_KEY = 'sis_outbox_v5', DRAFT_PREFIX = 'sis_draft_v5_';
  const PHOTO_FIELDS = ['photos', 'rectPhotos', 'reinspectPhotos'];
  function holders() {
    const core = SIS.core, out = [];
    if (core && core.db) {
      const db = core.db;
      (db.inspections || []).concat(db.hseInspections || [], db.findings || []).forEach(o => out.push({ obj: o }));
    }
    let outbox = [];
    try { outbox = JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]'); } catch (e) { outbox = []; }
    outbox.forEach(q => { if (q && q.payload) out.push({ obj: q.payload, store: 'outbox' }); });
    const drafts = {};
    try {
      Object.keys(localStorage).filter(k => k.indexOf(DRAFT_PREFIX) === 0).forEach(k => {
        try { const d = JSON.parse(localStorage.getItem(k) || 'null'); if (d) { drafts[k] = d; walk(d, o => out.push({ obj: o, store: 'draft' })); } } catch (e) { /* abaikan */ }
      });
    } catch (e) { /* abaikan */ }
    return { list: out, outbox, drafts };
  }
  // draft bisa bersarang (draft per unit/tahap): cari objek yang punya field foto
  function walk(o, fn, depth) {
    if (!o || typeof o !== 'object' || (depth || 0) > 4) return;
    if (PHOTO_FIELDS.some(f => Array.isArray(o[f]))) fn(o);
    Object.keys(o).forEach(k => { if (o[k] && typeof o[k] === 'object' && PHOTO_FIELDS.indexOf(k) < 0) walk(o[k], fn, (depth || 0) + 1); });
  }
  async function migrateAll() {
    await ready;
    if (!idb) return 0;
    const h = holders();
    let n = 0, touchedDb = false, touchedOutbox = false;
    const touchedDrafts = {};
    for (const it of h.list) {
      for (const f of PHOTO_FIELDS) {
        const arr = it.obj[f];
        if (!Array.isArray(arr)) continue;
        for (let i = 0; i < arr.length; i++) {
          if (typeof arr[i] === 'string' && arr[i].indexOf('data:') === 0) {
            const ref = await put(arr[i], { gps: 'legacy' });
            if (isRef(ref)) { arr[i] = ref; n++; if (it.store === 'outbox') touchedOutbox = true; else if (it.store === 'draft') touchedDrafts.any = true; else touchedDb = true; }
          }
        }
      }
    }
    if (touchedOutbox) { try { localStorage.setItem(OUTBOX_KEY, JSON.stringify(h.outbox)); } catch (e) { /* abaikan */ } }
    if (touchedDrafts.any) Object.keys(h.drafts).forEach(k => { try { localStorage.setItem(k, JSON.stringify(h.drafts[k])); } catch (e) { /* abaikan */ } });
    if (touchedDb && SIS.core) SIS.core.commit();
    return n;
  }
  async function gc() {
    await ready;
    if (!idb || !mem.size) return 0;
    const keep = new Set();
    holders().list.forEach(it => PHOTO_FIELDS.forEach(f => (it.obj[f] || []).forEach(r => { if (isRef(r)) keep.add(idOf(r)); })));
    const drop = Array.from(mem.keys()).filter(id => !keep.has(id));
    if (!drop.length) return 0;
    try { await tx('readwrite', st => { drop.forEach(id => st.delete(id)); }); } catch (e) { return 0; }
    drop.forEach(id => { const m = mem.get(id); if (m) URL.revokeObjectURL(m.url); mem.delete(id); });
    return drop.length;
  }
  async function clear() {
    await ready;
    mem.forEach(m => URL.revokeObjectURL(m.url));
    mem.clear();
    if (idb) { try { await tx('readwrite', st => { st.clear(); }); } catch (e) { /* abaikan */ } }
  }
  function stats() { let bytes = 0; mem.forEach(m => { bytes += m.size; }); return { count: mem.size, bytes }; }

  SIS.photos = { ready, get available() { return !!idb; }, put, src, meta, isRef, migrateAll, gc, clear, stats };
})(typeof window !== 'undefined' ? window : globalThis);
