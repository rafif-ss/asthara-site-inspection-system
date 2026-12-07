/* Onboarding: tur otomatis saat pertama masuk, bisa diulang, semua langkah semua peran menemukan targetnya (desktop & ponsel). */
const { newPage, H } = require('../lib');

async function walk(page) {
  const miss = [];
  let steps = 0;
  for (let k = 0; k < 30; k++) {
    await page.waitForTimeout(350);
    await page.waitForSelector('.tour-card.is-in', { timeout: 6000 });
    await page.waitForTimeout(250);
    const info = await page.evaluate(() => ({
      title: document.querySelector('.tour-title').innerText,
      miss: !!document.querySelector('.tour-miss'),
      tryIt: !!document.querySelector('.tour-try')
    }));
    steps++;
    if (info.miss) miss.push(info.title);
    if (info.tryIt) {
      const box = await page.locator('.tour-hole').boundingBox();
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await page.waitForTimeout(600);
      continue;
    }
    const btn = page.locator('.tour-foot .as-btn--primary');
    const label = await btn.innerText();
    await btn.click();
    if (label.includes('Selesai')) break;
  }
  return { steps, miss };
}

module.exports = {
  title: 'Onboarding & tur per peran',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser);
    await H.fresh(page, env, { tour: true });
    await H.login(page, 'Bayu Pratama');
    t.check('tur otomatis muncul saat pertama kali masuk', await page.waitForSelector('.tour-card.is-in', { timeout: 6000 }).then(() => true, () => false));
    const insp = await walk(page);
    t.check('tur Inspector: semua langkah menemukan target', !insp.miss.length, insp.steps + ' langkah' + (insp.miss.length ? ' · MISS ' + insp.miss.join(', ') : ''));
    t.check('status tur tersimpan "selesai"', await page.evaluate(() => JSON.parse(localStorage.getItem('sis_onboarding_v1')).users.u1.status === 'done'));
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('.topbar');
    await page.waitForTimeout(900);
    t.check('tur tidak muncul lagi setelah reload', !(await page.locator('.tour').count()));

    await page.keyboard.press('Shift+Slash');
    await page.waitForTimeout(250);
    t.check('tombol ? membuka Pusat panduan', await page.locator('.modal:has-text("Pusat panduan")').count() > 0);
    await page.click('.help-hero button:has-text("Ulangi tur")');
    await page.waitForSelector('.tour-card.is-in');
    await page.click('.tour-skip');
    await page.waitForTimeout(200);
    t.check('tur bisa diulang dan dilewati', !(await page.locator('.tour').count()));

    for (const p of ['QC Supervisor', 'HSE Officer', 'Permit Verifier', 'QS / Finance', 'Management', 'Kontraktor', 'Admin', 'Super Admin']) {
      await page.click('[data-tour=help]');
      await page.click('.help-card:has(b:text-is("' + p + '"))');
      const r = await walk(page);
      t.check('tur ' + p + ': semua langkah menemukan target', !r.miss.length, r.steps + ' langkah' + (r.miss.length ? ' · MISS ' + r.miss.join(', ') : ''));
    }

    // pintasan Review queue (A = approve) tidak boleh jalan selama tur
    const before = await page.evaluate(() => window.SIS.core.db.inspections.filter(i => i.status === 'Approved').length);
    await page.click('[data-tour=help]');
    await page.click('.help-card:has(b:text-is("QC Supervisor"))');
    for (let k = 0; k < 6; k++) {
      await page.waitForTimeout(350);
      if (await page.locator('.tour-try').count()) { const b = await page.locator('.tour-hole').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); }
      else await page.locator('.tour-foot .as-btn--primary').click();
    }
    await page.waitForTimeout(400);
    await page.keyboard.press('a'); await page.keyboard.press('r');
    await page.waitForTimeout(300);
    t.check('pintasan halaman diblokir selama tur', before === await page.evaluate(() => window.SIS.core.db.inspections.filter(i => i.status === 'Approved').length) && !(await page.locator('.modal:has-text("Tolak")').count()));
    await page.keyboard.press('Escape');

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.click('[data-tour=help]').catch(() => page.keyboard.press('Shift+Slash'));
    await page.waitForTimeout(250);
    await page.click('.help-card:has(b:text-is("Inspector"))').catch(() => page.click('.help-hero button'));
    const mob = await walk(page);
    t.check('tur Inspector di ponsel: semua langkah menemukan target', !mob.miss.length, mob.steps + ' langkah' + (mob.miss.length ? ' · MISS ' + mob.miss.join(', ') : ''));
    await ctx.close();
  }
};
