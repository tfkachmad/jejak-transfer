"""
Jaringan tingkat liga: empat teknik dari data yang sama.

Data: data_olahan/edges_liga.csv, hanya transfer ANTARLIGA (diagonal = transfer
di dalam liga tidak digambar sebagai arus). Semua teknik memakai urutan liga
yang sama (per komunitas) dan warna konfederasi liga asal.

Output (output/jaringan/):
    04_matriks.png/.html          adjacency matrix, data penuh
    05_chord_penuh.png            chord, semua arus
    05_chord_top40.png            chord, 40 arus terbesar
    06_sankey_penuh.png/.html     Sankey asal → tujuan, semua arus
    06_sankey_top40.png/.html     Sankey, 40 arus terbesar
    07_arc_penuh.png              arc diagram, semua arus
    07_arc_top40.png              arc diagram, 40 arus terbesar
    output/tabel/jaringan_urutan_liga.csv   urutan dan komunitas tiap liga

Jalankan dari folder proyek:
    python scripts/06_jaringan_liga.py
"""
import sys
from pathlib import Path

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from matplotlib.patches import Arc, PathPatch, Wedge
from matplotlib.path import Path as MPath

import tema

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
TABEL = ROOT / "output" / "tabel"
OUT = ROOT / "output" / "jaringan"
TOP_N = 40  # jumlah arus untuk versi tersaring (sama untuk chord, Sankey, arc)

WARNA = tema.KONFEDERASI
SUMBER = ("Sumber: Transfermarkt via Kaggle (davidcariboo/player-scores). Transfer antarliga "
          "musim 2025/26, tanpa kepulangan pinjaman. Liga ditandai dengan nama negaranya.")
UKURAN_PNG = dict(width=1600, height=900, scale=2)

edges = pd.read_csv(OLAHAN / "edges_liga.csv")
klub = pd.read_csv(TABEL / "jaringan_ukuran_klub.csv")  # label liga sudah rapi

# --- 1. Atribut dan urutan liga -------------------------------------------
# Label singkat = nama negara di dalam kurung, mis. "Premier League (Inggris)" → "Inggris".
liga = klub.drop_duplicates("liga_id").set_index("liga_id")[["liga", "konfederasi"]]
liga["label"] = liga["liga"].str.extract(r"\((.*)\)$")[0]
# Komunitas liga = komunitas Louvain yang paling banyak memuat klubnya.
liga["komunitas"] = klub.groupby("liga_id")["komunitas"].agg(lambda s: s.mode()[0])

antar = edges[edges["dari_liga_id"] != edges["ke_liga_id"]].copy()
volume = (antar.groupby("dari_liga_id")["jumlah_transfer"].sum()
          .add(antar.groupby("ke_liga_id")["jumlah_transfer"].sum(), fill_value=0))
liga["volume_antarliga"] = volume
# Urutan: komunitas (yang volumenya terbesar dulu), lalu volume di dalam komunitas.
vol_kom = liga.groupby("komunitas")["volume_antarliga"].sum()
liga["vol_kom"] = liga["komunitas"].map(vol_kom)
liga = liga.sort_values(["vol_kom", "volume_antarliga"], ascending=False)
urutan = list(liga.index)
posisi = {l: i for i, l in enumerate(urutan)}
antar["i"] = antar["dari_liga_id"].map(posisi)
antar["j"] = antar["ke_liga_id"].map(posisi)
antar["warna"] = antar["dari_liga_id"].map(liga["konfederasi"]).map(WARNA)
top = antar.nlargest(TOP_N, "jumlah_transfer")

OUT.mkdir(parents=True, exist_ok=True)
liga.drop(columns="vol_kom").to_csv(TABEL / "jaringan_urutan_liga.csv", lineterminator="\n")


def tata_plotly(fig, judul):
    fig.update_layout(
        title=dict(text=f"{judul}<br><sup>{SUMBER}</sup>", x=0.01),
        separators=",.", paper_bgcolor=tema.LATAR, plot_bgcolor=tema.LATAR,
        font=dict(family="Segoe UI, sans-serif", color=tema.TINTA, size=11),
    )


def judul_mpl(fig, judul):
    fig.patch.set_facecolor(tema.LATAR)
    fig.suptitle(judul, x=0.01, ha="left", fontsize=15, color=tema.TINTA)
    fig.text(0.01, 0.935, SUMBER, fontsize=9, color=tema.TINTA_2)
    fig.legend(handles=[plt.Line2D([], [], color=w, lw=4, label=f"Asal: {k}")
                        for k, w in WARNA.items()],
               loc="upper right", bbox_to_anchor=(0.99, 0.92), frameon=False, fontsize=9)


# --- 2. Adjacency matrix --------------------------------------------------
label = [liga.at[l, "label"] for l in urutan]
M = np.full((len(urutan), len(urutan)), 0.0)
for r in antar.itertuples():
    M[r.i, r.j] = r.jumlah_transfer
np.fill_diagonal(M, np.nan)  # diagonal = di dalam liga, tidak digambar
fig = go.Figure(go.Heatmap(
    z=M, x=label, y=label, xgap=1, ygap=1,
    colorscale=[[0, tema.LATAR], [0.001, tema.SEKUENSIAL[0]], [0.5, tema.SEKUENSIAL[1]],
                [1, tema.SEKUENSIAL[2]]],
    colorbar=dict(title="Jumlah<br>transfer"),
    hovertemplate="%{y} → %{x}: %{z} transfer<extra></extra>",
))
# Sel diagonal (di dalam liga) digambar abu-abu sebagai lapisan terpisah.
fig.add_trace(go.Heatmap(
    z=np.where(np.eye(len(urutan)) == 1, 1, np.nan), x=label, y=label,
    xgap=1, ygap=1, colorscale=[[0, tema.GARIS], [1, tema.GARIS]],
    showscale=False, hoverinfo="skip",
))
# Garis batas antar-komunitas agar blok terlihat.
batas = [i for i in range(1, len(urutan))
         if liga["komunitas"].iloc[i] != liga["komunitas"].iloc[i - 1]]
for b in batas:
    for kw in (dict(x0=b - 0.5, x1=b - 0.5, y0=-0.5, y1=len(urutan) - 0.5),
               dict(y0=b - 0.5, y1=b - 0.5, x0=-0.5, x1=len(urutan) - 0.5)):
        fig.add_shape(type="line", line=dict(color=tema.TINTA_2, width=1), **kw)
tata_plotly(fig, "Adjacency matrix arus pemain antarliga (baris = asal/penjual, "
                 "kolom = tujuan/pembeli)")
fig.update_layout(
    xaxis=dict(title="Liga tujuan (pembeli)", tickangle=-60, side="bottom",
               showgrid=False, constrain="domain"),
    yaxis=dict(title="Liga asal (penjual)", autorange="reversed", scaleanchor="x",
               showgrid=False, constrain="domain"),
    margin=dict(t=90, l=120, r=40, b=170),
    annotations=[dict(text="Garis = batas komunitas Louvain · sel abu-abu = "
                           "diagonal (di dalam liga, tidak digambar)",
                      x=1, y=-0.16, xref="paper", yref="paper", showarrow=False,
                      xanchor="right", font=dict(size=10, color=tema.TINTA_3))],
)
fig.write_html(OUT / "04_matriks.html", include_plotlyjs="cdn")
tema.rapikan_html(OUT / "04_matriks.html", "Adjacency matrix arus pemain antarliga")
fig.write_image(OUT / "04_matriks.png", width=1600, height=1300, scale=2)


# --- 3. Chord diagram (matplotlib, digambar manual) ------------------------
def chord(data, nama, judul):
    """Busur per liga (panjang ∝ volume antarliga), pita per arus asal→tujuan."""
    vol = (data.groupby("i")["jumlah_transfer"].sum()
           .add(data.groupby("j")["jumlah_transfer"].sum(), fill_value=0))
    celah = 0.012 * 2 * np.pi
    skala = (2 * np.pi - celah * len(vol)) / vol.sum()  # radian per transfer
    mulai, sudut = {}, 0.0
    for i in sorted(vol.index):
        mulai[i] = sudut
        sudut += vol[i] * skala + celah
    # Dalam busur tiap liga: bagian keluar dulu, lalu bagian masuk.
    kursor = dict(mulai)
    seg_keluar, seg_masuk = {}, {}
    for r in data.sort_values(["i", "j"]).itertuples():
        seg_keluar[r.Index] = (kursor[r.i], kursor[r.i] + r.jumlah_transfer * skala)
        kursor[r.i] += r.jumlah_transfer * skala
    for r in data.sort_values(["j", "i"]).itertuples():
        seg_masuk[r.Index] = (kursor[r.j], kursor[r.j] + r.jumlah_transfer * skala)
        kursor[r.j] += r.jumlah_transfer * skala

    titik = lambda a: (np.cos(a), np.sin(a))
    fig, ax = plt.subplots(figsize=(16, 9), dpi=200)
    judul_mpl(fig, judul)
    ax.set_aspect("equal")
    ax.axis("off")
    for r in data.itertuples():
        (a0, a1), (b0, b1) = seg_keluar[r.Index], seg_masuk[r.Index]
        busur_a = [titik(t) for t in np.linspace(a0, a1, 8)]
        busur_b = [titik(t) for t in np.linspace(b0, b1, 8)]
        verts = (busur_a + [(0, 0), busur_b[0]] + busur_b[1:]
                 + [(0, 0), busur_a[0], busur_a[0]])
        codes = ([MPath.MOVETO] + [MPath.LINETO] * 7 + [MPath.CURVE3] * 2
                 + [MPath.LINETO] * 7 + [MPath.CURVE3] * 2 + [MPath.CLOSEPOLY])
        ax.add_patch(PathPatch(MPath(verts, codes), facecolor=r.warna,
                               edgecolor="none", alpha=0.35))
    for i in vol.index:
        l = urutan[i]
        a0, a1 = mulai[i], mulai[i] + vol[i] * skala
        ax.add_patch(Wedge((0, 0), 1.06, np.degrees(a0), np.degrees(a1), width=0.05,
                           color=WARNA[liga.at[l, "konfederasi"]]))
        tengah = (a0 + a1) / 2
        rot = np.degrees(tengah)
        kiri = 90 < rot % 360 < 270
        ax.text(1.1 * np.cos(tengah), 1.1 * np.sin(tengah), liga.at[l, "label"],
                rotation=rot + 180 if kiri else rot, rotation_mode="anchor",
                ha="right" if kiri else "left", va="center", fontsize=8,
                color=tema.TINTA)
    ax.set_xlim(-1.45, 1.45)
    ax.set_ylim(-1.3, 1.3)
    fig.savefig(OUT / nama, facecolor=fig.get_facecolor(), bbox_inches="tight")
    plt.close(fig)


chord(antar, "05_chord_penuh.png",
      f"Chord diagram: semua {len(antar)} arus antarliga")
chord(top, "05_chord_top40.png",
      f"Chord diagram: {TOP_N} arus antarliga terbesar")


# --- 4. Sankey (Plotly) ---------------------------------------------------
MARGIN_SANKEY = dict(t=90, l=20, r=20, b=40)
PAD_SANKEY = 6  # jarak antarnode, piksel


def sankey(data, nama, judul):
    """Kiri = liga asal (penjual), kanan = liga tujuan (pembeli)."""
    kiri = sorted(data["i"].unique())
    kanan = sorted(data["j"].unique())
    idx_kiri = {i: n for n, i in enumerate(kiri)}
    idx_kanan = {j: len(kiri) + n for n, j in enumerate(kanan)}
    simpul = [liga.at[urutan[i], "label"] for i in kiri + kanan]
    warna_simpul = [WARNA[liga.at[urutan[i], "konfederasi"]] for i in kiri + kanan]

    # Posisi node ditetapkan sendiri agar urutan liga sama dengan matriks,
    # chord, dan arc; tanpa ini Plotly menyusun ulang menurut ukurannya.
    tinggi = UKURAN_PNG["height"] - MARGIN_SANKEY["t"] - MARGIN_SANKEY["b"]
    kolom = [data.groupby(sisi)["jumlah_transfer"].sum().sort_index() for sisi in ("i", "j")]
    skala = min((tinggi - PAD_SANKEY * (len(k) - 1)) / k.sum() for k in kolom)  # piksel per transfer
    x, y = [], []
    for posisi_x, nilai in zip((0.001, 0.999), kolom):
        atas = 0.0
        for v in nilai:
            x.append(posisi_x)
            y.append((atas + v * skala / 2) / tinggi)
            atas += v * skala + PAD_SANKEY

    fig = go.Figure(go.Sankey(
        arrangement="snap",
        node=dict(label=simpul, color=warna_simpul, pad=PAD_SANKEY, thickness=12,
                  line=dict(width=0), x=x, y=y),
        link=dict(source=data["i"].map(idx_kiri), target=data["j"].map(idx_kanan),
                  value=data["jumlah_transfer"],
                  color=data["warna"].str.replace(
                      r"#(..)(..)(..)",
                      lambda m: f"rgba({int(m[1], 16)},{int(m[2], 16)},{int(m[3], 16)},0.35)",
                      regex=True),
                  hovertemplate="%{source.label} → %{target.label}: %{value} transfer"
                                "<extra></extra>"),
    ))
    tata_plotly(fig, judul)
    fig.update_layout(margin=MARGIN_SANKEY,
                      annotations=[dict(text="← liga asal (penjual)", x=0, y=-0.05,
                                        xref="paper", yref="paper", showarrow=False,
                                        xanchor="left", font=dict(color=tema.TINTA_3)),
                                   dict(text="liga tujuan (pembeli) →", x=1, y=-0.05,
                                        xref="paper", yref="paper", showarrow=False,
                                        xanchor="right", font=dict(color=tema.TINTA_3))])
    fig.write_html(OUT / f"{nama}.html", include_plotlyjs="cdn")
    tema.rapikan_html(OUT / f"{nama}.html", judul)
    fig.write_image(OUT / f"{nama}.png", **UKURAN_PNG)


sankey(antar, "06_sankey_penuh", f"Sankey: semua {len(antar)} arus antarliga")
sankey(top, "06_sankey_top40", f"Sankey: {TOP_N} arus antarliga terbesar")


# --- 5. Arc diagram (matplotlib) ------------------------------------------
def arc(data, nama, judul):
    """Liga di satu garis (urutan sama dengan matriks). Busur di atas = arus
    ke kanan, busur di bawah = arus ke kiri; tebal ∝ jumlah transfer."""
    fig, ax = plt.subplots(figsize=(16, 9), dpi=200)
    judul_mpl(fig, judul)
    ax.axis("off")
    wmax = data["jumlah_transfer"].max()
    for r in data.sort_values("jumlah_transfer").itertuples():
        lebar = abs(r.j - r.i)
        atas = r.j > r.i
        ax.add_patch(Arc(((r.i + r.j) / 2, 0), lebar, lebar * 0.9,
                         theta1=0 if atas else 180, theta2=180 if atas else 360,
                         color=r.warna, lw=0.4 + 5 * r.jumlah_transfer / wmax,
                         alpha=0.45))
    vol = liga["volume_antarliga"].to_numpy()
    ax.scatter(range(len(urutan)), np.zeros(len(urutan)), s=20 + 300 * vol / vol.max(),
               c=[WARNA[k] for k in liga["konfederasi"]], edgecolors=tema.LATAR,
               linewidths=0.8, zorder=3)
    for i, l in enumerate(urutan):
        ax.text(i, -0.6, liga.at[l, "label"], rotation=90, ha="center", va="top",
                fontsize=8, color=tema.TINTA,
                bbox=dict(facecolor=tema.LATAR, edgecolor="none", pad=0.5))
    ax.text(len(urutan) - 1, len(urutan) * 0.42, "busur atas: arus ke kanan →",
            ha="right", fontsize=9, color=tema.TINTA_3)
    ax.text(0, -len(urutan) * 0.42, "← busur bawah: arus ke kiri",
            ha="left", fontsize=9, color=tema.TINTA_3)
    ax.set_xlim(-1, len(urutan))
    ax.set_ylim(-len(urutan) * 0.47, len(urutan) * 0.47)
    fig.savefig(OUT / nama, facecolor=fig.get_facecolor(), bbox_inches="tight")
    plt.close(fig)


arc(antar, "07_arc_penuh.png", f"Arc diagram: semua {len(antar)} arus antarliga")
arc(top, "07_arc_top40.png", f"Arc diagram: {TOP_N} arus antarliga terbesar")

# --- 6. Ringkasan untuk dicek ---------------------------------------------
print(f"Arus antarliga: {len(antar)} pasangan, {antar['jumlah_transfer'].sum()} transfer")
print(f"{TOP_N} arus terbesar mencakup {top['jumlah_transfer'].sum()} transfer "
      f"({top['jumlah_transfer'].sum() / antar['jumlah_transfer'].sum():.0%})")
print("Urutan liga (komunitas):",
      ", ".join(f"{liga.at[l, 'label']}({liga.at[l, 'komunitas']})" for l in urutan))
print("10 arus terbesar:\n" + top.head(10).assign(
    asal=lambda d: d["dari_liga_id"].map(liga["label"]),
    tujuan=lambda d: d["ke_liga_id"].map(liga["label"]))[
    ["asal", "tujuan", "jumlah_transfer"]].to_string(index=False))
