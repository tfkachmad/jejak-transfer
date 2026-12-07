# UAS Visualisasi Data – Komponen C: Visualisasi Data Hierarkis dan Jaringan

**Mata kuliah:** Analisis Data dan Visualisasi Lanjutan
**Program studi:** Magister Sains Data, Universitas Hasanuddin
**Kelompok:** 5

## Sumber data

- **Dataset:** Football Data from Transfermarkt (Kaggle, `davidcariboo/player-scores`)
- **Tautan:** <https://www.kaggle.com/datasets/davidcariboo/player-scores?resource=download&select=players.csv>
- **Repositori pengumpul data:** <https://github.com/dcaribou/transfermarkt-datasets>
- **File yang dipakai:** `transfers.csv`, `players.csv`, `clubs.csv`, `competitions.csv`, `countries.csv` (disimpan di `dataset/`)
- **Tanggal akses:** 25 November 2026
- **Lisensi:** CC0: Public Domain

> **Status dataset (peringatan dari pemilik dataset):** pembaruan dihentikan sementara. Dataset mutakhir sampai **6 Juli 2026**. Pipeline pengumpulan otomatis berhenti berjalan sukses sejak pertengahan Juli 2026, dan belum ada perkiraan kapan pembaruan dilanjutkan. `games` tidak berisi data setelah 2026-07-06, `appearances` setelah 2026-06-28, `player_valuations` setelah 2026-06-12, dan skuad 2026/27 tidak tercakup. Data yang terbit sebelum itu tidak terpengaruh. Detail: <https://github.com/dcaribou/transfermarkt-datasets/discussions/383>
>
> Dampak pada proyek ini: tidak ada transfer musim 2025/26 yang dipakai bertanggal setelah 6 Juli 2026, dan nilai pasar menggambarkan keadaan sekitar Juni 2026.

> README ini masih draf. Bagian cara instalasi dan cara menjalankan dilengkapi setelah skrip selesai.

## Struktur folder

```
Projek Visualisasi/
├── README.md            ← file ini
├── tugas.docx           ← panduan tugas dari dosen
├── Catatan Temuan Data & Rencana Kerja.md   ← catatan awal (eksplorasi data)
├── dataset/             ← data mentah dari Kaggle, TIDAK diubah
├── data_olahan/         ← hasil praproses (hierarki.csv, nodes_klub.csv, edges_*.csv)
├── scripts/             ← skrip Python bernomor sesuai urutan jalan (01_, 02_, ...)
├── output/
│   ├── hierarki/        ← treemap, sunburst
│   ├── jaringan/        ← hairball, node-link, matriks, chord, Sankey, arc
│   └── tabel/           ← tabel ukuran jaringan dan angka ringkasan
├── catatan/
│   ├── LOG_KERJA.md     ← apa yang sudah dikerjakan, kapan, dan hasilnya
│   ├── KEPUTUSAN.md     ← setiap keputusan beserta alasannya
│   ├── TEMUAN.md        ← insight dan perbandingan teknik (bahan slide)
│   ├── RENCANA.md       ← checklist langkah kerja dan rencana lanjutan
│   └── RENCANA_WEBSITE.md ← rencana website scrollytelling interaktif
└── slide/               ← slide presentasi (.pptx dan .pdf)
```

## Lingkungan

- Python 3.12 dari environment conda `sidat` (Miniconda).
- Daftar paket lengkap ada di `requirements.txt` (dibuat nanti).
- Catatan Windows + numpy MKL: jika `np.linalg` membuat Python crash tanpa pesan (kode 0xc06d007f), pasang `intel-openmp` (`conda install -c conda-forge intel-openmp`).

## Cara menjalankan

*(Diisi setelah skrip selesai.)*
