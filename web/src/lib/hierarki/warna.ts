// Satu warna per konfederasi (palet Lapangan); klub makin pekat bila makin mahal.
import * as d3 from 'd3';
import type { Konfederasi, Simpul } from './data.ts';
import type { Tampilan } from './tampilan.ts';

const LATAR = '#f7f6ee';
const TINTA = '#10231a';

const ROMBONGAN: Record<Konfederasi, [muda: string, penuh: string, tua: string]> = {
	Eropa: ['#d8e9dd', '#11693d', '#06381f'],
	Amerika: ['#fbe6c2', '#e08600', '#8a5000'],
	Asia: ['#eeddf1', '#8e3f9e', '#4f1c5a']
};

export function pewarna(klubTermahal: number) {
	const skala = d3.rollup(
		Object.entries(ROMBONGAN),
		([[, warna]]) =>
			d3
				.scaleSqrt<string>()
				.domain([0, klubTermahal * 0.28, klubTermahal])
				.range(warna)
				.interpolate(d3.interpolateLab),
		([konf]) => konf
	);

	return (s: Simpul, view: Tampilan): string => {
		const [muda, penuh, tua] = ROMBONGAN[s.konf];
		if (s.depth === 3) return skala.get(s.konf)!(s.nilai);
		if (view === 'treemap')
			return s.depth === 1 ? LATAR : d3.interpolateLab(muda, LATAR)(0.25);
		if (view === 'pack')
			return s.depth === 1
				? d3.interpolateLab(muda, LATAR)(0.6)
				: d3.interpolateLab(muda, penuh)(0.14);
		return s.depth === 1 ? tua : d3.interpolateLab(muda, penuh)(0.22);
	};
}

function luminans(warna: string) {
	const { r, g, b } = d3.rgb(warna);
	const f = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
	return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

/** Teks putih atau tinta, mana yang lebih kontras; hitam bila keduanya di bawah 4,5:1. */
export function tintaDi(warna: string) {
	const l = luminans(warna);
	const putih = 1.05 / (l + 0.05);
	const tinta = (l + 0.05) / (luminans(TINTA) + 0.05);
	if (Math.max(putih, tinta) < 4.5) return '#000';
	return putih >= tinta ? '#fff' : TINTA;
}
