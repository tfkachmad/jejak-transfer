// Sepuluh perantara teratas, sepuluh klub termahal, dan seberapa searah keduanya.
import * as d3 from 'd3';
import type { Klub } from '#lib/jaringan/data.ts';

/** Peringkat 1..n; nilai yang sama mendapat rata-rata peringkatnya. */
function peringkat(nilai: number[]) {
	const urut = d3.range(nilai.length).sort((a, b) => nilai[a] - nilai[b]);
	const hasil = new Array<number>(nilai.length);
	for (let i = 0; i < urut.length; ) {
		let j = i;
		while (j < urut.length && nilai[urut[j]] === nilai[urut[i]]) j++;
		for (let k = i; k < j; k++) hasil[urut[k]] = (i + j + 1) / 2;
		i = j;
	}
	return hasil;
}

/** Korelasi peringkat Spearman: korelasi Pearson atas peringkat. */
export function spearman(x: number[], y: number[]) {
	const [a, b] = [peringkat(x), peringkat(y)];
	const [ra, rb] = [d3.mean(a)!, d3.mean(b)!];
	const atas = d3.sum(a, (v, i) => (v - ra) * (b[i] - rb));
	return atas / Math.sqrt(d3.sum(a, (v) => (v - ra) ** 2) * d3.sum(b, (v) => (v - rb) ** 2));
}

export function susunPerantara(klub: Klub[]) {
	/** Nomor urut klub, dari betweenness tertinggi. */
	const urutB = d3.range(klub.length).sort((a, b) => klub[b].betweenness - klub[a].betweenness);
	/** Nomor urut klub, dari nilai skuad tertinggi. */
	const urutV = d3.range(klub.length).sort((a, b) => klub[b].nilai - klub[a].nilai);
	const teratas = new Set(urutB.slice(0, 10));
	const termahal = new Set(urutV.slice(0, 10));
	const keduanya = [...teratas].filter((i) => termahal.has(i)).length;
	return {
		urutB,
		urutV,
		teratas,
		termahal,
		judul: keduanya
			? `Hanya ${keduanya} dari 10 klub perantara teratas yang juga masuk 10 klub termahal`
			: 'Tidak satu pun dari 10 klub perantara teratas masuk 10 klub termahal',
		korelasi: spearman(
			klub.map((k) => k.betweenness),
			klub.map((k) => k.nilai)
		)
	};
}

export type IsiPerantara = ReturnType<typeof susunPerantara>;
