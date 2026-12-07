/* Asthara SIS · service worker (PWA offline)
   - Precache: semua file aplikasi, React/htm dari CDN, font, ikon, dan foto demo, supaya aplikasi
     tetap bisa dibuka dan dipakai tanpa sinyal setelah kunjungan pertama.
   - File aplikasi (HTML/JS/CSS) memakai network-first: saat online selalu versi terbaru, saat offline dari cache.
   - Gambar, font, dan library CDN memakai cache-first.
   Naikkan VERSION setiap kali daftar SHELL berubah agar cache lama dibersihkan. */
const VERSION = 'sis-v1';
const CACHE = VERSION + '-shell';
const RUNTIME = VERSION + '-runtime';
const HTML = './asthara-sis-prototype-synetica.html';
const DS = './asthara-design-system-and-components/asthara-design-system-and-components/';
const FONTS_CSS = 'https://fonts.googleapis.com/css2?family=Raleway:wght@300;400;500;600;700;800&family=DM+Sans:wght@400;500;600;700;800&family=JetBrains+Mono:wght@400;500;600;700&family=Allura&display=swap';

const SHELL = [
  HTML, './manifest.webmanifest',
  './stage-catalog.js', './sis-seed.js', './sis-core.js', './sis-ui.js', './sis-pages-ops.js', './sis-pages-field.js',
  './sis-pages-docs.js', './sis-pages-admin.js', './sis-tour.js', './app-sis.js', './sis.css',
  DS + 'foundation/asthara.css', DS + 'components/sidebar/sidebar.css', DS + 'components/kpi-card/kpi-card.css',
  DS + 'components/button/button.css', DS + 'components/tabs/tabs.css', DS + 'components/stepper/stepper.css',
  DS + 'components/loader/loader.css', DS + 'components/app-boot/app-boot.css',
  DS + 'components/loader/asthara-mark.png', DS + 'favicon/favicon-32x32.png',
  './assets/logo-mark-color.png', './assets/pwa/icon-192.png', './assets/pwa/icon-512.png', './assets/pwa/apple-touch-icon.png'
].concat(Array.from({ length: 12 }, (_, i) => './assets/site-photos/site-' + String(i + 1).padStart(2, '0') + '.jpg'));

const CDN = [
  'https://unpkg.com/react@18.3.1/umd/react.production.min.js',
  'https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js',
  'https://unpkg.com/htm@3.1.1/dist/htm.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // file aplikasi wajib: gagal satu = instalasi diulang di kunjungan berikutnya
    await cache.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })));
    await cache.addAll(CDN.map(u => new Request(u, { mode: 'cors' })));
    // font Google: CSS + file woff2 di dalamnya (opsional, tidak menggagalkan instalasi)
    try {
      const res = await fetch(FONTS_CSS, { mode: 'cors' });
      if (res.ok) {
        const css = await res.clone().text();
        await cache.put(FONTS_CSS, res);
        const urls = Array.from(new Set((css.match(/https:\/\/fonts\.gstatic\.com\/[^)'"]+/g) || [])));
        await Promise.all(urls.map(u => fetch(u, { mode: 'cors' }).then(r => r.ok && cache.put(u, r)).catch(() => null)));
      }
    } catch (e) { /* font tetap dimuat saat online */ }
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.indexOf(VERSION) !== 0).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

// halaman meminta update dipasang setelah pengguna klik "Muat ulang"
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function timeout(ms) { return new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms)); }
async function putSafe(cacheName, req, res) {
  if (!res || !(res.ok || res.type === 'opaque')) return;
  try { const c = await caches.open(cacheName); await c.put(req, res); } catch (e) { /* kuota penuh: abaikan */ }
}
async function networkFirst(req, fallbackUrl) {
  try {
    const res = await Promise.race([fetch(req), timeout(4000)]);
    putSafe(CACHE, req, res.clone());
    return res;
  } catch (e) {
    const hit = await caches.match(req, { ignoreSearch: true }) || (fallbackUrl && await caches.match(fallbackUrl));
    if (hit) return hit;
    throw e;
  }
}
async function cacheFirst(req) {
  // ignoreVary: CSS Google Fonts mengirim Vary (Sec-Fetch-Dest, User-Agent) yang berbeda dari request saat precache
  const hit = await caches.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  putSafe(RUNTIME, req, res.clone());
  return res;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  // probe koneksi dari aplikasi: selalu ke jaringan, jangan dijawab dari cache
  if (url.searchParams.has('ping')) return;

  // navigasi (termasuk "/" yang di Vercel di-rewrite ke file HTML)
  if (req.mode === 'navigate') { event.respondWith(networkFirst(req, HTML)); return; }

  if (url.origin === self.location.origin) {
    if (/\.(?:js|css|html|webmanifest)$/.test(url.pathname)) event.respondWith(networkFirst(req));
    else event.respondWith(cacheFirst(req));
    return;
  }
  if (url.hostname === 'unpkg.com' || url.hostname === 'fonts.gstatic.com' || url.hostname === 'fonts.googleapis.com') {
    event.respondWith(cacheFirst(req));
  }
});
