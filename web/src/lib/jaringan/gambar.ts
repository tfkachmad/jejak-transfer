// Melukis node-link ke kanvas. Semua warna jaringan diatur di file ini.
import * as d3 from 'd3';
import type { Hubungan, Klub, Warna } from './data.ts';

const TINTA = '#10231a';
const LATAR = '#f7f6ee';
export const HURUF = "'Archivo Variable', system-ui, sans-serif";

export type Titik = [number, number];
export type Rupa = { warna: string; bentuk: d3.SymbolType };

/** Warna dan bentuk tiga komunitas utama, berurutan; sisanya memakai LAIN. */
export const RUPA_KOMUNITAS: Rupa[] = [
	{ warna: '#1f4e9c', bentuk: d3.symbolCircle },
	{ warna: '#e0568a', bentuk: d3.symbolSquare },
	{ warna: '#2b9fd9', bentuk: d3.symbolTriangle }
];
export const LAIN: Rupa = { warna: '#8c928a', bentuk: d3.symbolDiamond };

/** Merah: lebih banyak melepas; biru: lebih banyak merekrut. */
const SALDO = ['#b8352f', '#e6e3d6', '#2262b0'];
const skalaSaldo = d3
	.scaleLinear<string>()
	.domain([-12, 0, 12])
	.range(SALDO)
	.interpolate(d3.interpolateLab)
	.clamp(true);
export const PITA_SALDO = `linear-gradient(90deg, ${SALDO.join(', ')})`;

export function rupaKlub(klub: Klub, warna: Warna, komunitas: Map<number, Rupa>): Rupa {
	if (warna === 'saldo') return { warna: skalaSaldo(klub.saldo), bentuk: d3.symbolCircle };
	if (warna === 'komunitas') return komunitas.get(klub.komunitas) ?? LAIN;
	return { warna: '#4f5d54', bentuk: d3.symbolCircle };
}

export type Adegan = {
	lebar: number;
	tinggi: number;
	klub: Klub[];
	hubungan: Hubungan[];
	/** null untuk klub yang tidak digambar. */
	posisi: (Titik | null)[];
	jari: number[];
	/** Keburaman klub yang baru muncul selama perpindahan. */
	hadir: number[];
	rupa: (k: Klub) => Rupa;
	fokus: number | null;
	tetangga: Map<number, Set<number>>;
	/** Klub yang diberi nama bila tidak ada yang disorot. */
	label: number[];
	/** Garis dibuat lebih pudar saat jaringan penuh digambar tanpa penyaringan. */
	padat: boolean;
};

export function lukis(ctx: CanvasRenderingContext2D, a: Adegan) {
	const { posisi, jari, fokus } = a;
	const dekat = fokus === null ? null : new Set([fokus, ...(a.tetangga.get(fokus) ?? [])]);
	ctx.clearRect(0, 0, a.lebar, a.tinggi);

	ctx.lineCap = 'round';
	for (const [i, j, jumlah] of a.hubungan) {
		const p = posisi[i];
		const q = posisi[j];
		if (!p || !q) continue;
		const kena = fokus === i || fokus === j;
		const pekat = kena ? 0.65 : dekat ? 0.025 : a.padat ? 0.12 : 0.16;
		ctx.strokeStyle = `rgba(16, 35, 26, ${pekat})`;
		ctx.lineWidth = 0.6 + (jumlah - 1) * 0.9;
		ctx.beginPath();
		ctx.moveTo(...p);
		ctx.lineTo(...q);
		ctx.stroke();
	}

	// Yang besar dilukis dulu agar yang kecil tidak tertutup.
	for (const k of a.klub.filter((k) => posisi[k.i]).sort((x, y) => jari[y.i] - jari[x.i])) {
		const { warna, bentuk } = a.rupa(k);
		ctx.globalAlpha = (dekat && !dekat.has(k.i) ? 0.12 : 1) * (a.hadir[k.i] ?? 1);
		ctx.save();
		ctx.translate(...posisi[k.i]!);
		ctx.beginPath();
		d3.symbol(bentuk, Math.PI * jari[k.i] ** 2).context(ctx)();
		ctx.fillStyle = warna;
		ctx.fill();
		ctx.lineWidth = k.i === fokus ? 3 : 0.8;
		ctx.strokeStyle = k.i === fokus ? TINTA : 'rgba(16, 35, 26, 0.45)';
		ctx.stroke();
		ctx.restore();
	}
	ctx.globalAlpha = 1;
	tulisNama(ctx, a, dekat);
}

// Nama ditulis hanya bila tidak menimpa nama lain; yang disorot didahulukan.
function tulisNama(ctx: CanvasRenderingContext2D, a: Adegan, dekat: Set<number> | null) {
	const { posisi, jari, fokus, klub } = a;
	const calon = dekat
		? [...dekat].sort(
				(x, y) => Number(y === fokus) - Number(x === fokus) || klub[y].mitra - klub[x].mitra
			)
		: a.label;
	const kotak: { x: number; y: number; lebar: number }[] = [];
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	for (const i of calon) {
		const p = posisi[i];
		if (!p) continue;
		ctx.font = `${i === fokus ? 800 : 700} ${a.lebar < 600 ? 11 : 13}px ${HURUF}`;
		const lebar = ctx.measureText(klub[i].pendek).width;
		const x = Math.max(lebar / 2 + 2, Math.min(a.lebar - lebar / 2 - 2, p[0]));
		const y = Math.max(14, p[1] - jari[i] - 5);
		if (kotak.some((k) => Math.abs(k.x - x) < (k.lebar + lebar) / 2 + 4 && Math.abs(k.y - y) < 15))
			continue;
		kotak.push({ x, y, lebar });
		ctx.lineWidth = 3.5;
		ctx.strokeStyle = LATAR;
		ctx.strokeText(klub[i].pendek, x, y);
		ctx.fillStyle = TINTA;
		ctx.fillText(klub[i].pendek, x, y);
	}
}
