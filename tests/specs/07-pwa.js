/* PWA: service worker & cache, manifest, buka ulang tanpa jaringan, deteksi koneksi, update versi, tombol pasang, file://. */
const fs = require('fs');
const path = require('path');
const { ROOT, newPage, H } = require('../lib');

module.exports = {
  title: 'PWA & mode offline',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser, { viewport: { width: 1280, height: 860 } });
    const ev = (fn, a) => page.evaluate(fn, a);

    await page.goto(env.url, { waitUntil: 'load' });
    const ctl = await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 }).then(() => true, () => false);
    t.check('service worker aktif & mengontrol halaman', ctl);
    await page.waitForTimeout(500);
    t.check('pesan "siap dipakai offline" di kunjungan pertama', /siap dipakai offline/.test(await H.toasts(page)));
    const cache = await ev(async () => { const ks = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) ks.push(r.url); return ks; });
    t.check('file aplikasi, vendor React/htm, font & foto demo ter-cache',
      cache.some(u => u.includes('vendor/react-dom')) && cache.some(u => u.includes('vendor/htm')) && cache.some(u => u.includes('sis-photos.js')) && cache.some(u => u.includes('fonts.gstatic')) && cache.filter(u => u.includes('site-photos')).length === 12,
      cache.length + ' file');
    t.check('tidak ada request ke unpkg', !cache.some(u => u.includes('unpkg.com')));

    const cdp = await ctx.newCDPSession(page);
    const mf = await cdp.send('Page.getAppManifest');
    t.check('manifest valid', mf.errors.length === 0 && !!mf.data, JSON.stringify(mf.errors));
    const inst = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId).filter(id => id !== 'in-incognito');
    t.check('memenuhi syarat dipasang (di luar mode incognito)', !inst.length, inst.join(', '));

    await H.fresh(page, env);
    await H.login(page, 'Bayu Pratama');

    // ——— offline sungguhan
    await ctx.setOffline(true);
    await page.waitForTimeout(400);
    t.check('event offline: chip Offline + pesan', await page.locator('.netchip.is-off').count() === 1 && /Perangkat offline/.test(await H.toasts(page)));
    await page.reload({ waitUntil: 'load' });
    t.check('aplikasi terbuka ulang tanpa jaringan', await page.waitForSelector('.topbar', { timeout: 20000 }).then(() => true, () => false));
    t.check('font tetap termuat tanpa jaringan', await ev(async () => { await document.fonts.ready; return document.fonts.check('700 16px "DM Sans"') && document.fonts.check('400 16px Raleway'); }));
    await page.waitForSelector('.netchip.is-off', { timeout: 8000 }).catch(() => null);
    t.check('probe koneksi mendeteksi offline walau navigator.onLine keliru', await page.locator('.netchip.is-off').count() === 1);
    await H.goto(page, '#/inspect');
    t.check('bar inspeksi: "Tidak ada sinyal", saklar simulasi tetap mati', /Tidak ada sinyal/.test(await page.locator('.offbar__t').innerText()) && !(await page.locator('.offbar__sw input').isChecked()));
    await ctx.setOffline(false);
    await page.waitForSelector('.netchip.is-off', { state: 'detached', timeout: 18000 }).catch(() => null);
    await page.waitForTimeout(300);
    t.check('online kembali terdeteksi & diumumkan', await page.locator('.netchip.is-off').count() === 0 && /Koneksi kembali/.test(await H.toasts(page)));
    t.check('status offline asli tidak disimpan', await ev(() => localStorage.getItem('sis_offline_sim')) !== '1');

    // ——— pasang aplikasi (simulasi beforeinstallprompt)
    await page.click('.userbtn');
    t.check('tombol Pasang aplikasi tersembunyi tanpa prompt browser', await page.locator('.up-install').count() === 0);
    await page.click('.pop-scrim');
    await ev(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
    await page.waitForTimeout(150);
    await page.click('.userbtn');
    await page.click('.up-install');
    await page.waitForTimeout(300);
    t.check('Pasang aplikasi memanggil prompt browser', await ev(() => !!window.__prompted) && /dipasang di perangkat/.test(await H.toast(page)));

    // ——— update versi: ubah VERSION sw.js sementara
    const swPath = path.join(ROOT, 'sw.js');
    const orig = fs.readFileSync(swPath, 'utf8');
    try {
      fs.writeFileSync(swPath, orig.replace(/const VERSION = '([^']+)';/, "const VERSION = '$1-uji';"));
      await ev(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update(); });
      const shown = await page.waitForFunction(() => /Versi baru/.test(Array.from(document.querySelectorAll('.toast__msg')).map(x => x.textContent).join(' ')), null, { timeout: 20000 }).then(() => true, () => false);
      t.check('pesan "Versi baru tersedia" muncul', shown);
      if (shown) {
        const nav = page.waitForEvent('load', { timeout: 20000 });
        await page.click('.toast__act:has-text("Muat ulang")');
        await nav;
        await page.waitForSelector('.topbar');
        t.check('Muat ulang memasang versi baru & membersihkan cache lama', (await ev(async () => (await caches.keys()).join(','))).indexOf('-uji') > 0 && !(await ev(async () => (await caches.keys()).some(k => !/-uji/.test(k)))));
      }
    } finally {
      fs.writeFileSync(swPath, orig);
    }
    await ctx.close();

    // ——— file:// tetap jalan tanpa service worker
    const f = await newPage(t, env.browser);
    await f.page.goto('file:///' + ROOT.replace(/\\/g, '/') + '/asthara-sis-prototype-synetica.html');
    await f.page.waitForTimeout(2500);
    t.check('dibuka via file:// tetap jalan (tanpa PWA)', await f.page.locator('.login, .topbar').count() === 1);
    await f.ctx.close();
  }
};
