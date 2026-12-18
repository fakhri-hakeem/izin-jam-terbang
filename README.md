# IZIN JAM TERBANG

**WebGIS dan Analisis Penerbangan** — jelajahi jurnal penerbangan melalui peta, rute, serta ringkasan statistik dalam antarmuka berbahasa Indonesia.

**[Atlas statis di GitHub Pages](https://fakhri-hakeem.github.io/izin-jam-terbang/)** adalah target publik untuk visualisasi dan analisis contoh di browser. Build GitHub Pages diterbitkan setelah GitHub Actions diaktifkan.

**[Buka demo aplikasi utama](https://reserve-tourist-shipping-certainly.trycloudflare.com/demo)**. Demo baca saja ini berjalan di Docker Desktop melalui [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). Alamat sementara aktif selama host dan tunnel berjalan.

### Atlas statis

Atlas memakai 65 penerbangan sintetis dari AirTrail dan koordinat referensi OurAirports. MapLibre dan deck.gl menggambar arus searah sebagai lengkungan lingkaran besar, dengan ketebalan sesuai frekuensi dan transparansi di simpul padat. Atlas tidak memuat lintasan ADS-B terekam. Penyaring tahun, maskapai, bandara, dan radius memperbarui peta, grafik bulanan, metrik, dan tabel. Pengelolaan data, akun, dan impor tersedia di aplikasi utama.

Buka panel **Data Indonesia · Soekarno-Hatta (CGK / WIII)** untuk jaringan domestik dan internasional dari [portal DJPU](https://hubud.kemenhub.go.id/bandara/222). Panel memuat tabel frekuensi terdaftar, pilihan maskapai, waktu pengambilan data, serta lapisan peta opsional. Statistik di tampilan utama tetap berasal dari dataset contoh.

```powershell
bun install --frozen-lockfile
bun test pages-demo
bunx tsc -p pages-demo/tsconfig.json
bun run build:pages
bunx vite preview --config pages-demo/vite.config.ts --port 4177
```

Buka `http://localhost:4177/izin-jam-terbang/`. Build tersimpan di `dist-pages/`. Workflow `ijt-pages.yml` menjalankan tes dan menerbitkan folder itu pada setiap push ke `main` di repo tujuan. Pilih **GitHub Actions** pada pengaturan Pages saat pertama kali mengaktifkan situs.

## Tentang proyek

IZIN JAM TERBANG adalah kustomisasi untuk tugas KIVD B di Universitas Indonesia oleh **Fakhri Hakeem**. Proyek ini dikembangkan dari [AirTrail](https://github.com/johanohly/AirTrail) karya Johan Ohly dan para kontributor. Aplikasi mempertahankan arsitektur, perilaku, data referensi, serta lisensi sumbernya, sambil menghadirkan antarmuka dan pengalaman WebGIS berbahasa Indonesia.

Data pada demonstrasi terdiri atas **65 penerbangan sintetis**. Data tersebut dibuat untuk memperlihatkan visualisasi dan analitik; bukan rekam perjalanan orang sungguhan. Demonstrasi publik hanya dapat dibaca dan tidak membuka hak administrator.

## Fitur

- Peta dunia interaktif dengan basemap MapLibre, bandara, dan rute penerbangan great-circle.
- Riwayat penerbangan yang tersinkron dengan pilihan filter dan peta.
- Statistik penerbangan, jarak, bandara, maskapai, negara, serta ketepatan waktu.
- Panel detail penerbangan dan bandara dengan informasi rute dan track bila tersedia.
- Filter tanggal dan atribut penerbangan, navigasi papan ketik, serta mode terang dan gelap.
- Impor dan ekspor jurnal dalam instalasi milik sendiri. Fitur yang mengubah data dinonaktifkan pada demo publik.
- Tata letak responsif untuk layar ponsel, tablet, dan desktop.

## Teknologi dan arsitektur

- **Antarmuka:** Svelte 5, SvelteKit, TypeScript, Tailwind CSS.
- **Peta:** MapLibre GL JS, deck.gl, PMTiles, dan arsip overlay bandara.
- **Server:** SvelteKit Node adapter, tRPC, REST API, OpenAPI.
- **Penyimpanan:** PostgreSQL 16, Kysely, Prisma Migrate.
- **Rilis mandiri:** Docker Compose dengan database dan volume persisten.

```mermaid
flowchart LR
  B[Browser · SvelteKit] --> S[Node.js · SvelteKit]
  S --> T[tRPC dan REST API]
  S --> D[(PostgreSQL)]
  B --> M[MapLibre dan deck.gl]
  M --> P[PMTiles dan sumber basemap]
```

## Menjalankan secara lokal

Diperlukan Bun, Node.js, Docker, dan PostgreSQL. Variabel koneksi disimpan di berkas `.env` lokal; jangan memasukkannya ke Git.

```powershell
bun install
Copy-Item .env.example .env
```

Atur `DB_URL` di `.env` agar menunjuk ke database PostgreSQL lokal, lalu jalankan migrasi, seed opsional, dan server pengembangan:

```powershell
bun run db:migrate-deploy
bun run db:seed
bun run dev
```

Buka alamat lokal yang ditampilkan Vite. Untuk demo sintetis lokal, gunakan `DEMO_MODE=true`. Mode tersebut menyediakan pengalaman demo AirTrail penuh dan **tidak** membatasi perubahan seperti demo publik.

## Menjalankan dengan Docker

Sesuaikan `.env` dengan password acak yang kuat, `DB_URL` yang cocok, dan `ORIGIN` aplikasi. Contoh ini menjalankan aplikasi serta PostgreSQL secara lokal:

```powershell
docker compose --env-file .env -p izin-jam-terbang -f docker/production/compose.ijt.yml up -d --build --wait
```

Aplikasi hanya dipublikasikan pada loopback host. PostgreSQL tidak mempunyai port publik. Volume database dan unggahan tetap ada saat container dibuat ulang. Sebelum pembaruan versi, cadangkan database dan direktori unggahan.

## Konfigurasi demo baca-saja

`DEMO_MODE=readonly` mengisi database kosong dengan dataset demonstrasi, lalu menerapkan pembatasan server: metode mutasi ditolak, sesi demo hanya memperoleh izin baca dan ekspor, akun admin tidak dapat dipilih, dan endpoint OAuth/MCP ditutup. Gunakan mode ini untuk demonstrasi yang dapat diakses publik. Jangan gunakan kredensial contoh pada instalasi publik.

Peta membutuhkan akses jaringan ke penyedia basemap yang dikonfigurasi. Overlay bandara PMTiles dibundel dalam image produksi dan mendukung permintaan byte-range HTTP.

## Pemeriksaan dan dokumentasi

Lihat [panduan instalasi, konfigurasi, keamanan, dan pengujian](docs/IZIN-JAM-TERBANG.md). Perintah pemeriksaan utama:

```powershell
bun run check
bun run check:e2e
bun run lint
bun run test:unit -- --testTimeout=20000
bun run build
```

Pengujian browser memakai Playwright dan database pengujian yang terpisah. Jangan mengarahkan pengujian ke database demonstrasi atau production.

## Kredit dan lisensi

IZIN JAM TERBANG adalah karya turunan dari [AirTrail](https://github.com/johanohly/AirTrail). Hak cipta, pemberitahuan lisensi, atribusi, aset, serta lisensi komponen sumber dipertahankan; lihat berkas [`LICENSE`](LICENSE) dan [atribusi upstream](https://github.com/johanohly/AirTrail#acknowledgements). Data bandara, perbatasan negara, ikon maskapai, dan logo pihak ketiga mengikuti sumber serta pemberitahuan masing-masing di proyek upstream. Nama dan logo maskapai tetap milik pemegang haknya.

**Kustomisasi:** Fakhri Hakeem · KIVD B · Universitas Indonesia.
