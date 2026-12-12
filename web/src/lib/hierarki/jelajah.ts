// Grafik hierarki yang bisa dijelajahi: konfederasi dan liga dulu, lalu klub di dalam satu liga.
// Empat bentuk (treemap, sunburst, icicle, lingkaran bersarang) berlaku di tingkat mana pun.
// Setiap butir digambar sebagai poligon dengan jumlah titik tetap, sehingga satu bentuk bisa
// berubah mulus menjadi bentuk lain, dan kotak yang dibuka bisa membesar menjadi isinya.
import * as d3 from 'd3';
import 'd3-transition';
import { deret, persen, ringkas, uang } from '#lib/format.ts';
import { namaKlub } from '#lib/nama.ts';
import { cariNama, negara, type Konfederasi, type Pohon } from './data.ts';
import type { Tampilan } from './tampilan.ts';
import { ROMBONGAN, tintaDi } from './warna.ts';
import { HURUF, LATAR } from '#lib/warna.ts';

export type Ukur = 'nilai' | 'pemain';
type Dasar = { nama: string; konf: Konfederasi; nilai: number; pemain: number };
export type Posisi = Dasar & { jenis: 'posisi'; klub: Klub };
export type Klub = Dasar & {
	jenis: 'klub';
	penuh: string;
	liga: Liga;
	posisi: Posisi[];
	peringkat: number;
	peringkatLiga: number;
};
export type Liga = Dasar & { jenis: 'liga'; resmi: string; klub: Klub[]; grup?: Grup };
export type Grup = Dasar & { jenis: 'grup'; label: string; liga: Liga[] };
export type Konf = Dasar & { jenis: 'konf'; anak: (Liga | Grup)[] };
export type Butir = Posisi | Klub | Liga | Grup | Konf;
/** Simpul yang bisa dibuka dan muncul di jejak. */
export type Buka = Grup | Liga | Klub;

/** Liga di bawah porsi nilai ini digabung per konfederasi bila ada dua atau lebih. Di Eropa hanya lima
 *  liga top yang berdiri sendiri; dua puluhan liga sisanya terlalu kecil untuk diberi nama satu per satu. */
export const BATAS: Record<Konfederasi, number> = { Eropa: 0.05, Amerika: 0.01, Asia: 0.01 };
const URUT_POSISI = ['Penjaga gawang', 'Belakang', 'Tengah', 'Depan', 'Tidak diketahui'];
/** Kode negara untuk kotak liga yang terlalu sempit bagi nama negaranya. */
const KODE: Record<string, string> = {
	Inggris: 'ENG', Spanyol: 'ESP', Italia: 'ITA', Jerman: 'GER', Prancis: 'FRA', Brasil: 'BRA',
	'Amerika Serikat': 'AS', Yunani: 'GRE', Argentina: 'ARG', Meksiko: 'MEX', Kolombia: 'COL',
	'Arab Saudi': 'KSA', Swedia: 'SWE', Austria: 'AUT', Ceko: 'CZE', Norwegia: 'NOR', Polandia: 'POL',
	Ukraina: 'UKR', Skotlandia: 'SCO', Swiss: 'SUI', Serbia: 'SRB', Kroasia: 'CRO', Denmark: 'DEN',
	Rumania: 'ROU', Jepang: 'JPN', 'Korea Selatan': 'KOR', Australia: 'AUS', Belgia: 'BEL',
	Rusia: 'RUS', Turki: 'TUR', Belanda: 'NED', Portugal: 'POR'
};

// ---------- Model ----------
export type Model = ReturnType<typeof susunModel>;

export function susunModel(pohon: Pohon) {
	const liga: Liga[] = (pohon.anak ?? []).flatMap((k) =>
		(k.anak ?? []).map((l) => {
			const satu: Liga = {
				jenis: 'liga',
				nama: negara(l.nama),
				resmi: l.nama.slice(0, l.nama.lastIndexOf(' (')),
				konf: k.nama as Konfederasi,
				nilai: 0,
				pemain: 0,
				klub: []
			};
			satu.klub = (l.anak ?? []).map((c) => {
				const klub: Klub = {
					jenis: 'klub',
					nama: namaKlub(c.nama),
					penuh: c.nama,
					konf: satu.konf,
					liga: satu,
					nilai: 0,
					pemain: 0,
					posisi: [],
					peringkat: 0,
					peringkatLiga: 0
				};
				klub.posisi = (c.anak ?? []).map((p) => ({
					jenis: 'posisi',
					nama: p.nama,
					konf: satu.konf,
					klub,
					nilai: p.nilai ?? 0,
					pemain: p.pemain ?? 0
				}));
				klub.nilai = d3.sum(klub.posisi, (p) => p.nilai);
				klub.pemain = d3.sum(klub.posisi, (p) => p.pemain);
				return klub;
			});
			satu.nilai = d3.sum(satu.klub, (c) => c.nilai);
			satu.pemain = d3.sum(satu.klub, (c) => c.pemain);
			return satu;
		})
	);
	const klub = liga.flatMap((l) => l.klub);
	const total = { nilai: d3.sum(liga, (l) => l.nilai), pemain: d3.sum(liga, (l) => l.pemain) };
	d3.sort(klub, (c) => -c.nilai).forEach((c, i) => (c.peringkat = i + 1));
	for (const l of liga) d3.sort(l.klub, (c) => -c.nilai).forEach((c, i) => (c.peringkatLiga = i + 1));

	const konf: Konf[] = (pohon.anak ?? []).map((k) => {
		const nama = k.nama as Konfederasi;
		const milik = liga.filter((l) => l.konf === nama);
		const kecil = milik.filter((l) => l.nilai / total.nilai < BATAS[nama]);
		const anak: (Liga | Grup)[] = milik.filter((l) => kecil.length < 2 || !kecil.includes(l));
		if (kecil.length >= 2) {
			const grup: Grup = {
				jenis: 'grup',
				nama: `Liga ${nama} lain`,
				label: `${kecil.length} liga lain`,
				konf: nama,
				liga: kecil,
				nilai: d3.sum(kecil, (l) => l.nilai),
				pemain: d3.sum(kecil, (l) => l.pemain)
			};
			for (const l of kecil) l.grup = grup;
			anak.push(grup);
		}
		return { jenis: 'konf', nama, konf: nama, anak, nilai: d3.sum(milik, (l) => l.nilai), pemain: d3.sum(milik, (l) => l.pemain) };
	});
	return { liga, klub, konf, total, urutLiga: d3.sort(liga, (l) => -l.nilai) };
}

/** Jalur dari tampilan semua liga ke simpul ini. */
export const jalurKe = (s: Buka): Buka[] =>
	s.jenis === 'klub' ? [...jalurKe(s.liga), s] : s.jenis === 'liga' && s.grup ? [s.grup, s] : [s];

export const cariDiModel = (m: Model, ketikan: string) =>
	cariNama(m.klub, ketikan, (k) => [k.penuh, k.nama], (k) => k.nilai);

const anakDari = (s: Butir): Butir[] | null =>
	s.jenis === 'grup' ? s.liga : s.jenis === 'liga' ? s.klub : s.jenis === 'konf' ? s.anak : null;
// Grafik berhenti di tingkat klub: klub tidak dibuka menjadi lini pemain.
const bisaDibuka = (s: Butir): s is Grup | Liga => s.jenis === 'grup' || s.jenis === 'liga';
const kunci = (s: Butir) => `${s.jenis}:${s.konf}:${s.nama}`;
const kali = (a: number, b: number) => (a / b).toLocaleString('id-ID', { maximumFractionDigits: a / b >= 10 ? 0 : 1 });

// ---------- Kalimat temuan untuk tampilan yang sedang dibuka ----------
export function temuan(m: Model, simpul: Buka | undefined, ukur: Ukur): { judul: string; sub: string } | null {
	const p = (v: number, u: Ukur) => persen(v / m.total[u]);
	if (!simpul) {
		if (ukur === 'nilai') return null; // judul dan keterangan halaman yang dipakai
		const [kecil, besar] = d3.extent(m.liga, (l) => l.pemain) as [number, number];
		const [murah, mahal] = d3.extent(m.liga, (l) => l.nilai) as [number, number];
		const ing = m.liga.find((l) => l.nama === 'Inggris')!;
		return {
			judul: `Menurut jumlah pemain, liga terbesar hanya ${kali(besar, kecil)} kali liga terkecil; menurut nilai pasar, ${kali(mahal, murah)} kali`,
			sub: `Luas sebanding dengan jumlah pemain. Warna tetap menurut nilai pasar. Premier League menampung ${p(ing.pemain, 'pemain')} pemain.`
		};
	}
	if (simpul.jenis === 'grup') {
		return {
			judul: `${simpul.liga.length} liga ${simpul.konf} lain menampung ${p(simpul.pemain, 'pemain')} pemain, tetapi hanya memegang ${p(simpul.nilai, 'nilai')} nilai pasar`,
			sub: `Isinya ${deret(d3.sort(simpul.liga, (l) => -l.nilai).map((l) => l.nama))}.`
		};
	}
	if (simpul.jenis === 'liga') {
		const urut = d3.sort(simpul.klub, (c) => -c.nilai);
		const [atas, bawah] = [urut[0], urut.at(-1)!];
		const sub = `${simpul.resmi}, ${simpul.nama}: ${simpul.klub.length} klub, ${simpul.pemain} pemain, nilai ${uang(simpul.nilai)} (${p(simpul.nilai, 'nilai')} dari semua liga).`;
		if (ukur === 'nilai')
			return { judul: `${atas.nama} paling mahal di ${simpul.resmi}: ${uang(atas.nilai)}, ${kali(atas.nilai, bawah.nilai)} kali ${bawah.nama}`, sub };
		const per = d3.sort(simpul.klub, (c) => -c.nilai / c.pemain);
		const [pa, pb] = [per[0], per.at(-1)!];
		return {
			judul: `Satu pemain ${pa.nama} rata-rata bernilai ${uang(pa.nilai / pa.pemain)}, ${kali(pa.nilai / pa.pemain, pb.nilai / pb.pemain)} kali pemain ${pb.nama}`,
			sub
		};
	}
	const lini = d3.sort(simpul.posisi.filter((x) => x.nilai > 0), (x) => -x.nilai);
	const [mahal, murah] = [lini[0], lini.at(-1)!];
	return {
		judul: `${simpul.nama}: ${uang(simpul.nilai)} dari ${simpul.pemain} pemain, peringkat ${simpul.peringkatLiga} dari ${simpul.liga.klub.length} di ${simpul.liga.resmi}`,
		sub: `Peringkat ${simpul.peringkat} dari ${m.klub.length} klub di semua liga. Lini termahal ${mahal.nama.toLowerCase()} (${persen(mahal.nilai / simpul.nilai)} nilai klub), termurah ${murah.nama.toLowerCase()} (${murah.pemain} pemain, ${uang(murah.nilai)}).`
	};
}

// ---------- Ukuran teks ----------
/** Huruf terkecil label grafik; label yang tidak muat di ukuran ini tidak ditulis. */
const UK_MIN = 11;
let kanvas: CanvasRenderingContext2D | undefined;
function lebarTeks(s: string, uk: number, tebal: number) {
	kanvas ??= document.createElement('canvas').getContext('2d')!;
	kanvas.font = `${tebal} ${uk}px ${HURUF}`;
	return kanvas.measureText(s).width;
}
const muat = (calon: (string | null | undefined)[], uk: number, tebal: number, maks: number) =>
	calon.find((s): s is string => !!s && lebarTeks(s, uk, tebal) <= maks);

/** Pecah nama ke paling banyak n baris yang masing-masing muat di maks. */
function pecah(nama: string, uk: number, maks: number, n: number) {
	const baris: string[] = [];
	let kini = '';
	for (const k of nama.split(' ')) {
		const coba = kini ? `${kini} ${k}` : k;
		if (lebarTeks(coba, uk, 750) <= maks) kini = coba;
		else {
			if (!kini || lebarTeks(k, uk, 750) > maks) return null;
			baris.push(kini);
			kini = k;
		}
	}
	baris.push(kini);
	return baris.length <= n ? baris : null;
}
type Pas = { baris: string[]; uk: number; tegak: boolean };
/** Ukuran huruf terbesar agar nama utuh muat: mendatar dulu, lalu tegak bila kotak tinggi dan sempit. */
function pasNama(nama: string, w: number, h: number, ukMaks: number, bolehTegak = true): Pas | null {
	for (let uk = ukMaks; uk >= UK_MIN; uk--)
		for (let n = 1; n <= 3; n++) {
			const baris = pecah(nama, uk, w - 10, n);
			if (baris && baris.length * (uk + 2) + 6 <= h) return { baris, uk, tegak: false };
		}
	if (bolehTegak && h > w)
		for (let uk = Math.min(ukMaks, 14); uk >= UK_MIN; uk--)
			for (let n = 1; n <= 2; n++) {
				const baris = pecah(nama, uk, h - 10, n);
				if (baris && baris.length * (uk + 2) + 6 <= w) return { baris, uk, tegak: true };
			}
	return null;
}
/** Nama utuh, lalu kata terpanjangnya (biasanya yang paling khas), lalu singkatan tiga atau empat huruf. */
function pasNamaKlub(nama: string, w: number, h: number, ukMaks: number, bolehTegak: boolean) {
	const kata = nama.split(' ');
	const khas = d3.greatest(kata, (k) => k.length)!;
	const singkat =
		kata.length > 1 && kata.length <= 4 ? kata.map((k) => k[0]).join('').toUpperCase() : khas.slice(0, 3).toUpperCase();
	return pasNama(nama, w, h, ukMaks, bolehTegak) ?? pasNama(khas, w, h, UK_MIN, bolehTegak) ?? pasNama(singkat, w, h, UK_MIN, bolehTegak);
}

// ---------- Poligon ----------
type Titik = [number, number][];
const N = 72;
function sebar(sisi: { p: number; f: (t: number) => [number, number] }[]): Titik {
	// Setiap sisi mendapat paling sedikit satu titik; sisanya dibagi menurut panjang sisi,
	// sehingga jumlah titik selalu tepat N.
	const total = d3.sum(sisi, (s) => s.p) || 1;
	const bebas = N - sisi.length;
	const jatah = sisi.map((s) => 1 + Math.floor((bebas * s.p) / total));
	jatah[d3.maxIndex(sisi, (s) => s.p)] += N - d3.sum(jatah);
	const titik: Titik = [];
	sisi.forEach((s, i) => {
		for (let k = 0; k < jatah[i]; k++) titik.push(s.f(k / jatah[i]));
	});
	return titik;
}
type Persegi = { x0: number; y0: number; x1: number; y1: number };
const poliKotak = ({ x0, y0, x1, y1 }: Persegi) =>
	sebar([
		{ p: x1 - x0, f: (t) => [x0 + (x1 - x0) * t, y0] },
		{ p: y1 - y0, f: (t) => [x1, y0 + (y1 - y0) * t] },
		{ p: x1 - x0, f: (t) => [x1 - (x1 - x0) * t, y1] },
		{ p: y1 - y0, f: (t) => [x0, y1 - (y1 - y0) * t] }
	]);
const titikSudut = (cx: number, cy: number, r: number, a: number): [number, number] => [cx + r * Math.sin(a), cy - r * Math.cos(a)];
const poliIris = (cx: number, cy: number, a0: number, a1: number, r0: number, r1: number) =>
	sebar([
		{ p: r1 * (a1 - a0), f: (t) => titikSudut(cx, cy, r1, a0 + (a1 - a0) * t) },
		{ p: r1 - r0, f: (t) => titikSudut(cx, cy, r1 - (r1 - r0) * t, a1) },
		{ p: Math.max(r0 * (a1 - a0), 0.5), f: (t) => titikSudut(cx, cy, r0, a1 - (a1 - a0) * t) },
		{ p: r1 - r0, f: (t) => titikSudut(cx, cy, r0 + (r1 - r0) * t, a0) }
	]);
const poliLingkar = (cx: number, cy: number, r: number): Titik =>
	d3.range(N).map((k) => titikSudut(cx, cy, r, -Math.PI * 0.25 + (2 * Math.PI * k) / N));
const jalurPoli = (p: Titik) => 'M' + p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L') + 'Z';
const kotakPoli = (p: Titik): Persegi => ({
	x0: d3.min(p, (q) => q[0])!,
	y0: d3.min(p, (q) => q[1])!,
	x1: d3.max(p, (q) => q[0])!,
	y1: d3.max(p, (q) => q[1])!
});
/** Benar bila poligon cembung (kotak, lingkaran), dengan sedikit kelonggaran untuk titik segaris. */
function cembung(p: Titik) {
	let tanda = 0;
	for (let i = 0; i < p.length; i++) {
		const [a, b, c] = [p[i], p[(i + 1) % p.length], p[(i + 2) % p.length]];
		const silang = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
		if (Math.abs(silang) < 1e-6) continue;
		const s = Math.sign(silang);
		if (tanda && s !== tanda) return false;
		tanda = s;
	}
	return true;
}
/**
 * Titik tepi poligon cembung pada N arah yang sama dari pusatnya. Kotak dan lingkaran yang dipetakan
 * begini berubah dengan menggembung atau mengempis, tidak terpelintir seperti bila titiknya dipasangkan
 * menurut urutan keliling.
 */
function menurutSudut(p: Titik): Titik {
	const cx = d3.mean(p, (q) => q[0])!;
	const cy = d3.mean(p, (q) => q[1])!;
	return d3.range(N).map((k) => {
		const a = -Math.PI * 0.25 + (2 * Math.PI * k) / N;
		const [dx, dy] = [Math.sin(a), -Math.cos(a)];
		let jauh = 0;
		for (let i = 0; i < p.length; i++) {
			const [x1, y1] = p[i];
			const [x2, y2] = p[(i + 1) % p.length];
			const [ex, ey] = [x2 - x1, y2 - y1];
			const det = dx * -ey - dy * -ex;
			if (Math.abs(det) < 1e-9) continue;
			const [qx, qy] = [x1 - cx, y1 - cy];
			const r = (qx * -ey - qy * -ex) / det;
			const u = (dx * qy - dy * qx) / det;
			if (r > 0 && u >= -1e-6 && u <= 1 + 1e-6) jauh = Math.max(jauh, r);
		}
		return [cx + dx * jauh, cy + dy * jauh] as [number, number];
	});
}
const poliDari = (el: Element): Titik =>
	el.getAttribute('d')!.slice(1, -1).split('L').map((q) => q.split(',').map(Number) as [number, number]);

// ---------- Mesin gambar ----------
type Label = ({ jenis: 'kotak' } & Persegi) | { jenis: 'tengah'; cx: number; cy: number; w: number; h: number };
type ButirTampil = { s: Butir; poli: Titik; label: Label };
/**
 * Bentuk samar yang tidak bisa diketuk: konfederasi (tingkat 0) dan isi tiap butir (tingkat 2).
 * Masing-masing punya kunci dan poligon sendiri agar ikut bergerak saat bentuk atau ukuran berganti.
 */
type Hiasan = { kunci: string; poli: Titik; isi: string; pudar: number; garis: string; tebal: number; tingkat: 0 | 2; bawah?: boolean };
type JudulKonf = { x: number; y: number; w: number; s: Konf; putih?: boolean; tengah?: boolean };
type Susunan = { butir: ButirTampil[]; hias: Hiasan[]; judulKonf: JudulKonf[] };
type Simpul = d3.HierarchyNode<{ s?: Butir; anak?: unknown[]; v?: number }>;

export type Tunjuk = { s: Butir; x: number; y: number } | null;
export type Kabar = {
	/** Jalur, bentuk, atau ukuran berubah. */
	ubah: (jalur: Buka[]) => void;
	/** Butir yang ditunjuk kursor atau fokus papan ketik. */
	tunjuk: (t: Tunjuk) => void;
	/** Skala perbesaran sekarang (1 = semula). */
	skala: (k: number) => void;
};

export function buatJelajah(svgEl: SVGSVGElement, m: Model, kabar: Kabar) {
	const svg = d3.select(svgEl);
	const panggung = svg.append('g');
	let W = 1;
	let H = 1;
	let sempit = false;
	let jalur: Buka[] = [];
	let ukur: Ukur = 'nilai';
	let bentuk: Tampilan = 'treemap';
	let lapisan: d3.Selection<SVGGElement, unknown, null, undefined> | null = null;
	let susunanKini: Susunan | null = null;
	let sorot: Butir | null = null;
	const gerakOK = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;
	const lama = () => (gerakOK() ? 600 : 0);
	const nilai = (s: Butir) => s[ukur];

	const termahal = d3.max(m.klub, (c) => c.nilai)!;
	const skalaKlub = ([muda, penuh, tua]: readonly string[]) =>
		d3.scaleSqrt<string>().domain([0, termahal * 0.28, termahal]).range([muda, penuh, tua]).interpolate(d3.interpolateLab);
	const warnaKlub: Record<Konfederasi, (v: number) => string> = {
		Eropa: skalaKlub(ROMBONGAN.Eropa),
		Amerika: skalaKlub(ROMBONGAN.Amerika),
		Asia: skalaKlub(ROMBONGAN.Asia)
	};
	const ligaTermahal = d3.max(m.liga, (l) => l.nilai)!;
	// Warna selalu menurut nilai pasar, apa pun ukuran dan bentuknya.
	function warna(s: Butir): string {
		const [muda, penuh] = ROMBONGAN[s.konf];
		if (s.jenis === 'klub') return warnaKlub[s.konf](s.nilai);
		if (s.jenis === 'posisi')
			return d3.interpolateLab(muda, penuh)(0.15 + 0.85 * Math.sqrt(s.nilai / (d3.max(s.klub.posisi, (p) => p.nilai) || 1)));
		if (s.jenis === 'konf') return penuh;
		// Gabungan liga diwarnai menurut rata-rata liganya, bukan jumlahnya: 18 liga murah tidak boleh
		// tampak semahal Premier League.
		const v = s.jenis === 'grup' ? s.nilai / s.liga.length : s.nilai;
		return d3.interpolateLab(muda, penuh)(0.12 + 0.88 * Math.sqrt(v / ligaTermahal));
	}
	const gelap = (w: string) => tintaDi(w) === '#fff';

	// Treemap: tata letak isi satu simpul (atau semua liga) di persegi w x h.
	type Isi = { s?: Butir; anak?: Isi[] };
	function tataPetak(simpul: Buka | undefined, w: number, h: number, puncak: boolean) {
		const daun = (s: Butir): Isi => ({ s });
		const akarData: Isi = simpul
			? { anak: anakDari(simpul)!.filter((s) => nilai(s) > 0).map(daun) }
			: { anak: m.konf.map((k) => ({ s: k, anak: k.anak.filter((l) => nilai(l) > 0).map(daun) })) };
		const akar = d3
			.hierarchy<Isi>(akarData, (d) => d.anak)
			.sum((d) => (d.anak || !d.s ? 0 : nilai(d.s)))
			.sort((a, b) =>
				simpul?.jenis === 'klub'
					? URUT_POSISI.indexOf(a.data.s!.nama) - URUT_POSISI.indexOf(b.data.s!.nama)
					: Number(a.data.s?.jenis === 'grup') - Number(b.data.s?.jenis === 'grup') || b.value! - a.value!
			);
		const hasil = d3
			.treemap<Isi>()
			.tile(simpul?.jenis === 'klub' ? (sempit ? d3.treemapSlice : d3.treemapDice) : d3.treemapSquarify)
			.size([w, h])
			.round(puncak)
			.paddingInner((d) => (!simpul && d.depth === 0 ? (puncak ? 8 : 2) : puncak ? (simpul ? 2 : 3) : simpul ? 0 : 1))
			.paddingTop((d) => (!simpul && d.depth === 1 && puncak ? 26 : 0))(akar);
		return { daun: hasil.leaves(), konf: simpul ? [] : (hasil.children ?? []) };
	}

	// Pohon tampilan untuk tiga bentuk lain: (konfederasi), butir yang bisa diketuk, lalu isinya (samar).
	function pohonTampil(simpul: Buka | undefined): Simpul {
		type Bungkus = { s?: Butir; anak?: Bungkus[]; v?: number };
		const bungkus = (s: Butir, sisa: number): Bungkus => {
			const anak = sisa > 0 ? (anakDari(s) ?? []).filter((x) => nilai(x) > 0) : [];
			return anak.length ? { s, anak: anak.map((x) => bungkus(x, sisa - 1)) } : { s, v: nilai(s) };
		};
		const akar: Bungkus = simpul ? { anak: bungkus(simpul, 2).anak ?? [] } : { anak: m.konf.map((k) => bungkus(k, 2)) };
		return d3
			.hierarchy<Bungkus>(akar, (d) => d.anak)
			.sum((d) => d.v ?? 0)
			.sort((a, b) =>
				simpul?.jenis === 'klub'
					? URUT_POSISI.indexOf(a.data.s!.nama) - URUT_POSISI.indexOf(b.data.s!.nama)
					: Number(a.data.s?.jenis === 'grup') - Number(b.data.s?.jenis === 'grup') || b.value! - a.value!
			) as Simpul;
	}

	// Susunan satu tampilan: butir (bisa diketuk, berlabel), hiasan (samar), dan judul konfederasi.
	/** Isi satu butir: garis tipis (treemap, lingkaran) atau bidang pudar (sunburst, icicle). */
	function isiSamar(induk: Butir, s: Butir, poli: Titik, gaya: 'garis' | 'isi'): Hiasan {
		const kunciIni = `${kunci(induk)}>${kunci(s)}`;
		if (gaya === 'isi') return { kunci: kunciIni, poli, isi: warna(induk), pudar: 0.45, garis: LATAR, tebal: 0.5, tingkat: 2 };
		const garis = gelap(warna(induk)) ? 'rgba(255,255,255,0.45)' : 'rgba(16,35,26,0.28)';
		return { kunci: kunciIni, poli, isi: warna(induk), pudar: 0, garis, tebal: 1, tingkat: 2 };
	}
	/** Konfederasi: tak tampak di treemap, cincin atau kolom penuh, atau bingkai lingkaran. */
	function konfSamar(k: Konf, poli: Titik, gaya: 'latar' | 'penuh' | 'bingkai'): Hiasan {
		const dasar = { kunci: kunci(k), poli, tingkat: 0 as const, bawah: true };
		if (gaya === 'latar') return { ...dasar, isi: LATAR, pudar: 1, garis: LATAR, tebal: 0 };
		if (gaya === 'penuh') return { ...dasar, isi: warna(k), pudar: 1, garis: LATAR, tebal: 0.5 };
		return { ...dasar, isi: warna(k), pudar: 0.06, garis: warna(k), tebal: 1 };
	}

	function susun(simpul: Buka | undefined): Susunan {
		const tingkat = simpul ? 1 : 2; // kedalaman butir di pohon tampilan
		const butir: ButirTampil[] = [];
		const hias: Hiasan[] = [];
		const judulKonf: JudulKonf[] = [];
		if (bentuk === 'treemap') {
			const { daun, konf } = tataPetak(simpul, W, H, true);
			for (const n of daun) {
				const s = n.data.s!;
				const b = { x0: n.x0, y0: n.y0, x1: n.x1, y1: n.y1 };
				butir.push({ s, poli: poliKotak(b), label: { jenis: 'kotak', ...b } });
				const w = b.x1 - b.x0;
				const h = b.y1 - b.y0;
				// Garis tipis isi kotak, dengan tata letak yang sama seperti sesudah dibuka, diperkecil.
				if (bisaDibuka(s)) {
					const [sx, sy] = [w / W, h / H];
					for (const c of tataPetak(s, W, H, false).daun)
						hias.push(isiSamar(s, c.data.s!, poliKotak({ x0: b.x0 + c.x0 * sx, y0: b.y0 + c.y0 * sy, x1: b.x0 + c.x1 * sx, y1: b.y0 + c.y1 * sy }), 'garis'));
				}
			}
			for (const k of konf) {
				judulKonf.push({ x: k.x0 + 2, y: k.y0 + 18, w: k.x1 - k.x0 - 4, s: k.data.s as Konf });
				hias.push(konfSamar(k.data.s as Konf, poliKotak(k), 'latar'));
			}
			return { butir, hias, judulKonf };
		}
		const akar = pohonTampil(simpul);
		const L = akar.height;
		if (bentuk === 'icicle') {
			const kolom = W / L;
			const hasil = d3.partition<Simpul['data']>().size([H, kolom * (L + 1)]).padding(1)(akar);
			for (const n of hasil.descendants()) {
				if (!n.depth) continue;
				const s = n.data.s!;
				const b = { x0: n.y0 - kolom, y0: n.x0, x1: n.y1 - kolom - 2, y1: n.x1 };
				if (n.depth === tingkat) butir.push({ s, poli: poliKotak(b), label: { jenis: 'kotak', ...b } });
				else if (n.depth > tingkat) hias.push(isiSamar(n.parent!.data.s!, s, poliKotak(b), 'isi'));
				else {
					hias.push(konfSamar(s as Konf, poliKotak(b), 'penuh'));
					if (b.y1 - b.y0 > 40) judulKonf.push({ x: b.x0 + 8, y: b.y0 + 22, w: b.x1 - b.x0 - 12, s: s as Konf, putih: true });
				}
			}
			return { butir, hias, judulKonf };
		}
		if (bentuk === 'sunburst') {
			const R = Math.min(W, H) / 2 - 4;
			const [cx, cy] = [W / 2, H / 2];
			const hasil = d3.partition<Simpul['data']>().size([2 * Math.PI, R])(akar);
			for (const n of hasil.descendants()) {
				if (!n.depth) continue;
				const s = n.data.s!;
				const sela = Math.min(0.004, (n.x1 - n.x0) / 4);
				const [a0, a1, r0, r1] = [n.x0 + sela, n.x1 - sela, n.y0 + 1, n.y1 - 1];
				const poli = poliIris(cx, cy, a0, a1, r0, r1);
				const [am, rm] = [(a0 + a1) / 2, (r0 + r1) / 2];
				const [lx, ly] = titikSudut(cx, cy, rm, am);
				const w = Math.min(2 * rm * Math.sin(Math.min(Math.PI / 2, (a1 - a0) / 2)) * 0.95, (r1 - r0) * 1.6 + 30);
				const h = Math.max(0, Math.min(r1 - r0, rm * (a1 - a0)));
				if (n.depth === tingkat) butir.push({ s, poli, label: { jenis: 'tengah', cx: lx, cy: ly, w, h } });
				else if (n.depth > tingkat) hias.push(isiSamar(n.parent!.data.s!, s, poli, 'isi'));
				else {
					hias.push(konfSamar(s as Konf, poli, 'penuh'));
					judulKonf.push({ x: lx, y: ly + 5, w, s: s as Konf, putih: true, tengah: true });
				}
			}
			return { butir, hias, judulKonf };
		}
		const hasil = d3.pack<Simpul['data']>().size([W, H]).padding((n) => (n.depth === 0 ? 6 : 2))(akar);
		for (const n of hasil.descendants()) {
			if (!n.depth) continue;
			const s = n.data.s!;
			const poli = poliLingkar(n.x, n.y, n.r);
			if (n.depth === tingkat)
				butir.push({
					s,
					poli,
					label: { jenis: 'tengah', cx: n.x, cy: n.y - (n.children ? n.r * 0.35 : 0), w: n.r * 1.6, h: n.r * (n.children ? 0.9 : 1.4) }
				});
			else if (n.depth > tingkat) hias.push(isiSamar(n.parent!.data.s!, s, poli, 'garis'));
			else {
				hias.push(konfSamar(s as Konf, poli, 'bingkai'));
				judulKonf.push({ x: n.x, y: n.y - n.r - 6, w: n.r * 2, s: s as Konf, tengah: true });
			}
		}
		return { butir, hias, judulKonf };
	}

	// ---------- Label ----------
	type G = d3.Selection<SVGGElement, unknown, null, undefined>;
	function labelKotak(g: G, b: Persegi, s: Butir) {
		const w = b.x1 - b.x0;
		const h = b.y1 - b.y0;
		const tw = tintaDi(warna(s));
		const t = g.append('g').attr('transform', `translate(${b.x0},${b.y0})`).attr('stroke', warna(s));
		const tulis = (gg: G, x: number, y: number, isi: string, uk: number, tebal: number) =>
			gg.append('text').attr('x', x).attr('y', y).attr('font-size', uk).attr('font-weight', tebal).attr('fill', tw).text(isi);
		if (s.jenis === 'klub' || s.jenis === 'posisi') {
			const pas = pasNamaKlub(s.nama, w, h, w > 170 && h > 90 ? (sempit ? 15 : 17) : 13, true);
			if (!pas) return;
			const { baris, uk, tegak } = pas;
			const tt = t.append('g').attr('transform', tegak ? `translate(${uk + 4},${h - 6}) rotate(-90)` : 'translate(6,0)');
			baris.forEach((x, k) => tulis(tt, 0, tegak ? k * (uk + 2) : uk + 4 + k * (uk + 2), x, uk, 750));
			if (tegak) return;
			let y = uk + 4 + baris.length * (uk + 2);
			const ukKecil = Math.max(UK_MIN, uk - 2);
			const rinci = s.jenis === 'posisi' ? [`${s.pemain} pemain`, ringkas(s.nilai)] : [ukur === 'nilai' ? ringkas(s.nilai) : `${s.pemain} pemain`];
			for (const r of rinci) {
				if (h > y + 2 && muat([r], ukKecil, 500, w - 10)) tulis(tt, 0, y, r, ukKecil, 500);
				y += ukKecil + 3;
			}
			return;
		}
		const besar = w > 150 && h > 70;
		const uk = besar ? (sempit ? 15 : 17) : 12.5;
		const grup = s.jenis === 'grup' ? s : null;
		const angka = persen(nilai(s) / m.total[ukur]);
		const ukKecil = Math.max(UK_MIN, uk - 2);
		// Liga: nama resmi di baris pertama, negara dan porsinya lebih kecil di baris kedua.
		if (s.jenis === 'liga') {
			const resmi = muat([s.resmi], uk, 800, w - 12);
			const bawah = muat([`${s.nama} · ${angka}`, s.nama], ukKecil, 500, w - 12);
			if (resmi && bawah && h >= uk + ukKecil + 14) {
				tulis(t, 7, uk + 5, resmi, uk, 800);
				tulis(t, 7, uk + ukKecil + 10, bawah, ukKecil, 500);
				return;
			}
			// Kotak pendek tetapi lebar: keduanya dalam satu baris.
			const ekor = [`${s.nama} · ${angka}`, s.nama].find((e) => lebarTeks(s.resmi, uk, 800) + 8 + lebarTeks(e, ukKecil, 500) <= w - 12);
			if (ekor && h >= uk + 6) {
				const baris = tulis(t, 7, uk + 5, s.resmi, uk, 800);
				baris.append('tspan').attr('dx', 8).attr('font-size', ukKecil).attr('font-weight', 500).text(ekor);
				return;
			}
		}
		const nama = muat([grup ? grup.label : s.nama, KODE[s.nama], grup ? `+${grup.liga.length}` : null], uk, 800, w - 12);
		// Baris liga yang tipis (misalnya di icicle): satu baris kecil di tengah kotak.
		const satuBaris = h >= UK_MIN + 4 && h < uk + 6 ? muat([`${grup ? grup.label : s.nama} ${angka}`, grup ? grup.label : s.nama, KODE[s.nama]], UK_MIN, 800, w - 12) : null;
		if (satuBaris) {
			tulis(t, 7, h / 2 + UK_MIN * 0.36, satuBaris, UK_MIN, 800);
			return;
		}
		if (!nama || h < uk + 6) {
			// Kotak liga yang sempit: kode negara, tegak bila perlu.
			const pas = pasNama(KODE[s.nama] ?? `+${grup?.liga.length ?? ''}`, w, h, 12);
			if (pas)
				t.append('text')
					.attr('transform', pas.tegak ? `translate(${pas.uk + 4},${h - 6}) rotate(-90)` : `translate(6,${pas.uk + 4})`)
					.attr('font-size', pas.uk)
					.attr('font-weight', 800)
					.attr('fill', tw)
					.text(pas.baris.join(' '));
			return;
		}
		tulis(t, 7, uk + 5, nama, uk, 800);
		if (h > uk * 2 + 12 && muat([angka], ukKecil, 500, w - 12)) tulis(t, 7, uk * 2 + 8, angka, ukKecil, 500);
	}
	function labelTengah(g: G, l: Extract<Label, { jenis: 'tengah' }>, s: Butir) {
		const tw = tintaDi(warna(s));
		const grup = s.jenis === 'grup' ? s : null;
		const pas =
			s.jenis === 'liga' || grup
				? (pasNama(grup ? grup.label : s.nama, l.w + 10, l.h, 14, false) ?? pasNama(KODE[s.nama] ?? `+${grup?.liga.length ?? ''}`, l.w + 10, l.h, 12, false))
				: pasNamaKlub(s.nama, l.w + 10, l.h, 14, false);
		if (!pas) return;
		const t = g.append('g').attr('stroke', warna(s)).attr('text-anchor', 'middle');
		const tinggi = pas.baris.length * (pas.uk + 2);
		pas.baris.forEach((x, k) =>
			t.append('text').attr('x', l.cx).attr('y', l.cy - tinggi / 2 + pas.uk + k * (pas.uk + 2) - 2).attr('font-size', pas.uk).attr('font-weight', 750).attr('fill', tw).text(x)
		);
		const angka =
			s.jenis === 'klub' || s.jenis === 'posisi' ? (ukur === 'nilai' ? ringkas(s.nilai) : `${s.pemain} pemain`) : persen(nilai(s) / m.total[ukur]);
		if (l.h >= tinggi + pas.uk + 4 && lebarTeks(angka, 11, 500) <= l.w)
			t.append('text').attr('x', l.cx).attr('y', l.cy + tinggi / 2 + 11).attr('font-size', 11).attr('font-weight', 500).attr('fill', tw).text(angka);
	}

	// ---------- Gambar ----------
	const interp = (a: Titik, b: Titik) => {
		const [a2, b2] = cembung(a) && cembung(b) ? [menurutSudut(a), menurutSudut(b)] : [a, b];
		const i = d3.interpolate(a2, b2);
		return (t: number) => jalurPoli(t === 1 ? b : i(t));
	};
	type Cara = 'awal' | 'buka' | 'tutup' | 'ubah' | 'geser' | 'lompat';
	type Opsi = { asal?: Titik; tertutup?: Buka; arah?: number };

	// Bentuk pada gambar terakhir, untuk mengenali pergantian bentuk (bukan sekadar ganti ukuran).
	let bentukTerakhir: Tampilan | null = null;

	function gambar(cara: Cara, opsi: Opsi = {}) {
		kabar.tunjuk(null);
		const gantiBentuk = cara === 'ubah' && bentukTerakhir !== null && bentukTerakhir !== bentuk;
		bentukTerakhir = bentuk;
		const susunan = susun(jalur.at(-1));
		const sebelum = lapisan;
		// Posisi dan warna yang sedang tampak, dibaca dari layar: bila pergantian bentuk menyusul
		// sebelum gerak sebelumnya selesai (misalnya saat menggulir cepat), gerak baru mulai dari sini.
		const poliLama = new Map<string, Titik>();
		const hiasLama = new Map<string, Hiasan>();
		const hiasKini = new Map((susunanKini?.hias ?? []).map((h) => [h.kunci, h]));
		lapisan?.selectAll<SVGPathElement, Butir>('path.bentuk').each(function (s) {
			poliLama.set(kunci(s), poliDari(this));
		});
		lapisan?.selectAll<SVGPathElement, unknown>('path[data-k]').each(function () {
			const h = hiasKini.get(this.dataset.k ?? '');
			if (h)
				hiasLama.set(h.kunci, {
					...h,
					poli: poliDari(this),
					isi: this.getAttribute('fill')!,
					pudar: Number(this.getAttribute('fill-opacity')),
					garis: this.getAttribute('stroke')!,
					tebal: Number(this.getAttribute('stroke-width'))
				});
		});
		// Pergantian bentuk atau ukuran lebih lama dan bertahap: konfederasi, lalu butir, lalu isinya.
		const durasi = cara === 'awal' ? 0 : cara === 'ubah' ? lama() * 1.5 : lama();
		const jeda = (tingkat: number) => (cara === 'ubah' ? tingkat * 60 * (durasi / 900) : 0);
		const t = d3.transition().duration(durasi).ease(d3.easeCubicInOut);
		const lewat = () => t;
		const gerakDari = <E extends SVGElement, D>(sel: d3.Selection<E, D, null, undefined>, tingkat: number) =>
			sel.transition().delay(jeda(tingkat)).duration(durasi).ease(d3.easeCubicInOut);
		lapisan = panggung.append('g');
		const gBawah = lapisan.append('g').attr('class', 'hias');
		const gIsi = lapisan.append('g');
		const gHias = lapisan.append('g').attr('class', 'hias');
		const gTeks = lapisan.append('g').attr('class', 'hias');
		for (const h of susunan.hias) {
			const lamaIni = cara === 'ubah' ? hiasLama.get(h.kunci) : undefined;
			const a = lamaIni ?? h;
			const p = (h.bawah ? gBawah : gHias)
				.append('path')
				.attr('d', jalurPoli(a.poli))
				.attr('fill', a.isi)
				.attr('fill-opacity', a.pudar)
				.attr('stroke', a.garis)
				.attr('stroke-width', a.tebal)
				.attr('data-k', h.kunci);
			// Saat bentuk berganti, isi tiap butir (ratusan klub tipis) tidak diubah bentuknya: isi lama
			// memudar, butirnya berubah bentuk, lalu isi muncul di tempat barunya. Mengubah ratusan bilah
			// tipis menjadi lingkaran sekaligus hanya menghasilkan coretan.
			if (lamaIni && durasi && gantiBentuk && h.tingkat === 2)
				p.transition()
					.duration(durasi * 0.25)
					.attr('opacity', 0)
					.transition()
					.duration(0)
					.attr('d', jalurPoli(h.poli))
					.attr('fill', h.isi)
					.attr('fill-opacity', h.pudar)
					.attr('stroke', h.garis)
					.attr('stroke-width', h.tebal)
					.transition()
					.delay(durasi * 0.55)
					.duration(durasi * 0.35)
					.attr('opacity', 1);
			else if (lamaIni && durasi)
				gerakDari(p, h.tingkat)
					.attrTween('d', () => interp(lamaIni.poli, h.poli))
					.attr('fill', h.isi)
					.attr('fill-opacity', h.pudar)
					.attr('stroke', h.garis)
					.attr('stroke-width', h.tebal);
		}
		const ukJudul = sempit ? 13 : 15;
		for (const j of susunan.judulKonf) {
			const isi = muat([`${j.s.nama} ${persen(nilai(j.s) / m.total[ukur])}`, j.s.nama], ukJudul, 800, j.w);
			if (isi)
				gTeks.append('text')
					.attr('x', j.x)
					.attr('y', j.y)
					.attr('text-anchor', j.tengah ? 'middle' : 'start')
					.attr('font-size', ukJudul)
					.attr('font-weight', 800)
					.attr('fill', j.putih ? '#fff' : ROMBONGAN[j.s.konf][2]) // warna tua: kontras di atas latar paling sedikit 4,5:1
					.attr('stroke', j.putih ? warna(j.s) : 'var(--latar)')
					.text(isi);
		}
		// Posisi awal setiap butir untuk gerak.
		let dari: (b: ButirTampil) => Titik | null = () => null;
		if (cara === 'buka' && opsi.asal) {
			const asal = opsi.asal;
			if (bentuk === 'treemap') {
				const kb = kotakPoli(asal);
				const [sx, sy] = [(kb.x1 - kb.x0) / W, (kb.y1 - kb.y0) / H];
				dari = (b) => b.poli.map(([x, y]) => [kb.x0 + x * sx, kb.y0 + y * sy]);
			} else dari = () => asal;
		} else if (cara === 'ubah') dari = (b) => poliLama.get(kunci(b.s)) ?? null;

		for (const b of susunan.butir) {
			const s = b.s;
			const g = gIsi.append('g').datum(s).classed('butir', true);
			const awal = dari(b);
			const p = g.append('path').attr('class', 'bentuk').attr('d', jalurPoli(awal ?? b.poli)).attr('fill', warna(s));
			g.append('path').attr('class', 'tepi').attr('d', jalurPoli(b.poli));
			if (awal && durasi) gerakDari(p, 1).attrTween('d', () => interp(awal, b.poli));
			else p.attr('d', jalurPoli(b.poli));
			if (b.label.jenis === 'kotak') labelKotak(gTeks, b.label, s);
			else labelTengah(gTeks, b.label, s);
			const keterangan = `${s.nama}: ${uang(s.nilai)}, ${s.pemain} pemain`;
			if (bisaDibuka(s)) {
				const buka = () => pindah([...jalur, s], { asal: b.poli });
				g.classed('buka', true)
					.attr('tabindex', 0)
					.attr('role', 'button')
					.attr('aria-label', `${keterangan}. Buka isinya.`)
					.on('click', buka)
					.on('keydown', (e: KeyboardEvent) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.preventDefault();
							buka();
						}
					});
			} else
				// Klub tidak bisa dibuka; ketukan (juga di layar sentuh) atau Enter menampilkan keterangannya.
				g.attr('role', 'button')
					.attr('tabindex', 0)
					.attr('aria-label', `${keterangan}.`)
					.on('click', () => tunjukTengah(s, b.poli))
					.on('keydown', (e: KeyboardEvent) => {
						if (e.key === 'Enter' || e.key === ' ') {
							e.preventDefault();
							tunjukTengah(s, b.poli);
						}
					});
			g.classed('nyala', s === sorot)
				.on('pointermove', (e: PointerEvent) => {
					if (e.pointerType !== 'mouse') return;
					const [x, y] = d3.pointer(e, svgEl);
					kabar.tunjuk({ s, x, y });
				})
				.on('pointerleave', tunjukSorot)
				.on('focus', () => tunjukTengah(s, b.poli))
				.on('blur', tunjukSorot);
		}
		// Saat berganti bentuk, hiasan sudah bergerak bersama butirnya; hanya teks yang muncul belakangan.
		if (durasi && cara === 'ubah') gTeks.attr('opacity', 0).transition().delay(durasi + jeda(2) + 60).duration(250).attr('opacity', 1);
		else if (durasi && cara === 'buka')
			for (const g of [gHias, gBawah, gTeks]) g.attr('opacity', 0).transition().delay(durasi * 0.7).duration(durasi * 0.4).attr('opacity', 1);

		if (sebelum) {
			sebelum.attr('aria-hidden', 'true').style('pointer-events', 'none');
			sebelum.selectAll('.hias').remove();
			if (!durasi || cara === 'ubah') sebelum.remove();
			else if (cara === 'tutup' && opsi.tertutup) {
				const tujuan = susunan.butir.find((b) => b.s === opsi.tertutup)?.poli;
				sebelum.raise();
				if (tujuan)
					sebelum.selectAll<SVGPathElement, unknown>('path.bentuk').transition(lewat()).attrTween('d', function () {
						return interp(poliDari(this), tujuan);
					});
				sebelum.transition(lewat()).style('opacity', 0).remove();
			} else if (cara === 'geser') {
				const arah = opsi.arah ?? 1;
				lapisan.attr('transform', `translate(${arah * W},0)`).transition(lewat()).attr('transform', 'translate(0,0)');
				sebelum.transition(lewat()).attr('transform', `translate(${-arah * W},0)`).remove();
			} else sebelum.transition().duration(durasi * 0.5).style('opacity', 0).remove();
		}
		susunanKini = susunan;
		tunjukSorot();
	}

	/** Keterangan di tengah butir, dengan memperhitungkan perbesaran. */
	function tunjukTengah(s: Butir, poli: Titik) {
		const kb = kotakPoli(poli);
		const [x, y] = d3.zoomTransform(svgEl).apply([(kb.x0 + kb.x1) / 2, (kb.y0 + kb.y1) / 2]);
		kabar.tunjuk({ s, x, y });
	}
	/** Setelah tampilan berganti, fokus papan ketik pindah ke butir pertama (atau ke grafik). */
	/** Keterangan kembali ke hasil pencarian bila kotaknya tampak; bila tidak, keterangan ditutup. */
	function tunjukSorot() {
		const p = sorot ? lapisan?.selectAll<SVGGElement, Butir>('g.butir').filter((s) => s === sorot).select<SVGPathElement>('path.tepi').node() : null;
		if (p && sorot) tunjukTengah(sorot, poliDari(p));
		else kabar.tunjuk(null);
	}
	/** Fokus hanya dipindahkan bila pembaca memakai papan ketik (fokus tampak), bukan setelah klik. */
	const fokusPapan = () => svgEl.contains(document.activeElement) && document.activeElement!.matches(':focus-visible');
	function fokusBaru(sasaran?: Butir) {
		const butir = lapisan?.selectAll<SVGGElement, Butir>('g.butir');
		const g = (sasaran ? butir?.filter((s) => s === sasaran).node() : null) ?? butir?.node();
		(g ?? svgEl).focus({ preventScroll: true });
	}

	// ---------- Perbesar dan geser ----------
	// Ctrl + gulir atau cubit dua jari untuk memperbesar; satu jari tetap menggulir halaman selama
	// grafik belum diperbesar. Sesudah diperbesar, seret untuk menggeser.
	let skala = 1;
	const zoom = d3
		.zoom<SVGSVGElement, unknown>()
		.scaleExtent([1, 8])
		.filter((e: Event) => {
			if (e.type === 'wheel') return (e as WheelEvent).ctrlKey || (e as WheelEvent).metaKey;
			if (e.type.startsWith('touch')) return (e as TouchEvent).touches.length > 1 || skala > 1;
			return skala > 1 && !(e as MouseEvent).button;
		})
		.on('zoom', (e: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
			skala = e.transform.k;
			panggung.attr('transform', e.transform.toString());
			svg.style('touch-action', skala > 1 ? 'none' : 'pan-y');
			svg.classed('diperbesar', skala > 1.01);
			kabar.skala(skala);
		});
	svg.call(zoom).on('dblclick.zoom', null).style('touch-action', 'pan-y');
	// Tahap kedua langkah cerita yang berganti bentuk lalu membuka satu liga.
	let tahapLanjut: ReturnType<typeof setTimeout> | undefined;
	function semula() {
		clearTimeout(tahapLanjut);
		if (skala > 1) svg.transition().duration(lama() * 0.6).call(zoom.transform, d3.zoomIdentity);
	}

	// ---------- Pindah ----------
	function pindah(tujuan: Buka[], opsi: Opsi = {}) {
		const maju = tujuan.length > jalur.length && tujuan.slice(0, jalur.length).every((s, i) => s === jalur[i]);
		const mundur = tujuan.length < jalur.length && tujuan.every((s, i) => s === jalur[i]);
		const tertutup = mundur ? jalur[tujuan.length] : undefined;
		const fokusDiGrafik = fokusPapan();
		jalur = tujuan;
		semula();
		gambar(maju && opsi.asal ? 'buka' : mundur ? 'tutup' : 'lompat', { ...opsi, tertutup });
		kabar.ubah(jalur);
		if (fokusDiGrafik) fokusBaru(tertutup);
	}
	/** Liga atau klub sebelah, menurut urutan nilai pasar. */
	function deretTetangga(): [Buka[], number] | null {
		const s = jalur.at(-1);
		if (s?.jenis === 'liga') return [m.urutLiga, m.urutLiga.indexOf(s)];
		if (s?.jenis === 'klub') {
			const d = d3.sort(s.liga.klub, (c) => -c.nilai);
			return [d, d.indexOf(s)];
		}
		return null;
	}

	return {
		/** Ukuran bidang berubah: gambar ulang tanpa gerak. */
		ukuran(w: number, h: number, layarSempit: boolean) {
			[W, H, sempit] = [w, h, layarSempit];
			zoom.extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]]);
			svg.call(zoom.transform, d3.zoomIdentity);
			gambar('awal');
		},
		/** Gambar pertama: bentuk, ukuran, dan bidang sekaligus, tanpa gerak. */
		mulai(b: Tampilan, u: Ukur, w: number, h: number, layarSempit: boolean) {
			[bentuk, ukur] = [b, u];
			this.ukuran(w, h, layarSempit);
			kabar.ubah(jalur);
		},
		/**
		 * Langkah cerita berganti: tampilan semua liga dalam bentuk b, diukur menurut nilai pasar
		 * (teks langkah membahas nilai pasar), dengan satu gerak saja.
		 */
		langkah(b: Tampilan) {
			// Pembukaan liga yang masih menunggu dari langkah sebelumnya dibatalkan, juga bila bentuknya sama.
			clearTimeout(tahapLanjut);
			if (!jalur.length && ukur === 'nilai') return this.bentuk(b);
			[bentuk, ukur] = [b, 'nilai'];
			const dariAtas = !jalur.length;
			jalur = [];
			semula();
			gambar(dariAtas ? 'ubah' : 'lompat');
			kabar.ubah(jalur);
		},
		/**
		 * Langkah cerita yang membuka satu liga: bentuk b, ukuran nilai pasar, lalu tujuan.
		 * Bila bentuknya sudah sama, kotak tujuan membesar dari tempatnya di layar.
		 */
		langkahKe(b: Tampilan, tujuan: Buka[]) {
			clearTimeout(tahapLanjut);
			if (b === bentuk && ukur === 'nilai') {
				const anak = tujuan.length === jalur.length + 1 && jalur.every((s, i) => s === tujuan[i]);
				const g = anak
					? lapisan?.selectAll<SVGGElement, Butir>('g.buka').filter((s) => s === tujuan.at(-1)).node()
					: null;
				return pindah(tujuan, g ? { asal: poliDari(g.querySelector('path.tepi')!) } : {});
			}
			// Dari tampilan semua liga: bentuknya berubah dulu, berhenti sejenak, baru liga tujuan dibuka
			// dari tempatnya di bentuk baru. Kalau keduanya sekaligus, grafik lama hanya memudar tanpa perubahan bentuk.
			if (!jalur.length && ukur === 'nilai' && lama()) {
				this.bentuk(b);
				// Bentuk baru dibiarkan utuh sekitar 1,5 detik agar semua liga sempat terlihat dulu.
				tahapLanjut = setTimeout(() => this.langkahKe(b, tujuan), lama() * 1.5 + 1800);
				return;
			}
			[bentuk, ukur] = [b, 'nilai'];
			jalur = tujuan;
			semula();
			gambar('lompat');
			kabar.ubah(jalur);
		},
		bentuk(b: Tampilan) {
			// Bentuk yang sama tidak membatalkan apa pun: efek tampilan di Hierarki memanggil ini tepat sesudah
			// langkahKe memasang jeda pembukaan liga, dan jeda itu harus tetap berjalan.
			if (b === bentuk) return;
			clearTimeout(tahapLanjut);
			bentuk = b;
			semula();
			gambar('ubah');
		},
		ukur(u: Ukur) {
			if (u === ukur) return;
			ukur = u;
			semula();
			gambar('ubah');
			kabar.ubah(jalur);
		},
		pindah,
		naik() {
			if (jalur.length) pindah(jalur.slice(0, -1));
		},
		tetangga() {
			const d = deretTetangga();
			if (!d) return null;
			const [daftar, i] = d;
			return { sebelum: daftar[i - 1] ?? null, sesudah: daftar[i + 1] ?? null, urutan: i + 1, jumlah: daftar.length };
		},
		geser(arah: 1 | -1) {
			const d = deretTetangga();
			const s = d?.[0][d[1] + arah];
			if (!s) return;
			const fokusDiGrafik = fokusPapan();
			jalur = jalurKe(s);
			semula();
			gambar('geser', { arah });
			kabar.ubah(jalur);
			if (fokusDiGrafik) fokusBaru();
		},
		/** Tandai satu klub (hasil pencarian) dan buka liganya. */
		sorot(klub: Klub | null) {
			sorot = klub;
			if (klub && jalur.at(-1) !== klub.liga) pindah(jalurKe(klub.liga));
			else lapisan?.selectAll<SVGGElement, Butir>('g').classed('nyala', (s) => s === sorot);
			const g = klub ? lapisan?.selectAll<SVGGElement, Butir>('g.butir').filter((s) => s === klub).node() : null;
			if (g && klub) tunjukTengah(klub, poliDari(g.querySelector('path.tepi')!));
		},
		perbesar() {
			svg.transition().duration(lama() * 0.6).call(zoom.scaleBy, 2);
		},
		semula,
		/** Komponen dilepas: batalkan pembukaan liga yang masih menunggu. */
		berhenti() {
			clearTimeout(tahapLanjut);
		},
		get jalur() {
			return jalur;
		}
	};
}

export type Jelajah = ReturnType<typeof buatJelajah>;
