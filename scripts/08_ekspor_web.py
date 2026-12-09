"""
Ekspor data untuk website.

Membaca hasil skrip 02, 04, dan 07, lalu menulis JSON ringkas ke
web/static/data/. Tidak ada ukuran yang dihitung ulang, sehingga angka di
website sama dengan angka di tabel output/tabel/.

Output (web/static/data/):
    hierarki.json       pohon konfederasi → liga → klub → posisi
    jaringan_klub.json  node klub beserta ukurannya, edge, dan komunitas
    jaringan_liga.json  liga (berurutan seperti di matriks) dan arus antarliga
    biaya.json          saldo uang per liga dan klub dengan saldo terbesar
    meta.json           sumber, lisensi, tanggal data, dan arti setiap ukuran

Jalankan dari folder proyek setelah skrip 01 sampai 07:
    python scripts/08_ekspor_web.py
"""
import json
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
TABEL = ROOT / "output" / "tabel"
OUT = ROOT / "web" / "static" / "data"
JUMLAH_KLUB_BIAYA = 10  # klub belanja bersih dan pendapatan bersih terbesar
# Satu nama di data sumber memakai huruf Kiril; di website ditulis Latin.
NAMA_LATIN = {'Футбольный клуб "Локомотив" Москва': "Lokomotiv Moskow"}

META = {
    "sumber": "Football Data from Transfermarkt (Kaggle, davidcariboo/player-scores)",
    "tautan": "https://www.kaggle.com/datasets/davidcariboo/player-scores",
    "lisensi": "CC0: Public Domain",
    "tanggal_akses": "2026-11-25",
    "data_sampai": "2026-07-06",
    "musim_transfer": "2025/26",
    "cakupan": "Transfer musim 2025/26 antarklub divisi utama di 32 liga, tanpa kepulangan pinjaman.",
    # Angka klub mencakup transfer di dalam liga; angka liga hanya transfer antarliga.
    "ukuran_klub": {
        "nilai": "Jumlah nilai pasar pemain klub, dalam euro.",
        "masuk": "Pemain yang diterima klub pada musim ini (in-degree berbobot).",
        "keluar": "Pemain yang dilepas klub pada musim ini (out-degree berbobot).",
        "saldo": "Pemain masuk dikurangi pemain keluar.",
        "mitra": "Klub berbeda yang bertransfer dengan klub ini pada musim ini.",
        "betweenness": "Seberapa sering klub berada di jalur terpendek antara dua klub lain.",
        "pagerank": "Tinggi bila klub menerima pemain dari klub yang juga banyak menerima.",
        "komunitas": "Kelompok klub yang lebih sering bertransfer satu sama lain (Louvain).",
    },
    "ukuran_liga": {
        "masuk": "Pemain yang datang dari liga lain.",
        "keluar": "Pemain yang pindah ke liga lain.",
        "saldo": "Pemain masuk dikurangi pemain keluar, antarliga saja.",
        "volume_antarliga": "Pemain masuk ditambah pemain keluar, antarliga saja.",
        "dalam_liga": "Transfer yang klub asal dan tujuannya di liga ini.",
        "mitra_liga": "Liga lain yang bertransfer dengan liga ini.",
        "betweenness": "Seberapa sering liga berada di jalur terpendek antara dua liga lain.",
        "pagerank": "Tinggi bila liga menerima pemain dari liga yang juga banyak menerima.",
        "komunitas": "Komunitas yang paling banyak memuat klub liga ini.",
    },
    "uang": {
        "liga": "Hanya transfer berbayar antarliga, dalam juta euro; saldo_pemain juga antarliga.",
        "klub": "Semua transfer berbayar klub, termasuk di dalam liga, dalam juta euro.",
        "saldo_uang": "Uang dari penjualan dikurangi uang untuk pembelian.",
    },
}


berkas = {}  # nama file -> teks JSON, ditulis setelah semua pemeriksaan lolos


def simpan(nama, isi):
    """Siapkan JSON ringkas; gagal bila ada NaN, karena browser tidak bisa membacanya."""
    berkas[nama] = json.dumps(isi, ensure_ascii=False, separators=(",", ":"),
                              allow_nan=False) + "\n"


def catatan(tabel, bulat=(), pecahan=()):
    """Ubah DataFrame menjadi daftar objek dengan bilangan bertipe jelas."""
    tabel = tabel.copy()
    for kolom in bulat:
        tabel[kolom] = tabel[kolom].round().astype("int64")
    for kolom in pecahan:
        tabel[kolom] = tabel[kolom].astype(float).round(8)
    return tabel.to_dict("records")


hierarki = pd.read_csv(OLAHAN / "hierarki.csv")
edges_klub = pd.read_csv(OLAHAN / "edges_klub.csv")
edges_liga = pd.read_csv(OLAHAN / "edges_liga.csv")
klub = pd.read_csv(TABEL / "jaringan_ukuran_klub.csv")
ukuran_liga = pd.read_csv(TABEL / "jaringan_ukuran_liga.csv")
urutan = pd.read_csv(TABEL / "jaringan_urutan_liga.csv")
biaya_liga = pd.read_csv(TABEL / "biaya_liga.csv", index_col=0).rename_axis("liga").reset_index()
biaya_klub = pd.read_csv(TABEL / "biaya_klub.csv", index_col=0).rename_axis("id").reset_index()
hierarki["klub"] = hierarki["klub"].replace(NAMA_LATIN)
klub["klub"] = klub["klub"].replace(NAMA_LATIN)

# --- 1. Hierarki: konfederasi → liga → klub → posisi ------------------------
KOLOM_TINGKAT = ["konfederasi", "liga", "klub"]


def cabang(data, tingkat=0):
    """Susun anak-anak satu simpul; daun adalah posisi pemain."""
    if tingkat == len(KOLOM_TINGKAT):
        return [{"nama": r.posisi, "nilai": int(r.nilai_pasar_eur), "pemain": int(r.jumlah_pemain)}
                for r in data.itertuples()]
    return [{"nama": nama, "anak": cabang(grup, tingkat + 1)}
            for nama, grup in data.groupby(KOLOM_TINGKAT[tingkat])]


simpan("hierarki.json", {"nama": "Semua liga", "anak": cabang(hierarki)})

# --- 2. Jaringan klub -------------------------------------------------------
negara_liga = urutan.set_index("liga_id")["label"]  # label = negara dalam bahasa Indonesia
# "liga" di JSON berisi id liga, jadi kolom label liga dibuang dulu.
node = klub.drop(columns="liga").rename(columns={"club_id": "id", "klub": "nama",
                                                 "liga_id": "liga", "nilai_pasar_eur": "nilai"})
node = node[["id", "nama", "liga", "nilai", "masuk", "keluar", "saldo", "mitra",
             "betweenness", "pagerank", "komunitas"]]


def negara_komunitas(g):
    """Jumlah klub tiap negara; terbanyak dulu, lalu abjad bila jumlahnya sama."""
    jumlah = g["liga_id"].map(negara_liga).value_counts()
    return [[n, int(k)] for n, k in sorted(jumlah.items(), key=lambda x: (-x[1], x[0]))]


komunitas = [
    {"nomor": int(nomor), "klub": len(g), "liga": int(g["liga_id"].nunique()),
     "negara": negara_komunitas(g)}
    for nomor, g in klub.groupby("komunitas")
]
simpan("jaringan_klub.json", {
    "node": catatan(node, bulat=["nilai"], pecahan=["betweenness", "pagerank"]),
    # Setiap edge: [klub asal, klub tujuan, jumlah transfer, jumlah berbayar, total biaya EUR]
    "edge": [[int(r.dari_club_id), int(r.ke_club_id), int(r.jumlah_transfer),
              int(r.jumlah_berbayar), round(r.total_biaya_eur)] for r in edges_klub.itertuples()],
    "komunitas": komunitas,
})

# --- 3. Jaringan liga -------------------------------------------------------
liga = (urutan.rename(columns={"liga_id": "id", "liga": "nama", "label": "negara"})
        .merge(ukuran_liga.rename(columns={"liga": "nama"}), on="nama", how="left",
               validate="one_to_one"))
liga["dalam_liga"] = liga["dalam_liga"].fillna(0)  # liga tanpa transfer internal
simpan("jaringan_liga.json", {
    "liga": catatan(liga, bulat=["volume_antarliga", "masuk", "keluar", "saldo",
                                 "mitra_liga", "dalam_liga"],
                    pecahan=["betweenness", "pagerank"]),
    # Setiap arus: [liga asal, liga tujuan, jumlah transfer, jumlah berbayar, total biaya EUR].
    # Asal = tujuan berarti transfer di dalam liga.
    "arus": [[r.dari_liga_id, r.ke_liga_id, int(r.jumlah_transfer), int(r.jumlah_berbayar),
              round(r.total_biaya_eur)] for r in edges_liga.itertuples()],
})

# --- 4. Arus uang -----------------------------------------------------------
id_liga = urutan.set_index("liga")["liga_id"]
uang_liga = biaya_liga.assign(id=biaya_liga["liga"].map(id_liga))[
    ["id", "pendapatan_juta", "belanja_juta", "saldo_uang_juta", "saldo_pemain"]]
kolom_klub = ["id", "saldo_pemain", "pendapatan_juta", "belanja_juta", "saldo_uang_juta"]
JUTA = ["pendapatan_juta", "belanja_juta", "saldo_uang_juta"]
simpan("biaya.json", {
    "liga": catatan(uang_liga, bulat=["saldo_pemain"], pecahan=JUTA),
    "belanja_terbesar": catatan(biaya_klub.nsmallest(JUMLAH_KLUB_BIAYA, "saldo_uang_juta")[kolom_klub],
                                bulat=["saldo_pemain"], pecahan=JUTA),
    "pendapatan_terbesar": catatan(biaya_klub.nlargest(JUMLAH_KLUB_BIAYA, "saldo_uang_juta")[kolom_klub],
                                   bulat=["saldo_pemain"], pecahan=JUTA),
})
# Uji ketahanan temuan Arab Saudi untuk teks langkah posisi: porsi nilai pemain
# depan setelah lima pemain depan termahal dibuang. Data per pemain tidak dikirim
# ke situs, jadi angkanya dihitung di sini.
pemain = pd.read_csv(OLAHAN / "pemain.csv").merge(
    pd.read_csv(OLAHAN / "klub.csv")[["club_id", "liga_id"]], on="club_id")
saudi = pemain[pemain["liga_id"] == "SA1"]
depan = saudi[saudi["posisi"] == "Attack"]["nilai_pasar_eur"]
lima_depan = depan.nlargest(5).sum()
META["saudi_depan_tanpa_lima"] = round(
    (depan.sum() - lima_depan) / (saudi["nilai_pasar_eur"].sum() - lima_depan), 4)
simpan("meta.json", META)

# --- 5. Pemeriksaan -------------------------------------------------------
# Yang diperiksa adalah teks JSON yang akan ditulis, bukan tabel sumbernya.
hasil = {nama.removesuffix(".json"): json.loads(teks) for nama, teks in berkas.items()}


def daun(simpul):
    return [d for anak in simpul["anak"] for d in daun(anak)] if "anak" in simpul else [simpul]


semua_daun = daun(hasil["hierarki"])
jk, jl = hasil["jaringan_klub"], hasil["jaringan_liga"]
id_node = {n["id"] for n in jk["node"]}
jumlah_klub = sum(len(l["anak"]) for k in hasil["hierarki"]["anak"] for l in k["anak"])

assert sum(d["nilai"] for d in semua_daun) == round(hierarki["nilai_pasar_eur"].sum())
assert sum(d["pemain"] for d in semua_daun) == hierarki["jumlah_pemain"].sum()
assert jumlah_klub == hierarki["klub"].nunique()
assert all(a in id_node and b in id_node for a, b, *_ in jk["edge"]), "Edge menunjuk node hilang"
assert {n["liga"] for n in jk["node"]} <= {l["id"] for l in jl["liga"]}, "Liga node tidak dikenal"
assert sum(e[2] for e in jk["edge"]) == sum(a[2] for a in jl["arus"]), "Total transfer berbeda"
assert all(l["id"] for l in hasil["biaya"]["liga"]) and len(hasil["biaya"]["liga"]) == len(jl["liga"])
assert abs(sum(l["saldo_uang_juta"] for l in hasil["biaya"]["liga"])) < 0.01, "Saldo uang tidak nol"

antar = [a for a in jl["arus"] if a[0] != a[1]]
BASI = "Tabel tidak cocok dengan edge terbaru; jalankan ulang skrip 02 sampai 07"


def total(tabel, kunci, nilai, indeks):
    """Jumlah per kunci, disejajarkan dengan indeks; yang tidak punya baris = 0."""
    return tabel.groupby(kunci)[nilai].sum().reindex(indeks, fill_value=0)


def sama(a, b, toleransi=1e-6):
    return len(a) == len(b) and (abs(a.to_numpy() - b.to_numpy()) <= toleransi).all()


per_klub = klub.set_index("club_id")
nodes_csv = pd.read_csv(OLAHAN / "nodes_klub.csv").set_index("club_id")
assert set(per_klub.index) == set(nodes_csv.index), BASI
assert sama(per_klub["nilai_pasar_eur"], nodes_csv.loc[per_klub.index, "nilai_pasar_eur"]), BASI
assert sama(per_klub["masuk"], total(edges_klub, "ke_club_id", "jumlah_transfer", per_klub.index)), BASI
assert sama(per_klub["keluar"], total(edges_klub, "dari_club_id", "jumlah_transfer", per_klub.index)), BASI

arus = edges_liga[edges_liga["dari_liga_id"] != edges_liga["ke_liga_id"]]
per_liga = liga.set_index("id")
masuk_liga = total(arus, "ke_liga_id", "jumlah_transfer", per_liga.index)
keluar_liga = total(arus, "dari_liga_id", "jumlah_transfer", per_liga.index)
assert sama(per_liga["masuk"], masuk_liga) and sama(per_liga["keluar"], keluar_liga), BASI
assert sama(per_liga["volume_antarliga"], masuk_liga + keluar_liga), BASI

uang = uang_liga.set_index("id")
assert sama(uang["belanja_juta"], total(arus, "ke_liga_id", "total_biaya_eur", uang.index) / 1e6), BASI
assert sama(uang["pendapatan_juta"], total(arus, "dari_liga_id", "total_biaya_eur", uang.index) / 1e6), BASI
uang_klub = biaya_klub.set_index("id")
assert sama(uang_klub["belanja_juta"],
            total(edges_klub, "ke_club_id", "total_biaya_eur", uang_klub.index) / 1e6), BASI
assert sama(uang_klub["pendapatan_juta"],
            total(edges_klub, "dari_club_id", "total_biaya_eur", uang_klub.index) / 1e6), BASI

# --- 6. Tulis dan cetak angka kunci ---------------------------------------
OUT.mkdir(parents=True, exist_ok=True)
for nama, teks in berkas.items():
    (OUT / nama).write_text(teks, encoding="utf-8", newline="\n")
print(f"Hierarki      : {jumlah_klub} klub, {sum(d['pemain'] for d in semua_daun)} pemain, "
      f"EUR {sum(d['nilai'] for d in semua_daun) / 1e9:.1f} miliar")
print(f"Jaringan klub : {len(jk['node'])} node, {len(jk['edge'])} edge, "
      f"{sum(e[2] for e in jk['edge'])} transfer, {len(jk['komunitas'])} komunitas")
print(f"Jaringan liga : {len(jl['liga'])} liga, {len(antar)} arus antarliga, "
      f"{sum(a[2] for a in antar)} transfer antarliga")
for p in sorted(OUT.glob("*.json")):
    print(f"  {p.name:20s} {p.stat().st_size / 1024:7.1f} KB")
