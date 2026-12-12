# Jejak Transfer: Perjalanan Pemain dari Klub ke Klub

Visualisasi data hierarkis dan jaringan tentang nilai pasar pemain sepak bola dan perpindahan mereka antarklub pada musim 2025/26.

Situs interaktif: <https://jejak-transfer.vercel.app/>

Tugas akhir semester mata kuliah Analisis Data dan Visualisasi Lanjutan, Magister Sains Data, Universitas Hasanuddin. Kelompok 5, Komponen C.

## Data

- Football Data from Transfermarkt, Kaggle: <https://www.kaggle.com/datasets/davidcariboo/player-scores>
- Repositori pengumpul data: <https://github.com/dcaribou/transfermarkt-datasets>
- File yang dipakai: `transfers.csv`, `players.csv`, `clubs.csv`, `competitions.csv`, `countries.csv`
- Lisensi: CC0 (domain publik)
- Diakses 25 November 2026

Data mutakhir sampai 6 Juli 2026, karena pemilik dataset menghentikan pembaruan untuk sementara ([penjelasannya](https://github.com/dcaribou/transfermarkt-datasets/discussions/383)). Nilai pasar menggambarkan keadaan sekitar Juni 2026, dan skuad 2026/27 tidak tercakup.

Cakupan analisis:

- Hierarki (konfederasi, liga, klub, posisi): 548 klub, 32 liga, 15.675 pemain. Data pemain masih mencatat sebagian pemain di klub lamanya. Bila kejadian terakhir seorang pemain selama musim 2025/26 (sampai 29 Juni 2026) membawanya ke klub lain, klubnya diganti dengan klub itu (412 pemain, termasuk yang pulang dari pinjaman). Pemain yang pindah ke klub di luar cakupan, misalnya tim cadangan atau divisi dua, tidak dihitung (338 pemain).
- Jaringan transfer 2025/26: 547 klub dan 3.970 transfer. Kepulangan pemain pinjaman tidak dihitung.

## Isi repositori

| Folder | Isi |
| --- | --- |
| `dataset/` | Data mentah dari Kaggle, tidak diubah |
| `data_olahan/` | Data hasil praproses |
| `scripts/` | Skrip Python, dijalankan sesuai nomornya |
| `output/` | Grafik tahap eksplorasi (Plotly dan matplotlib, PNG dan HTML) dan tabel hasil analisis. Grafik akhir ada di website; gambar di sini tidak dipoles lagi. |
| `web/` | Website interaktif (SvelteKit dan D3) |

## Mengolah data

Memerlukan Python 3.12.

```
pip install -r requirements.txt
python scripts/01_bersihkan_data.py
python scripts/02_siapkan_data.py
python scripts/03_hierarki.py
python scripts/04_ukuran_jaringan.py
python scripts/05_jaringan_klub.py
python scripts/06_jaringan_liga.py
python scripts/07_arus_biaya.py
python scripts/08_ekspor_web.py
cd web && pnpm install && pnpm run tata
```

Baris terakhir menghitung tata letak jaringan untuk website (`web/static/data/tata_jaringan.json`) dan memerlukan Node.js 24.

Skrip 03, 06, dan 07 menyimpan PNG lewat Kaleido, yang memerlukan Google Chrome. Kalau Chrome belum terpasang, jalankan `plotly_get_chrome`.

Di Windows dengan NumPy MKL, Python bisa berhenti tanpa pesan saat menghitung aljabar linear. Pasang `intel-openmp` untuk mengatasinya.

## Menjalankan website

Memerlukan Node.js 24 dan pnpm 9. Data website sudah tersimpan di `web/static/data/`, jadi skrip Python tidak perlu dijalankan lebih dulu.

```
cd web
pnpm install
pnpm run dev
```

`pnpm run build` menghasilkan situs statis di `web/build/`.

Halaman website disusun sebagai lima pertanyaan: di mana nilai pemain menumpuk dan di posisi apa, ke mana pemain berpindah antarliga, siapa penjual dan pembeli, bagaimana klub-klubnya terhubung, dan klub mana yang menjadi perantara. Di laptop, grafik berubah mengikuti gulir. Di ponsel dan layar pendek, pembaca berpindah langkah dengan tombol di bawah grafik. Halaman ditutup dengan jawaban singkat, saran untuk pengamat dan penggemar, serta batas data.

`pnpm run potret` memotret setiap langkah cerita dalam ukuran laptop dan ponsel ke `web/potret/`.

## Mengubah grafik

Halaman utama terdiri atas enam bab cerita. Setiap bab memakai komponen `Cerita` (`lib/cerita/Cerita.svelte`) dan punya `kunci` yang dipakai di alamat dan di nama tangkapan layar. Semua jalur file di bagian ini dihitung dari `web/src/`, dan perintah `pnpm` dijalankan di folder `web/`.

### Letak tiap bab

| Bab | `kunci` | Komponen | Gambar D3 | Judul grafik |
| --- | --- | --- | --- | --- |
| Hierarki nilai pasar (treemap, sunburst, icicle, lingkaran bersarang) | `nilai` | `routes/+page.svelte` dan `lib/hierarki/Hierarki.svelte` | `lib/hierarki/jelajah.ts` | `JUDUL_GRAFIK` di `+page.svelte` |
| Komposisi posisi (peta panas) | `posisi` | `lib/posisi/Posisi.svelte` | tabel HTML di komponen itu, warna di `lib/posisi/warna.ts` | `JUDUL` di `lib/posisi/data.ts` |
| Arus antarliga (chord, sankey, arc) | `arus` | `lib/liga/CeritaArus.svelte` | `lib/liga/arus.ts` | `judulArus` di `lib/liga/data.ts` |
| Penjual dan pembeli (diagram lebah dan pencar) | `uang` | `lib/liga/Kuadran.svelte` | `lib/liga/kuadran.ts` | `judulKuadran` di `lib/liga/data.ts` |
| Jaringan antarklub (node-link) | `jaringan` | `lib/jaringan/Jaringan.svelte` | `lib/jaringan/gambar.ts` (kanvas) | `judulJaringan` di `lib/jaringan/data.ts` |
| Klub perantara (pencar) | `perantara` | `lib/perantara/Perantara.svelte` | `lib/perantara/gambar.ts` | `judul` tiap butir `LANGKAH` di `Perantara.svelte` (judul langkah terakhir di `lib/perantara/data.ts`) |

Penutup (jawaban lima pertanyaan dan saran untuk pengamat dan penggemar) ada di `lib/cerita/Penutup.svelte`. Kaki halaman (penyusun, mata kuliah, dan sumber data untuk semua grafik) ada di `lib/KakiHalaman.svelte`; nama dan NIM anggota diisi di `lib/identitas.ts`. Kepala halaman dan daftar isi ada di `routes/+page.svelte`, dan tombol kembali ke atas di `lib/KembaliKeAtas.svelte`. Warna dasar halaman ada di `lib/tema.css` dan, untuk grafik D3, di `lib/warna.ts`.

### Mengubah teks langkah

Setiap komponen bab punya larik `LANGKAH`. Satu butir sama dengan satu langkah cerita:

- `nama`: judul langkah, berupa kalimat temuan.
- `isi`: paragraf penjelasan.
- `teknik`: label kecil di atas judul, misalnya "Treemap" atau "Diagram pencar: saldo pemain dan saldo uang". Boleh dikosongkan.
- Kolom lain khusus bab itu, misalnya `bentuk` di hierarki atau `tampilan` dan `minimal` di jaringan. Kolom ini menentukan keadaan grafik saat langkahnya aktif.

Fungsi `ganti(i)` (di jaringan bernama `terapkan`) mengubah grafik saat pembaca tiba di langkah ke-`i`, dihitung dari 0. Kalau langkah ditambah, tambahkan juga cabangnya di fungsi ini.

Angka di dalam teks sebaiknya dihitung dari data, seperti yang sudah dilakukan di `CeritaArus.svelte` dan `Kuadran.svelte`, supaya teks ikut benar bila data olahan diperbarui.

### Mengubah anotasi

Anotasi adalah kalimat pendek di dekat titik yang dibicarakan, dengan garis penunjuk. Letaknya dihitung `tataCatatan` di `lib/anotasi.ts`: kotak teks dicoba di empat arah dan tiga jarak, lalu dipilih yang paling sedikit menimpa titik, label sudut, atau anotasi lain.

- Diagram lebah dan pencar liga: larik `CATATAN` di `Kuadran.svelte`, satu baris per langkah.
- Klub perantara: larik `CATATAN` di `Perantara.svelte`.
- Jaringan: kolom `catatan` di butir `LANGKAH` pada `Jaringan.svelte`. Anotasinya hanya tampil selama grafik masih sesuai langkah itu, jadi hilang bila pembaca mengganti tampilan sendiri.

Setiap catatan berisi penunjuk titik (`i` untuk indeks liga atau klub, `klub` untuk nama klub di jaringan) dan `teks`. Baris pertama `teks` dicetak tebal, biasanya nama. Baris berikutnya keterangan; buat tiap baris pendek, sekitar 35 huruf, agar muat di ponsel.

Bila anotasi masih menimpa sesuatu, tambahkan kotak benda itu ke daftar `halangan` saat `tataCatatan` dipanggil di file gambar bab itu. Parameter `kiri` menjaga teks tidak masuk ke daerah sumbu.

### Layar sempit dan pendek

Di layar lebar, cerita berjalan dengan gulir (Scrollama) dan grafik menempel di sisi kanan. Di layar yang lebarnya kurang dari 900 piksel atau tingginya paling banyak 540 piksel, cerita memakai tombol Sebelumnya dan Berikutnya di bawah grafik, dan grafik tidak menempel.

Batas dan ukuran untuk layar sempit ada di `lib/cerita/layar.ts`:

- `SEMPIT`: lebar layar yang dianggap sempit (900).
- `PENDEK`: tinggi layar yang dianggap pendek (540), misalnya ponsel yang dimiringkan.
- `KUERI_TOMBOL`: kueri media gabungan keduanya. `sempit()` memakainya, jadi grafik diberi ukuran layar sempit setiap kali tombol tampil.
- `PORSI_SEMPIT`: tinggi grafik sebagai bagian dari tinggi layar (0,5).
- `TINGGI_MIN_SEMPIT`: tinggi grafik paling kecil (240 piksel).

`Cerita.svelte` juga memakai `KUERI_TOMBOL`. CSS `@media` tiap komponen tidak bisa membaca konstanta itu, jadi angka 899px ditulis tangan di sana. Kalau `SEMPIT` diubah, cari dan ubah juga angka itu.

### Membuka langkah tertentu

Tambahkan `?langkah=<kunci>-<n>` di alamat, dengan `n` mulai dari 1. Contoh: `http://localhost:5173/?langkah=uang-3` langsung membuka langkah ketiga bab penjual dan pembeli. Cara ini mempercepat pemeriksaan satu langkah setelah diedit.

### Memeriksa semua langkah sekaligus

```
pnpm run dev
pnpm run potret
```

Perintah kedua membuka setiap langkah di peramban tanpa jendela, dalam dua ukuran: laptop (1366 × 768) dan ponsel (390 × 844). Hasilnya ditulis ke `web/potret/<kunci>_<n>_<laptop|ponsel>.png`, dan galat halaman dilaporkan di akhir. Folder `potret/` tidak masuk git.

Pilihan tambahan:

- Hanya bab tertentu: `pnpm run potret -- uang perantara`.
- Situs lain, misalnya hasil build: `pnpm run potret -- --alamat http://localhost:4173`.
- Skrip mencari Edge atau Chrome sendiri. Bila tidak ketemu, isi variabel lingkungan `PERAMBAN` dengan jalur peramban.

Urutan kerja yang disarankan setelah mengedit grafik:

1. Buka langkah yang diubah lewat `?langkah=`.
2. Jalankan `pnpm run potret -- <kunci>` dan lihat versi laptop serta ponsel.
3. Jalankan `pnpm run check` dan `pnpm run build`.
