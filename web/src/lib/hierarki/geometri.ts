// Posisi tiap simpul pada keempat tata letak. Semua bentuk diubah menjadi
// poligon dengan jumlah titik tetap, sehingga satu bentuk bisa berubah mulus
// menjadi bentuk lain.
import * as d3 from 'd3';
import type { Simpul } from './data.ts';
import type { Tampilan } from './tampilan.ts';

export type Kotak = { jenis: 'kotak'; x0: number; y0: number; x1: number; y1: number };
export type Busur = {
	jenis: 'busur';
	cx: number;
	cy: number;
	a0: number;
	a1: number;
	r0: number;
	r1: number;
	R: number;
};
export type Bulat = { jenis: 'bulat'; x: number; y: number; r: number };
export type Bentuk = Kotak | Busur | Bulat;
export type Titik = [number, number][];

function treemap(akar: Simpul, W: number, H: number) {
	const hasil = d3
		.treemap<Simpul['data']>()
		.size([W, H])
		.paddingInner((d) => (d.depth === 0 ? 6 : d.depth === 1 ? 3 : 1))
		.paddingTop((d) => (d.depth === 1 ? 24 : d.depth === 2 ? 19 : 0))
		.paddingBottom((d) => (d.depth === 2 ? 2 : 0))
		.paddingLeft((d) => (d.depth === 2 ? 2 : 0))
		.paddingRight((d) => (d.depth === 2 ? 2 : 0))
		.round(true)(akar);
	return new Map<number, Bentuk>(
		hasil
			.descendants()
			.slice(1)
			.map((n) => [
				(n as unknown as Simpul).no,
				{
					jenis: 'kotak',
					x0: n.x0,
					y0: n.y0,
					x1: Math.max(n.x0, n.x1),
					y1: Math.max(n.y0, n.y1)
				}
			])
	);
}

function sunburst(akar: Simpul, W: number, H: number) {
	const hasil = d3.partition<Simpul['data']>().size([2 * Math.PI, 1])(akar);
	// Di layar lebar, sisakan ruang di kiri dan kanan untuk nama klub di luar lingkaran.
	const R = Math.min(H / 2 - 16, W >= 900 ? W / 2 - 200 : W / 2 - 16);
	const r = [0, 0.26, 0.45, 0.7, 1].map((v) => v * R);
	return new Map<number, Bentuk>(
		hasil
			.descendants()
			.slice(1)
			.map((n) => [
				(n as unknown as Simpul).no,
				{
					jenis: 'busur',
					cx: W / 2,
					cy: H / 2,
					a0: n.x0,
					a1: n.x1,
					r0: r[n.depth],
					r1: r[n.depth + 1],
					R
				}
			])
	);
}

function icicle(akar: Simpul, W: number, H: number) {
	const hasil = d3.partition<Simpul['data']>().size([H, 1])(akar);
	// Batas kolom konfederasi, liga, dan klub; di layar sempit kolom kiri dipersempit.
	const x = W < 700 ? [0, 0, 0.14, 0.46, 1] : [0, 0, 0.17, 0.5, 1];
	return new Map<number, Bentuk>(
		hasil
			.descendants()
			.slice(1)
			.map((n) => [
				(n as unknown as Simpul).no,
				{
					jenis: 'kotak',
					x0: x[n.depth] * W,
					y0: n.x0,
					x1: x[n.depth + 1] * W - 3,
					y1: n.x1
				}
			])
	);
}

function pack(akar: Simpul, W: number, H: number) {
	const hasil = d3
		.pack<Simpul['data']>()
		.size([1000, 1000])
		.padding((d) => (d.depth === 0 ? 18 : d.depth === 1 ? 5 : 1.5))(akar);

	// Lingkaran konfederasi disusun berjajar agar mengisi bidang yang melebar.
	const konf = hasil.children!;
	const akarNilai = konf.map((d) => Math.sqrt(d.value!));
	const jarak = 18;
	const bawah = 26; // ruang untuk nama konfederasi
	const k = Math.min(
		(H - bawah - 4) / (2 * d3.max(akarNilai)!),
		(W - jarak * (konf.length - 1)) / (2 * d3.sum(akarNilai))
	);
	let x = (W - 2 * k * d3.sum(akarNilai) - jarak * (konf.length - 1)) / 2;

	const peta = new Map<number, Bentuk>();
	konf.forEach((c, i) => {
		const r = k * akarNilai[i];
		const skala = r / c.r;
		const cx = x + r;
		const cy = (H - bawah) / 2;
		c.each((n) =>
			peta.set((n as unknown as Simpul).no, {
				jenis: 'bulat',
				x: cx + (n.x - c.x) * skala,
				y: cy + (n.y - c.y) * skala,
				r: n.r * skala
			})
		);
		x += 2 * r + jarak;
	});
	return peta;
}

const TATA = { treemap, sunburst, icicle, pack };

/** Peta id simpul ke bentuknya pada tata letak yang dipilih. */
export const tataLetak = (view: Tampilan, akar: Simpul, W: number, H: number) =>
	TATA[view](akar, W, H);

/** n titik per sisi, urut: sisi atas/luar, kanan, bawah/dalam, kiri. */
export function titik(b: Bentuk, n: number): Titik {
	const t: Titik = [];
	const urut = d3.range(n).map((i) => i / n);

	if (b.jenis === 'kotak') {
		const sudut: Titik = [
			[b.x0, b.y0],
			[b.x1, b.y0],
			[b.x1, b.y1],
			[b.x0, b.y1]
		];
		sudut.forEach(([ax, ay], i) => {
			const [bx, by] = sudut[(i + 1) % 4];
			for (const u of urut) t.push([ax + (bx - ax) * u, ay + (by - ay) * u]);
		});
	} else if (b.jenis === 'busur') {
		const P = (a: number, r: number) =>
			t.push([b.cx + Math.sin(a) * r, b.cy - Math.cos(a) * r]);
		for (const u of urut) P(b.a0 + (b.a1 - b.a0) * u, b.r1);
		for (const u of urut) P(b.a1, b.r1 + (b.r0 - b.r1) * u);
		for (const u of urut) P(b.a1 + (b.a0 - b.a1) * u, b.r0);
		for (const u of urut) P(b.a0, b.r0 + (b.r1 - b.r0) * u);
	} else {
		for (let i = 0; i < 4 * n; i++) {
			const a = -Math.PI / 4 + (i / (4 * n)) * 2 * Math.PI;
			t.push([b.x + Math.sin(a) * b.r, b.y - Math.cos(a) * b.r]);
		}
	}
	return t;
}

export const jalur = (t: Titik) =>
	'M' + t.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
