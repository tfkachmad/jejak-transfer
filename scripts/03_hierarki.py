"""
Visualisasi hierarkis.

Empat teknik dari data yang sama (data_olahan/hierarki.csv):
    treemap, sunburst, icicle  → Plotly, disimpan .html (interaktif) dan .png
    circle packing             → circlify + matplotlib, disimpan .png

Semua teknik memakai hierarki Semua liga → konfederasi → liga → klub (→ posisi
di versi HTML), ukuran = total nilai pasar pemain, warna = konfederasi.
Ringkasan angka untuk slide disimpan di output/tabel/.

Jalankan dari folder proyek:
    python scripts/03_hierarki.py
"""
import sys
from pathlib import Path

import circlify
import matplotlib.pyplot as plt
import pandas as pd
import plotly.express as px

import tema

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
OUT = ROOT / "output" / "hierarki"
TABEL = ROOT / "output" / "tabel"

WARNA = {**tema.KONFEDERASI, "(?)": tema.GARIS}  # "(?)" = simpul akar campuran
h = pd.read_csv(OLAHAN / "hierarki.csv")
JUMLAH_KLUB = h["klub"].nunique()
SUMBER = ("Sumber: Transfermarkt via Kaggle (davidcariboo/player-scores). Nilai pasar "
          + f"{h['jumlah_pemain'].sum():,}".replace(",", ".")  # format Indonesia
          + f" pemain aktif di {JUMLAH_KLUB} klub divisi utama, 2025/26.")
JUDUL = "Sebaran nilai pasar pemain: konfederasi → liga → klub"
# Keterangan warna: irisan Asia terlalu kecil untuk memuat label sendiri,
# jadi identitas warna ditulis di subjudul (tidak bergantung pada warna saja).
KETERANGAN = " ".join(f"<span style='color:{w}'>■</span> {k}"
                      for k, w in WARNA.items() if k != "(?)")
UKURAN_PNG = dict(width=1600, height=900, scale=2)

h["akar"] = "Semua liga"
h["nilai_juta"] = h["nilai_pasar_eur"] / 1e6
# Nama klub panjang dipecah dua baris agar tetap muat sebagai label
# (mis. "Atlético<br>de Madrid", jawaban pertanyaan uji perbandingan).
h["klub_label"] = h["klub"].where(h["klub"].str.len() <= 12,
                                  h["klub"].str.replace(" ", "<br>", n=1))
PATH = ["akar", "konfederasi", "liga", "klub_label", "posisi"]

OUT.mkdir(parents=True, exist_ok=True)
TABEL.mkdir(parents=True, exist_ok=True)


# --- 1. Treemap, sunburst, icicle (Plotly) --------------------------------
def simpan_plotly(fig, nama, kedalaman_png):
    """Rapikan tampilan, lalu simpan versi HTML (bisa drill-down) dan PNG."""
    fig.update_traces(
        texttemplate="<b>%{label}</b><br>€%{value:,.0f} jt · %{percentRoot:.1%}",
        hovertemplate=("<b>%{label}</b><br>Nilai pasar: €%{value:,.0f} juta"
                       "<br>%{percentParent:.1%} dari %{parent}"
                       "<br>%{percentRoot:.1%} dari total<extra></extra>"),
        marker_line_color=tema.LATAR,
    )
    fig.update_layout(
        title=dict(text=f"{JUDUL}<br><sup>{KETERANGAN}   ·   {SUMBER}</sup>",
                   x=0.01),
        separators=",.",  # format angka Indonesia: 1.234,5
        font=dict(family="Segoe UI, sans-serif", color=tema.TINTA),
        paper_bgcolor=tema.LATAR,
        margin=dict(t=90, l=10, r=10, b=10),
        uniformtext=dict(minsize=10, mode="hide"),  # label yang tak muat disembunyikan
    )
    fig.update_traces(maxdepth=3)  # HTML: klik untuk turun ke klub dan posisi
    fig.write_html(OUT / f"{nama}.html", include_plotlyjs="cdn")
    tema.rapikan_html(OUT / f"{nama}.html", f"{nama[3:].capitalize()}: {JUDUL}")
    fig.update_traces(maxdepth=kedalaman_png)
    fig.write_image(OUT / f"{nama}.png", **UKURAN_PNG)


argumen = dict(path=PATH, values="nilai_juta", color="konfederasi",
               color_discrete_map=WARNA)
simpan_plotly(px.treemap(h, **argumen), "01_treemap", kedalaman_png=4)
simpan_plotly(px.sunburst(h, **argumen), "02_sunburst", kedalaman_png=4)
simpan_plotly(px.icicle(h, **argumen), "03_icicle", kedalaman_png=4)

# --- 2. Circle packing (circlify + matplotlib) ----------------------------
# Tiga level di bawah akar (konfederasi → liga → klub); posisi tidak ikut
# karena 2.213 lingkaran tidak terbaca pada gambar statis.
klub = h.groupby(["konfederasi", "liga", "klub"], as_index=False)["nilai_juta"].sum()
data = [
    {"id": konf, "datum": gk["nilai_juta"].sum(), "children": [
        {"id": liga, "datum": gl["nilai_juta"].sum(), "children": [
            {"id": r.klub, "datum": r.nilai_juta} for r in gl.itertuples()]}
        for liga, gl in gk.groupby("liga")]}
    for konf, gk in klub.groupby("konfederasi")
]
lingkaran = circlify.circlify(data, show_enclosure=False)

total = klub["nilai_juta"].sum()
nilai_konf = klub.groupby("konfederasi")["nilai_juta"].sum()
liga_besar = set(klub.groupby("liga")["nilai_juta"].sum().nlargest(8).index)
# Label: 10 klub terbesar + 3 klub terbesar LaLiga. Yang terakhir menjawab
# pertanyaan uji perbandingan teknik ("klub mana ketiga termahal di LaLiga?").
klub_besar = (set(klub.nlargest(10, "nilai_juta")["klub"])
              | set(klub[klub["liga"] == "LaLiga (Spanyol)"]
                    .nlargest(3, "nilai_juta")["klub"]))
# Setiap lingkaran (konfederasi, liga, klub) diwarnai sesuai konfederasinya.
konf_dari = {**{k: k for k in nilai_konf.index},
             **dict(zip(klub["liga"], klub["konfederasi"])),
             **dict(zip(klub["klub"], klub["konfederasi"]))}


def format_angka_id(x, desimal=1):
    """Format angka Indonesia: koma desimal, titik ribuan."""
    return f"{x:,.{desimal}f}".replace(",", "_").replace(".", ",").replace("_", ".")


fig, ax = plt.subplots(figsize=(16, 9), dpi=200)
fig.patch.set_facecolor(tema.LATAR)
ax.axis("off")
LABEL_PENDEK = {"Campeonato Brasileiro Série A (Brasil)": "Série A Brasil"}
# Posisi label diatur khusus agar tidak menimpa lingkaran tetangga.
LABEL_DI_BAWAH = {"Campeonato Brasileiro Série A (Brasil)"}
LABEL_DI_ATAS = {"Asia"}
for c in lingkaran:
    nama = c.ex["id"]
    alpha = {1: 0.10, 2: 0.25, 3: 0.85}[c.level]  # makin dalam makin pekat
    ax.add_patch(plt.Circle((c.x, c.y), c.r, facecolor=WARNA[konf_dari[nama]],
                            alpha=alpha, edgecolor=tema.LATAR, linewidth=0.6))
    if c.level == 2 and nama in liga_besar:
        bawah = nama in LABEL_DI_BAWAH
        ax.annotate(LABEL_PENDEK.get(nama, nama.split(" (")[0]),
                    (c.x, c.y - c.r if bawah else c.y + c.r), ha="center",
                    va="top" if bawah else "bottom", fontsize=8, color=tema.TINTA_2)
    elif c.level == 1:
        # Nama konfederasi ditulis di lingkarannya: warna Eropa dan Asia mirip
        # bagi pembaca tritanopia.
        atas = nama in LABEL_DI_ATAS
        ax.annotate(nama, (c.x, c.y + c.r if atas else c.y - c.r), ha="center",
                    va="bottom" if atas else "top", fontsize=11,
                    fontweight="bold", color=tema.TINTA)
    if c.level == 3 and nama in klub_besar:
        # Nama dipecah dua baris dan ukuran huruf mengikuti jari-jari,
        # supaya label tidak meluber keluar lingkaran.
        ax.annotate(nama.replace(" ", "\n", 1), (c.x, c.y), ha="center",
                    va="center", fontsize=c.r * 95, color="#ffffff",
                    linespacing=0.9)

# Batas gambar mengikuti lingkaran konfederasi (bukan lingkaran satuan).
luar = [c for c in lingkaran if c.level == 1]
ax.set_xlim(min(c.x - c.r for c in luar) - 0.02, max(c.x + c.r for c in luar) + 0.02)
ax.set_ylim(min(c.y - c.r for c in luar) - 0.08, max(c.y + c.r for c in luar) + 0.04)
ax.set_aspect("equal")
fig.suptitle(JUDUL, x=0.01, ha="left", fontsize=15, color=tema.TINTA)
fig.text(0.01, 0.935, SUMBER, fontsize=9, color=tema.TINTA_2)
fig.legend(handles=[plt.Line2D([], [], marker="o", linestyle="", markersize=9,
                               color=WARNA[k],
                               label=f"{k}: €{format_angka_id(nilai_konf[k] / 1e3)} M "
                                     f"({format_angka_id(nilai_konf[k] / total * 100, 0)}%)")
                    for k in ["Eropa", "Amerika", "Asia"]],
           loc="upper right", bbox_to_anchor=(0.99, 0.9), frameon=False,
           ncol=1, fontsize=10)
fig.text(0.99, 0.02, "Label: 8 liga dan 10 klub dengan nilai pasar terbesar, ditambah 3 klub terbesar LaLiga. M = miliar EUR.",
         ha="right", fontsize=8, color=tema.TINTA_3)
fig.savefig(OUT / "04_circle_packing.png", facecolor=fig.get_facecolor(),
            bbox_inches="tight")
plt.close(fig)

# --- 3. Ringkasan angka untuk slide dan pertanyaan uji ---------------------
liga = (h.groupby(["konfederasi", "liga"], as_index=False)
        .agg(nilai_juta=("nilai_juta", "sum"), jumlah_klub=("klub", "nunique"),
             jumlah_pemain=("jumlah_pemain", "sum"))
        .sort_values("nilai_juta", ascending=False))
liga["porsi_total"] = liga["nilai_juta"] / total
liga.to_csv(TABEL / "hierarki_nilai_per_liga.csv", index=False, lineterminator="\n")

posisi = h.pivot_table(index="konfederasi", columns="posisi",
                       values="nilai_juta", aggfunc="sum")
posisi = posisi.div(posisi.sum(axis=1), axis=0)
posisi.to_csv(TABEL / "hierarki_porsi_posisi_per_konfederasi.csv", lineterminator="\n")

konf = h.groupby("konfederasi")["nilai_juta"].sum() / total
top10 = klub.nlargest(10, "nilai_juta")["nilai_juta"].sum() / total
laliga = klub[klub["liga"] == "LaLiga (Spanyol)"].nlargest(3, "nilai_juta")
print("Porsi konfederasi:", (konf * 100).round(1).to_dict())
print("5 liga terbesar:\n" + liga.head(5)[["liga", "nilai_juta", "porsi_total"]]
      .to_string(index=False))
print(f"Porsi 10 klub terbesar: {top10:.1%} (dari {JUMLAH_KLUB} klub)")
print("Pertanyaan uji – 3 klub terbesar LaLiga:\n"
      + laliga[["klub", "nilai_juta"]].to_string(index=False))
print("Porsi posisi per konfederasi (%):\n" + (posisi * 100).round(1).to_string())
