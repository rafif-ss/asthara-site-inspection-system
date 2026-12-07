/* Semua persona × semua halaman: tidak ada crash dan tidak ada error JS. */
const { newPage, H } = require('../lib');

const ROUTES = ['dashboard', 'units', 'unit/BGV-A07', 'unit/BGV-C05', 'inspect', 'review', 'findings', 'permits', 'spk', 'spk/SPK-2026-014',
  'termin', 'hse', 'reports', 'notifications', 'admin-template', 'admin-sync', 'admin-assign', 'users', 'audit'];
const PERSONAS = ['u1', 'u2', 'u4', 'u5', 'u7', 'u8', 'u9', 'u6', 'u10', 'u11'];

module.exports = {
  title: 'Smoke: persona × halaman',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser);
    await H.fresh(page, env);
    await H.login(page);
    const crashes = [];
    for (const p of PERSONAS) {
      await page.evaluate((id) => { localStorage.setItem('sis_asthara_session_v4', JSON.stringify({ authed: true, userId: id })); }, p);
      for (const r of ROUTES) {
        await page.goto(env.url + '#/' + r, { waitUntil: 'domcontentloaded' });
        await page.reload({ waitUntil: 'load' });
        await page.waitForSelector('.topbar', { timeout: 15000 });
        if (await page.locator('text=Terjadi kesalahan di prototype').count()) crashes.push(p + ' ' + r);
      }
    }
    t.check(PERSONAS.length + ' persona × ' + ROUTES.length + ' halaman tanpa crash', !crashes.length, crashes.slice(0, 5).join(', '));
    await ctx.close();
  }
};
