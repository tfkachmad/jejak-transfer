// Satu warna per konfederasi (Okabe-Ito); klub makin pekat bila makin mahal.
import * as d3 from 'd3';
import type { Konfederasi, Simpul } from './data.ts';
import type { Tampilan } from './tampilan.ts';

const LATAR = '#fcfcfb';
const TINTA = '#0b0b0b';

const ROMBONGAN: Record<Konfederasi, [muda: string, penuh: string, tua: string]> = {
	Eropa: ['#d6e7f5', '#0072B2', '#00466e'],
	Amerika: ['#f9e2d1', '#D55E00', '#8a3d00'],
	Asia: ['#d3eee3', '#009E73', '#006247']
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

/** Teks putih atau hitam, mana yang kontrasnya lebih tinggi di atas warna itu. */
export function tintaDi(warna: string) {
	const l = luminans(warna);
	return 1.05 / (l + 0.05) >= (l + 0.05) / (luminans(TINTA) + 0.05) ? '#fff' : TINTA;
}
