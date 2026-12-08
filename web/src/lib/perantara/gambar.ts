// Diagram pencar nilai skuad lawan betweenness semua klub.
import * as d3 from 'd3';
import type { Klub } from '#lib/jaringan/data.ts';
import {
	beriNama,
	tinggalkan,
	tunjukKeterangan,
	tutupKeterangan,
	type Kotak
} from '#lib/liga/alat.ts';
import type { IsiPerantara } from './data.ts';

export function buatPencar(
	wadah: HTMLElement,
	klub: Klub[],
	{ urutB, urutV, teratas, termahal }: IsiPerantara,
	rincian: (i: number) => string[],
	maksTinggi = Infinity
) {
	const w = wadah.clientWidth;
	const sempit = w < 560;
	const h = Math.max(340, Math.min(sempit ? 480 : 600, maksTinggi));
	const m = { k: 60, n: 14, a: 10, b: 44 };
	// Batas dilonggarkan bila data melewatinya.
	const x = d3.scaleLog(
		[Math.min(2.8e6, d3.min(klub, (k) => k.nilai)!), Math.max(1.6e9, d3.max(klub, (k) => k.nilai)!)],
		[m.k, w - m.n]
	);
	const y = d3.scaleLinear(
		[0, Math.max(0.0305, d3.max(klub, (k) => k.betweenness)! * 1.03)],
		[h - m.b, m.a]
	);
	const cx = (i: number) => x(klub[i].nilai);
	const cy = (i: number) => y(klub[i].betweenness);
	wadah.textContent = '';
	const svg = d3.select(wadah).append('svg').attr('width', w).attr('height', h);

	const sumbuY = svg
		.append('g')
		.attr('class', 'poros')
		.attr('transform', `translate(${m.k},0)`)
		.call(
			d3
				.axisLeft(y)
				.ticks(6)
				.tickFormat((v) => v.valueOf().toLocaleString('id-ID'))
				.tickSize(-(w - m.k - m.n))
		);
	sumbuY.select('.domain').remove();
	svg
		.append('g')
		.attr('class', 'poros')
		.attr('transform', `translate(0,${h - m.b})`)
		.call(
			d3
				.axisBottom(x)
				.tickValues(
					sempit ? [5e6, 25e6, 100e6, 500e6] : [5e6, 10e6, 25e6, 50e6, 100e6, 250e6, 500e6, 1e9]
				)
				.tickFormat((v) => (v.valueOf() >= 1e9 ? '€1 M' : `€${v.valueOf() / 1e6} jt`))
				.tickSizeOuter(0)
		);
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', w - m.n)
		.attr('y', h - 6)
		.attr('text-anchor', 'end')
		.text('Nilai pasar skuad (skala logaritma) →');
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('transform', `translate(11,${m.a}) rotate(-90)`)
		.attr('text-anchor', 'end')
		.text('Peran perantara (betweenness) →');

	const rupa = (i: number): [warna: string, bentuk: d3.SymbolType, r: number] =>
		teratas.has(i)
			? ['#1f4e9c', d3.symbolCircle, 6.5]
			: termahal.has(i)
				? ['#e0568a', d3.symbolSquare, 6]
				: ['#8c928a', d3.symbolCircle, 3.5];
	const penting = (i: number) => teratas.has(i) || termahal.has(i);
	const titik = svg
		.append('g')
		.selectAll('path')
		// Dua kelompok yang ditandai digambar paling atas.
		.data(d3.range(klub.length).sort((a, b) => Number(penting(a)) - Number(penting(b))))
		.join('path')
		.attr('transform', (i) => `translate(${cx(i)},${cy(i)})`)
		.attr('d', (i) => {
			const [, bentuk, r] = rupa(i);
			return d3.symbol(bentuk, Math.PI * (r * (sempit ? 0.8 : 1)) ** 2)();
		})
		.attr('fill', (i) => rupa(i)[0]);
	const penunjuk = svg
		.append('path')
		.attr('fill', 'none')
		.attr('stroke', '#848e85')
		.attr('pointer-events', 'none');
	const nama = svg.append('g').attr('class', 'label-titik').attr('pointer-events', 'none');
	const cincin = svg
		.append('circle')
		.attr('r', 10)
		.attr('fill', 'none')
		.attr('stroke', '#10231a')
		.attr('stroke-width', 2.5)
		.attr('pointer-events', 'none');

	const jala = d3.Delaunay.from(d3.range(klub.length), cx, cy);
	svg
		.on('pointermove pointerdown', (e: PointerEvent) => {
			const [px, py] = d3.pointer(e);
			const i = jala.find(px, py);
			const jangkau = e.pointerType === 'touch' ? 22 : 12;
			if (Math.hypot(cx(i) - px, cy(i) - py) >= jangkau) return tutupKeterangan();
			tunjukKeterangan(rincian(i), e);
		})
		.on('pointerleave', tinggalkan);

	return {
		/** Menyorot satu liga (nama negara) dan melingkari satu klub. */
		sorot(
			negara: string | null,
			dipilih: number | null,
			kelompok: 'perantara' | 'termahal' | null = null
		) {
			const anggota = kelompok === 'perantara' ? teratas : kelompok === 'termahal' ? termahal : null;
			titik.attr('opacity', (i) => {
				if (i === dipilih) return 1;
				if (negara !== null) return klub[i].negara === negara ? 0.95 : 0.08;
				if (anggota) return anggota.has(i) ? 1 : 0.14;
				return penting(i) ? 1 : 0.45;
			});
			const calon =
				negara !== null
					? urutB.filter((i) => klub[i].negara === negara).slice(0, 8)
					: kelompok === 'perantara'
						? urutB.slice(0, 10)
						: kelompok === 'termahal'
							? urutV.slice(0, 10)
							: [...urutB.slice(0, 10), ...urutV.slice(0, 6)];
			const bahan = (i: number) => ({ i, teks: klub[i].pendek, x: cx(i), y: cy(i), r: 7 });
			// Klub yang dicari diberi nama lebih dulu tanpa menghindari titik lain, agar selalu tertulis.
			const utama = dipilih === null ? [] : beriNama([bahan(dipilih)], [], w, h - m.b);
			// Klub termahal berdesakan di tepi kanan, jadi namanya diderek di kirinya dengan garis penunjuk.
			const dideret = kelompok === 'termahal' && negara === null && dipilih === null;
			const kanan = x(5.4e8);
			const atas = Math.min(y(0.0125), h - m.b - 8 - 15 * 10);
			const deretan = dideret
				? urutV
						.slice(0, 10)
						.sort((a, b) => cy(a) - cy(b))
						.map((i, k) => ({ i, teks: klub[i].pendek, tx: kanan, ty: atas + 15 * k + 11 }))
				: [];
			penunjuk.attr(
				'd',
				deretan.map((l) => `M${kanan + 4},${l.ty - 4}L${cx(l.i) - 7},${cy(l.i)}`).join('')
			);
			const label = dideret ? deretan : [
				...utama,
				...beriNama(
					[...new Set(calon)].filter((i) => i !== dipilih).map(bahan),
					[
						...calon.map((i): Kotak => [cx(i) - 6, cy(i) - 6, 12, 12]),
						...utama.map((l): Kotak => [l.tx, l.ty - 11, l.lebar, 14])
					],
					w,
					h - m.b
				)
			];
			nama
				.selectAll('text')
				.data(label, (d) => (d as (typeof label)[number]).i)
				.join('text')
				.attr('x', (d) => d.tx)
				.attr('y', (d) => d.ty)
				.attr('text-anchor', dideret ? 'end' : 'start')
				.text((d) => d.teks);
			cincin.attr('display', dipilih === null ? 'none' : null);
			if (dipilih !== null) cincin.attr('cx', cx(dipilih)).attr('cy', cy(dipilih));
		}
	};
}
