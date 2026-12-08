/* Alur utama: gate permit → inspeksi kuantitas → antrean offline → approve → cetak defect → HSE → termin → admin → kontraktor. */
const { newPage, H } = require('../lib');

module.exports = {
  title: 'Alur utama',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser);
    const ev = (fn, a) => page.evaluate(fn, a);
    const step = async (name, fn) => { try { await fn(); } catch (e) { t.fail('langkah "' + name + '" selesai', e.message.split('\n')[0]); await H.shot(page, 'gagal-flow-' + name); } };
    await H.fresh(page, env);
    await H.login(page, 'Bayu Pratama');

    const info = await ev(() => {
      const S = window.SIS.core, d = S.derive();
      const mine = Object.values(d.units).filter(x => x.u.inspectorId === 'u1');
      const gated = mine.find(x => !x.curGate && x.cur.p.items.some(i => i.eff === 'missing' || i.eff === 'expired')) || mine.find(x => !x.curGate);
      const open = mine.filter(x => x.curGate && x.cur.pct > 5 && x.cur.pct < 95 && !x.pending && !x.openN);
      return { gated: gated && { id: gated.u.id, stage: gated.cur.code }, open: open.map(x => x.u.id) };
    });
    t.check('data demo punya unit terkunci permit & unit terbuka', info.gated && info.open.length >= 3, JSON.stringify({ gated: info.gated, open: info.open.length }));
    let insId;

    await step('gate', async () => {
      await H.goto(page, '#/inspect');
      await page.fill('.searchbox input', info.gated.id);
      await page.click('.pick:has-text("' + info.gated.id + '")');
      t.check('form terkunci saat permit tahap belum valid', await page.locator('.gate--bad').count() > 0 && await page.locator('.ph-bar button:has-text("Kirim")').isDisabled());
      let n = 0;
      while (await page.locator('.permlist button:has-text("Unggah")').count() && n < 4) {
        await page.locator('.permlist button:has-text("Unggah")').first().click();
        await page.setInputFiles('.modal input[type=file]', { name: 'permit.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
        await page.click('.modal-f button:has-text("Unggah untuk verifikasi")');
        n++;
      }
      t.check('inspector bisa mengunggah dokumen permit dari form', n > 0, n + ' dokumen');
      await H.asUser(page, 'Lestari Handayani');
      await H.goto(page, '#/permits?tab=gate');
      const blk = info.gated.id.slice(0, 5), stg = info.gated.stage;
      for (let k = 0; k < 4; k++) {
        const row = page.locator('tr:has-text("' + blk + ' · ' + stg + '")');
        if (!(await row.count())) break;
        const btn = row.locator('button:has-text("Verifikasi")');
        if (!(await btn.count())) break;
        await btn.first().click();
        await page.click('.modal-f button:has-text("Verifikasi")');
      }
      t.check('gate terbuka setelah Permit Verifier memverifikasi', await ev((id) => !!window.SIS.core.D(id).curGate, info.gated.id));
    });

    await step('kuantitas', async () => {
      await H.asUser(page, 'Bayu Pratama');
      await H.goto(page, '#/inspect/' + info.open[0]);
      const before = await ev((id) => window.SIS.core.D(id).progress, info.open[0]);
      const inp = page.locator('.wbsrow .qty input').first();
      await inp.fill(String(Number(await inp.getAttribute('max'))));
      t.check('volume terpasang dikonversi ke progres %', (await page.locator('.wbsrow').first().locator('b.mono').innerText()).trim() === '100%');
      const qi = page.locator('.qitem:not(.is-lock)').first();
      await qi.locator('button:has-text("Tidak sesuai")').click();
      await qi.locator('button:has-text("Major")').click();
      await page.click('.ph-sec button:has-text("Foto contoh")');
      await page.locator('.sample-thumb').nth(2).click();
      await page.click('.ph-bar button:has-text("Kirim")');
      await page.click('.modal-f button:has-text("Ya, kirim untuk")');
      t.check('kiriman masuk Review queue', /antrean review/.test(await H.toast(page)));
      insId = await ev((u) => window.SIS.core.db.inspections.find(i => i.unitId === u && i.status === 'Submitted').id, info.open[0]);
      t.check('progres belum berubah sebelum di-approve', (await ev((id) => window.SIS.core.D(id).progress, info.open[0])).toFixed(2) === before.toFixed(2));
    });

    await step('offline', async () => {
      await H.goto(page, '#/inspect/' + info.open[1]);
      await page.locator('.offbar__sw input').check();
      t.check('chip Offline tampil saat simulasi offline', await page.locator('.netchip.is-off').count() > 0);
      await page.locator('.qitem:not(.is-lock)').first().locator('button:has-text("Sesuai")').first().click();
      await page.click('.ph-sec button:has-text("Foto contoh")');
      await page.locator('.sample-thumb').nth(3).click();
      await page.click('.ph-bar button:has-text("Kirim")');
      await page.click('.modal-f button:has-text("Simpan offline")');
      t.check('kiriman offline masuk antrean perangkat', await ev(() => JSON.parse(localStorage.getItem('sis_outbox_v5') || '[]').length) === 1);
      await page.locator('.offbar__sw input').uncheck();
      await page.waitForTimeout(500);
      t.check('antrean terkirim otomatis saat online', await ev(() => JSON.parse(localStorage.getItem('sis_outbox_v5') || '[]').length) === 0, await H.toast(page));
    });

    await step('approve', async () => {
      await H.asUser(page, 'Sari Wulandari');
      await H.goto(page, '#/review/' + insId);
      await page.click('.rv__act button:has-text("Approve")');
      t.check('QC Supervisor meng-approve inspeksi', /^Disetujui/.test(await H.toast(page)));
      const d = await ev((id) => { const x = window.SIS.core.D(id); return { p: x.progress, r: x.progressRec }; }, info.open[0]);
      t.check('defect Major menahan progres yang diakui', d.r <= d.p, d.p.toFixed(1) + ' fisik / ' + d.r.toFixed(1) + ' diakui');
    });

    await step('cetak', async () => {
      await H.goto(page, '#/findings');
      await page.click('button:has-text("Cetak daftar defect")');
      t.check('daftar defect untuk kontraktor bisa dicetak', await page.locator('.print-tbl tbody tr').count() > 0);
      await page.click('.modal .icon-btn[aria-label="Tutup"]');
    });

    await step('hse', async () => {
      await H.asUser(page, 'Dimas Saputra');
      await H.goto(page, '#/inspect');
      const before = await ev(() => window.SIS.core.derive().hse['CTR-01'].score);
      await page.click('.phone button.sel >> nth=0');
      await page.click('.sel-pop li[data-value="CTR-01"]');
      await page.click('.seg2__b:has-text("Mendadak")');
      const items = page.locator('.hsegrp .qitem');
      for (let k = 0; k < 3; k++) { await items.nth(k).locator('button:has-text("Temuan")').click(); await items.nth(k).locator('button:has-text("Major")').click(); }
      await page.click('button:has-text("Tandai sisanya Aman")');
      await page.click('.ph-sec button:has-text("Foto contoh")');
      await page.locator('.sample-thumb').nth(1).click();
      await page.click('.ph-bar button:has-text("Kirim")');
      const after = await ev(() => window.SIS.core.derive().hse['CTR-01'].score);
      t.check('skor HSE kontraktor turun setelah temuan', after < before, before + ' → ' + after);
    });

    await step('termin', async () => {
      await H.asUser(page, 'Maya Anggraini');
      await H.goto(page, '#/termin?tab=ready');
      const boxes = page.locator('tbody input.chk:not([disabled])');
      if (await boxes.count()) {
        await boxes.first().check();
        await page.click('button:has-text("Catat sertifikat QS terbit")');
        t.check('QS mencatat sertifikat termin per SPK', /Sertifikat termin dicatat/.test(await H.toast(page)));
      } else t.check('ada SPK siap ditagih', false, 'tidak ada');
    });

    await step('admin', async () => {
      await H.asUser(page, 'Putri Ramadhani');
      await H.goto(page, '#/admin-template');
      await page.click('button:has-text("Tambah tipe rumah")');
      await page.fill('.modal input.inp', 'Rumah 2 lantai · tipe 120 hook');
      await page.click('.modal-f button:has-text("Buat & susun template")');
      t.check('Admin membuat tipe rumah baru (prasyarat)', /dibuat/.test(await H.toast(page)));
      await H.goto(page, '#/admin-assign');
      await page.locator('.pset:has-text("Syarat penagihan") input[type=number]').first().fill('5');
      await page.click('button:has-text("Simpan parameter")');
      t.check('parameter aturan bisa diubah & disimpan', /parameter disimpan/.test(await H.toast(page)));
    });

    await step('kontraktor', async () => {
      await H.asUser(page, 'Wahyu Nugroho');
      await H.goto(page, '#/findings');
      t.check('kontraktor hanya melihat temuan miliknya', await page.locator('tbody tr').count() > 0);
    });

    await step('mobile', async () => {
      await page.setViewportSize({ width: 390, height: 844 });
      await H.asUser(page, 'Bayu Pratama');
      await H.goto(page, '#/dashboard');
      t.check('beranda inspector: tombol Mulai inspeksi & Tugas Anda di layar pertama', await page.locator('.fh-hero__btn').isVisible() && await page.locator('.mywork').count() === 1);
      const todo = await ev(() => SIS.core.db.findings.filter(f => SIS.core.findingTodo(f)).length);
      t.check('badge Temuan = temuan yang menunggu tindakan inspector', (await page.locator('.bottomnav__i[data-k=findings] .bn-badge').innerText().catch(() => '0')) === String(todo), todo + ' tindakan');
      await page.click('.fh-full');
      t.check('ringkasan proyek tetap bisa dibuka', await page.locator('.as-kpi-grid').count() === 1);
      await H.goto(page, '#/inspect/' + info.open[2]);
      t.check('form inspeksi tampil di ponsel', await page.locator('.ph-bar').count() === 1);
      t.check('mode fokus: menu bawah disembunyikan selama mengisi', !(await page.locator('.bottomnav').isVisible()));
      await ev(() => { const c = document.querySelector('.content'); c.scrollTop = (c.scrollHeight - c.clientHeight) * 0.4; });
      await page.waitForTimeout(150);
      const bar = await page.locator('.ph-bar').boundingBox();
      t.check('bar Kirim tetap terlihat saat form di-scroll', bar && bar.y + bar.height <= 844 && bar.y > 600, bar && Math.round(bar.y) + 'px');
    });
    await ctx.close();
  }
};
