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

- Hierarki (konfederasi, liga, klub, posisi): 548 klub, 32 liga, 16.013 pemain.
- Jaringan transfer 2025/26: 547 klub dan 3.970 transfer. Kepulangan pemain pinjaman tidak dihitung.

## Isi repositori

| Folder | Isi |
| --- | --- |
| `dataset/` | Data mentah dari Kaggle, tidak diubah |
| `data_olahan/` | Data hasil praproses |
| `scripts/` | Skrip Python, dijalankan sesuai nomornya |
| `output/` | Grafik (PNG dan HTML) serta tabel hasil analisis |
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

Halaman website disusun sebagai lima pertanyaan: di mana nilai pemain menumpuk, ke mana pemain berpindah antarliga, siapa penjual dan pembeli, bagaimana klub-klubnya terhubung, dan klub mana yang menjadi perantara. Grafiknya berubah mengikuti gulir, dan halaman ditutup dengan jawaban singkat serta batas data. Grafik masih akan dirapikan.
