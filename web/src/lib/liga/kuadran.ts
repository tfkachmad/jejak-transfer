// Saldo pemain lawan saldo uang tiap liga; tampilan "pemain saja" menaruh semua liga di satu garis.
import { LATAR, TINTA } from '#lib/warna.ts';
import * as d3 from 'd3';
import { beriNama, lamaGerak, tinggalkan, tunjukKeterangan, type Kotak } from './alat.ts';
import { catatSVG, kotakCatatan, tataCatatan } from '#lib/anotasi.ts';
import { KONF, peran, tanda, tandaJuta, type Liga, type Mode } from './data.ts';

const SUDUT = [
	'Melepas pemain, menerima uang',
	'Melepas pemain, membayar',
	'Menambah pemain, menerima uang',
	'Menambah pemain, membayar'
];

export function buatKuadran(
	wadah: HTMLElement,
	liga: Liga[],
	pilih: (i: number) => void,
	maksTinggi = Infinity,
	/** Urutan liga di grafik arc, untuk tampilan "lajur". */
	lajur: number[] = []
) {
	const w = wadah.clientWidth;
	const sempit = w < 560;
	const h = Math.max(sempit ? 240 : 340, Math.min(sempit ? 500 : 600, maksTinggi));
	const m = { k: sempit ? 52 : 74, n: 12, a: 10, b: 44 };
	// Batas dilonggarkan bila data melewatinya; ruang kosong di tepi dipakai nama sudut.
	const x = d3.scaleLinear(
		[Math.min(-70, d3.min(liga, (l) => l.saldo)! - 5), Math.max(65, d3.max(liga, (l) => l.saldo)! + 5)],
		[m.k, w - m.n]
	);
	const y = d3.scaleLinear(
		[
			Math.min(-1760, d3.min(liga, (l) => l.uang)! * 1.2),
			Math.max(700, d3.max(liga, (l) => l.uang)! * 1.3)
		],
		[h - m.b, m.a]
	);
	const r = sempit ? 5.5 : 7;
	const semua = d3.range(liga.length);
	wadah.textContent = '';
	const svg = d3.select(wadah).append('svg').attr('width', w).attr('height', h);

	const sumbuY = svg
		.append('g')
		.attr('class', 'poros hanya-uang')
		.attr('transform', `translate(${m.k},0)`)
		.call(
			d3
				.axisLeft(y)
				.ticks(8)
				.tickFormat((v) => {
					const n = v.valueOf();
					// Di layar sempit lambang euro dibuang agar angka muat; judul sumbu menyebut satuannya.
					return n === 0 ? '0' : sempit ? tandaJuta(n).replace('€', '') : tandaJuta(n);
				})
				.tickSize(-(w - m.k - m.n))
		);
	sumbuY.select('.domain').remove();
	svg
		.append('g')
		.attr('class', 'poros bukan-lajur')
		.attr('transform', `translate(0,${h - m.b})`)
		.call(
			d3
				.axisBottom(x)
				.ticks(sempit ? 6 : 12)
				.tickFormat((v) => tanda(v.valueOf()))
				.tickSizeOuter(0)
		);
	svg
		.append('line')
		.attr('class', 'bukan-lajur')
		.attr('x1', x(0))
		.attr('x2', x(0))
		.attr('y1', m.a)
		.attr('y2', h - m.b)
		.attr('stroke', TINTA);
	svg
		.append('line')
		.attr('class', 'hanya-uang')
		.attr('x1', m.k)
		.attr('x2', w - m.n)
		.attr('y1', y(0))
		.attr('y2', y(0))
		.attr('stroke', TINTA);
	svg
		.append('text')
		.attr('class', 'sumbu bukan-lajur')
		.attr('x', w - m.n)
		.attr('y', h - 6)
		.attr('text-anchor', 'end')
		.text('Saldo pemain: direkrut dikurangi dilepas →');
	svg
		.append('text')
		.attr('class', 'sumbu hanya-uang')
		.attr('transform', `translate(11,${m.a}) rotate(-90)`)
		.attr('text-anchor', 'end')
		.text(sempit ? 'Saldo uang (€): diterima dikurangi dibayar →' : 'Saldo uang: diterima dikurangi dibayar →');

	const jumlah = d3.rollup(liga, (v) => v.length, peran);
	// Di layar sempit nama sudut dua baris, jadi sudut bawah dinaikkan agar tidak menimpa sumbu.
	const dasar = h - m.b - (sempit ? 21 : 10);
	const tempat: [nomor: 0 | 1 | 2 | 3, x: number, y: number, rata: string][] = [
		[0, m.k + 8, m.a + 14, 'start'],
		[2, w - m.n - 4, m.a + 14, 'end'],
		[1, m.k + 8, dasar, 'start'],
		[3, w - m.n - 4, dasar, 'end']
	];
	const pojok = svg
		.append('g')
		.selectAll('text')
		.data(tempat)
		.join('text')
		.attr('class', 'pojok hanya-uang')
		.attr('x', (d) => d[1])
		.attr('y', (d) => d[2])
		.attr('text-anchor', (d) => d[3]);
	pojok
		.append('tspan')
		.attr('x', (d) => d[1])
		.text((d) => (sempit ? `${SUDUT[d[0]].split(', ')[0]},` : SUDUT[d[0]]));
	if (sempit)
		pojok
			.append('tspan')
			.attr('x', (d) => d[1])
			.attr('dy', 13)
			.text((d) => SUDUT[d[0]].split(', ')[1]);
	pojok.append('tspan').text((d) => ` (${jumlah.get(d[0]) ?? 0})`);

	// Tampilan "pemain saja": semua liga di satu garis, digeser agar tidak bertumpuk.
	const lebah = liga.map((l) => ({ x: x(l.saldo), y: h / 2 }));
	d3.forceSimulation(lebah)
		.force('x', d3.forceX((_, i) => x(liga[i].saldo)).strength(1))
		.force('y', d3.forceY(h / 2).strength(0.04))
		.force('tabrak', d3.forceCollide(r + 1.5))
		.stop()
		.tick(200);

	const titik = svg
		.append('g')
		.selectAll('path')
		.data(semua)
		.join('path')
		.attr('d', (i) => d3.symbol(KONF[liga[i].konf].bentuk, Math.PI * r * r)())
		.attr('fill', (i) => KONF[liga[i].konf].warna)
		.attr('stroke', LATAR)
		.attr('stroke-width', 1.5)
		.style('cursor', 'pointer')
		.on('pointermove pointerdown', (e: PointerEvent, i) =>
			tunjukKeterangan(
				[liga[i].negara, `pemain ${tanda(liga[i].saldo)}`, `uang ${tandaJuta(liga[i].uang)}`],
				e
			)
		)
		.on('pointerleave', tinggalkan)
		.on('click', (_, i) => pilih(i));
	const nama = svg.append('g').attr('class', 'label-titik');
	const lapisCatatan = svg.append('g');

	let tersusun = false;
	// Pudar tiap liga menurut sorotan terakhir; dipakai juga untuk label yang digambar ulang.
	let pudar = (_i: number) => 1;
	return {
		/** catatan: anotasi langsung untuk liga tertentu, dari langkah cerita yang aktif. */
		susun(mode: Mode, catatan: { i: number; teks: string[] }[] = []) {
			const lama = tersusun ? lamaGerak() : 0;
			tersusun = true;
			const dua = mode === 'uang';
			const deret = d3.scalePoint<number>(lajur, [m.k + 10, w - m.n - 10]);
			const posisi: [number, number][] = liga.map((l, i) =>
				mode === 'lajur'
					? [deret(i) ?? x(l.saldo), h / 2]
					: dua
						? [x(l.saldo), y(l.uang)]
						: [lebah[i].x, lebah[i].y]
			);
			svg
				.selectAll('.bukan-lajur')
				.transition()
				.duration(lama)
				.attr('opacity', mode === 'lajur' ? 0 : 1);
			titik
				.transition()
				.duration(lama)
				.attr('transform', (i) => `translate(${posisi[i]})`);
			svg
				.selectAll('.hanya-uang')
				.transition()
				.duration(lama)
				.attr('opacity', dua ? 1 : 0);
			// Yang paling jauh dari nol diberi nama lebih dulu.
			const jauh = (l: Liga) =>
				dua ? Math.abs(l.uang) / 400 + Math.abs(l.saldo) / 60 : Math.abs(l.saldo);
			const dicatat = new Set(catatan.map((c) => c.i));
			const urut = [...semua].filter((i) => !dicatat.has(i)).sort((a, b) => jauh(liga[b]) - jauh(liga[a]));
			const sudut: Kotak[] = dua
				? tempat.map(([, tx, ty, rata]): Kotak => [rata === 'end' ? tx - 200 : tx, ty - 14, 200, sempit ? 31 : 22])
				: [];
			const letak = tataCatatan(
				catatan.map((c) => ({ x: posisi[c.i][0], y: posisi[c.i][1], r, teks: c.teks })),
				w,
				h - m.b,
				[...sudut, ...posisi.map(([px, py]): Kotak => [px - r, py - r, 2 * r, 2 * r])],
				m.k + 4
			);
			catatSVG(lapisCatatan, letak, w, lama);
			const halangan: Kotak[] = [
				...posisi.map(([px, py]): Kotak => [px - r, py - r, 2 * r, 2 * r]),
				...kotakCatatan(letak)
			];
			if (dua)
				for (const [, tx, ty, rata] of tempat)
					halangan.push([rata === 'end' ? tx - 220 : tx, ty - 14, 220, sempit ? 31 : 22]);
			const label = beriNama(
				urut.map((i) => ({ i, teks: liga[i].negara, x: posisi[i][0], y: posisi[i][1], r })),
				halangan,
				w,
				h - m.b
			);
			nama
				.selectAll('text')
				.data(label, (d) => (d as (typeof label)[number]).i)
				.join('text')
				.attr('x', (d) => d.tx)
				.attr('y', (d) => d.ty)
				.text((d) => d.teks)
				.style('opacity', (d) => (pudar(d.i) < 1 ? pudar(d.i) : null))
				.attr('opacity', 0)
				.transition()
				.delay(lama)
				.duration(lama ? 200 : 0)
				.attr('opacity', 1);
		},
		sorot(disorot: number | null, terang: number[] = []) {
			pudar = (i) =>
				disorot !== null ? (i === disorot ? 1 : 0.28) : !terang.length || terang.includes(i) ? 1 : 0.28;
			nama
				.selectAll<SVGTextElement, { i: number }>('text')
				.style('opacity', (d) => (pudar(d.i) < 1 ? pudar(d.i) : null));
			titik
				.attr('opacity', pudar)
				.attr('stroke', (i) => (i === disorot ? TINTA : LATAR));
		}
	};
}
