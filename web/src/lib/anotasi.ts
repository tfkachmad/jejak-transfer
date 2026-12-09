// Anotasi langsung di grafik: kalimat pendek di dekat tanda yang dibicarakan, dengan garis penunjuk.
// Tata letaknya dihitung sekali, lalu digambar ke SVG (grafik D3) atau kanvas (jaringan).
import type * as d3 from 'd3';

const TINTA = '#10231a';
const LATAR = '#f7f6ee';
const HURUF = "'Archivo Variable', system-ui, sans-serif";
const BARIS = 15;

export type Catatan = {
	/** Pusat tanda yang ditunjuk. */
	x: number;
	y: number;
	/** Jari-jari tanda, agar garis penunjuk berhenti di tepinya. */
	r?: number;
	/** Baris pertama ditebalkan (biasanya nama), sisanya keterangan. */
	teks: string[];
	/** Letak kotak teks terhadap tanda; bawaan: ke arah tengah grafik. */
	arah?: 'kiri' | 'kanan';
	/** Geser tegak pusat kotak teks dari tanda, dalam piksel (negatif = ke atas). */
	geser?: number;
};

export type Letak = Catatan & { kx: number; ky: number; lebar: number; tinggi: number };

let pengukur: CanvasRenderingContext2D | null = null;
const huruf = (tebal: boolean, kecil: boolean) => `${tebal ? 700 : 450} ${kecil ? 11.5 : 12.5}px ${HURUF}`;

function ukur(teks: string, tebal: boolean, kecil: boolean) {
	pengukur ??= document.createElement('canvas').getContext('2d')!;
	pengukur.font = huruf(tebal, kecil);
	return pengukur.measureText(teks).width;
}

export type Kotak = [x: number, y: number, lebar: number, tinggi: number];
const timpa = (a: Kotak, b: Kotak) =>
	a[0] < b[0] + b[2] + 4 && b[0] < a[0] + a[2] + 4 && a[1] < b[1] + b[3] + 4 && b[1] < a[1] + a[3] + 4;

/**
 * Menghitung letak kotak teks tiap catatan, tetap di dalam grafik. Kotak dicoba di empat arah serong
 * (atas dan bawah, ke tengah dan ke luar) pada tiga jarak. Yang dipilih adalah letak yang paling sedikit
 * menimpa halangan; bila sama, yang lebih dekat dan lebih awal di urutan itu.
 */
export function tataCatatan(
	daftar: Catatan[],
	w: number,
	h: number,
	halangan: Kotak[] = [],
	/** Tepi kiri bidang gambar, agar anotasi tidak menimpa angka sumbu. */
	kiri = 4
): Letak[] {
	const kecil = w < 560;
	const hasil: Letak[] = [];
	for (const c of daftar) {
		const lebar = Math.max(...c.teks.map((t, k) => ukur(t, k === 0, kecil)));
		const tinggi = c.teks.length * BARIS;
		const tengah = c.arah ?? (c.x > w / 2 ? 'kiri' : 'kanan');
		const luar = tengah === 'kanan' ? 'kiri' : 'kanan';
		const jarak = (c.r ?? 6) + (kecil ? 14 : 22);
		const naik = c.geser ?? -(kecil ? 26 : 34);
		const calon = [1, 2, 3.4].flatMap((kali) =>
			(
				[
					[tengah, naik],
					[luar, naik],
					[tengah, -naik],
					[luar, -naik]
				] as const
			).map(([arah, geser]): Kotak => [
				Math.max(kiri, Math.min(w - lebar - 4, arah === 'kanan' ? c.x + jarak * kali : c.x - jarak * kali - lebar)),
				Math.max(4, Math.min(h - tinggi - 4, c.y + geser * kali - tinggi / 2)),
				lebar,
				tinggi
			])
		);
		// Kotak tanda yang ditunjuk sendiri tidak dihitung sebagai halangan.
		const r0 = c.r ?? 6;
		const sendiri: Kotak = [c.x - r0, c.y - r0, 2 * r0, 2 * r0];
		const lain = [
			...halangan.filter((b) => !(b[0] === sendiri[0] && b[1] === sendiri[1])),
			...hasil.map((l): Kotak => [l.kx, l.ky, l.lebar, l.tinggi])
		];
		// Catatan lain dan tanda yang ditunjuk tidak boleh tertimpa sama sekali.
		const nilai = (k: Kotak) =>
			lain.filter((b) => timpa(k, b)).length +
			(timpa(k, sendiri) ? 1000 : 0) +
			hasil.filter((l) => timpa(k, [l.kx, l.ky, l.lebar, l.tinggi])).length * 1000;
		let [kx, ky] = calon[0];
		let terbaik = Infinity;
		for (const k of calon) {
			const n = nilai(k);
			if (n < terbaik) [terbaik, kx, ky] = [n, k[0], k[1]];
		}
		hasil.push({ ...c, kx, ky, lebar, tinggi });
	}
	return hasil;
}

/** Ujung garis penunjuk: dari tepi tanda ke titik terdekat di tepi kotak teks. */
function garis(l: Letak): [number, number, number, number] {
	const tx = Math.max(l.kx - 3, Math.min(l.kx + l.lebar + 3, l.x));
	const ty = Math.max(l.ky - 2, Math.min(l.ky + l.tinggi + 2, l.y));
	const d = Math.hypot(tx - l.x, ty - l.y) || 1;
	const r = (l.r ?? 6) + 2;
	return [l.x + ((tx - l.x) / d) * r, l.y + ((ty - l.y) / d) * r, tx, ty];
}

/** Kotak yang dipakai catatan, agar label lain bisa menghindarinya. */
export const kotakCatatan = (letak: Letak[]): [number, number, number, number][] =>
	letak.map((l) => [l.kx - 2, l.ky - 2, l.lebar + 4, l.tinggi + 4]);

export function catatSVG(
	g: d3.Selection<SVGGElement, unknown, null, undefined>,
	letak: Letak[],
	w: number,
	tunda = 0
) {
	const kecil = w < 560;
	g.attr('class', 'catatan').attr('pointer-events', 'none');
	const satu = g
		.selectAll<SVGGElement, Letak>('g')
		.data(letak)
		.join('g');
	satu.selectAll('*').remove();
	satu
		.append('path')
		.attr('d', (l) => {
			const [x1, y1, x2, y2] = garis(l);
			return `M${x1},${y1}L${x2},${y2}`;
		})
		.attr('stroke', TINTA)
		.attr('stroke-width', 1)
		.attr('fill', 'none');
	const teks = satu
		.append('text')
		.attr('fill', TINTA)
		.attr('stroke', LATAR)
		.attr('stroke-width', 3.5)
		.attr('stroke-linejoin', 'round')
		.attr('paint-order', 'stroke');
	teks
		.selectAll('tspan')
		.data((l) => l.teks.map((t, k) => ({ t, k, l })))
		.join('tspan')
		.attr('x', (d) => d.l.kx)
		.attr('y', (d) => d.l.ky + BARIS * d.k + 11.5)
		.style('font', (d) => huruf(d.k === 0, kecil))
		.text((d) => d.t);
	satu.attr('opacity', 0).transition().delay(tunda).duration(250).attr('opacity', 1);
}

export function catatKanvas(ctx: CanvasRenderingContext2D, letak: Letak[], w: number) {
	const kecil = w < 560;
	ctx.save();
	ctx.globalAlpha = 1;
	ctx.textAlign = 'left';
	ctx.textBaseline = 'alphabetic';
	ctx.lineJoin = 'round';
	for (const l of letak) {
		const [x1, y1, x2, y2] = garis(l);
		ctx.strokeStyle = TINTA;
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.moveTo(x1, y1);
		ctx.lineTo(x2, y2);
		ctx.stroke();
		l.teks.forEach((t, k) => {
			ctx.font = huruf(k === 0, kecil);
			const y = l.ky + BARIS * k + 11.5;
			ctx.lineWidth = 3.5;
			ctx.strokeStyle = LATAR;
			ctx.strokeText(t, l.kx, y);
			ctx.fillStyle = TINTA;
			ctx.fillText(t, l.kx, y);
		});
	}
	ctx.restore();
}
