// Melukis node-link ke kanvas. Semua warna jaringan diatur di file ini.
import { ABU, HURUF, LATAR, TINTA, TINTA2 } from '#lib/warna.ts';
import { ROMBONGAN } from '#lib/hierarki/warna.ts';
import * as d3 from 'd3';
import type { Hubungan, Klub, Warna } from './data.ts';
import { catatKanvas, tataCatatan, type Kotak, type Letak } from '#lib/anotasi.ts';

export type Titik = [number, number];
export type Rupa = { warna: string; bentuk: d3.SymbolType };

/** Warna dan bentuk tiga komunitas utama, berurutan; sisanya memakai LAIN. */
export const RUPA_KOMUNITAS: Rupa[] = [
	{ warna: '#5b6a60', bentuk: d3.symbolCircle },
	{ warna: '#e0568a', bentuk: d3.symbolSquare },
	{ warna: '#2290c8', bentuk: d3.symbolTriangle }
];
export const LAIN: Rupa = { warna: ABU, bentuk: d3.symbolDiamond };
/** Klub jembatan (Portugal dan Belanda yang berbelanja di pasar lima liga top): emas dengan tepi tinta. */
export const EMAS = '#f2a900';
const BIRU_BRASIL = '#2290c8';

/** Warna benua, sama dengan bab liga: Eropa hijau, Amerika oranye, Asia ungu. */
export const WARNA_BENUA = {
	Eropa: ROMBONGAN.Eropa[1],
	Amerika: ROMBONGAN.Amerika[1],
	Asia: ROMBONGAN.Asia[1]
};

/** Palet Zamrud. Ungu: lebih banyak melepas; hijau: lebih banyak merekrut. */
const SALDO = ['#8b3fa0', '#d9d6cc', '#14804a'];
const skalaSaldo = d3
	.scaleLinear<string>()
	.domain([-12, 0, 12])
	.range(SALDO)
	.interpolate(d3.interpolateLab)
	.clamp(true);
export const PITA_SALDO = `linear-gradient(90deg, ${SALDO.join(', ')})`;

export function rupaKlub(klub: Klub, warna: Warna, komunitas: Map<number, Rupa>): Rupa {
	if (warna === 'benua') return { warna: WARNA_BENUA[klub.konf], bentuk: d3.symbolCircle };
	if (warna === 'saldo') return { warna: skalaSaldo(klub.saldo), bentuk: d3.symbolCircle };
	if (warna === 'komunitas') return komunitas.get(klub.komunitas) ?? LAIN;
	return { warna: TINTA2, bentuk: d3.symbolCircle };
}

/** Bidang lembut di belakang satu kelompok klub, beserta namanya. */
export type Kelompok = { warna: string; anggota: number[]; nama: string; bawah?: boolean; bawahKecil?: boolean };
/** Klub-klub Brasil digabung menjadi satu simpul yang bergaris ke klub Portugal. */
export type SimpulBrasil = {
	posisi: Titik;
	ke: { i: number; n: number }[];
	/** Dua baris catatan di atas nama, dan baris nama simpul. */
	catatan: string[];
	nama: string[];
};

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
	/** Semua klub di label wajib bernama; bila tidak ada tempat, nama dipindah ke ruang kosong terdekat. */
	wajib?: boolean;
	/** Saat klub berpindah tempat, nama dilewati agar tiap bingkai tetap ringan. */
	tanpaNama?: boolean;
	/** Garis dibuat lebih pudar saat jaringan penuh digambar tanpa penyaringan. */
	padat: boolean;
	/** Anotasi langsung untuk klub tertentu, dari langkah cerita yang sedang aktif. */
	catatan?: { i: number; teks: string[] }[];
	/** Klub selain yang beranotasi diredupkan, dan namanya tidak ditulis. */
	redup?: boolean;
	/** Klub yang disorot dengan warna emas; garis dari mereka dibuat lebih tegas. */
	sorot?: Set<number>;
	kelompok?: Kelompok[];
	brasil?: SimpulBrasil;
	/** Pengali keburaman tiap garis, untuk garis yang sedang memudar. */
	alphaGaris?: (i: number, j: number) => number;
	/** Garis lebih pekat, untuk gambar dengan sedikit garis. */
	tegas?: boolean;
	/** Jumlah transfer ditulis di tengah garis. */
	angka?: boolean;
};

type Kotak4 = [number, number, number, number];
/** Kotak teks (nama, catatan) pada gambar terakhir, agar kartu rincian bisa menghindarinya. */
let kotakTeks: Kotak4[] = [];
export const kotakTerakhir = (): readonly Kotak4[] => kotakTeks;
const tabrak = (a: Kotak4, b: Kotak4) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const luas = (a: Kotak4, b: Kotak4) =>
	Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) *
	Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));

function tulisTepi(ctx: CanvasRenderingContext2D, teks: string, x: number, y: number, warna: string, tebal = 700, ukuran = 13) {
	ctx.font = `${tebal} ${ukuran}px ${HURUF}`;
	ctx.lineWidth = 3.5;
	ctx.strokeStyle = LATAR;
	ctx.strokeText(teks, x, y);
	ctx.fillStyle = warna;
	ctx.fillText(teks, x, y);
}

export function lukis(ctx: CanvasRenderingContext2D, a: Adegan) {
	const { posisi, jari, fokus } = a;
	const dekat = fokus === null ? null : new Set([fokus, ...(a.tetangga.get(fokus) ?? [])]);
	const tampak = (a.catatan ?? []).filter((c) => posisi[c.i]).map((c) => c.i);
	const terang = !dekat && a.redup && tampak.length ? new Set(tampak) : null;
	const sorot = a.sorot && a.sorot.size ? a.sorot : null;
	ctx.clearRect(0, 0, a.lebar, a.tinggi);
	// Kotak yang sudah terisi teks, agar nama tidak saling menimpa.
	const pakai: Kotak4[] = [];
	const kecil = a.lebar < 600;

	// Bidang kelompok.
	for (const g of a.kelompok ?? []) {
		const pts = g.anggota.filter((i) => posisi[i]).map((i) => posisi[i]!);
		if (pts.length < 3) continue;
		const lambung = d3.polygonHull(pts);
		if (!lambung) continue;
		ctx.save();
		ctx.globalAlpha = dekat ? 0.5 : 1;
		ctx.beginPath();
		lambung.forEach(([x, y], n) => (n ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
		ctx.closePath();
		ctx.lineJoin = 'round';
		ctx.lineWidth = 26;
		ctx.strokeStyle = d3.color(g.warna)!.copy({ opacity: 0.12 }) + '';
		ctx.stroke();
		ctx.fillStyle = d3.color(g.warna)!.copy({ opacity: 0.12 }) + '';
		ctx.fill();
		ctx.restore();
	}

	ctx.lineCap = 'round';
	for (const [i, j, jumlah] of a.hubungan) {
		const p = posisi[i];
		const q = posisi[j];
		if (!p || !q) continue;
		const kena = fokus === i || fokus === j;
		// Saat redup, garis milik klub yang terang tetap terlihat agar perannya sebagai penghubung terbaca.
		const garisTerang = terang ? (terang.has(i) || terang.has(j) ? 0.4 : 0.07) : null;
		const garisSorot = sorot ? (sorot.has(i) || sorot.has(j) ? 0.5 : 0.045) : null;
		const dasar = a.angka ? 0.55 : a.tegas ? 0.6 : a.padat ? 0.12 : 0.16;
		const pekat = (kena ? 0.65 : dekat ? 0.025 : (garisTerang ?? garisSorot ?? dasar)) * (a.alphaGaris?.(i, j) ?? 1);
		ctx.strokeStyle = `rgba(16, 35, 26, ${pekat})`;
		ctx.lineWidth = a.tegas ? 1.1 + (jumlah - 1) * 3.8 : 0.6 + (jumlah - 1) * 0.9;
		ctx.beginPath();
		ctx.moveTo(...p);
		ctx.lineTo(...q);
		ctx.stroke();
	}

	// Garis dari simpul Brasil ke klub Portugal.
	const brasil = a.brasil;
	if (brasil) {
		ctx.globalAlpha = dekat ? 0.3 : 1;
		for (const { i, n } of brasil.ke) {
			const q = posisi[i];
			if (!q) continue;
			ctx.strokeStyle = BIRU_BRASIL + '66';
			ctx.lineWidth = 0.7 + n * 0.75;
			ctx.beginPath();
			ctx.moveTo(...brasil.posisi);
			ctx.lineTo(...q);
			ctx.stroke();
		}
		ctx.globalAlpha = 1;
	}

	// Yang besar dilukis dulu agar yang kecil tidak tertutup.
	for (const k of a.klub.filter((k) => posisi[k.i]).sort((x, y) => jari[y.i] - jari[x.i])) {
		const { warna, bentuk } = a.rupa(k);
		const emas = sorot?.has(k.i) ?? false;
		const pudar = !!sorot && !emas && k.komunitas !== undefined && warna === RUPA_KOMUNITAS[0].warna;
		ctx.globalAlpha =
			((dekat && !dekat.has(k.i)) || (terang && !terang.has(k.i)) ? 0.2 : pudar ? 0.8 : 1) * (a.hadir[k.i] ?? 1);
		ctx.save();
		ctx.translate(...posisi[k.i]!);
		ctx.beginPath();
		d3.symbol(bentuk, Math.PI * jari[k.i] ** 2).context(ctx)();
		ctx.fillStyle = emas ? EMAS : pudar ? '#a3ada5' : warna;
		ctx.fill();
		if (k.i === fokus) {
			// Cincin tinta dengan garis terang di dalamnya, agar tetap terlihat di klub berwarna tinta.
			ctx.lineWidth = 6;
			ctx.strokeStyle = TINTA;
			ctx.stroke();
			ctx.lineWidth = 2;
			ctx.strokeStyle = LATAR;
		} else if (emas) {
			ctx.lineWidth = 2.2;
			ctx.strokeStyle = TINTA;
		} else {
			ctx.lineWidth = Math.min(0.8, jari[k.i] / 3);
			ctx.strokeStyle = 'rgba(16, 35, 26, 0.45)';
		}
		ctx.stroke();
		ctx.restore();
	}
	ctx.globalAlpha = 1;

	// Simpul Brasil: segitiga putus-putus bertepi tinta, dengan catatan di atasnya.
	if (brasil) {
		ctx.save();
		ctx.translate(...brasil.posisi);
		ctx.beginPath();
		d3.symbol(d3.symbolTriangle, Math.PI * 11 * 11).context(ctx)();
		ctx.fillStyle = BIRU_BRASIL;
		ctx.fill();
		ctx.setLineDash([3, 2]);
		ctx.lineWidth = 1.4;
		ctx.strokeStyle = TINTA;
		ctx.stroke();
		ctx.restore();
		ctx.textAlign = 'left';
		const [bx, by] = brasil.posisi;
		const lebarTeks = Math.max(
			...[...brasil.catatan, ...brasil.nama].map((t) => {
				ctx.font = `700 12px ${HURUF}`;
				return ctx.measureText(t).width;
			})
		);
		const x = Math.max(8, Math.min(a.lebar - lebarTeks - 8, bx - 24));
		// Catatan dan nama di atas segitiga; di dekat tepi atas dipindah ke bawahnya.
		const atas = by > 118;
		const barisY = atas ? [by - 82, by - 68, by - 40, by - 26] : [by + 34, by + 48, by + 70, by + 84];
		const isi: [string, string, number, number][] = [
			[brasil.catatan[0], '#1c6c99', 800, 12],
			[brasil.catatan[1], TINTA2, 500, 11.5],
			[brasil.nama[0], TINTA, 800, 12.5],
			[brasil.nama[1], TINTA2, 500, 11]
		];
		isi.forEach(([t, w, tebal, uk], n) => {
			tulisTepi(ctx, t, x, barisY[n], w, tebal, uk);
			ctx.font = `${tebal} ${uk}px ${HURUF}`;
			pakai.push([x - 2, barisY[n] - 12, x + ctx.measureText(t).width + 2, barisY[n] + 4]);
		});
	}

	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	// Nama kelompok.
	for (const g of a.kelompok ?? []) {
		const pts = g.anggota.filter((i) => posisi[i]).map((i) => posisi[i]!);
		if (!pts.length || dekat) continue;
		const x = d3.mean(pts, (p) => p[0])!;
		const y = g.bawah || (kecil && g.bawahKecil) ? d3.max(pts, (p) => p[1])! + 30 : d3.min(pts, (p) => p[1])! - 24;
		const yy = Math.max(16, Math.min(a.tinggi - 6, y));
		ctx.font = `800 ${kecil ? 12 : 13}px ${HURUF}`;
		const w = ctx.measureText(g.nama).width;
		tulisTepi(ctx, g.nama, Math.max(w / 2 + 4, Math.min(a.lebar - w / 2 - 4, x)), yy, d3.color(g.warna)!.darker(1.1) + '', 800, kecil ? 12 : 13);
		pakai.push([x - w / 2, yy - 14, x + w / 2, yy + 4]);
	}

	// Jumlah transfer di tengah garis.
	if (a.angka && !dekat) {
		for (const [i, j, jumlah] of a.hubungan) {
			const p = posisi[i];
			const q = posisi[j];
			if (!p || !q) continue;
			const x = (p[0] + q[0]) / 2;
			const y = (p[1] + q[1]) / 2;
			tulisTepi(ctx, String(jumlah), x, y + 4, '#7a2e12', 800, 11);
			pakai.push([x - 6, y - 9, x + 6, y + 5]);
		}
	}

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
	kotakTeks = pakai;
	if (!terang && !a.tanpaNama) tulisNama(ctx, a, dekat, letak, pakai);
	catatKanvas(ctx, letak, a.lebar);
}

// Nama ditulis hanya bila tidak menimpa nama lain; yang disorot didahulukan. Tiap nama mencoba
// di atas, bawah, kanan, dan kiri titik; bila semuanya penuh dan nama itu wajib, dicari ruang
// kosong terdekat.
function tulisNama(
	ctx: CanvasRenderingContext2D,
	a: Adegan,
	dekat: Set<number> | null,
	letak: Letak[],
	pakai: Kotak4[]
) {
	const { posisi, jari, fokus, klub } = a;
	const calon = dekat
		? [...dekat].sort(
				(x, y) => Number(y === fokus) - Number(x === fokus) || klub[y].mitra - klub[x].mitra
			)
		: a.label;
	// Baris-baris anotasi ikut dihindari, dan klub yang beranotasi tidak diberi nama lagi.
	const terisi: Kotak4[] = [
		...pakai,
		...letak.flatMap((l) =>
			l.teks.map((_, k): Kotak4 => [l.kx, l.ky + 15 * k, l.kx + l.lebar, l.ky + 15 * k + 15])
		)
	];
	const dicatat = new Set((a.catatan ?? []).map((c) => c.i));
	const titik = klub.filter((k) => posisi[k.i] && jari[k.i] >= 2.5);
	const ukuran = a.lebar < 600 ? 11 : 13;
	ctx.textAlign = 'center';
	ctx.lineJoin = 'round';
	for (const i of calon) {
		const p = posisi[i];
		if (!p || dicatat.has(i)) continue;
		const tebal = i === fokus ? 800 : 700;
		ctx.font = `${tebal} ${ukuran}px ${HURUF}`;
		const nama = klub[i].pendek;
		const w = ctx.measureText(nama).width + 4;
		const r = jari[i];
		type Calon = { x: number; y: number; kotak: Kotak4; skor: number };
		const daftar: Calon[] = [];
		const tambah = (x: number, y: number, tambahan = 0) => {
			const kotak: Kotak4 = [x - w / 2, y - ukuran - 1, x + w / 2, y + 4];
			if (kotak[0] < 1 || kotak[1] < 1 || kotak[2] > a.lebar - 1 || kotak[3] > a.tinggi - 1) return;
			let skor = tambahan;
			if (terisi.some((t) => tabrak(kotak, t))) skor += 1e5;
			for (const k of titik) {
				if (k.i === i) continue;
				const q = posisi[k.i]!;
				skor += 4 * luas(kotak, [q[0] - jari[k.i], q[1] - jari[k.i], q[0] + jari[k.i], q[1] + jari[k.i]]);
			}
			daftar.push({ x, y, kotak, skor });
		};
		tambah(Math.max(w / 2 + 2, Math.min(a.lebar - w / 2 - 2, p[0])), p[1] - r - 5);
		tambah(p[0], p[1] + r + ukuran + 3, 1);
		tambah(p[0] + r + 4 + w / 2, p[1] + 4, 2);
		tambah(p[0] - r - 4 - w / 2, p[1] + 4, 2);
		if (a.wajib)
			for (const jarak of [r + 16, r + 34, r + 56])
				for (let sudut = 0; sudut < 360; sudut += 20) {
					const rad = (sudut * Math.PI) / 180;
					tambah(p[0] + Math.cos(rad) * (jarak + w / 2 * Math.abs(Math.cos(rad))), p[1] + Math.sin(rad) * jarak + 4, 3 + jarak / 20);
				}
		// Tanpa tempat bebas, nama yang tidak wajib dilewati.
		const terbaik = daftar.sort((x, y) => x.skor - y.skor)[0];
		if (!terbaik || (terbaik.skor >= 1e5 && !a.wajib)) continue;
		terisi.push(terbaik.kotak);
		tulisTepi(ctx, nama, terbaik.x, terbaik.y, TINTA, tebal, ukuran);
	}
	kotakTeks = terisi;
}
