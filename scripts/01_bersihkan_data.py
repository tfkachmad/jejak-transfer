"""
Pembersihan data.

Membaca data mentah di dataset/ (tidak diubah) dan menulis tiga tabel bersih
ke data_olahan/:
    klub.csv      klub aktif 2025/26 beserta liga dan konfederasinya
    pemain.csv    pemain aktif yang punya nilai pasar, di klub aktif; klubnya
                  diambil dari kejadian terakhir musim 25/26 bila ada, dan
                  pemain yang pindah ke klub di luar cakupan selama 25/26 dibuang
    transfer.csv  transfer musim 25/26 antar-klub aktif, tanpa kepulangan pinjaman

Jalankan dari folder proyek:
    python scripts/01_bersihkan_data.py
"""
import sys
from pathlib import Path

import pandas as pd

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
MENTAH = ROOT / "dataset"
OLAHAN = ROOT / "data_olahan"

MUSIM_AKTIF = 2025           # klub dan pemain yang masih aktif
MUSIM_TRANSFER = "25/26"     # satu musim lengkap, sezaman dengan nilai pasar
TANGGAL_DATA = "2026-07-06"  # batas mutakhir dataset (pembaruan dihentikan)
# Musim 2025/26 menurut tanggal. Kepulangan pinjaman akhir musim tercatat 30 Juni 2026
# (750 pemain, misalnya Rashford dari Barcelona); pemain itu bermain musim ini di klub
# peminjam, jadi tanggal itu sudah dihitung sebagai awal musim berikutnya.
MULAI_MUSIM, AKHIR_MUSIM = "2025-07-01", "2026-06-29"
BATAS_HARI_PINJAMAN = 731    # selang maksimum keberangkatan–kepulangan (2 tahun)

# --- 1. Liga --------------------------------------------------------------
liga = pd.read_csv(MENTAH / "competitions.csv")
liga = liga[liga["type"] == "domestic_league"]

# COL1 dipakai di clubs.csv tetapi tidak ada di competitions.csv.
# Negara dan konfederasi diambil dari countries.csv (Colombia, id 83, amerika).
# Nama liga tidak tersedia di data, jadi diberi nama netral.
col1 = pd.DataFrame([{
    "competition_id": "COL1",
    "name": "liga-colombia",
    "country_name": "Colombia",
    "confederation": "amerika",
}])
liga = pd.concat([liga, col1], ignore_index=True)
liga = liga[["competition_id", "name", "country_name", "confederation"]].rename(
    columns={
        "competition_id": "liga_id",
        "name": "liga",
        "country_name": "negara",
        "confederation": "konfederasi",
    }
)

# --- 2. Klub aktif --------------------------------------------------------
klub = pd.read_csv(MENTAH / "clubs.csv")
klub = klub[klub["last_season"] == MUSIM_AKTIF]
klub = klub[["club_id", "name", "domestic_competition_id"]].rename(
    columns={"name": "klub", "domestic_competition_id": "liga_id"}
)
klub = klub.merge(liga, on="liga_id", how="left", validate="many_to_one")
klub_aktif = set(klub["club_id"])

# --- 3. Pemain ------------------------------------------------------------
# Punya nilai pasar, masih aktif, dan klubnya termasuk klub aktif.
pemain = pd.read_csv(MENTAH / "players.csv")
pemain = pemain[
    pemain["market_value_in_eur"].notna()
    & (pemain["last_season"] == MUSIM_AKTIF)
    & pemain["current_club_id"].isin(klub_aktif)
]
pemain = pemain[["player_id", "name", "current_club_id", "position",
                 "market_value_in_eur"]].rename(columns={
    "name": "pemain",
    "current_club_id": "club_id",
    "position": "posisi",
    "market_value_in_eur": "nilai_pasar_eur",
})

# --- 4. Transfer ----------------------------------------------------------
transfer = pd.read_csv(MENTAH / "transfers.csv", parse_dates=["transfer_date"])


def tandai_kepulangan(t):
    """Tandai kepulangan pinjaman; t harus terurut per pemain dan tanggal.

    Data tidak punya penanda pinjaman, jadi dipakai aturan: transfer tanpa biaya
    B→A dianggap kepulangan jika membalik keberangkatan A→B yang (1) juga tanpa
    biaya, (2) belum pernah dibalik, dan (3) terjadi paling lama dua tahun
    sebelumnya. Keberangkatan dicari di seluruh riwayat pemain, bukan hanya di
    baris sebelumnya, karena bisa ada transfer lain di antaranya (termasuk pada
    tanggal yang sama).
    """
    hasil = []
    pemain_ini, terbuka = None, {}  # (asal, tujuan) → tanggal keberangkatan
    for pid, tanggal, asal, tujuan, biaya in zip(
            t["player_id"], t["transfer_date"], t["from_club_id"],
            t["to_club_id"], t["transfer_fee"]):
        if pid != pemain_ini:
            pemain_ini, terbuka = pid, {}
        berbayar = biaya > 0
        berangkat = terbuka.get((tujuan, asal))
        pulang = (not berbayar and bool(berangkat)
                  and (tanggal - berangkat[-1]).days <= BATAS_HARI_PINJAMAN)
        if pulang:
            berangkat.pop()
        elif not berbayar:
            terbuka.setdefault((asal, tujuan), []).append(tanggal)
        hasil.append(pulang)
    return hasil


def urut_sehari(t):
    """Nomor urut transfer seorang pemain di hari yang sama.

    Urutan baris di CSV tidak selalu kronologis bila ada beberapa transfer pada
    tanggal yang sama (misalnya pulang dari pinjaman lalu langsung dijual).
    Transfer dirangkai: tujuan satu transfer menjadi asal transfer berikutnya.
    Yang pertama berangkat dari klub tempat pemain berada sebelum hari itu, atau
    bila tidak ada, dari klub yang bukan tujuan transfer lain hari itu.
    t harus terurut per pemain dan tanggal.
    """
    nomor = pd.Series(0, index=t.index)
    # Klub tempat pemain berada sebelum transfer: tujuan baris sebelumnya, pemain yang sama.
    sebelumnya = t["to_club_id"].shift().where(t["player_id"].shift() == t["player_id"])
    kembar = t[t.duplicated(["player_id", "transfer_date"], keep=False)]
    for _, g in kembar.groupby(["player_id", "transfer_date"], sort=False):
        sisa = list(g.index)
        tempat = sebelumnya[sisa[0]]
        tujuan_lain = set(g["to_club_id"])
        awal = next((i for i in sisa if g.at[i, "from_club_id"] == tempat),
                    next((i for i in sisa if g.at[i, "from_club_id"] not in tujuan_lain), sisa[0]))
        urutan = [awal]
        sisa.remove(awal)
        while sisa:
            lanjut = next((i for i in sisa if g.at[i, "from_club_id"] == g.at[urutan[-1], "to_club_id"]), sisa[0])
            urutan.append(lanjut)
            sisa.remove(lanjut)
        nomor[urutan] = range(len(urutan))
    return nomor


# Dihitung dari riwayat penuh tiap pemain SEBELUM filter musim, agar pinjaman
# yang berangkat musim lalu juga terdeteksi.
transfer = transfer.sort_values(["player_id", "transfer_date"], kind="stable")
transfer["urut_sehari"] = urut_sehari(transfer)
transfer = transfer.sort_values(["player_id", "transfer_date", "urut_sehari"], kind="stable")
transfer["kaki_pulang"] = tandai_kepulangan(transfer)

# Kejadian terakhir tiap pemain di data mentah sampai batas data (semua musim, semua
# klub, termasuk kepulangan pinjaman), untuk langkah 5.
mentah_terakhir = (transfer[transfer["transfer_date"] <= TANGGAL_DATA]
                   .groupby("player_id").tail(1).set_index("player_id"))

# Musim 25/26, tidak bertanggal di masa depan, kedua klub aktif,
# bukan transfer ke klub yang sama.
transfer = transfer[
    (transfer["transfer_season"] == MUSIM_TRANSFER)
    & (transfer["transfer_date"] <= TANGGAL_DATA)
    & transfer["from_club_id"].isin(klub_aktif)
    & transfer["to_club_id"].isin(klub_aktif)
    & (transfer["from_club_id"] != transfer["to_club_id"])
]
jumlah_kaki_pulang = int(transfer["kaki_pulang"].sum())
transfer = transfer[~transfer["kaki_pulang"]]
transfer = transfer[["player_id", "player_name", "transfer_date",
                     "from_club_id", "to_club_id", "transfer_fee"]].rename(
    columns={
        "player_name": "pemain",
        "transfer_date": "tanggal",
        "from_club_id": "dari_club_id",
        "to_club_id": "ke_club_id",
        "transfer_fee": "biaya_eur",
    }
)

# --- 5. Klub pemain dari kejadian terakhir --------------------------------
# players.csv masih mencatat sebagian pemain di klub lamanya walau mereka sudah
# pindah selama 2025/26 (misalnya Senne Lammens masih di Royal Antwerp). Yang
# dipakai adalah kejadian terakhir pemain di data mentah, bila terjadi selama
# musim 2025/26 (1 Juli 2025 sampai 29 Juni 2026) dan tujuannya berbeda dengan
# catatan klubnya. Kejadian itu bisa transfer biasa atau kepulangan pinjaman.
#   - Tujuan termasuk klub aktif: klub pemain diganti dengan tujuan itu.
#   - Tujuan di luar cakupan (tim cadangan, divisi dua, liga lain): pemain
#     dibuang, karena nilainya tidak lagi milik klub mana pun di cakupan.
# Pemain yang bergerak lagi sesudahnya tetap memakai catatan klub
# Transfermarkt; kejadian terakhir yang dibaca adalah kejadian terakhirnya.
akhir_musim = mentah_terakhir.reindex(pemain["player_id"])
akhir_musim.index = pemain.index
tujuan = akhir_musim["to_club_id"]
berubah = (
    akhir_musim["transfer_date"].between(MULAI_MUSIM, AKHIR_MUSIM)
    & tujuan.notna()
    & (tujuan != pemain["club_id"])
)
pindah = berubah & tujuan.isin(klub_aktif)
keluar = berubah & ~tujuan.isin(klub_aktif)
total_nilai = pemain["nilai_pasar_eur"].sum()
jumlah_pindah, porsi_pindah = int(pindah.sum()), pemain.loc[pindah, "nilai_pasar_eur"].sum() / total_nilai
jumlah_keluar, porsi_keluar = int(keluar.sum()), pemain.loc[keluar, "nilai_pasar_eur"].sum() / total_nilai
pemain.loc[pindah, "club_id"] = tujuan[pindah].astype(int)
pemain = pemain[~keluar]

# --- 6. Simpan ------------------------------------------------------------
OLAHAN.mkdir(exist_ok=True)
klub.to_csv(OLAHAN / "klub.csv", index=False, lineterminator="\n")
pemain.to_csv(OLAHAN / "pemain.csv", index=False, lineterminator="\n")
transfer.to_csv(OLAHAN / "transfer.csv", index=False, lineterminator="\n")

# --- 7. Ringkasan untuk dicek ---------------------------------------------
node = set(transfer["dari_club_id"]) | set(transfer["ke_club_id"])
nilai_konf = (pemain.merge(klub, on="club_id")
              .groupby("konfederasi")["nilai_pasar_eur"].sum() / 1e9)
print(f"Klub aktif          : {len(klub)}  (tanpa liga: {klub['liga'].isna().sum()})")
print(f"Pemain              : {len(pemain)}  (klub diganti dari kejadian terakhir: "
      f"{jumlah_pindah}, {porsi_pindah:.1%} nilai pasar; keluar cakupan dibuang: "
      f"{jumlah_keluar}, {porsi_keluar:.1%})")
print(f"Transfer {MUSIM_TRANSFER}      : {len(transfer)}  (node klub: {len(node)}, "
      f"kepulangan pinjaman dibuang: {jumlah_kaki_pulang})")
print("Nilai pasar per konfederasi (miliar EUR):")
print(nilai_konf.round(1).to_string())
