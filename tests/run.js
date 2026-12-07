/* Menjalankan uji end-to-end prototype.
   node run.js            semua spec
   node run.js flow pwa   hanya spec yang namanya mengandung "flow" atau "pwa" */
const fs = require('fs');
const path = require('path');
const { serve, launch, T } = require('./lib');

(async () => {
  const filters = process.argv.slice(2).map(s => s.toLowerCase());
  const dir = path.join(__dirname, 'specs');
  const specs = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()
    .filter(f => !filters.length || filters.some(x => f.toLowerCase().includes(x)));
  if (!specs.length) { console.error('Tidak ada spec yang cocok: ' + filters.join(', ')); process.exit(2); }

  const server = await serve();
  const browser = await launch();
  console.log('Asthara SIS · uji end-to-end · ' + server.base + ' · ' + browser.version() + '\n');
  const summary = [];
  const t0 = Date.now();
  for (const f of specs) {
    const spec = require(path.join(dir, f));
    const t = new T(spec.title || f);
    console.log('▶ ' + t.name);
    const s0 = Date.now();
    try {
      await spec.run(t, { url: server.url, base: server.base, browser });
    } catch (e) {
      t.fail('spec berhenti karena error', (e && e.message || String(e)).split('\n')[0]);
    }
    if (t.pageErrors.length) t.fail('tidak ada error JS di halaman', t.pageErrors.slice(0, 3).join(' | '));
    else t.check('tidak ada error JS di halaman', true);
    summary.push({ name: t.name, total: t.results.length, failed: t.failed, ms: Date.now() - s0 });
    console.log('');
  }
  await browser.close();
  await server.close();

  const bad = summary.filter(s => s.failed);
  console.log('Ringkasan (' + Math.round((Date.now() - t0) / 1000) + ' dtk)');
  summary.forEach(s => console.log((s.failed ? '  ✗ ' : '  ✓ ') + s.name.padEnd(34) + (s.total - s.failed) + '/' + s.total + '  ' + Math.round(s.ms / 1000) + ' dtk'));
  console.log(bad.length ? '\n' + bad.length + ' spec gagal. Screenshot di tests/output/.' : '\nSemua lolos.');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
