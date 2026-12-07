/* Role & akses: Super Admin, edit akses per pengguna, paket permission per role, batasan Admin, pemisahan tugas. */
const { newPage, H } = require('../lib');

module.exports = {
  title: 'Role, akses & permission',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser);
    const ev = (fn, a) => page.evaluate(fn, a);
    const row = (name) => page.locator('table.sis:not(.permtbl) tbody tr', { hasText: name }).first();
    const editBtn = (name) => row(name).locator('button[aria-label^="Edit akses"]');

    // data lama tanpa Super Admin → migrasi menambahkannya
    await H.fresh(page, env, { seed: () => { const db = window.SIS_buildSeed(); db.users = db.users.filter(u => u.persona !== 'superadmin'); localStorage.setItem('sis_asthara_db_v5', JSON.stringify(db)); } });
    t.check('migrasi menambahkan Super Admin ke data lama', await page.locator('.person-card:has-text("Raka Aditya")').count() === 1);

    await H.login(page, 'Raka Aditya');
    const perms = await ev(() => { const S = window.SIS.core; return { all: Object.keys(S.PERM_LABEL).every(p => S.can(p)), scope: S.inScope('JSM-D') && S.inScope('BGV-A') }; });
    t.check('Super Admin memegang semua permission & semua blok', perms.all && perms.scope);
    const ins = await ev(() => window.SIS.core.db.inspections.find(i => i.status === 'Submitted').id);
    await H.goto(page, '#/review/' + ins);
    await page.click('.rv__act button:has-text("Approve")');
    t.check('Super Admin bisa approve inspeksi orang lain', /^Disetujui/.test(await H.toast(page)));
    const own = await ev(() => {
      const S = window.SIS.core, d = S.derive();
      const bad = (i) => (i.eff === 'missing' || i.eff === 'expired' || i.eff === 'rejected') && !(i.doc && i.doc.pendingReplacement);
      const x = Object.values(d.units).find(y => !y.curGate && y.cur.p.items.some(bad)); const it = x.cur.p.items.find(bad);
      S.act.uploadPermit({ blockId: x.u.blockId, stage: x.cur.code, key: it.key, fileName: 'a.pdf', no: 'OWN-1', file: 'data:application/pdf;base64,JVBERg==' });
      const doc = S.db.permits.find(p => p.no === 'OWN-1');
      return doc ? S.act.verifyPermit(doc.id, '2027-01-01') : { ok: true, msg: 'no doc' };
    });
    t.check('pemisahan tugas: tidak bisa memverifikasi unggahan sendiri', !own.ok, own.msg);

    // edit akses Bayu: role, cakupan, permission kustom
    await H.goto(page, '#/users');
    await editBtn('Bayu Pratama').click();
    await page.locator('.modal .field:has-text("Role") button.sel').click();
    await page.click('.sel-pop li:has-text("QC Supervisor")');
    t.check('jabatan ikut berganti saat role diganti', (await page.locator('.modal .field:has-text("Jabatan") input').inputValue()).indexOf('QC Supervisor') === 0);
    await page.locator('.acc-cl', { hasText: 'Jasmine' }).locator('button.linkish').click();
    await page.locator('.blkchip:has-text("BGV-C")').click();
    await page.locator('.acc-mode:has-text("Kustom")').click();
    await page.locator('.acc-perm:has-text("sis.permit.verify") input').check();
    await page.click('.modal-f button:has-text("Simpan perubahan")');
    const bayu = await ev(() => { const u = SIS.core.db.users.find(x => x.id === 'u1'); return { p: u.persona, b: u.blocks.join(','), perms: (u.perms || []).length, verify: SIS.core.can('sis.permit.verify', u) }; });
    t.check('role, cakupan blok & permission kustom tersimpan', bayu.p === 'supervisor' && bayu.b === 'BGV-D,JSM-A,JSM-B,JSM-C,JSM-D' && bayu.perms > 0 && bayu.verify, JSON.stringify(bayu));
    t.check('chip "kustom" tampil di daftar pengguna', await row('Bayu Pratama').locator('.permchip--custom').count() === 1);

    await editBtn('Raka Aditya').click();
    t.check('role akun sendiri tidak bisa diubah', await page.locator('.modal .field:has-text("Role") button.sel').isDisabled());
    await page.click('.modal-f button:has-text("Batal")');
    t.check('core menolak menurunkan role sendiri', !(await ev(() => SIS.core.act.updateUserAccess('u11', { persona: 'admin' }).ok)));

    // paket permission per role
    await page.click('[data-tour=perm-edit]');
    await page.locator('table.permtbl tbody tr', { hasText: 'sis.export' }).locator('td').nth(1).locator('button.acell').click();
    t.check('Super Admin menambah permission ke paket Inspector', await ev(() => SIS.core.packOf('inspector').indexOf('sis.export') >= 0) && await page.locator('.pk-dot').count() === 1);
    await page.click('button:has-text("Reset default")');
    t.check('paket permission bisa direset ke default', await ev(() => SIS.core.packOf('inspector').indexOf('sis.export') < 0));
    await page.click('[data-tour=perm-edit]');
    t.check('perubahan akses tercatat di audit log', await ev(() => SIS.core.db.audit.filter(a => a.action === 'user_access' || a.action === 'pack_change').length) >= 3);

    // Admin biasa
    await H.login(page, 'Putri Ramadhani');
    await H.goto(page, '#/users');
    t.check('Admin tidak bisa mengubah akun Super Admin', await editBtn('Raka Aditya').isDisabled());
    t.check('Admin tidak punya tombol Edit paket', await page.locator('[data-tour=perm-edit]').count() === 0);
    await editBtn('Dimas Saputra').click();
    await page.locator('.modal .field:has-text("Role") button.sel').click();
    const opts = await page.locator('.sel-pop li').allInnerTexts();
    t.check('Admin tidak bisa memberi role Admin/Super Admin', !opts.some(o => /Admin/.test(o)), opts.join(' / '));
    await page.keyboard.press('Escape');
    t.check('permission kustom hanya untuk Super Admin', await page.locator('.acc-mode:has-text("Kustom")').isDisabled());
    await page.locator('.seg2__b:has-text("Blok tertentu")').click();
    await page.locator('.blkchip:has-text("BGV-A")').click();
    await page.click('.modal-f button:has-text("Simpan perubahan")');
    t.check('Admin mengubah cakupan pengguna operasional', /cakupan BGV-A/.test(await H.toast(page)));
    t.check('core menolak Admin memberi role Super Admin', !(await ev(() => SIS.core.act.updateUserAccess('u4', { persona: 'superadmin' }).ok)));
    t.check('core menolak Admin menambah user Admin', !(await ev(() => SIS.core.act.inviteUser({ name: 'X Y', persona: 'admin' }).ok)));
    await ctx.close();
  }
};
