// Satu warna per konfederasi (palet Lapangan) dan pilihan warna teks di atasnya.
import { TINTA } from '#lib/warna.ts';
import * as d3 from 'd3';
import type { Konfederasi } from './data.ts';

/** Warna muda, penuh, dan tua tiap konfederasi. */
export const ROMBONGAN: Record<Konfederasi, [muda: string, penuh: string, tua: string]> = {
	Eropa: ['#d8e9dd', '#11693d', '#06381f'],
	Amerika: ['#fbe6c2', '#e08600', '#8a5000'],
	Asia: ['#eeddf1', '#8e3f9e', '#4f1c5a']
};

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
