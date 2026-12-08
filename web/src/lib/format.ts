// Format angka dan tanggal dalam bahasa Indonesia.
import * as d3 from 'd3';

const id = d3.formatLocale({
	decimal: ',',
	thousands: '.',
	grouping: [3],
	currency: ['€', '']
});

/** Bentuk panjang untuk tooltip: "€1,23 miliar", "€456 juta", atau "€500 ribu". */
export const uang = (v: number) =>
	v >= 1e9
		? `€${id.format(',.2f')(v / 1e9)} miliar`
		: v >= 1e6 || v === 0
			? `€${id.format(',.0f')(v / 1e6)} juta`
			: `€${id.format(',.0f')(v / 1e3)} ribu`;

/** Bentuk pendek untuk label grafik: "€1,2 M", "€456 jt", atau "€500 rb". */
export const ringkas = (v: number) =>
	v >= 1e9
		? `€${id.format('.1f')(v / 1e9)} M`
		: v >= 1e6 || v === 0
			? `€${id.format('.0f')(v / 1e6)} jt`
			: `€${id.format('.0f')(v / 1e3)} rb`;

/** Porsi 0..1 sebagai persen; satu desimal di bawah 10%, dan tidak pernah "0,0%". */
export const persen = (porsi: number) =>
	porsi > 0 && porsi < 0.001
		? 'kurang dari 0,1%'
		: id.format(porsi < 0.1 ? '.1%' : '.0%')(porsi);

export const cacah = (v: number) => id.format(',d')(v);

/** "2026-07-06" menjadi "6 Juli 2026". */
export const tanggal = (iso: string) =>
	new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(iso));
