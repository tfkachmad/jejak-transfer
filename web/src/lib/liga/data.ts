// Data 32 liga dan arus antarliga: urutan, format angka, dan judul temuan.
import * as d3 from 'd3';
import { cacah, ringkas, uang } from '#lib/format.ts';
import type { Konfederasi } from '#lib/hierarki/data.ts';
import { LIMA } from '#lib/jaringan/data.ts';

/** Isi jaringan_liga.json. Tiap arus: asal, tujuan, jumlah transfer, jumlah berbayar, biaya (euro). */
export type DataLiga = {
	liga: {
		id: string;
		negara: string;
		konfederasi: Konfederasi;
		komunitas: number;
		volume_antarliga: number;
		saldo: number;
	}[];
	arus: [string, string, number, number, number][];
};

/** Isi biaya.json yang dipakai di sini: uang antarliga tiap liga, dalam juta euro. */
export type DataBiaya = {
	liga: { id: string; belanja_juta: number; pendapatan_juta: number; saldo_uang_juta: number }[];
};

export type Liga = {
	id: string;
	negara: string;
	konf: Konfederasi;
	kom: number;
	volume: number;
	/** Pemain direkrut dikurangi dilepas. */
	saldo: number;
	belanja: number;
	pendapatan: number;
	/** Uang diterima dikurangi dibayar, juta euro. */
	uang: number;
};

/** Seperti arus di data, tetapi asal dan tujuan berupa nomor urut liga. */
export type Arus = [asal: number, tujuan: number, jumlah: number, berbayar: number, biaya: number];

export type Urutan = 'komunitas' | 'volume' | 'abjad';

export const KONF: Record<Konfederasi, { warna: string; bentuk: d3.SymbolType }> = {
	Eropa: { warna: '#11693d', bentuk: d3.symbolCircle },
	Amerika: { warna: '#e08600', bentuk: d3.symbolSquare },
	Asia: { warna: '#8e3f9e', bentuk: d3.symbolDiamond }
};

export function susunLiga(data: DataLiga, biaya: DataBiaya) {
	const uang = new Map(biaya.liga.map((l) => [l.id, l]));
	const liga: Liga[] = data.liga.map((l) => {
		const u = uang.get(l.id);
		if (!u) throw new Error(`biaya.json tidak memuat liga ${l.id}`);
		return {
			id: l.id,
			negara: l.negara,
			konf: l.konfederasi,
			kom: l.komunitas,
			volume: l.volume_antarliga,
			saldo: l.saldo,
			belanja: u.belanja_juta,
			pendapatan: u.pendapatan_juta,
			uang: u.saldo_uang_juta
		};
	});
	const nomor = new Map(liga.map((l, i) => [l.id, i]));
	// Transfer di dalam liga (diagonal) bukan arus antarliga.
	const arus: Arus[] = data.arus
		.filter(([a, b]) => a !== b)
		.map(([a, b, jumlah, berbayar, harga]) => [
			nomor.get(a)!,
			nomor.get(b)!,
			jumlah,
			berbayar,
			harga
		]);
	const besar = [...arus].sort((a, b) => b[2] - a[2]);

	// Urutan komunitas: kelompok bervolume terbesar dulu, lalu volume di dalam kelompok.
	const volKom = d3.rollup(
		liga,
		(v) => d3.sum(v, (l) => l.volume),
		(l) => l.kom
	);
	const semua = d3.range(liga.length);
	const urut: Record<Urutan, number[]> = {
		komunitas: [...semua].sort(
			(a, b) =>
				volKom.get(liga[b].kom)! - volKom.get(liga[a].kom)! ||
				// Anggota satu komunitas harus berdampingan walaupun dua komunitas bervolume sama.
				liga[a].kom - liga[b].kom ||
				liga[b].volume - liga[a].volume
		),
		volume: [...semua].sort((a, b) => liga[b].volume - liga[a].volume),
		abjad: [...semua].sort((a, b) => liga[a].negara.localeCompare(liga[b].negara, 'id'))
	};

	return { liga, arus, besar, urut, maks: besar[0][2] };
}

export type IsiLiga = ReturnType<typeof susunLiga>;

const tandaDari = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '');
/** "+19" atau "−63". */
export const tanda = (v: number) => tandaDari(v) + cacah(Math.abs(v));
/** Untuk kalimat: "€1,4 miliar" atau "€85 ribu"; masukan dalam juta euro. */
export const juta = (v: number) => uang(v * 1e6);
/** Untuk label, sumbu, dan tabel: "€1,4 mlr" atau "€85 rb"; masukan dalam juta euro. */
export const jutaRingkas = (v: number) => ringkas(v * 1e6);
/** Seperti jutaRingkas, dengan tanda: "+€310 jt" atau "−€1,4 mlr". */
export const tandaJuta = (v: number) => tandaDari(v) + ringkas(Math.abs(v) * 1e6);

/** Nama negara yang terlalu panjang untuk layar sempit disingkat. */
export const pendekNegara = (nama: string) => nama.replace('Amerika Serikat', 'AS');

const deret = (nama: string[]) => `${nama.slice(0, -1).join(', ')}, dan ${nama.at(-1)}`;

export function judulMatriks({ liga, arus, urut }: IsiLiga, urutan: Urutan) {
	if (urutan === 'volume')
		return `${deret(urut.volume.slice(0, 3).map((i) => liga[i].negara))} paling banyak bertukar pemain dengan liga lain`;
	if (urutan === 'abjad')
		return `${cacah(arus.length)} arus antarliga dalam satu tabel: baris melepas, kolom merekrut`;
	const kom = (id: string) => liga.find((l) => l.id === id)?.kom;
	const umum = 'Liga sekawasan umumnya satu pasar';
	return kom('PO1') === kom('BRA1') ? `${umum}, tetapi Portugal sekelompok dengan Brasil` : umum;
}

/** Banyak arus yang bisa dipilih dengan penggeser; pilihan terakhir adalah semuanya. */
export const pilihanArus = (semua: number) => [10, 20, 30, 40, 60, 80, 120, 200, 300, semua];

const KATA = ['nol', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan'];
const EROPA_BARAT = ['GB1', 'ES1', 'IT1', 'L1', 'FR1', 'NL1', 'BE1', 'PO1'];

/** Judul chord, Sankey, dan arc untuk arus terbesar yang sedang digambar. */
export function judulArus(
	{ liga, arus, besar }: IsiLiga,
	data: Arus[]
): [string, string, string] {
	const n = data.length;
	if (n > 80) {
		const sebut = n === arus.length ? `seluruh ${n} arus` : `${n} arus`;
		const akhir = n === arus.length ? 'tidak lagi terbaca' : 'mulai sulit diikuti';
		return [
			`Dengan ${sebut}, chord ${akhir}`,
			`Dengan ${sebut}, Sankey ${akhir}`,
			`Dengan ${sebut}, arc ${akhir}`
		];
	}
	// Arus yang jumlahnya sama dengan batas bawah hanya ikut sebagian. Bila hitungan bergantung pada
	// bagian mana yang ikut, judul menyebut "setidaknya" angka terkecil yang pasti benar.
	const batas = data[n - 1][2];
	const pasti = besar.filter((f) => f[2] > batas);
	const seri = besar.filter((f) => f[2] === batas);
	const hitung = (cocok: (f: Arus) => boolean) => {
		const atas = pasti.filter(cocok).length;
		const sama = seri.filter(cocok).length;
		const kursi = n - pasti.length;
		const paling = atas + Math.min(sama, kursi);
		const sedikit = atas + Math.max(0, kursi - (seri.length - sama));
		return { jumlah: sedikit, awalan: sedikit < paling ? 'setidaknya ' : '' };
	};
	const lima = hitung((f) => LIMA.includes(liga[f[0]].id) && LIMA.includes(liga[f[1]].id));
	const keTurki = hitung((f) => liga[f[1]].id === 'TR1');
	const [a, b] = data;
	const dariBarat = data
		.filter((f) => liga[f[1]].id === 'TR1')
		.every((f) => EROPA_BARAT.includes(liga[f[0]].id));
	const sebutTurki = keTurki.awalan + (KATA[keTurki.jumlah] ?? String(keTurki.jumlah));
	return [
		`${lima.awalan ? 'Setidaknya ' : ''}${lima.jumlah} dari ${n} arus terbesar berputar di antara lima liga top`,
		`${liga[a[0]].negara} ke ${liga[a[1]].negara} adalah arus terbesar, disusul ${liga[b[0]].negara} ke ${liga[b[1]].negara}`,
		!keTurki.jumlah
			? `Turki belum ${keTurki.awalan ? 'pasti ' : ''}muncul di ${n} arus terbesar`
			: n === 40 && dariBarat && !keTurki.awalan
				? `Turki menerima ${sebutTurki} arus besar, semuanya dari Eropa Barat`
				: `Turki menerima ${sebutTurki} dari ${n} arus terbesar`
	];
}

/** "lajur": liga berderet seperti di grafik arc, sebagai jembatan dari bab arus. */
export type Mode = 'uang' | 'pemain' | 'lajur';

export function judulKuadran({ liga }: IsiLiga, mode: Mode) {
	if (mode === 'lajur') return 'Liga yang sama dengan arus tadi, kini dihitung untung ruginya';
	if (mode === 'pemain') {
		const lepas = [...liga].sort((a, b) => a.saldo - b.saldo).slice(0, 4);
		return `Dihitung per pemain, ${deret(lepas.map((l) => l.negara))} paling banyak melepas`;
	}
	const inggris = liga.find((l) => l.id === 'GB1')!;
	if (inggris.saldo >= 0 || inggris.uang >= 0) return 'Saldo pemain dan saldo uang tiap liga';
	return `Inggris melepas ${-inggris.saldo} pemain lebih banyak daripada yang direkrut, tetapi tetap membayar ${juta(-inggris.uang)} lebih`;
}

/** Empat sudut grafik pemain lawan uang: 0 dan 2 menerima uang, 2 dan 3 menambah pemain. */
export const peran = (l: Liga) => (l.saldo < 0 ? (l.uang > 0 ? 0 : 1) : l.uang > 0 ? 2 : 3);
