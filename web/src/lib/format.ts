// Format angka dan tanggal dalam bahasa Indonesia.
import * as d3 from 'd3';

const id = d3.formatLocale({
	decimal: ',',
	thousands: '.',
	grouping: [3],
	currency: ['€', '']
});

/**
 * Uang ditulis dengan satu aturan di seluruh situs. Kalimat dan tooltip memakai bentuk panjang
 * ("€1,4 miliar", "€498 juta", "€500 ribu"); label grafik, sumbu, dan tabel memakai bentuk pendek
 * ("€1,4 m", "€498 jt", "€500 rb"). Miliar ditulis "m" kecil; "M" besar tidak dipakai karena bisa
 * terbaca sebagai juta.
 */
function satuanUang(v: number, satuan: [string, string, string]) {
	const a = Math.abs(v);
	const tanda = v < 0 ? '−' : '';
	if (a >= 999.5e6) return `${tanda}€${id.format(',.1~f')(a / 1e9)} ${satuan[0]}`;
	if (a >= 999.5e3 || a === 0) return `${tanda}€${id.format(',.0f')(a / 1e6)} ${satuan[1]}`;
	return `${tanda}€${id.format(',.0f')(a / 1e3)} ${satuan[2]}`;
}

/** Bentuk panjang untuk kalimat dan tooltip: "€1,4 miliar", "€456 juta", atau "€500 ribu". */
export const uang = (v: number) => satuanUang(v, ['miliar', 'juta', 'ribu']);

/** Bentuk pendek untuk label grafik, sumbu, dan tabel: "€1,4 m", "€456 jt", atau "€500 rb". */
export const ringkas = (v: number) => satuanUang(v, ['m', 'jt', 'rb']);

/** Porsi 0..1 sebagai persen; satu desimal di bawah 10%, dan tidak pernah "0,0%". */
export const persen = (porsi: number) =>
	porsi > 0 && porsi < 0.001
		? 'kurang dari 0,1%'
		: id.format(porsi < 0.1 ? '.1%' : '.0%')(porsi);

export const cacah = (v: number) => id.format(',d')(v);

/** "2026-07-06" menjadi "6 Juli 2026". */
export const tanggal = (iso: string) =>
	new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));

/** Daftar bahasa Indonesia: "A", "A dan B", "A, B, dan C". */
export const deret = (nama: string[]) =>
	nama.length < 3 ? nama.join(' dan ') : `${nama.slice(0, -1).join(', ')}, dan ${nama.at(-1)}`;
