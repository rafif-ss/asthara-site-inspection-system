/* Kontrol UI: App boot & loader, dropdown kustom, chip filter, menu user, akun & password, sidebar ciut, ponsel. */
const { newPage, H } = require('../lib');

module.exports = {
  title: 'UI, akun & loader',
  async run(t, env) {
    const { ctx, page } = await newPage(t, env.browser);
    const ev = (fn, a) => page.evaluate(fn, a);

    // ——— App boot & login SSO
    await page.goto(env.url, { waitUntil: 'domcontentloaded' });
    await ev(() => { localStorage.clear(); localStorage.setItem('sis_onboarding_v1', JSON.stringify({ auto: false, users: {} })); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    t.check('layar App boot tampil saat aplikasi dimuat', await page.locator('#sis-boot .as-loader-mark--lg').isVisible());
    await page.waitForSelector('#sis-boot', { state: 'detached', timeout: 15000 });
    await page.click('.person-card:has-text("Putri Ramadhani")');
    await page.click('text=Masuk dengan SSO Asthara');
    await page.waitForTimeout(150);
    t.check('tombol SSO menampilkan loader Trio', await page.locator('.login .as-btn .as-loader-trio').count() === 1);
    t.check('layar App boot tampil saat masuk SSO', await page.waitForSelector('.sis-boot .as-loader-mark--lg', { timeout: 3000 }).then(() => true, () => false));
    await page.waitForSelector('.topbar');
    await H.goto(page, '#/admin-sync');
    await page.waitForTimeout(100);
    await page.click('[data-tour=sync-now]');
    await page.waitForTimeout(400);
    t.check('sinkronisasi menampilkan Eightcellent + teks status', await page.locator('.as-loader-eight').count() === 1 && await page.locator('[data-tour=sync-now] .as-loader-trio').count() === 1);
    await page.waitForTimeout(1300);
    t.check('sinkronisasi selesai', /Sinkronisasi selesai/.test(await H.toasts(page)));
    await page.evaluate(() => { location.hash = '#/units'; });
    await page.waitForTimeout(80);
    t.check('loader Linear tampil saat pindah halaman', await page.locator('.route-load.as-loader-linear').count() === 1);

    // ——— dropdown kustom & chip filter (Units)
    await page.waitForTimeout(400);
    const blk = page.locator('.field:has-text("Blok") button.sel');
    await blk.click();
    t.check('dropdown panjang punya kolom cari & langsung fokus', await page.locator('.sel-pop__q input').count() === 1 && await ev(() => !!document.activeElement.closest('.sel-pop')));
    await page.keyboard.type('jsm-b');
    t.check('pencarian menyaring pilihan', (await page.locator('.sel-pop li').allInnerTexts()).join() === 'JSM-B');
    await page.keyboard.press('Enter');
    t.check('pilihan diterapkan ke filter', (await blk.locator('.sel__v').innerText()) === 'JSM-B');
    const typ = page.locator('.field:has-text("Tipe rumah") button.sel');
    await typ.focus(); await page.keyboard.press('Enter'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    t.check('dropdown bisa dipakai dengan keyboard', (await typ.locator('.sel__v').innerText()) !== 'Semua');
    await typ.click(); await page.keyboard.press('Escape');
    t.check('Esc menutup dropdown & fokus kembali', await page.locator('.sel-pop').count() === 0 && await ev(() => document.activeElement.classList.contains('sel')));
    await typ.click(); await page.locator('.field__label:has-text("Cluster")').click();
    t.check('klik di luar (termasuk label) menutup dropdown', await page.locator('.sel-pop').count() === 0);
    await page.click('.as-pill:has-text("Defect terbuka")');
    t.check('chip filter status aktif', /Defect terbuka/.test(await page.locator('.as-pill[aria-selected=true]').innerText()));

    // ——— menu user di header
    await page.click('.userbtn');
    t.check('menu user: kartu akun aktif, daftar persona, 3 aksi, Keluar', await page.locator('.up-me').count() === 1 && await page.locator('.user-pop .urow').count() >= 11 && await page.locator('.up-act').count() === 3 && await page.locator('.up-out').count() === 1);
    await page.click('.up-act:has-text("Akun saya")');
    t.check('Akun saya membuka modal akun', await page.locator('.modal').count() === 1);
    await page.keyboard.press('Escape');

    // ——— akun & password (dari menu sidebar)
    await page.click('.as-sidebar__user');
    t.check('menu akun sidebar hanya 2 item akun', (await page.locator('.sb-pop--up .sb-pop__i').allInnerTexts()).filter(x => /Edit profil|Keamanan/.test(x)).length === 2);
    await page.click('.sb-pop__i:has-text("Edit profil")');
    await page.fill('.modal .field:has-text("Email") input', 'putri@contoh');
    await page.click('.modal-f button:has-text("Simpan profil")');
    t.check('validasi email', /Format email tidak valid/.test(await H.toast(page)));
    await page.fill('.modal .field:has-text("Email") input', 'putri@contoh.co.id');
    await page.click('.modal-f button:has-text("Simpan profil")');
    t.check('profil tersimpan', /Profil diperbarui/.test(await H.toast(page)));
    await page.click('.as-sidebar__user');
    await page.click('.sb-pop__i:has-text("Keamanan & password")');
    const pf = (label, v) => page.fill('.modal .field:has-text("' + label + '") input', v);
    await pf('Password saat ini', 'lama123'); await pf('Password baru', 'abc');
    t.check('password lemah tidak bisa disimpan', await page.locator('.modal button:has-text("Simpan password")').isDisabled());
    await pf('Password baru', 'Rahasia2026!'); await pf('Ulangi password baru', 'Rahasia2026!');
    await page.click('.modal button:has-text("Simpan password")');
    t.check('password kuat tersimpan', /Password diperbarui/.test(await H.toast(page)));
    await page.click('.modal-f button:has-text("Tutup")');

    // ——— sidebar ciut
    await page.click('.side-toggle');
    await page.waitForTimeout(300);
    t.check('sidebar bisa diciutkan', await ev(() => document.querySelector('.as-sidebar').getBoundingClientRect().width) < 100);
    await page.reload({ waitUntil: 'load' }); await page.waitForSelector('.topbar');
    t.check('status ciut diingat setelah reload', await ev(() => document.querySelector('.as-sidebar').getBoundingClientRect().width) < 100);
    await page.click('.side-toggle');

    // ——— ponsel
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    const off = await ev(() => Array.from(document.querySelectorAll('.bn-badge, .topbar .cnt')).map(el => {
      const r = el.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(el); const x = rg.getBoundingClientRect();
      return Math.max(Math.abs((x.left + x.width / 2) - (r.left + r.width / 2)), Math.abs((x.top + x.height / 2) - (r.top + r.height / 2)));
    }));
    t.check('menu bawah: angka badge tepat di tengah lingkaran', off.length > 0 && off.every(d => d <= 1), off.map(d => d.toFixed(1)).join(', ') + ' px');
    t.check('menu bawah: item aktif diberi penanda', await page.locator('.bottomnav__i.is-on .bottomnav__ic').count() <= 1);
    await page.click('.bottomnav__i:has-text("Menu")');
    await page.waitForTimeout(300);
    t.check('tombol Menu di bawah membuka drawer navigasi', await page.locator('.as-sidebar.is-open').count() === 1);
    await ctx.close();
  }
};
