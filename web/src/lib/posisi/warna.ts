// Warna ubin komposisi posisi. Semua warna heatmap diatur di file ini.
import * as d3 from 'd3';
import { tintaDi } from '#lib/hierarki/warna.ts';
import type { Ukuran } from './data.ts';

/** Selisih porsi dari rata-rata yang sudah memakai warna paling pekat. */
const RENTANG = 0.12;

/** Nilai: masukan 0..1, makin tinggi makin hijau tua. */
export const warnaNilai = d3
	.scaleLinear<string>()
	.domain([0, 0.3, 0.55, 0.78, 1])
	.range(['#f1efd9', '#cfe08c', '#63ac4c', '#17753c', '#06351d'])
	.interpolate(d3.interpolateLab);

/** Porsi: masukan selisih dari rata-rata, merah di bawahnya dan biru di atasnya. */
export const warnaPorsi = d3
	.scaleLinear<string>()
	.domain([-RENTANG, 0, RENTANG])
	.range(['#b8352f', '#ecebe0', '#2262b0'])
	.interpolate(d3.interpolateLab)
	.clamp(true);

/** Teks ubin hanya putih atau hitam, agar tidak belang antarubin. */
export const teksDi = (latar: string) => (tintaDi(latar) === '#fff' ? '#fff' : '#000');

/** Pita warna untuk keterangan skala. */
export function pita(ukuran: Ukuran) {
	const titik = d3.range(0, 1.01, 0.1);
	const warna = titik.map((t) =>
		ukuran === 'nilai' ? warnaNilai(t) : warnaPorsi((t * 2 - 1) * RENTANG)
	);
	return `linear-gradient(90deg, ${warna.join(', ')})`;
}
