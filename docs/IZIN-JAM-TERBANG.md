# IZIN JAM TERBANG — Panduan Proyek

## Identitas dan asal

**IZIN JAM TERBANG — WebGIS dan Analisis Penerbangan** adalah kustomisasi AirTrail untuk tugas KIVD B oleh **Fakhri Hakeem**, Universitas Indonesia. Source awal proyek ini adalah [AirTrail](https://github.com/johanohly/AirTrail) oleh Johan Ohly dan para kontributor, pada baseline versi 3.15.1 (`f3a671b`). Kode inti, pola API, data referensi, atribusi, dan ketentuan GPL-3.0 dipertahankan.

Repository kustomisasi: [github.com/fakhri-hakeem/izin-jam-terbang](https://github.com/fakhri-hakeem/izin-jam-terbang).

## Atlas statis untuk GitHub Pages

Folder `pages-demo/` adalah aplikasi statis terpisah. Vite mengeluarkan HTML, JavaScript, lisensi, dan worker MapLibre ke `dist-pages/` dengan awalan jalur `/izin-jam-terbang/`. Dataset rilis memuat tanggal lokal, nomor penerbangan, kode maskapai, dan pasangan bandara dari itinerary sintetis. Data pengguna, pengaturan instance, dan isi database pribadi tidak digunakan. Jika itinerary berubah, jalankan `bun pages-demo/export-flights.ts` dari akar repositori.

Atlas menghitung jarak lingkaran besar, arus searah, jumlah penerbangan per bulan, tetangga dan komponen jaringan bandara. Radius haversine hanya mengevaluasi ujung rute. Ketebalan garis menggunakan skala akar kuadrat dan transparansi meningkat ketika bandara memiliki banyak tetangga. Semua nilai mengikuti penyaring aktif. Mode arus pada proyeksi Mercator di aplikasi utama juga menggunakan lengkungan deck.gl. Mode rute aplikasi utama tetap mendukung proyeksi globe dan penayangan lintasan yang diimpor. Atlas statis hanya memuat estimasi lingkaran besar, dengan label yang membedakannya dari lintasan ADS-B terekam.

Workflow `ijt-pages.yml` memeriksa dataset, tipe, tes analisis, dan build. Sesudah publikasi, job terpisah menguji URL Pages pada Chromium dengan lebar 320, 375, 768, 1024, dan 1440 piksel. Paket peta dimuat terpisah dari tabel dan grafik. Peta dasar berasal dari OpenFreeMap sehingga detail geografis bergantung pada koneksi ke penyedia tile.

Tampilan awal menggunakan daftar rute domestik dan internasional dari CGK yang terdaftar di portal DJPU. Generator menghapus duplikat berdasarkan tujuan dan maskapai, mempertahankan nilai frekuensi sebagaimana tercantum, lalu mencocokkan posisi tujuan dengan OurAirports. Baris tanpa kecocokan meyakinkan tetap dapat dibaca di tabel. Setiap tujuan yang cocok muncul sebagai satu lengkungan estimasi.

Workflow menjalankan refresh per jam. Cuplikan ADS-B.lol mencakup posisi dengan pembaruan maksimum 60 detik sebelum pengambilan, dalam radius 60 mil laut dari CGK. Posisi dideduplikasi berdasarkan identitas pengamatan. Kepadatan menggunakan jumlah posisi dibandingkan luas cakupan permintaan; cakupan penerima dapat berubah. Atlas menyembunyikan titik setelah usia cuplikan mencapai 90 menit. GitHub Pages memakai cuplikan karena API ADS-B.lol tidak mengirim header CORS untuk origin Pages. Data ADS-B.lol tersedia dengan lisensi ODbL 1.0. Data realisasi DJPU menampilkan keberangkatan yang dilaporkan pada masa Posko Nataru. Hari berjalan dapat berisi data parsial, dan absennya bandara dari peringkat sumber tidak dihitung sebagai nol.

OpenSky Network memerlukan perjanjian tertulis untuk penggunaan REST API operasional. Setelah lisensi mencakup publikasi melalui Pages, admin dapat mengaktifkan variabel Actions `OPENSKY_PUBLICATION_AUTHORIZED=true` dan menyimpan `OPENSKY_CLIENT_ID` serta `OPENSKY_CLIENT_SECRET` sebagai secrets. Variabel opsional `OPENSKY_HISTORY_DAYS` mengatur 7–30 hari (bawaan 7). Pipeline menyimpan hanya catatan terkait WIII, menghapus duplikat, dan memakai ulang hasil periode yang sama. Bandara OpenSky merupakan estimasi dari pengamatan; cakupan yang tidak dapat dicocokkan dibiarkan kosong.

## Arsitektur

| Bagian | Implementasi |
| --- | --- |
| Aplikasi web | Svelte 5, SvelteKit 3, TypeScript, Vite, Tailwind CSS, PWA. |
| Data dan aksi | tRPC untuk UI, REST API v1 dengan kontrak OpenAPI, validasi Zod. |
| Database | PostgreSQL 16; Kysely dan `pg` untuk query, Prisma Migrate untuk skema. Migrasi upstream tetap digunakan. |
| WebGIS | MapLibre GL JS, deck.gl untuk layer penerbangan, great-circle yang sudah digunakan AirTrail, PMTiles untuk overlay bandara. |
| Runtime | Adapter Node.js dalam image Docker multi-stage. PostgreSQL dan unggahan memakai volume persisten. |

Permintaan peta dirender di browser; data jurnal dan analitik tetap melalui layanan aplikasi dan PostgreSQL. Tidak ada penggantian koordinat atau rumus spasial pada kustomisasi UI ini.

## Redesign dan perilaku antarmuka

- Kanvas peta menjadi pusat workspace, dengan ringkasan penerbangan dan aktivitas yang mengikuti filter aktif.
- Navigasi, autentikasi, dialog penerbangan, filter, ringkasan peta, statistik, serta alur utama diterjemahkan ke Bahasa Indonesia.
- Format angka, tanggal, waktu, dan nama hari menggunakan locale Indonesia; preferensi satuan kilometer dipertahankan.
- Tata letak menyesuaikan ponsel hingga desktop. Kontrol papan ketik, fokus terlihat, target sentuh, dan reduced motion dipertahankan atau diperbaiki.
- Aset identitas, ikon aplikasi, dan ilustrasi autentikasi dikustomisasi tanpa menghapus lisensi atau aset atribusi AirTrail.

## Dataset demonstrasi

Seed AirTrail menyediakan 65 penerbangan sintetis dengan jadwal, rute, dan track demonstrasi. Penerbangan bukan data pribadi. Mode baca-saja diaktifkan dengan `DEMO_MODE=readonly`:

- `GET /demo` membuat sesi untuk akun demonstrasi Maya; pengguna lain tidak dapat dipilih.
- Semua metode HTTP selain `GET`, `HEAD`, `OPTIONS`, dan aksi keluar ditolak oleh hook aplikasi.
- Sesi tamu dibatasi ke `flight.read.own` dan `flight.export.own`, walaupun role database memberikan izin lain.
- Akun owner disembunyikan dan memiliki kata sandi acak yang tidak ditampilkan.
- OAuth dan MCP ditutup pada mode ini; UI menyembunyikan Pengaturan dan kontrol pergantian akun.
- Respons demo diberi `X-Robots-Tag: noindex, nofollow`.

Jalankan demo pada database khusus yang kosong. Jangan sambungkan mode ini ke data pribadi atau database tugas yang berisi data nyata. Seed berjalan pada database yang belum disetel saja.

## Kebutuhan

- Bun sesuai versi yang ditentukan proyek dan Node.js 22 untuk image produksi.
- PostgreSQL 16.
- Docker Desktop/Docker Engine untuk menjalankan Compose.
- Akses jaringan ke penyedia basemap; konfigurasi peta berbayar memerlukan kredensial milik operator.

## Pengembangan lokal

```powershell
bun install
Copy-Item .env.example .env
```

Atur `DB_URL` ke PostgreSQL pengembangan, `ORIGIN` ke origin lokal, lalu:

```powershell
bun run db:migrate-deploy
bun run db:seed
bun run dev
```

Untuk seed sintetis AirTrail lokal yang dapat diubah, set `DEMO_MODE=true`. Jangan samakan mode tersebut dengan `readonly`; demo lokal biasa menyediakan interaksi penuh.

## Docker Compose

File `docker/production/compose.ijt.yml` membangun image dari source dan menjalankan PostgreSQL 16. Siapkan `.env` yang tidak dilacak Git. Ubah password contoh menjadi nilai acak alfanumerik, samakan dengan `DB_URL`, dan set `ORIGIN` ke URL aplikasi yang benar sebelum start pertama.

```powershell
docker compose --env-file .env -p izin-jam-terbang -f docker/production/compose.ijt.yml up -d --build --wait
docker compose --env-file .env -p izin-jam-terbang -f docker/production/compose.ijt.yml ps
```

Aplikasi hanya bind ke `127.0.0.1`; database tidak memiliki port host. Container aplikasi menunggu healthcheck database, menjalankan migrasi saat start, lalu menjalankan Node.js. Volume database dan upload bernama `izin-jam-terbang_db_data` dan `izin-jam-terbang_uploads`. Cadangkan sebelum pembaruan atau penghapusan volume.

Jika deployment memakai URL sementara Cloudflare Quick Tunnel, tunnel harus diarahkan ke aplikasi dalam network Docker yang sama. `ORIGIN` harus sama persis dengan hostname HTTPS tunnel agar pemeriksaan CSRF dan cookie bekerja. URL Quick Tunnel tidak stabil: alamat acak berubah saat tunnel dibuat ulang dan aplikasi tidak dapat diakses ketika host atau proses tunnel mati. Untuk operasi berkelanjutan, pindahkan image ke hosting Node/Docker dan PostgreSQL persisten yang terotorisasi; domain atau layanan berbayar memerlukan keputusan operator.

Compose terpisah `docker/production/compose.ijt-public-demo.yml` menjalankan basis data demo baru dan aplikasi mode baca-saja, mengikat port hanya ke loopback, serta tidak memakai `.env` instalasi utama. Tunjuk `IJT_DEMO_ENV_FILE` ke berkas rahasia di luar checkout dan berikan `ORIGIN`, `DB_URL`, `DB_DATABASE_NAME`, `DB_USERNAME`, `DB_PASSWORD`, serta `IJT_HTTP_PORT` di dalamnya. Jalankan migrasi dan aplikasi dengan nama project Docker tersendiri. Quick Tunnel dapat diarahkan ke layanan `app:3000` pada network project tersebut. Jangan berbagi koneksi database dengan instance lain.

## Pemeriksaan

Jalankan sebelum commit:

```powershell
bun run check
bun run check:e2e
bun run lint
bun run test:unit -- --testTimeout=20000
bun run build
```

Playwright E2E memakai PostgreSQL serta server preview untuk pengujian. Jangan menunjuk E2E ke database demo/produksi. Docker smoke test harus memeriksa healthcheck, migrasi, halaman demo, aset PMTiles (`Range` menghasilkan HTTP 206), dan penolakan mutasi mode baca-saja.

Pemeriksaan rilis mencatat 0 error tipe dan 119 peringatan Svelte, serta 1.327 tes unit lulus pada pemeriksaan sebelum build demo. Dalam putaran regresi Playwright, 75 dari 99 skenario lulus pada eksekusi penuh; seluruh 24 skenario sisanya lulus pada dua eksekusi ulang setelah selector dan format tanggal disesuaikan. Build masih melaporkan beberapa bundel di atas 500 kB sebelum kompresi dan peringatan integrasi PWA. Pengujian browser dilakukan dengan Chromium.

Demo berjalan dengan PostgreSQL 16 khusus dan 65 penerbangan sintetis. Pemeriksaan HTTP dari luar host memverifikasi respons demo, pemblokiran mutasi (403), dan layanan byte range PMTiles (206). [Buka demo publik](https://reserve-tourist-shipping-certainly.trycloudflare.com/demo).

Pemeriksaan browser publik mencakup peta, riwayat dan statistik pada lebar 320, 375, 768, 1024, dan 1440 piksel. Basemap dan garis rute terlihat setelah tile selesai dimuat. Filter negara keberangkatan mengubah riwayat, dan pergantian tema terang dan gelap berfungsi. Saat koneksi Quick Tunnel terputus sesaat, beberapa modul gagal dimuat; pengujian ulang pada 1440 piksel berhasil. Pemeriksaan ini memakai emulasi ukuran layar di Chromium.

Setelah pelokalan kontrol peta dan rincian statistik, 12 skenario Playwright lulus pada image Docker produksi dengan database uji terpisah. Pemeriksaan ulang URL publik mencakup kontrol peta, 65 penerbangan, dan panel statistik pada 320 dan 1440 piksel.

## Pembaruan mandiri

Setelah source diunggah ke `main`, pull perubahan di host dan bangun ulang aplikasi. Perintah berikut mempertahankan volume bernama; tetap ambil backup PostgreSQL sebelum perubahan skema:

```powershell
git pull origin main
docker compose --env-file .env -p izin-jam-terbang -f docker/production/compose.ijt.yml up -d --build --wait
docker compose --env-file .env -p izin-jam-terbang -f docker/production/compose.ijt.yml logs --tail 100 app
```

Jangan jalankan `down -v` kecuali memang ingin menghapus dataset dan unggahan permanen.

## Atribusi dan lisensi

Lisensi upstream GPL-3.0 tersedia di [`LICENSE`](../LICENSE). Kustomisasi ini tidak menghapus pemberitahuan hak cipta AirTrail. Proyek upstream mengakui sumber data OurAirports, European Commission GISCO/NUTS, Natural Earth, EU Vocabularies, Flagpedia, serta koleksi ikon [Soaring Symbols](https://github.com/anhthang/soaring-symbols). Logo maskapai adalah merek pihak ketiga dan dipakai untuk identifikasi. Lihat README AirTrail untuk teks atribusi lengkap dan syarat redistribusi.

Kustomisasi antarmuka dan deployment tugas: **Fakhri Hakeem · KIVD B · Universitas Indonesia**.
