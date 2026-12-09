// Teks alternatif grafik untuk pembaca layar: jenis grafik dan datanya, pesannya, cara membaca, lalu sumber.
// Teks yang sama dipakai lagi sebagai teks alternatif gambar di slide.

const SUMBER = 'Sumber: Football Data from Transfermarkt (Kaggle), data sampai 6 Juli 2026.';

export const teksAlt = (jenis: string, pesan: string, baca = '') =>
	[jenis, pesan, baca, SUMBER]
		.filter(Boolean)
		.map((s) => (/[.!?]$/.test(s) ? s : `${s}.`))
		.join(' ');
