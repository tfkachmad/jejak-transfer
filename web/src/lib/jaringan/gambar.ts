// Melukis node-link ke kanvas. Semua warna jaringan diatur di file ini.
import * as d3 from 'd3';
import type { Hubungan, Klub, Warna } from './data.ts';
import { catatKanvas, tataCatatan, type Kotak, type Letak } from '#lib/anotasi.ts';

const TINTA = '#10231a';
const LATAR = '#f7f6ee';
export const HURUF = "'Archivo Variable', system-ui, sans-serif";

export type Titik = [number, number];
export type Rupa = { warna: string; bentuk: d3.SymbolType };

/** Warna dan bentuk tiga komunitas utama, berurutan; sisanya memakai LAIN. */
export const RUPA_KOMUNITAS: Rupa[] = [
	{ warna: '#5b6a60', bentuk: d3.symbolCircle },
	{ warna: '#e0568a', bentuk: d3.symbolSquare },
	{ warna: '#2290c8', bentuk: d3.symbolTriangle }
];
export const LAIN: Rupa = { warna: '#7f8a80', bentuk: d3.symbolDiamond };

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
	/** Anotasi langsung untuk klub tertentu, dari langkah cerita yang sedang aktif. */
	catatan?: { i: number; teks: string[] }[];
	/** Klub selain yang beranotasi diredupkan, dan namanya tidak ditulis. */
	redup?: boolean;
};

export function lukis(ctx: CanvasRenderingContext2D, a: Adegan) {
	const { posisi, jari, fokus } = a;
	const dekat = fokus === null ? null : new Set([fokus, ...(a.tetangga.get(fokus) ?? [])]);
	const tampak = (a.catatan ?? []).filter((c) => posisi[c.i]).map((c) => c.i);
	const terang = !dekat && a.redup && tampak.length ? new Set(tampak) : null;
	ctx.clearRect(0, 0, a.lebar, a.tinggi);

	ctx.lineCap = 'round';
	for (const [i, j, jumlah] of a.hubungan) {
		const p = posisi[i];
		const q = posisi[j];
		if (!p || !q) continue;
		const kena = fokus === i || fokus === j;
		// Saat redup, garis milik klub yang terang tetap terlihat agar perannya sebagai penghubung terbaca.
		const garisTerang = terang ? (terang.has(i) || terang.has(j) ? 0.4 : 0.07) : null;
		const pekat = kena ? 0.65 : dekat ? 0.025 : (garisTerang ?? (a.padat ? 0.12 : 0.16));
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
		ctx.globalAlpha = ((dekat && !dekat.has(k.i)) || (terang && !terang.has(k.i)) ? 0.2 : 1) * (a.hadir[k.i] ?? 1);
		ctx.save();
		ctx.translate(...posisi[k.i]!);
		ctx.beginPath();
		d3.symbol(bentuk, Math.PI * jari[k.i] ** 2).context(ctx)();
		ctx.fillStyle = warna;
		ctx.fill();
		if (k.i === fokus) {
			// Cincin tinta dengan garis terang di dalamnya, agar tetap terlihat di klub berwarna tinta.
			ctx.lineWidth = 6;
			ctx.strokeStyle = TINTA;
			ctx.stroke();
			ctx.lineWidth = 2;
			ctx.strokeStyle = LATAR;
		} else {
			ctx.lineWidth = 0.8;
			ctx.strokeStyle = 'rgba(16, 35, 26, 0.45)';
		}
		ctx.stroke();
		ctx.restore();
	}
	ctx.globalAlpha = 1;
	const ada = (a.catatan ?? []).filter((c) => posisi[c.i]);
	// Lingkaran klub lain menjadi halangan, agar teks anotasi sebisa mungkin jatuh di ruang kosong.
	const halangan = a.klub
		.filter((k) => posisi[k.i] && jari[k.i] >= 3)
		.map((k): Kotak => {
			const [x, y] = posisi[k.i]!;
			return [x - jari[k.i], y - jari[k.i], 2 * jari[k.i], 2 * jari[k.i]];
		});
	const letak = tataCatatan(
		ada.map((c) => ({ x: posisi[c.i]![0], y: posisi[c.i]![1], r: jari[c.i], teks: c.teks })),
		a.lebar,
		a.tinggi,
		halangan
	);
	// Klub yang ditunjuk anotasi diberi cincin agar mudah ditemukan di antara klub lain.
	for (const c of ada) {
		const [x, y] = posisi[c.i]!;
		ctx.beginPath();
		ctx.arc(x, y, jari[c.i] + 3, 0, 2 * Math.PI);
		ctx.lineWidth = 2;
		ctx.strokeStyle = TINTA;
		ctx.stroke();
	}
	if (!terang) tulisNama(ctx, a, dekat, letak);
	catatKanvas(ctx, letak, a.lebar);
}

// Nama ditulis hanya bila tidak menimpa nama lain; yang disorot didahulukan.
function tulisNama(
	ctx: CanvasRenderingContext2D,
	a: Adegan,
	dekat: Set<number> | null,
	letak: Letak[]
) {
	const { posisi, jari, fokus, klub } = a;
	const calon = dekat
		? [...dekat].sort(
				(x, y) => Number(y === fokus) - Number(x === fokus) || klub[y].mitra - klub[x].mitra
			)
		: a.label;
	// Baris-baris anotasi ikut dihindari, dan klub yang beranotasi tidak diberi nama lagi.
	const kotak: { x: number; y: number; lebar: number }[] = letak.flatMap((l) =>
		l.teks.map((_, k) => ({ x: l.kx + l.lebar / 2, y: l.ky + 15 * k + 11.5, lebar: l.lebar }))
	);
	const dicatat = new Set((a.catatan ?? []).map((c) => c.i));
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	for (const i of calon) {
		const p = posisi[i];
		if (!p || dicatat.has(i)) continue;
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
