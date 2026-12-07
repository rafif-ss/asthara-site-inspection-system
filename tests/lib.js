/* Asthara SIS · helper uji end-to-end (Playwright, tanpa test runner tambahan).
   - serve(): server statis bawaan Node di port acak, root = folder repo
   - launch(): Chrome/Edge yang terpasang (channel), atau CHROME_PATH, atau Chromium bawaan Playwright
   - T: pencatat hasil per spec (check / fail), ditambah error JS halaman */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(__dirname, 'output');
const HTML = 'asthara-sis-prototype-synetica.html';
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.md': 'text/plain; charset=utf-8'
};

function serve() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/' + HTML;
      const f = path.join(ROOT, p);
      if (!f.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
      fs.readFile(f, (e, buf) => {
        if (e) { res.writeHead(404); res.end('not found'); return; }
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
        res.end(buf);
      });
    });
    server.listen(0, '127.0.0.1', () => {
      const base = 'http://127.0.0.1:' + server.address().port + '/';
      resolve({ base, url: base + HTML, close: () => new Promise(r => server.close(r)) });
    });
  });
}

async function launch() {
  const headless = !process.env.HEADED;
  if (process.env.CHROME_PATH) return chromium.launch({ headless, executablePath: process.env.CHROME_PATH });
  const tries = process.env.BROWSER_CHANNEL ? [process.env.BROWSER_CHANNEL] : ['chrome', 'msedge', null];
  let last;
  for (const channel of tries) {
    try { return await chromium.launch(channel ? { headless, channel } : { headless }); } catch (e) { last = e; }
  }
  throw new Error('Browser tidak ditemukan. Pasang Google Chrome, set CHROME_PATH, atau jalankan "npx playwright-core install chromium".\n' + (last && last.message));
}

class T {
  constructor(name) { this.name = name; this.results = []; this.pageErrors = []; }
  check(label, ok, detail) {
    this.results.push({ label, ok: !!ok, detail: detail == null ? '' : String(detail) });
    const mark = ok ? '  ✓ ' : '  ✗ ';
    console.log(mark + label + (detail != null && detail !== '' ? '  · ' + String(detail).slice(0, 160) : ''));
    return !!ok;
  }
  fail(label, detail) { return this.check(label, false, detail); }
  get failed() { return this.results.filter(r => !r.ok).length; }
}

/* halaman baru dengan pencatat error JS (error jaringan saat offline sengaja diabaikan) */
async function newPage(t, browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, opts || {}));
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => t.pageErrors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|net::ERR_/.test(m.text())) t.pageErrors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  return { ctx, page };
}

const H = {
  ev: (page, fn, a) => page.evaluate(fn, a),
  /* buka aplikasi dengan data bersih (localStorage + foto IndexedDB); tur otomatis dimatikan kecuali tour: true */
  async fresh(page, env, o) {
    o = o || {};
    await page.goto(env.url, { waitUntil: 'load' });
    await page.evaluate(async (tour) => {
      localStorage.clear();
      if (!tour) localStorage.setItem('sis_onboarding_v1', JSON.stringify({ auto: false, users: {} }));
      if (window.SIS && SIS.photos) await SIS.photos.clear();
    }, !!o.tour);
    if (o.seed) await page.evaluate(o.seed);
    await page.reload({ waitUntil: 'load' });
    await page.waitForSelector('#sis-boot', { state: 'detached', timeout: 15000 });
  },
  async login(page, name) {
    if (await page.locator('.userbtn').count()) { await page.click('.userbtn'); await page.click('.up-out'); }
    if (name) await page.click('.person-card:has-text("' + name + '")');
    await page.click('text=Masuk dengan SSO Asthara');
    await page.waitForSelector('.topbar', { timeout: 15000 });
  },
  async clearToasts(page) { for (const b of await page.locator('.toast__x').all()) { try { await b.click({ timeout: 500 }); } catch (e) { /* sudah hilang */ } } },
  /* ganti persona lewat menu user di header (tanpa login ulang) */
  async asUser(page, name) {
    await H.clearToasts(page);
    await page.click('.userbtn');
    await page.click('.urow:has-text("' + name + '")');
    await page.waitForTimeout(250);
    await H.clearToasts(page);
  },
  async goto(page, hash) { await page.evaluate((h) => { location.hash = h; }, hash); await page.waitForTimeout(350); },
  async toast(page) { await page.waitForTimeout(300); const t = await page.locator('.toast__msg').allInnerTexts(); return t.slice(-1)[0] || ''; },
  async toasts(page) { return (await page.locator('.toast__msg').allInnerTexts()).join(' | '); },
  async shot(page, name, o) { fs.mkdirSync(OUT, { recursive: true }); await page.screenshot(Object.assign({ path: path.join(OUT, name + '.png') }, o || {})); },
  /* JPEG acak 1600×1200 (±300 KB) dibuat di browser, untuk uji kamera */
  async jpeg(page, seed) {
    const b64 = await page.evaluate(async (sd) => {
      const c = document.createElement('canvas'); c.width = 1600; c.height = 1200; const g = c.getContext('2d');
      const im = g.createImageData(1600, 1200); let x = sd * 9973 + 1;
      for (let i = 0; i < im.data.length; i += 4) { x = (x * 1103515245 + 12345) & 0x7fffffff; im.data[i] = x & 255; im.data[i + 1] = (x >> 8) & 255; im.data[i + 2] = (x >> 16) & 255; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0);
      return c.toDataURL('image/jpeg', 0.6).split(',')[1];
    }, seed);
    return { name: 'foto-' + seed + '.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') };
  }
};

module.exports = { ROOT, OUT, serve, launch, T, newPage, H };
