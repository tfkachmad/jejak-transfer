"""
Analisis tambahan: arus biaya transfer antarliga.

Saldo pemain hanya menghitung JUMLAH pemain, sehingga bisa
menyesatkan soal siapa pembeli dan penjual. Di sini dihitung saldo UANG dari
transfer berbayar (biaya > 0). Pemain mengalir dari penjual ke pembeli; uang
mengalir sebaliknya.

    saldo_pemain = pemain masuk − pemain keluar   (antarliga)
    saldo_uang   = uang masuk (penjualan) − uang keluar (pembelian)   (antarliga)

Output:
    output/tabel/biaya_liga.csv          pendapatan, belanja, saldo per liga
    output/tabel/biaya_klub.csv          pendapatan, belanja, saldo per klub (semua transfer berbayar)
    output/jaringan/08_kuadran_pemain_uang.png/.html   scatter kuadran per liga

Jalankan dari folder proyek:
    python scripts/07_arus_biaya.py
"""
import sys
from pathlib import Path

import pandas as pd
import plotly.graph_objects as go

import tema

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
TABEL = ROOT / "output" / "tabel"
OUT = ROOT / "output" / "jaringan"

WARNA = tema.KONFEDERASI

transfer = pd.read_csv(OLAHAN / "transfer.csv")
klub = pd.read_csv(TABEL / "jaringan_ukuran_klub.csv").set_index("club_id")
liga_ukuran = pd.read_csv(TABEL / "jaringan_ukuran_liga.csv").set_index("liga")

bayar = transfer[transfer["biaya_eur"] > 0].copy()
bayar["dari_liga"] = bayar["dari_club_id"].map(klub["liga"])
bayar["ke_liga"] = bayar["ke_club_id"].map(klub["liga"])

# --- 1. Saldo uang per liga (antarliga) -----------------------------------
antar = bayar[bayar["dari_liga"] != bayar["ke_liga"]]
SUMBER = ("Sumber: Transfermarkt via Kaggle (davidcariboo/player-scores). Transfer antarliga "
          "musim 2025/26 tanpa kepulangan pinjaman; uang = "
          + f"{len(antar):,}".replace(",", ".") + " transfer berbayar (€"
          + f"{antar['biaya_eur'].sum() / 1e9:.2f}".replace(".", ",") + " M).")
liga = pd.DataFrame({
    "pendapatan_juta": antar.groupby("dari_liga")["biaya_eur"].sum() / 1e6,  # menjual
    "belanja_juta": antar.groupby("ke_liga")["biaya_eur"].sum() / 1e6,       # membeli
}).fillna(0)
liga["saldo_uang_juta"] = liga["pendapatan_juta"] - liga["belanja_juta"]
liga["saldo_pemain"] = liga_ukuran["saldo"]
liga["konfederasi"] = klub.drop_duplicates("liga").set_index("liga")["konfederasi"]
liga["label"] = liga.index.str.extract(r"\((.*)\)$", expand=False)
liga = liga.sort_values("saldo_uang_juta")

# --- 2. Saldo uang per klub (semua transfer berbayar, termasuk dalam liga) --
per_klub = pd.DataFrame({
    "pendapatan_juta": bayar.groupby("dari_club_id")["biaya_eur"].sum() / 1e6,
    "belanja_juta": bayar.groupby("ke_club_id")["biaya_eur"].sum() / 1e6,
}).fillna(0)
per_klub["saldo_uang_juta"] = per_klub["pendapatan_juta"] - per_klub["belanja_juta"]
per_klub = (klub[["klub", "liga", "saldo", "betweenness"]].rename(columns={"saldo": "saldo_pemain"})
            .join(per_klub, how="right").sort_values("saldo_uang_juta"))

# --- 3. Scatter kuadran ---------------------------------------------------
# Label selektif: hanya liga yang menonjol (|saldo pemain| ≥ 15 atau
# |saldo uang| ≥ €100 jt). Liga lain tetap terbaca lewat hover dan tabel.
menonjol = (liga["saldo_pemain"].abs() >= 15) | (liga["saldo_uang_juta"].abs() >= 100)
liga["label_grafik"] = liga["label"].where(menonjol, "")
fig = go.Figure()
for konf, g in liga.groupby("konfederasi"):
    fig.add_trace(go.Scatter(
        x=g["saldo_pemain"], y=g["saldo_uang_juta"], mode="markers+text", name=konf,
        text=g["label_grafik"], hovertext=g["label"], textposition="top center",
        textfont=dict(size=11),
        marker=dict(size=11, color=WARNA[konf], symbol=tema.BENTUK_KONFEDERASI[konf],
                    line=dict(color=tema.LATAR, width=2)),
        customdata=g[["pendapatan_juta", "belanja_juta"]],
        hovertemplate=("<b>%{hovertext}</b><br>saldo pemain: %{x}<br>saldo uang: €%{y:,.0f} jt"
                       "<br>pendapatan €%{customdata[0]:,.0f} jt · belanja €%{customdata[1]:,.0f} jt"
                       "<extra></extra>"),
    ))
for x, y, teks, anchor in [
    (1, 1, "Pemain masuk, uang masuk", ("right", "top")),
    (0, 1, "Pemain keluar, uang masuk<br><b>pengekspor</b>", ("left", "top")),
    (0, 0, "Pemain keluar, uang keluar", ("left", "bottom")),
    (1, 0, "Pemain masuk, uang keluar<br><b>pembeli</b>", ("right", "bottom")),
]:
    fig.add_annotation(x=x, y=y, xref="paper", yref="paper", text=teks, showarrow=False,
                       xanchor=anchor[0], yanchor=anchor[1], align=anchor[0],
                       font=dict(size=11, color=tema.TINTA_3))
inggris = liga.loc["Premier League (Inggris)"]
# Kalimat anotasi hanya benar bila kedua saldo negatif.
assert inggris["saldo_pemain"] < 0 and inggris["saldo_uang_juta"] < 0, "Perbarui anotasi Inggris"
fig.add_annotation(
    x=inggris["saldo_pemain"], y=inggris["saldo_uang_juta"], ax=120, ay=-40,
    text=(f"Inggris melepas {-inggris['saldo_pemain']:.0f} pemain lebih banyak,<br>"
          "tetapi membayar €"
          + f"{-inggris['saldo_uang_juta']:,.0f}".replace(",", ".")  # format Indonesia
          + " jt lebih banyak"),
    showarrow=True, arrowcolor=tema.TINTA_3, font=dict(size=11), align="left", xanchor="left")
fig.add_hline(y=0, line=dict(color=tema.ABU, width=1))
fig.add_vline(x=0, line=dict(color=tema.ABU, width=1))
fig.update_layout(
    title=dict(text="Peran liga di pasar transfer: arus pemain vs arus uang"
                    f"<br><sup>{SUMBER}</sup>", x=0.01),
    xaxis=dict(title="Saldo pemain antarliga (masuk − keluar)", zeroline=False,
               gridcolor=tema.GARIS),
    yaxis=dict(title="Saldo uang antarliga (penjualan − pembelian), juta €",
               zeroline=False, gridcolor=tema.GARIS),
    separators=",.", paper_bgcolor=tema.LATAR, plot_bgcolor=tema.LATAR,
    font=dict(family="Segoe UI, sans-serif", color=tema.TINTA),
    legend=dict(title="Konfederasi", orientation="h", x=1, xanchor="right", y=1.08),
    margin=dict(t=100, l=80, r=30, b=60),
)

# --- 4. Simpan ------------------------------------------------------------
TABEL.mkdir(parents=True, exist_ok=True)
liga.to_csv(TABEL / "biaya_liga.csv", lineterminator="\n")
per_klub.to_csv(TABEL / "biaya_klub.csv", lineterminator="\n")
fig.write_html(OUT / "08_kuadran_pemain_uang.html", include_plotlyjs="cdn")
tema.rapikan_html(OUT / "08_kuadran_pemain_uang.html", "Peran liga: arus pemain dan arus uang")
fig.write_image(OUT / "08_kuadran_pemain_uang.png", width=1600, height=900, scale=2)

# --- 5. Ringkasan untuk dicek ---------------------------------------------
print(f"Transfer berbayar: {len(bayar)} (€{bayar['biaya_eur'].sum() / 1e9:.2f} M), "
      f"antarliga {len(antar)} (€{antar['biaya_eur'].sum() / 1e9:.2f} M)")
print(f"Cek: total saldo uang antarliga = {liga['saldo_uang_juta'].sum():.6f} (harus 0)")
kuadran = pd.crosstab(liga["saldo_pemain"] > 0, liga["saldo_uang_juta"] > 0)
print("Jumlah liga per kuadran (baris: pemain masuk bersih?, kolom: uang masuk bersih?):\n"
      + kuadran.to_string())
kol = ["klub", "liga", "saldo_pemain", "pendapatan_juta", "belanja_juta", "saldo_uang_juta"]
print("10 klub belanja bersih terbesar:\n" + per_klub.head(10)[kol].round(1).to_string(index=False))
print("10 klub pendapatan bersih terbesar:\n" + per_klub.tail(10)[kol].round(1).to_string(index=False))
