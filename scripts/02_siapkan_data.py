"""
Langkah 3 – Menyiapkan file analisis.

Membaca tabel bersih dari data_olahan/ (hasil 01_bersihkan_data.py) dan
menulis empat file analisis ke data_olahan/:
    hierarki.csv    konfederasi → liga → klub → posisi, dengan total nilai pasar
    nodes_klub.csv  klub yang muncul di transfer 25/26, beserta atributnya
    edges_klub.csv  klub asal → klub tujuan, jumlah transfer dan biaya
    edges_liga.csv  liga asal → liga tujuan, jumlah transfer dan biaya
                    (termasuk transfer di dalam liga yang sama / diagonal)

Jalankan dari folder proyek:
    python scripts/02_siapkan_data.py
"""
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"

KONFEDERASI = {"europa": "Eropa", "amerika": "Amerika", "asien": "Asia"}
POSISI = {  # "Missing" tetap dihitung agar total nilai pasar tidak berkurang
    "Goalkeeper": "Penjaga gawang",
    "Defender": "Belakang",
    "Midfield": "Tengah",
    "Attack": "Depan",
    "Missing": "Tidak diketahui",
}
# Label liga = nama liga + negara (bahasa Indonesia), karena beberapa nama liga
# kembar antarnegara. Nama liga berasal dari slug di competitions.csv; hanya
# kapitalisasi dan aksen yang dirapikan.
LABEL_LIGA = {
    "GB1": "Premier League (Inggris)",
    "ES1": "LaLiga (Spanyol)",
    "IT1": "Serie A (Italia)",
    "L1": "Bundesliga (Jerman)",
    "FR1": "Ligue 1 (Prancis)",
    "PO1": "Liga Portugal (Portugal)",
    "NL1": "Eredivisie (Belanda)",
    "BE1": "Jupiler Pro League (Belgia)",
    "TR1": "Süper Lig (Turki)",
    "SC1": "Scottish Premiership (Skotlandia)",
    "A1": "Bundesliga (Austria)",
    "C1": "Super League (Swiss)",
    "DK1": "Superliga (Denmark)",
    "RO1": "Superliga (Rumania)",
    "RU1": "Premier Liga (Rusia)",
    "UKR1": "Premier Liga (Ukraina)",
    "GR1": "Super League 1 (Yunani)",
    "KR1": "SuperSport HNL (Kroasia)",
    "TS1": "Chance Liga (Ceko)",
    "SER1": "Super Liga Srbije (Serbia)",
    "PL1": "PKO BP Ekstraklasa (Polandia)",
    "NO1": "Eliteserien (Norwegia)",
    "SE1": "Allsvenskan (Swedia)",
    "BRA1": "Campeonato Brasileiro Série A (Brasil)",
    "ARG1": "Torneo Apertura (Argentina)",
    "MEX1": "Liga MX Clausura (Meksiko)",
    "MLS1": "Major League Soccer (Amerika Serikat)",
    "COL1": "Liga Kolombia (Kolombia)",   # nama netral: tidak tersedia di data
    "JAP1": "J1 League (Jepang)",
    "RSK1": "K League 1 (Korea Selatan)",
    "SA1": "Saudi Pro League (Arab Saudi)",
    "AUS1": "A-League Men (Australia)",
}
LIGA_TOP5 = ["GB1", "ES1", "IT1", "L1", "FR1"]   # dipakai untuk ringkasan cakupan
LIGA_TOP7 = LIGA_TOP5 + ["PO1", "NL1"]

klub = pd.read_csv(OLAHAN / "klub.csv")
pemain = pd.read_csv(OLAHAN / "pemain.csv")
transfer = pd.read_csv(OLAHAN / "transfer.csv")

# --- 1. Label yang mudah dibaca -----------------------------------------
klub["konfederasi"] = klub["konfederasi"].map(KONFEDERASI)
klub["liga"] = klub["liga_id"].map(LABEL_LIGA)
pemain["posisi"] = pemain["posisi"].map(POSISI)
# Nilai yang tidak ada di kamus menjadi NaN dan akan dibuang diam-diam oleh groupby.
assert klub["liga"].notna().all(), "Ada liga_id tanpa label di LABEL_LIGA"
assert klub["konfederasi"].notna().all(), "Ada konfederasi tanpa label di KONFEDERASI"
assert pemain["posisi"].notna().all(), "Ada posisi tanpa label di POSISI"

# --- 2. hierarki.csv ------------------------------------------------------
hierarki = (
    pemain.merge(klub, on="club_id", validate="many_to_one")
    .groupby(["konfederasi", "liga", "klub", "posisi"], as_index=False)
    .agg(nilai_pasar_eur=("nilai_pasar_eur", "sum"),
         jumlah_pemain=("player_id", "size"))
)

# --- 3. edges_klub.csv ----------------------------------------------------
# Bobot utama = jumlah transfer, karena sebagian besar transfer tanpa biaya
# atau biayanya kosong.
transfer["berbayar"] = transfer["biaya_eur"] > 0
edges_klub = (
    transfer.groupby(["dari_club_id", "ke_club_id"], as_index=False)
    .agg(jumlah_transfer=("player_id", "size"),
         jumlah_berbayar=("berbayar", "sum"),
         total_biaya_eur=("biaya_eur", "sum"))
)

# --- 4. nodes_klub.csv ----------------------------------------------------
# Node = klub yang muncul minimal sekali di transfer 25/26.
# Nilai pasar klub = jumlah nilai pasar pemainnya, untuk membandingkan peran
# perantara dengan kekayaan skuad.
nilai_klub = pemain.groupby("club_id")["nilai_pasar_eur"].sum()
id_node = set(edges_klub["dari_club_id"]) | set(edges_klub["ke_club_id"])
nodes_klub = klub[klub["club_id"].isin(id_node)].copy()
nodes_klub["nilai_pasar_eur"] = (nodes_klub["club_id"].map(nilai_klub)
                                 .fillna(0))

# --- 5. edges_liga.csv ----------------------------------------------------
liga_klub = klub.set_index("club_id")["liga_id"]
transfer["dari_liga_id"] = transfer["dari_club_id"].map(liga_klub)
transfer["ke_liga_id"] = transfer["ke_club_id"].map(liga_klub)
edges_liga = (
    transfer.groupby(["dari_liga_id", "ke_liga_id"], as_index=False)
    .agg(jumlah_transfer=("player_id", "size"),
         jumlah_berbayar=("berbayar", "sum"),
         total_biaya_eur=("biaya_eur", "sum"))
)
label_liga = klub.drop_duplicates("liga_id").set_index("liga_id")["liga"]
edges_liga.insert(2, "dari_liga", edges_liga["dari_liga_id"].map(label_liga))
edges_liga.insert(3, "ke_liga", edges_liga["ke_liga_id"].map(label_liga))

# --- 6. Simpan ------------------------------------------------------------
hierarki.to_csv(OLAHAN / "hierarki.csv", index=False, lineterminator="\n")
nodes_klub.to_csv(OLAHAN / "nodes_klub.csv", index=False, lineterminator="\n")
edges_klub.to_csv(OLAHAN / "edges_klub.csv", index=False, lineterminator="\n")
edges_liga.to_csv(OLAHAN / "edges_liga.csv", index=False, lineterminator="\n")

# --- 7. Ringkasan untuk dicek ---------------------------------------------
print(f"hierarki.csv   : {len(hierarki)} baris, "
      f"{hierarki['klub'].nunique()} klub, "
      f"{hierarki['jumlah_pemain'].sum()} pemain, "
      f"total EUR {hierarki['nilai_pasar_eur'].sum() / 1e9:.1f} miliar")
print(f"nodes_klub.csv : {len(nodes_klub)} klub")
print(f"edges_klub.csv : {len(edges_klub)} pasangan klub, "
      f"{edges_klub['jumlah_transfer'].sum()} transfer")
diagonal = edges_liga["dari_liga_id"] == edges_liga["ke_liga_id"]
print(f"edges_liga.csv : {len(edges_liga)} pasangan liga, "
      f"di dalam liga {edges_liga.loc[diagonal, 'jumlah_transfer'].sum()}, "
      f"antarliga {edges_liga.loc[~diagonal, 'jumlah_transfer'].sum()}")

# Ukuran cakupan node-link: hanya transfer yang kedua klubnya ada di daftar liga.
for nama, daftar in [("5 liga top", LIGA_TOP5), ("7 liga", LIGA_TOP7)]:
    s = transfer[transfer["dari_liga_id"].isin(daftar)
                 & transfer["ke_liga_id"].isin(daftar)]
    n_node = len(set(s["dari_club_id"]) | set(s["ke_club_id"]))
    n_edge = s.groupby(["dari_club_id", "ke_club_id"]).ngroups
    print(f"Cakupan {nama:10s}: {n_node} klub, {len(s)} transfer, {n_edge} edge")
