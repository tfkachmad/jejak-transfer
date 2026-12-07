"""
Warna bersama untuk semua grafik, dipilih agar aman bagi pembaca buta warna.

Dasarnya palet Okabe-Ito. Setiap kelompok warna kategori diuji untuk semua
pasangan (normal, deuteranopia, protanopia, tritanopia). Identitas tidak hanya
dari warna: kategori juga diberi label, bentuk penanda, atau legenda.

Batasan: biru Eropa dan hijau Asia lolos ambang minimum, tetapi tetap tampak
mirip bagi pembaca tritanopia. Di chord dan arc keduanya hanya terbantu oleh
nama negara di tiap liga.
"""

LATAR = "#fcfcfb"
TINTA = "#0b0b0b"
TINTA_2 = "#52514e"
TINTA_3 = "#6b6a65"   # catatan kecil; kontras terhadap latar di atas 4,5:1
ABU = "#898781"       # tanda yang tidak disorot
GARIS = "#e1e0d9"
GARIS_JARINGAN = "#c3c2b7"  # garis hubungan antarnode

# Konfederasi: biru, vermilion, hijau kebiruan.
KONFEDERASI = {"Eropa": "#0072B2", "Amerika": "#D55E00", "Asia": "#009E73"}
BENTUK_KONFEDERASI = {"Eropa": "circle", "Amerika": "square", "Asia": "diamond"}  # Plotly

# Komunitas (node-link): ungu, kuning-jingga, biru langit; berbeda dari warna
# konfederasi agar tidak tertukar. Bentuk penanda mengikuti urutan yang sama.
KOMUNITAS = ["#6A3D9A", "#E69F00", "#56B4E9"]
BENTUK_KOMUNITAS = ["o", "s", "^"]  # matplotlib
BENTUK_LAIN = "D"

# Dua arah: penjual bersih (vermilion) - abu netral - pembeli bersih (biru).
DIVERGEN = ["#D55E00", "#f0efec", "#0072B2"]

# Besaran: satu warna, terang ke gelap.
SEKUENSIAL = ["#cde2fb", "#0072B2", "#003451"]


def rapikan_html(path, judul):
    """Beri bahasa dan judul halaman agar pembaca layar dan tab browser mengenalinya."""
    teks = path.read_bytes().decode("utf-8")
    assert "<html>" in teks and "<head>" in teks, f"Struktur HTML tidak dikenal: {path}"
    teks = teks.replace("<html>", '<html lang="id">', 1)
    teks = teks.replace("<head>", f"<head><title>{judul}</title>", 1)
    path.write_bytes(teks.encode("utf-8"))
