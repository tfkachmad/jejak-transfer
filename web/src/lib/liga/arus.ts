// Chord, Sankey, dan arc untuk arus terbesar. Tiap fungsi menggambar lalu mengembalikan penyorot.
import * as d3 from 'd3';
import { sempit as layarSempit } from '#lib/cerita/layar.ts';
import { HURUF } from '#lib/warna.ts';
import { tinggalkan, tunjukKeterangan } from './alat.ts';
import { KONF, pendekNegara, type Arus, type Liga } from './data.ts';

type Isi = {
	liga: Liga[];
	/** Arus yang digambar, dari yang terbesar. */
	data: Arus[];
	/** Liga yang muncul di data, menurut urutan komunitas. */
	urut: number[];
	pilih: (i: number) => void;
	/** Tinggi layar yang tersedia di dalam cerita. */
	tinggi?: number;
};
/**
 * Menyorot satu liga, atau (bila tidak ada liga disorot) menebalkan arus yang sedang diceritakan
 * sehingga warna pekat hanya jatuh pada pesan langkah itu.
 */
export type Penyorot = (liga: number | null, aksen?: Arus[]) => void;
type Tanda = { f: Arus };

const warnaLiga = (liga: Liga[], i: number) => KONF[liga[i].konf].warna;

/** Keterangan saat menunjuk, dan pudarnya arus lain saat satu liga disorot. */
function penyorot<D extends Tanda>(
	{ liga, data }: Isi,
	svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
	tanda: d3.Selection<SVGPathElement, D, SVGGElement, unknown>
): Penyorot {
	tanda
		.on('pointermove pointerdown', (e, { f: [a, b, n] }) =>
			tunjukKeterangan(
				[`${liga[a].negara} → ${liga[b].negara}`, `${n} transfer`],
				e as MouseEvent
			)
		)
		.on('pointerleave', (e) => tinggalkan(e as PointerEvent));
	// Makin banyak arus, makin tipis warnanya agar yang di bawah masih tampak.
	const biasa = data.length <= 60 ? 0.5 : data.length <= 120 ? 0.38 : 0.24;
	return (pilihan, aksen = []) => {
		// Liga yang tidak ada di arus yang digambar tidak memudarkan seluruh grafik.
		const disorot = data.some((f) => f[0] === pilihan || f[1] === pilihan) ? pilihan : null;
		const tebal = new Set(aksen.filter((f) => data.includes(f)));
		tanda.attr('opacity', ({ f }) =>
			disorot !== null
				? f[0] === disorot || f[1] === disorot
					? 0.75
					: 0.04
				: tebal.size
					? tebal.has(f)
						? 0.85
						: 0.12
					: biasa
		);
		svg.selectAll<SVGTextElement, unknown>('.nama').classed('disorot', function () {
			return Number(this.dataset.i) === disorot;
		});
	};
}

function bidang(wadah: HTMLElement, w: number, h: number) {
	wadah.textContent = '';
	return d3.select(wadah).append('svg').attr('width', w).attr('height', h);
}

export function chord(wadah: HTMLElement, isi: Isi): Penyorot {
	const { liga, data, urut, pilih, tinggi: maksTinggi = Infinity } = isi;
	const w = wadah.clientWidth;
	const sisi = Math.min(w, 720, maksTinggi);
	// Di layar sempit atau pendek (ponsel mendatar) huruf dan kepala panah memakai ukuran ponsel.
	const sempit = Math.min(w, 720) < 600 || sisi < 400;
	const uk = sempit ? 11 : 12.5;
	const nama = (i: number) => (sempit ? pendekNegara(liga[i].negara) : liga[i].negara);
	const pos = new Map(urut.map((i, k) => [i, k]));
	const M = urut.map(() => urut.map(() => 0));
	for (const f of data) M[pos.get(f[0])!][pos.get(f[1])!] = f[2];
	const susunan = d3
		.chordDirected()
		.padAngle(Math.min(0.04, 0.9 / urut.length))
		.sortSubgroups(d3.descending)(M);
	const tengah = (d: d3.ChordGroup) => (d.startAngle + d.endAngle) / 2;
	// Jari-jari terbesar yang membuat setiap nama, ditulis keluar dari lingkaran, tetap di dalam bidang.
	// Nama di atas dan bawah lingkaran membatasi tinggi, nama di kiri dan kanan membatasi lebar, jadi
	// lingkaran memakai bidang sepenuhnya alih-alih menyisakan tepi tetap di semua sisi.
	const ukur = document.createElement('canvas').getContext('2d')!;
	// Diukur pada tebal 800, tebal nama liga yang disorot, agar nama itu pun tidak terpotong.
	ukur.font = `800 ${uk}px ${HURUF}`;
	const batas = susunan.groups.map((d) => {
		const panjang = 6 + ukur.measureText(nama(urut[d.index])).width;
		const a = tengah(d);
		const tegak = (sisi / 2 - 8) / Math.max(Math.abs(Math.cos(a)), 1e-3);
		const datar = (w / 2 - 8) / Math.max(Math.abs(Math.sin(a)), 1e-3);
		return Math.min(tegak, datar) - panjang;
	});
	const luar = Math.max(24, Math.min(sisi / 2 - 20, ...batas));
	const dalam = luar - 11;
	const svg = bidang(wadah, w, sisi);
	const g = svg.append('g').attr('transform', `translate(${w / 2},${sisi / 2})`);
	const pita = d3
		.ribbonArrow()
		.radius(dalam - 2)
		.padAngle(1 / dalam)
		.headRadius(sempit ? 5 : 8);
	const asal = new Map(data.map((f) => [`${pos.get(f[0])},${pos.get(f[1])}`, f]));
	const ribbon = g
		.append('g')
		.selectAll<SVGPathElement, Tanda & { r: d3.Chord }>('path')
		.data(susunan.map((r) => ({ r, f: asal.get(`${r.source.index},${r.target.index}`)! })))
		.join('path')
		.attr('d', (d) => pita(d.r as unknown as d3.Ribbon) as unknown as string)
		.attr('fill', (d) => warnaLiga(liga, d.f[0]));
	const busur = d3.arc<d3.ChordGroup>().innerRadius(dalam).outerRadius(luar);
	const grup = g.append('g').selectAll('g').data(susunan.groups).join('g');
	grup
		.append('path')
		.attr('d', busur)
		.attr('fill', (d) => warnaLiga(liga, urut[d.index]));
	grup
		.append('text')
		.attr('class', 'nama')
		.attr('data-i', (d) => urut[d.index])
		.attr('transform', (d) => {
			const a = tengah(d) * (180 / Math.PI) - 90;
			return `rotate(${a}) translate(${luar + 6}) ${a > 90 ? 'rotate(180)' : ''}`;
		})
		.attr('text-anchor', (d) => (tengah(d) > Math.PI ? 'end' : 'start'))
		.attr('dy', '.35em')
		.style('font-size', `${uk}px`)
		.text((d) => nama(urut[d.index]))
		.on('click', (_, d) => pilih(urut[d.index]));
	return penyorot(isi, svg, ribbon);
}

export function sankey(wadah: HTMLElement, isi: Isi): Penyorot {
	const { liga, data, urut, pilih } = isi;
	const w = wadah.clientWidth;
	const sempit = w < 600;
	const tepi = sempit ? 82 : 140;
	const kiri = urut.filter((i) => data.some((f) => f[0] === i));
	const kanan = urut.filter((i) => data.some((f) => f[1] === i));
	const banyak = Math.max(kiri.length, kanan.length);
	const batas = isi.tinggi ?? Infinity;
	// Batas bawah tidak boleh melebihi ruang yang diberikan, agar Sankey tidak meluap dari bidangnya.
	const tinggi = Math.max(Math.min(layarSempit() ? 300 : 340, batas), Math.min(700, banyak * 22 + 120, batas));
	const jarak = banyak > 24 ? 5 : 8;
	const total = d3.sum(data, (f) => f[2]);
	const skala = (tinggi - 26 - jarak * (banyak - 1)) / total;

	type Simpul = { i: number; y: number; h: number; jumlah: number; isi: number };
	const kolom = (daftar: number[], sisi: 0 | 1) => {
		const jumlah = daftar.map((i) =>
			d3.sum(
				data.filter((f) => f[sisi] === i),
				(f) => f[2]
			)
		);
		let y = 24 + (tinggi - 26 - (total * skala + jarak * (daftar.length - 1))) / 2;
		return new Map(
			daftar.map((i, n) => {
				const simpul: Simpul = { i, y, h: jumlah[n] * skala, jumlah: jumlah[n], isi: y };
				// Simpul kecil tetap diberi ruang setinggi satu baris nama.
				y += Math.max(simpul.h, 13 - jarak) + jarak;
				return [i, simpul];
			})
		);
	};
	const A = kolom(kiri, 0);
	const B = kolom(kanan, 1);
	const ke = new Map(urut.map((i, n) => [i, n]));
	const tautan = [...data]
		.sort((a, b) => ke.get(a[0])! - ke.get(b[0])! || ke.get(a[1])! - ke.get(b[1])!)
		.map((f) => {
			const a = A.get(f[0])!;
			const b = B.get(f[1])!;
			const t = f[2] * skala;
			const d = { f, t, y0: a.isi + t / 2, y1: b.isi + t / 2 };
			a.isi += t;
			b.isi += t;
			return d;
		});
	const x0 = tepi + 12;
	const x1 = w - tepi - 12;
	const mx = (x0 + x1) / 2;
	const bawah = d3.max([...A.values(), ...B.values()], (d) => d.y + Math.max(d.h, 8))!;
	const svg = bidang(wadah, w, bawah + 6);
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', x0)
		.attr('y', 12)
		.attr('text-anchor', 'end')
		.text('Melepas');
	svg.append('text').attr('class', 'sumbu').attr('x', x1).attr('y', 12).text('Merekrut');
	const jalur = svg
		.append('g')
		.attr('fill', 'none')
		.selectAll<SVGPathElement, (typeof tautan)[number]>('path')
		.data(tautan)
		.join('path')
		.attr('d', (d) => `M${x0},${d.y0}C${mx},${d.y0} ${mx},${d.y1} ${x1},${d.y1}`)
		.attr('stroke', (d) => warnaLiga(liga, d.f[0]))
		.attr('stroke-width', (d) => Math.max(1, d.t));
	for (const [peta, x, rata] of [
		[A, x0, 'end'],
		[B, x1, 'start']
	] as const) {
		const g = svg
			.append('g')
			.selectAll('g')
			.data([...peta.values()])
			.join('g');
		g.append('rect')
			.attr('x', rata === 'end' ? x - 10 : x)
			.attr('y', (d) => d.y)
			.attr('width', 10)
			.attr('height', (d) => Math.max(1, d.h))
			.attr('fill', (d) => warnaLiga(liga, d.i));
		g.append('text')
			.attr('class', 'nama')
			.attr('data-i', (d) => d.i)
			.attr('x', rata === 'end' ? x - 16 : x + 16)
			.attr('y', (d) => d.y + d.h / 2)
			.attr('dy', '.35em')
			.attr('text-anchor', rata)
			.style('font-size', `${sempit ? 11 : 12.5}px`)
			.text((d) => (sempit ? pendekNegara(liga[d.i].negara) : `${liga[d.i].negara} ${d.jumlah}`))
			.on('click', (_, d) => pilih(d.i));
	}
	return penyorot(isi, svg, jalur);
}

/** Mendatar di layar lebar, tegak di layar sempit. Busur di satu sisi maju, sisi lain balik. */
export function arc(wadah: HTMLElement, isi: Isi): Penyorot {
	const { liga, data, urut, pilih } = isi;
	const w = wadah.clientWidth;
	const tegak = w < 760;
	const pos = new Map(urut.map((i, k) => [i, k]));
	const pita = 112;
	const maksTinggi = isi.tinggi ?? Infinity;
	const panjang = tegak
		? Math.max(360, Math.min(urut.length * 21, Math.max(urut.length * 14, maksTinggi)))
		: w;
	const letak = d3.scalePoint<number>(urut, [14, panjang - 14]);
	const rMaks = (panjang - 28) / 2;
	const ruang = tegak ? (w - pita) / 2 - 6 : Math.max(90, Math.min(230, (maksTinggi - pita - 20) / 2));
	const pipih = Math.min(1, ruang / rMaks);
	const maju = (a: number, b: number) => pos.get(b)! > pos.get(a)!;
	const jari = (a: number, b: number) => Math.abs(letak(b)! - letak(a)!) / 2;
	const tertinggi = (arah: boolean) =>
		d3.max(
			data.filter(([a, b]) => maju(a, b) === arah),
			([a, b]) => jari(a, b) * pipih
		) ?? 0;
	const atas = tertinggi(true) + 10;
	const tinggi = tegak ? panjang : atas + pita + tertinggi(false) + 10;
	const tepi1 = tegak ? (w - pita) / 2 : atas;
	const tepi2 = tepi1 + pita;
	const svg = bidang(wadah, w, tinggi);
	const maks = data[0][2];
	const busur = svg
		.append('g')
		.attr('fill', 'none')
		.selectAll<SVGPathElement, Tanda>('path')
		// Arus terbesar digambar terakhir agar berada di atas.
		.data([...data].reverse().map((f) => ({ f })))
		.join('path')
		.attr('d', ({ f: [a, b] }) => {
			const r = jari(a, b);
			// Maju: atas (atau kanan di layar tegak). Balik: bawah (atau kiri).
			if (tegak) {
				const x = maju(a, b) ? tepi2 : tepi1;
				return `M${x},${letak(a)}A${r * pipih},${r} 0 0 1 ${x},${letak(b)}`;
			}
			const y = maju(a, b) ? tepi1 : tepi2;
			return `M${letak(a)},${y}A${r},${r * pipih} 0 0 1 ${letak(b)},${y}`;
		})
		.attr('stroke', (d) => warnaLiga(liga, d.f[0]))
		.attr('stroke-width', (d) => 0.8 + (d.f[2] / maks) * 7);
	const g = svg
		.append('g')
		.selectAll('g')
		.data(urut)
		.join('g')
		.attr('transform', (i) => (tegak ? `translate(0,${letak(i)})` : `translate(${letak(i)},0)`));
	for (const t of [tepi1, tepi2])
		g.append('path')
			.attr('transform', tegak ? `translate(${t},0)` : `translate(0,${t})`)
			.attr('d', (i) => d3.symbol(KONF[liga[i].konf].bentuk, 42)())
			.attr('fill', (i) => warnaLiga(liga, i));
	g.append('text')
		.attr('class', 'nama')
		.attr('data-i', (i) => i)
		.text((i) => (tegak ? pendekNegara(liga[i].negara) : liga[i].negara))
		.attr('text-anchor', 'middle')
		.attr('dy', '.35em')
		.style('font-size', `${tegak ? 11 : 12}px`)
		.attr(
			'transform',
			tegak ? `translate(${w / 2},0)` : `translate(0,${(tepi1 + tepi2) / 2}) rotate(-90)`
		)
		.on('click', (_, i) => pilih(i));
	return penyorot(isi, svg, busur);
}
