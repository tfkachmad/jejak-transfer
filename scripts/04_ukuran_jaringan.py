"""
Langkah 5 – Analisis jaringan (≥ 3 ukuran).

Membaca jaringan transfer 25/26 dari data_olahan/ dan menghitung ukuran
jaringan pada jaringan PENUH (semua klub), lalu pada tingkat liga.

Output (output/tabel/):
    jaringan_ukuran_klub.csv   ukuran per klub + komunitas + nilai pasar
    jaringan_ukuran_liga.csv   ukuran per liga (transfer antarliga)
    jaringan_komunitas.csv     ringkasan setiap komunitas Louvain
    jaringan_ringkasan.csv     ukuran tingkat jaringan (density, modularity, ...)

Jalankan dari folder proyek:
    python scripts/04_ukuran_jaringan.py
"""
import sys
from pathlib import Path

import networkx as nx
import pandas as pd
from scipy.stats import spearmanr

sys.stdout.reconfigure(encoding="utf-8")  # nama klub tidak muat di cp1252 Windows

ROOT = Path(__file__).resolve().parent.parent
OLAHAN = ROOT / "data_olahan"
TABEL = ROOT / "output" / "tabel"
SEED = 42  # Louvain bersifat acak; seed tetap agar hasil bisa diulang

nodes = pd.read_csv(OLAHAN / "nodes_klub.csv")
edges = pd.read_csv(OLAHAN / "edges_klub.csv")
edges_liga = pd.read_csv(OLAHAN / "edges_liga.csv")

# --- 1. Jaringan klub (berarah, bobot = jumlah transfer) -------------------
G = nx.DiGraph()
G.add_nodes_from(nodes["club_id"])
G.add_weighted_edges_from(
    edges[["dari_club_id", "ke_club_id", "jumlah_transfer"]].itertuples(index=False))

# Definisi ukuran.
ukuran = pd.DataFrame({
    "masuk": dict(G.in_degree(weight="weight")),     # pembeli
    "keluar": dict(G.out_degree(weight="weight")),   # penjual
    "mitra": dict(G.to_undirected().degree()),       # klub berbeda yang terhubung
    "betweenness": nx.betweenness_centrality(G),     # perantara (tanpa bobot)
    "pagerank": nx.pagerank(G, alpha=0.85, weight="weight"),
})
ukuran["saldo"] = ukuran["masuk"] - ukuran["keluar"]  # + pembeli bersih, − penjual bersih

# Komunitas Louvain pada graf tak berarah berbobot. Arus A→B dan B→A
# dijumlahkan karena komunitas = klub yang sering bertransfer satu sama lain.
U = nx.Graph()
U.add_nodes_from(G)
for a, b, w in G.edges(data="weight"):
    U.add_edge(a, b, weight=U.get_edge_data(a, b, {"weight": 0})["weight"] + w)
komunitas = nx.community.louvain_communities(U, weight="weight", seed=SEED)
# Nomor komunitas diurutkan dari yang terbesar (1 = terbesar).
komunitas = sorted(komunitas, key=len, reverse=True)
ukuran["komunitas"] = pd.Series({n: i + 1 for i, k in enumerate(komunitas) for n in k})
modularity = nx.community.modularity(U, komunitas, weight="weight")

klub = (nodes.set_index("club_id").join(ukuran)
        .reset_index().sort_values("betweenness", ascending=False))

# --- 2. Ringkasan komunitas -----------------------------------------------
# Kemurnian = porsi klub komunitas yang berasal dari liga dominannya.
# Jika tinggi, komunitas mengikuti batas liga; jika rendah, lintas liga.
def ringkas_komunitas(g):
    liga_dominan = g["liga"].value_counts()
    return pd.Series({
        "jumlah_klub": len(g),
        "jumlah_liga": g["liga"].nunique(),
        "liga_dominan": liga_dominan.index[0],
        "kemurnian": liga_dominan.iloc[0] / len(g),
        "konfederasi_dominan": g["konfederasi"].mode()[0],
        "contoh_klub": ", ".join(g.nlargest(3, "mitra")["klub"]),
    })


kom = klub.groupby("komunitas").apply(ringkas_komunitas, include_groups=False)

# --- 3. Jaringan liga (transfer antarliga saja) ---------------------------
antar = edges_liga[edges_liga["dari_liga_id"] != edges_liga["ke_liga_id"]]
L = nx.DiGraph()
L.add_weighted_edges_from(
    antar[["dari_liga", "ke_liga", "jumlah_transfer"]].itertuples(index=False))
liga = pd.DataFrame({
    "masuk": dict(L.in_degree(weight="weight")),
    "keluar": dict(L.out_degree(weight="weight")),
    "mitra_liga": dict(L.to_undirected().degree()),
    "betweenness": nx.betweenness_centrality(L),
    "pagerank": nx.pagerank(L, alpha=0.85, weight="weight"),
})
liga["saldo"] = liga["masuk"] - liga["keluar"]
dalam = edges_liga[edges_liga["dari_liga_id"] == edges_liga["ke_liga_id"]]
liga["dalam_liga"] = dalam.set_index("dari_liga")["jumlah_transfer"]
liga = liga.rename_axis("liga").reset_index().sort_values("saldo", ascending=False)

# --- 4. Ukuran tingkat jaringan -------------------------------------------
ringkasan = pd.Series({
    "klub_node": G.number_of_nodes(),
    "klub_edge": G.number_of_edges(),
    "klub_transfer": int(edges["jumlah_transfer"].sum()),
    "klub_density": nx.density(G),
    "klub_reciprocity": nx.reciprocity(G),
    "klub_komponen_lemah": nx.number_weakly_connected_components(G),
    "klub_porsi_komponen_terbesar": len(max(nx.weakly_connected_components(G), key=len))
                                    / G.number_of_nodes(),
    "louvain_jumlah_komunitas": len(komunitas),
    "louvain_modularity": modularity,
    "liga_node": L.number_of_nodes(),
    "liga_edge_antarliga": L.number_of_edges(),
    "liga_density": nx.density(L),
}, name="nilai")

# --- 5. Simpan ------------------------------------------------------------
TABEL.mkdir(parents=True, exist_ok=True)
klub.to_csv(TABEL / "jaringan_ukuran_klub.csv", index=False, lineterminator="\n")
liga.to_csv(TABEL / "jaringan_ukuran_liga.csv", index=False, lineterminator="\n")
kom.to_csv(TABEL / "jaringan_komunitas.csv", lineterminator="\n")
ringkasan.to_csv(TABEL / "jaringan_ringkasan.csv", header=True, lineterminator="\n")

# --- 6. Ringkasan untuk dicek ---------------------------------------------
pd.set_option("display.width", 200, "display.max_colwidth", 60)
kolom = ["klub", "liga", "masuk", "keluar", "saldo", "mitra", "betweenness", "pagerank"]
print(ringkasan.round(4).to_string(), "\n")
print("10 perantara (betweenness):\n" + klub.head(10)[kolom].round(4).to_string(index=False), "\n")
print("10 pembeli (masuk):\n" + klub.nlargest(10, "masuk")[kolom].round(4).to_string(index=False), "\n")
print("10 penjual (keluar):\n" + klub.nlargest(10, "keluar")[kolom].round(4).to_string(index=False), "\n")
print("10 PageRank:\n" + klub.nlargest(10, "pagerank")[kolom].round(4).to_string(index=False), "\n")
print("Liga (saldo antarliga):\n" + liga.round(3).to_string(index=False), "\n")
print("Komunitas:\n" + kom.to_string(), "\n")
# Apakah klub perantara sama dengan klub bernilai pasar tinggi?
for u in ["betweenness", "masuk", "keluar", "pagerank"]:
    r, p = spearmanr(klub[u], klub["nilai_pasar_eur"])
    print(f"Spearman {u:11s} vs nilai pasar: rho = {r:.2f} (p = {p:.1e})")
# Stabilitas Louvain terhadap seed (hanya dicetak, tidak disimpan).
stabil = [len(nx.community.louvain_communities(U, weight="weight", seed=s)) for s in range(10)]
print("Jumlah komunitas untuk seed 0–9:", stabil)
