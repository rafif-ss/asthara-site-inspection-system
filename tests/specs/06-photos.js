/* Foto di IndexedDB & GPS asli: migrasi data lama, lokasi saat memotret, titik proyek, foto jauh, izin ditolak, kapasitas, reload, reset. */
const { newPage, H } = require('../lib');

module.exports = {
  title: 'Foto (IndexedDB) & GPS',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser, { viewport: { width: 1280, height: 900 }, permissions: ['geolocation'], geolocation: { latitude: -6.2, longitude: 106.6, accuracy: 8 } });
    const ev = (fn, a) => page.evaluate(fn, a);
    await H.fresh(page, env);
    await H.login(page, 'Bayu Pratama');
    t.check('penyimpanan foto IndexedDB aktif', await ev(() => !!(SIS.photos && SIS.photos.available)));

    // ——— migrasi data-URL lama
    await ev(() => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 48; c.getContext('2d').fillRect(0, 0, 64, 48);
      const du = c.toDataURL('image/jpeg', 0.8);
      SIS.core.db.inspections[0].photos = [du, './assets/site-photos/site-02.jpg'];
      SIS.core.commit();
      localStorage.setItem('sis_outbox_v5', JSON.stringify([{ id: 'Q-legacy', userId: 'u9', kind: 'pq', payload: { unitId: 'X', photos: [du] } }]));
      localStorage.setItem('sis_draft_v5_u9', JSON.stringify({ unitId: 'X', photos: [du] }));
    });
    await page.waitForTimeout(400);
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.topbar');
    const mig = await ev(() => ({
      db: SIS.core.db.inspections[0].photos,
      outbox: JSON.parse(localStorage.getItem('sis_outbox_v5'))[0].payload.photos[0],
      draft: JSON.parse(localStorage.getItem('sis_draft_v5_u9')).photos[0]
    }));
    t.check('foto data-URL lama dipindah ke IndexedDB (db, antrean, draft)', mig.db[0].indexOf('idb:') === 0 && mig.db[1].indexOf('./assets') === 0 && mig.outbox.indexOf('idb:') === 0 && mig.draft.indexOf('idb:') === 0);
    await ev(() => { localStorage.removeItem('sis_outbox_v5'); localStorage.removeItem('sis_draft_v5_u9'); });

    // ——— foto kamera tanpa titik proyek
    const open = await ev(() => SIS.core.db.units.filter(u => u.inspectorId === 'u1' && SIS.core.D(u.id).curGate).map(u => u.id));
    await H.goto(page, '#/inspect/' + open[0]);
    await page.setInputFiles('.ph-sec input[type=file]', [await H.jpeg(page, 1), await H.jpeg(page, 2)]);
    await page.waitForFunction(() => document.querySelectorAll('.ph-sec .photo-thumb').length >= 2);
    t.check('foto kamera tampil dari IndexedDB', await ev(() => Array.from(document.querySelectorAll('.ph-sec .photo-thumb img')).every(i => i.complete && i.naturalWidth > 0)));
    t.check('draft hanya menyimpan referensi idb:', await ev(() => (JSON.parse(localStorage.getItem('sis_draft_v5_u1')).photos || []).every(p => p.indexOf('idb:') === 0)));
    t.check('GPS tercatat, ditandai "titik proyek belum diatur"', /titik proyek belum diatur/.test(await page.locator('.ph-sec .photo-thumb__gps').first().getAttribute('title')));
    await page.locator('.ph-sec .photo-thumb__img').first().click();
    t.check('lightbox menampilkan koordinat & tautan peta', /-6\.20000, 106\.60000/.test(await page.locator('.lb-coord').innerText()) && /maps\?q=-6\.2,106\.6/.test(await page.locator('.lightbox a.linkish').getAttribute('href')));
    await page.keyboard.press('Escape');

    // ——— Admin mengatur titik proyek dari lokasi perangkat
    await H.login(page, 'Putri Ramadhani');
    await H.goto(page, '#/admin-assign');
    await page.click('[data-tour=site-point] button:has-text("Pakai lokasi saya")');
    await page.waitForFunction(() => document.querySelector('[data-tour=site-point] input').value !== '');
    await page.click('button:has-text("Simpan parameter")');
    t.check('Admin menyimpan titik proyek dari lokasi perangkat', await ev(() => JSON.stringify(SIS.core.db.params.site)) === '{"lat":-6.2,"lng":106.6}');

    // ——— foto dekat & jauh
    await H.login(page, 'Bayu Pratama');
    await H.goto(page, '#/inspect/' + open[0]);
    t.check('foto di dalam area proyek bertanda hijau', await page.locator('.ph-sec .photo-thumb__gps.is-ok').count() === 2);
    await ctx.setGeolocation({ latitude: -6.3, longitude: 106.6, accuracy: 10 });
    await page.waitForTimeout(5200);   // lewati masa pakai ulang posisi (maximumAge 5 dtk)
    await page.setInputFiles('.ph-sec input[type=file]', [await H.jpeg(page, 3)]);
    await page.waitForFunction(() => document.querySelectorAll('.ph-sec .photo-thumb').length >= 3);
    t.check('foto 11 km dari area proyek ditandai', await page.locator('.ph-sec .photo-thumb__gps.is-bad').count() === 1 && /11,1 km dari area proyek/.test(await page.locator('.ph-confirm .chip').innerText()));
    const inp = page.locator('.wbsrow .qty input').first();
    await inp.fill(String(Number(await inp.getAttribute('max'))));
    await page.click('.ph-bar button:has-text("Kirim")');
    await page.click('.modal-f button:has-text("Ya, kirim untuk")');
    const ins = await ev((u) => SIS.core.db.inspections.find(x => x.unitId === u && x.status === 'Submitted'), open[0]);
    t.check('inspeksi menyimpan referensi foto & ringkasan GPS', ins.photos.every(p => p.indexOf('idb:') === 0) && ins.gps.ok === false && ins.gps.scope === 'site');

    // ——— kapasitas: 40 foto besar tidak memenuhi localStorage
    const stress = await ev(async () => {
      let full = false; window.addEventListener('sis:storage-full', () => { full = true; });
      const refs = [];
      for (let k = 0; k < 40; k++) {
        const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const g = c.getContext('2d');
        const im = g.createImageData(1600, 1200); let x = k * 7919 + 1;
        for (let i = 0; i < im.data.length; i += 4) { x = (x * 1103515245 + 12345) & 0x7fffffff; im.data[i] = x & 255; im.data[i + 1] = (x >> 8) & 255; im.data[i + 2] = (x >> 16) & 255; im.data[i + 3] = 255; }
        g.putImageData(im, 0, 0);
        refs.push(await SIS.photos.put(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.85)), { gps: 'ok', lat: -6.2, lng: 106.6, acc: 5 }));
      }
      SIS.core.db.inspections[2].photos = refs;
      SIS.core.commit();
      await new Promise(r => setTimeout(r, 600));
      return { full, kb: Math.round((localStorage.getItem('sis_asthara_db_v5') || '').length / 1024), mb: SIS.photos.stats().bytes / 1048576 };
    });
    t.check('40 foto besar tersimpan tanpa kuota penuh', !stress.full && stress.kb < 1500, 'localStorage ' + stress.kb + ' KB · foto ' + stress.mb.toFixed(1) + ' MB');

    // ——— reload, pembersihan foto yatim, review
    await ev(async () => { await SIS.photos.put(new Blob([new Uint8Array(100)], { type: 'image/jpeg' }), null); });
    const before = await ev(() => SIS.photos.stats().count);
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.topbar');
    t.check('foto yatim dibersihkan saat boot', await ev(() => SIS.photos.stats().count) < before);
    await H.login(page, 'Sari Wulandari');
    await H.goto(page, '#/review/' + ins.id);
    t.check('inspeksi baru ada di Review queue', await page.locator('.qlist__i.is-sel:has-text("' + open[0] + '")').count() === 1, ins.id);
    await page.waitForTimeout(300);
    await H.shot(page, 'foto-review');
    t.check('foto tetap tampil setelah reload', await ev(() => { const im = Array.from(document.querySelectorAll('.photo-tile img')); return im.length > 0 && im.every(i => i.complete && i.naturalWidth > 0); }));
    t.check('Review menampilkan catatan jarak dari titik proyek', await page.locator('.note:has-text("dari titik proyek")').count() > 0);

    await ev(() => SIS.core.resetDemo());
    await page.waitForTimeout(300);
    t.check('reset data demo menghapus foto', await ev(() => SIS.photos.stats().count) === 0);
    await ctx.close();

    // ——— izin lokasi ditolak
    const d = await newPage(t, env.browser, { permissions: [] });
    await H.fresh(d.page, env);
    await H.login(d.page, 'Bayu Pratama');
    await H.goto(d.page, '#/inspect/' + open[1]);
    const t0 = Date.now();
    await d.page.setInputFiles('.ph-sec input[type=file]', [await H.jpeg(d.page, 4)]);
    await d.page.waitForFunction(() => document.querySelectorAll('.ph-sec .photo-thumb').length >= 1, null, { timeout: 20000 });
    t.check('izin lokasi ditolak: foto tetap tersimpan & ditandai', /Izin lokasi ditolak/.test(await d.page.locator('.ph-sec .photo-thumb__gps').first().getAttribute('title')), (Date.now() - t0) + ' ms');
    await d.ctx.close();
  }
};
