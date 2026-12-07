# vendor

Library pihak ketiga yang disimpan di repo supaya prototype tidak bergantung pada CDN. Aplikasi tetap terbuka di jaringan yang memblokir CDN, dan cache offline (PWA) lebih andal.

| File | Paket | Versi | Sumber | Lisensi |
| --- | --- | --- | --- | --- |
| `react.production.min.js` | react (UMD) | 18.3.1 | `https://unpkg.com/react@18.3.1/umd/react.production.min.js` | MIT, © Facebook, Inc. and its affiliates |
| `react-dom.production.min.js` | react-dom (UMD) | 18.3.1 | `https://unpkg.com/react-dom@18.3.1/umd/react-dom.production.min.js` | MIT, © Facebook, Inc. and its affiliates |
| `htm.js` | htm | 3.1.1 | `https://unpkg.com/htm@3.1.1/dist/htm.js` | Apache-2.0, © Google LLC |

File tidak diubah dari sumbernya. Untuk memperbarui, unduh versi baru dari URL yang sama (ganti nomor versi), perbarui tabel ini, lalu naikkan `VERSION` di `sw.js`.
