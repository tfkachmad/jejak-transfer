// Ukuran layar yang dipakai bersama oleh semua bab cerita.

/** Di bawah lebar ini (piksel) grafik tidak menempel dan langkah cerita dipilih lewat tombol. */
export const SEMPIT = 900;

/** Layar setinggi ini atau lebih pendek (misalnya ponsel mendatar) juga memakai tombol. */
export const PENDEK = 540;

/** Kueri media mode tombol; ambang yang sama ditulis tangan di CSS `@media` tiap bab. */
export const KUERI_TOMBOL = `(max-width: ${SEMPIT - 1}px), (max-height: ${PENDEK}px)`;

/** Porsi tinggi layar untuk grafik di layar sempit; sisanya untuk tombol dan teks langkah. */
export const PORSI_SEMPIT = 0.5;

/** Tinggi grafik paling kecil di layar sempit, agar grafik tetap terbaca di ponsel pendek. */
export const TINGGI_MIN_SEMPIT = 240;

/** Benar bila cerita memakai tombol, sehingga grafik diberi ukuran layar sempit. */
export const sempit = () => matchMedia(KUERI_TOMBOL).matches;

/**
 * Mengukur tinggi isi panel menempel selain `bidang` (judul, tombol, legenda, sumber) dan mengabarinya.
 * Grafik di layar lebar memakai sisa layar, sehingga panel muat dalam satu layar di ukuran apa pun,
 * termasuk saat peramban diperbesar.
 *
 * Panel hanya diukur saat dipasang, saat huruf web selesai dimuat, dan saat jendela berubah ukuran.
 * Teks yang berubah karena pembaca (rincian liga, hasil pencarian, jejak jelajah) tidak memicu ukur
 * ulang, agar grafik tidak dibangun ulang atau berubah ukuran di bawah penunjuk. Judul langkah berganti
 * antara satu dan dua baris, jadi judul selalu dihitung dua baris; pergantian langkah tidak perlu
 * mengukur ulang.
 */
export function ikutiPanel(bidang: HTMLElement, kabari: (lain: number) => void) {
	const panel = bidang.closest<HTMLElement>('.tempel');
	if (!panel) return () => {};
	let lama = -1;
	let tinggiLama = innerHeight;
	const ukur = (paksa = false) => {
		let lain = panel.offsetHeight - bidang.offsetHeight;
		const judul = panel.querySelector<HTMLElement>(':scope > h2');
		if (judul) {
			const gaya = getComputedStyle(judul);
			const baris = parseFloat(gaya.lineHeight) || parseFloat(gaya.fontSize) * 1.2;
			lain += 2 * baris - judul.offsetHeight;
		}
		lain = Math.round(lain);
		if (!paksa && Math.abs(lain - lama) <= 2) return;
		lama = lain;
		kabari(lain);
	};
	// Tinggi jendela bisa berubah tanpa panel berubah (bilah penanda dibuka atau ditutup), jadi grafik
	// juga dikabari saat itu.
	// Diukur dua bingkai kemudian: saat resize terjadi, mode tombol (teks langkah di dalam atau di luar
	// panel) belum diperbarui oleh Svelte.
	let antre = 0;
	const ubahJendela = () => {
		const paksa = innerHeight !== tinggiLama;
		tinggiLama = innerHeight;
		cancelAnimationFrame(antre);
		antre = requestAnimationFrame(() => (antre = requestAnimationFrame(() => ukur(paksa))));
	};
	addEventListener('resize', ubahJendela);
	document.fonts.ready.then(() => ukur());
	ukur();
	return () => {
		removeEventListener('resize', ubahJendela);
		cancelAnimationFrame(antre);
	};
}

/** Tinggi yang tersisa untuk grafik di layar lebar, dengan jarak 8 piksel di bawah panel. */
export const sisaLayar = (lain: number) => innerHeight - lain - 8;
