// Guliran yang dilakukan halaman sendiri (tautan langsung, klik di tabel) tidak boleh dibaca
// cerita bergulir sebagai pergantian langkah, karena grafik yang baru diminta akan tertimpa.

let diamSampai = 0;

/** Menggulir ke `tujuan` tanpa mengubah grafik cerita yang terlewati. */
export function gulirTanpaCerita(tujuan: Element, opsi?: ScrollIntoViewOptions) {
	// Guliran halus butuh waktu lebih lama daripada lompatan langsung.
	diamSampai = performance.now() + (opsi?.behavior === 'smooth' ? 1500 : 600);
	tujuan.scrollIntoView(opsi);
}

export const sedangDiarahkan = () => performance.now() < diamSampai;
