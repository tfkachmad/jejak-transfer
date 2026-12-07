"""
Node-link diagram tingkat klub dan penanganan hairball.

Empat gambar statis dan satu versi interaktif dari jaringan transfer 25/26.
Gambar statis memakai tata letak force-directed Fruchterman-Reingold:
    01_hairball_547klub.png   semua klub, tanpa penanganan → contoh hairball
    02_nodelink_5liga.png     filter 5 liga top; ukuran = betweenness, warna = saldo
    03_nodelink_7liga.png     filter 7 liga; ukuran = betweenness, warna = komunitas
    03_nodelink_7liga.html    versi interaktif (pyvis) dari gambar 03
    09_nodelink_5liga_pagerank.png  filter 5 liga top; ukuran = PageRank,
                                    warna = pemain masuk (in-degree)

Ukuran jaringan diambil dari output/tabel/jaringan_ukuran_klub.csv, yang
dihitung pada jaringan PENUH, bukan pada subset yang digambar.

Jalankan dari folder proyek:
    python scripts/05_jaringan_klub.py
"""
import re
import sys
from pathlib import Path

import matplotlib.patheffects as pe
import matplotlib.pyplot as plt
import networkx as nx
import pandas as pd
from matplotlib.collections import LineCollection
from matplotlib.colors import LinearSegmentedColormap, TwoSlopeNorm
from pyvis.network import Network

import tema

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
TABEL = ROOT / "output" / "tabel"
OUT = ROOT / "output" / "jaringan"
SEED = 42

LIGA_TOP5 = ["GB1", "ES1", "IT1", "L1", "FR1"]
LIGA_TOP7 = LIGA_TOP5 + ["PO1", "NL1"]
SUMBER = ("Sumber: Transfermarkt via Kaggle (davidcariboo/player-scores). "
          "Transfer antar-klub divisi utama musim 2025/26, tanpa kepulangan pinjaman.")
CMAP_SALDO = LinearSegmentedColormap.from_list("saldo", tema.DIVERGEN)
CMAP_MASUK = LinearSegmentedColormap.from_list("masuk", tema.SEKUENSIAL)

klub = pd.read_csv(TABEL / "jaringan_ukuran_klub.csv").set_index("club_id")
edges = pd.read_csv(OLAHAN / "edges_klub.csv")
OUT.mkdir(parents=True, exist_ok=True)


def subgraf(liga_ids=None):
    """Graf tak berarah berbobot jumlah transfer, opsional difilter liga."""
    e = edges
    if liga_ids is not None:
        di_liga = set(klub.index[klub["liga_id"].isin(liga_ids)])
        e = e[e["dari_club_id"].isin(di_liga) & e["ke_club_id"].isin(di_liga)]
    G = nx.Graph()
    for a, b, w in e[["dari_club_id", "ke_club_id", "jumlah_transfer"]].itertuples(index=False):
        G.add_edge(a, b, weight=G.get_edge_data(a, b, {"weight": 0})["weight"] + w)
    return G


def gambar(G, nama, judul, warna, ukuran, label, legenda=None, colorbar=None,
           bentuk=None):
    """Gambar node-link statis dengan layout force-directed (spring)."""
    # k = jarak ideal antarnode; 2,5× nilai bawaan (1/√n) agar inti graf
    # lebih renggang dan label tidak bertumpuk.
    k = 2.5 / G.number_of_nodes() ** 0.5
    # method="force" ditulis tegas: bawaan networkx beralih ke algoritme lain
    # untuk graf 500 node ke atas, sehingga hairball tidak bisa dibandingkan.
    pos = nx.spring_layout(G, weight="weight", seed=SEED, iterations=300, k=k,
                           method="force")
    fig, ax = plt.subplots(figsize=(16, 9), dpi=200)
    fig.patch.set_facecolor(tema.LATAR)
    ax.axis("off")
    garis = [(pos[a], pos[b]) for a, b in G.edges()]
    lebar = [0.3 + 0.4 * d["weight"] for _, _, d in G.edges(data=True)]
    ax.add_collection(LineCollection(garis, colors=tema.ABU, linewidths=lebar,
                                     alpha=0.25, zorder=1))
    simpul = list(G.nodes())
    # Satu panggilan scatter per bentuk penanda (matplotlib tidak bisa mencampur).
    bentuk = bentuk or (lambda n: "o")
    for penanda in sorted({bentuk(n) for n in simpul}):
        grup = [n for n in simpul if bentuk(n) == penanda]
        sc = ax.scatter([pos[n][0] for n in grup], [pos[n][1] for n in grup],
                        s=[ukuran(n) for n in grup], c=[warna(n) for n in grup],
                        marker=penanda, edgecolors=tema.LATAR, linewidths=0.8,
                        zorder=2, **(colorbar or {}).get("scatter", {}))
    for n in label:
        ax.annotate(klub.at[n, "klub"], pos[n], fontsize=8, ha="center",
                    va="bottom", xytext=(0, 6), textcoords="offset points",
                    color=tema.TINTA, zorder=3,
                    path_effects=[pe.withStroke(linewidth=2.5, foreground=tema.LATAR)])
    fig.suptitle(judul, x=0.01, ha="left", fontsize=15, color=tema.TINTA)
    fig.text(0.01, 0.935, SUMBER, fontsize=9, color=tema.TINTA_2)
    if legenda:
        # Di bawah area gambar agar tidak menutupi node.
        ax.legend(handles=legenda, loc="upper left", bbox_to_anchor=(0, 0), ncol=2,
                  frameon=False, fontsize=9)
    if colorbar:
        cb = fig.colorbar(sc, ax=ax, shrink=0.5, pad=0.01)
        cb.set_label(colorbar["label"], fontsize=9, color=tema.TINTA_2)
        cb.outline.set_visible(False)
    fig.savefig(OUT / nama, facecolor=fig.get_facecolor(), bbox_inches="tight")
    plt.close(fig)
    return pos


def ukuran_node(G, kolom="betweenness"):
    """Luas node sebanding ukuran (dari jaringan penuh) dalam subset."""
    maks = klub.loc[list(G.nodes()), kolom].max()
    return lambda n: 15 + 900 * klub.at[n, kolom] / maks


def label_teratas(G, jumlah, kolom="betweenness"):
    return klub.loc[list(G.nodes())].nlargest(jumlah, kolom).index


# --- 1. Hairball: semua klub, tanpa penanganan ----------------------------
G_semua = subgraf()
gambar(G_semua, "01_hairball_547klub.png",
       f"Hairball: {G_semua.number_of_nodes()} klub dan "
       f"{G_semua.number_of_edges():,}".replace(",", ".")
       + " pasangan klub yang bertransfer, tanpa penanganan",
       warna=lambda n: tema.ABU, ukuran=lambda n: 12, label=[])

# --- 2. Filter 5 liga top: ukuran = betweenness, warna = saldo -------------
G5 = subgraf(LIGA_TOP5)
batas = klub.loc[list(G5.nodes()), "saldo"].abs().max()
gambar(G5, "02_nodelink_5liga.png",
       f"5 liga top ({G5.number_of_nodes()} klub): ukuran = betweenness (jaringan penuh), "
       "warna = saldo pembeli/penjual",
       warna=lambda n: klub.at[n, "saldo"], ukuran=ukuran_node(G5),
       label=label_teratas(G5, 15),
       colorbar={"label": "Saldo transfer seluruh jaringan (masuk − keluar)\n"
                          "← penjual bersih   ·   pembeli bersih →",
                 "scatter": {"cmap": CMAP_SALDO,
                             "norm": TwoSlopeNorm(0, -batas, batas)}})

# --- 3. Filter 7 liga: ukuran = betweenness, warna = komunitas -------------
G7 = subgraf(LIGA_TOP7)


def nama_komunitas(nomor):
    """Nama diturunkan dari isi komunitas, karena nomornya bisa berubah."""
    anggota = klub[klub["komunitas"] == nomor]
    if anggota["liga_id"].isin(LIGA_TOP5).mean() > 0.5:
        return f"Komunitas {nomor}: pasar 5 liga top"
    negara = anggota["liga"].str.extract(r"\((.*)\)$")[0].value_counts().head(3).index
    return f"Komunitas {nomor}: " + "–".join(negara)


# Tiga komunitas dengan klub terbanyak di subset ini yang diberi warna.
tiga_besar = klub.loc[list(G7.nodes()), "komunitas"].value_counts().head(3).index
WARNA_KOMUNITAS = dict(zip(tiga_besar, tema.KOMUNITAS))
BENTUK = dict(zip(tiga_besar, tema.BENTUK_KOMUNITAS))
warna_kom = lambda n: WARNA_KOMUNITAS.get(klub.at[n, "komunitas"], tema.ABU)
bentuk_kom = lambda n: BENTUK.get(klub.at[n, "komunitas"], tema.BENTUK_LAIN)
legenda = [plt.Line2D([], [], marker=BENTUK[k], linestyle="", color=w, markersize=9,
                      label=nama_komunitas(k)) for k, w in WARNA_KOMUNITAS.items()]
legenda.append(plt.Line2D([], [], marker=tema.BENTUK_LAIN, linestyle="", color=tema.ABU,
                          markersize=9, label="Komunitas lain"))
legenda.append(plt.Line2D([], [], linestyle="", label="Ukuran node = betweenness "
                          f"(dihitung di jaringan penuh {len(klub)} klub)"))
legenda.append(plt.Line2D([], [], linestyle="", label="Nama komunitas menggambarkan "
                          "anggotanya di seluruh jaringan, termasuk liga yang tidak digambar"))
gambar(G7, "03_nodelink_7liga.png",
       f"5 liga top + Portugal + Belanda ({G7.number_of_nodes()} klub): "
       "ukuran = betweenness, warna = komunitas Louvain",
       warna=warna_kom, bentuk=bentuk_kom, ukuran=ukuran_node(G7),
       label=label_teratas(G7, 15).union(
           klub.loc[list(G7.nodes())].query("liga_id in ['PO1', 'NL1']")
           .nlargest(4, "betweenness").index),
       legenda=legenda)

# Versi interaktif (pyvis): arahkan kursor ke node untuk melihat ukurannya.
net = Network(height="850px", width="100%", bgcolor=tema.LATAR, cdn_resources="remote")
ukuran7 = ukuran_node(G7)
BENTUK_VIS = {"o": "dot", "s": "square", "^": "triangle", "D": "diamond"}
for n in G7.nodes():
    r = klub.loc[n]
    net.add_node(int(n), label=r["klub"], color=warna_kom(n),
                 size=float(ukuran7(n)) ** 0.5, shape=BENTUK_VIS[bentuk_kom(n)],
                 title=(f"{r['klub']} – {r['liga']}\nkomunitas {r['komunitas']}\n"
                        f"masuk {r['masuk']}, keluar {r['keluar']}, saldo {r['saldo']}\n"
                        f"betweenness {r['betweenness']:.4f}, mitra {r['mitra']}"))
for a, b, d in G7.edges(data=True):
    net.add_edge(int(a), int(b), value=d["weight"], color=tema.GARIS_JARINGAN)
net.barnes_hut(gravity=-6000, spring_length=120, spring_strength=0.02)

# Judul, sumber, dan arti warna disisipkan sendiri: heading bawaan pyvis tampil
# dua kali, dan write_html-nya tidak menulis UTF-8 di Windows.
SIMBOL = {"o": "●", "s": "■", "^": "▲", "D": "◆"}
arti_warna = " &nbsp; ".join(
    f"<span style='color:{w}'>{SIMBOL[BENTUK[k]]}</span> {nama_komunitas(k)}"
    for k, w in WARNA_KOMUNITAS.items())
keterangan = (
    "<div style='font-family:Segoe UI,sans-serif;padding:8px 12px'>"
    f"<h1 style='margin:0;font-size:20px'>5 liga top + Portugal + Belanda ({G7.number_of_nodes()} klub)</h1>"
    f"<p style='margin:4px 0'>Ukuran = betweenness, warna = komunitas Louvain. {arti_warna} "
    f"&nbsp; <span style='color:{tema.ABU}'>{SIMBOL[tema.BENTUK_LAIN]}</span> Komunitas lain</p>"
    f"<p style='margin:0;color:{tema.TINTA_2}'>{SUMBER}</p></div>")
# Template pyvis memuat dua h1 kosong; dibuang agar hanya ada satu judul.
html = re.sub(r"<center>\s*<h1></h1>\s*</center>", "", net.generate_html(notebook=False))
html = html.replace("<body>", "<body>" + keterangan, 1)
assert keterangan in html, "Keterangan tidak tersisip di HTML pyvis"
(OUT / "03_nodelink_7liga.html").write_text(html, encoding="utf-8")
tema.rapikan_html(OUT / "03_nodelink_7liga.html", "Node-link transfer 7 liga, musim 2025/26")

# --- 4. Filter 5 liga top: ukuran = PageRank, warna = pemain masuk ---------
# Susunan node sama dengan gambar 02, sehingga keduanya bisa dibandingkan.
gambar(G5, "09_nodelink_5liga_pagerank.png",
       f"5 liga top ({G5.number_of_nodes()} klub): ukuran = PageRank (jaringan penuh), "
       "warna = jumlah pemain masuk",
       warna=lambda n: klub.at[n, "masuk"], ukuran=ukuran_node(G5, "pagerank"),
       label=label_teratas(G5, 15, "pagerank"),
       colorbar={"label": "Pemain masuk di seluruh jaringan (in-degree)",
                 "scatter": {"cmap": CMAP_MASUK, "vmin": 0,
                             "vmax": klub.loc[list(G5.nodes()), "masuk"].max()}})

# --- 5. Ringkasan untuk dicek ---------------------------------------------
for nama, G in [("semua", G_semua), ("5 liga", G5), ("7 liga", G7)]:
    print(f"{nama:7s}: {G.number_of_nodes()} node, {G.number_of_edges()} edge "
          f"(tak berarah), density {nx.density(G):.4f}")
