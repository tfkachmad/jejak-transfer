// Jaringan transfer antarklub: klub, hubungan tak berarah, nama pendek, komunitas, dan judul.
// File ini juga dibaca scripts/tata_jaringan.mjs lewat Node, jadi hanya boleh mengimpor tipe
// dan modul tanpa ketergantungan seperti nama.ts.
import { namaKlub } from '../nama.ts';

export const LIMA = ['GB1', 'ES1', 'IT1', 'L1', 'FR1'];

export type Tampilan = 'semua' | 'lima' | 'tujuh';
export type Ukuran = 'seragam' | 'betweenness' | 'pagerank' | 'mitra';
export type Warna = 'seragam' | 'benua' | 'saldo' | 'komunitas';

/** Liga yang digambar tiap tampilan; null berarti semua. */
export const LIGA: Record<Tampilan, string[] | null> = {
	semua: null,
	lima: LIMA,
	tujuh: [...LIMA, 'PO1', 'NL1']
};

/** Ukuran dan warna yang dipasang saat tampilan dipilih. */
export const BAWAAN: Record<Tampilan, [Ukuran, Warna]> = {
	semua: ['seragam', 'benua'],
	lima: ['betweenness', 'saldo'],
	tujuh: ['seragam', 'komunitas']
};

export const ikut = (liga: string, tampilan: Tampilan) => LIGA[tampilan]?.includes(liga) ?? true;

type KlubMentah = {
	id: number;
	nama: string;
	liga: string;
	nilai: number;
	masuk: number;
	keluar: number;
	saldo: number;
	mitra: number;
	betweenness: number;
	pagerank: number;
	komunitas: number;
};

/** Isi jaringan_klub.json. Tiap edge: asal, tujuan, jumlah transfer, jumlah berbayar, biaya. */
export type DataJaringan = {
	node: KlubMentah[];
	edge: [number, number, number, number, number][];
	komunitas: { nomor: number; klub: number; liga: number; negara: [string, number][] }[];
};

export type Konfederasi = 'Eropa' | 'Amerika' | 'Asia';
export type Klub = KlubMentah & { i: number; negara: string; pendek: string; konf: Konfederasi };
/** Nomor urut dua klub dan jumlah transfer di antara keduanya, ke arah mana pun. */
export type Hubungan = [a: number, b: number, jumlah: number];
/** Koordinat tiap klub (kuncinya id klub) untuk tiap tampilan, dalam bidang berukuran LUAS. */
export type TataLetak = Record<Tampilan, Record<string, [number, number]>> & {
	/**
	 * Letak klub yang tersisa bila hanya pasangan dengan paling sedikit N transfer yang digambar
	 * (kuncinya N, mulai 2). skala: seberapa banyak susunan harus diperbesar agar memenuhi bidang;
	 * dipakai untuk besar lingkaran.
	 */
	langganan: Record<string, { skala: number; pos: Record<string, [number, number]> }>;
};
/** Perbandingan lebar dan tinggi bidang tempat tata letak tujuh liga dan langganan dirancang. */
export const LUAS = { lebar: 720, tinggi: 420 };
/** Transfer minimal terbesar yang masih menyisakan pasangan. */
export const MINIMAL_MAKS = 9;

export function susunHubungan(data: Pick<DataJaringan, 'node' | 'edge'>): Hubungan[] {
	const nomor = new Map(data.node.map((n, i) => [n.id, i]));
	const pasang = new Map<string, Hubungan>();
	for (const [dari, ke, jumlah] of data.edge) {
		const [a, b] = dari < ke ? [dari, ke] : [ke, dari];
		const lama = pasang.get(`${a},${b}`);
		if (lama) lama[2] += jumlah;
		else pasang.set(`${a},${b}`, [nomor.get(a)!, nomor.get(b)!, jumlah]);
	}
	return [...pasang.values()];
}

export function susunKlub(
	data: DataJaringan,
	liga: { id: string; negara: string; konfederasi: Konfederasi }[]
): Klub[] {
	const negara = new Map(liga.map((l) => [l.id, l.negara]));
	const konf = new Map(liga.map((l) => [l.id, l.konfederasi]));
	return data.node.map((n, i) => ({
		...n,
		i,
		negara: negara.get(n.liga) ?? n.liga,
		konf: konf.get(n.liga) ?? 'Eropa',
		pendek: namaKlub(n.nama)
	}));
}

/**
 * Tiga komunitas dengan klub terbanyak di tujuh liga, berurutan, beserta namanya.
 * Nama diturunkan dari isinya, karena nomor komunitas bisa berubah bila data diolah ulang.
 */
export function komunitasUtama(klub: Klub[], komunitas: DataJaringan['komunitas']) {
	const jumlah = new Map<number, number>();
	for (const k of klub)
		if (ikut(k.liga, 'tujuh')) jumlah.set(k.komunitas, (jumlah.get(k.komunitas) ?? 0) + 1);
	return [...jumlah]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 3)
		.map(([nomor]) => {
			const anggota = klub.filter((k) => k.komunitas === nomor);
			const lima = anggota.filter((k) => LIMA.includes(k.liga)).length;
			const nama =
				lima * 2 > anggota.length
					? 'Pasar lima liga top'
					: komunitas
							.find((k) => k.nomor === nomor)!
							.negara.slice(0, 3)
							.map(([n]) => n)
							.join(', ');
			return { nomor, nama };
		});
}

/**
 * Klub Portugal dan Belanda yang masuk pasar lima liga top, tiga Belanda dulu lalu Portugal,
 * masing-masing dari yang paling mahal. Mereka menjadi jembatan antara pasar asalnya dan pasar besar.
 */
export function klubJembatan(
	klub: { id: number; liga: string; komunitas: number; nilai: number }[],
	pasarUtama: number
): number[] {
	return klub
		.filter((k) => (k.liga === 'PO1' || k.liga === 'NL1') && k.komunitas === pasarUtama)
		.sort((a, b) => Number(b.liga === 'NL1') - Number(a.liga === 'NL1') || b.nilai - a.nilai)
		.map((k) => k.id);
}

/**
 * Klub-klub Brasil digabung menjadi satu simpul: banyak klubnya, pemain yang pindah ke klub Portugal
 * (jumlah per klub tujuan), dan berapa dari mereka yang ke tiga klub Portugal termahal.
 */
export function ringkasBrasil(klub: Klub[], edge: DataJaringan['edge']) {
	const dariBrasil = new Set(klub.filter((k) => k.negara === 'Brasil').map((k) => k.id));
	const nomor = new Map(klub.map((k) => [k.id, k]));
	const ke = new Map<number, number>();
	for (const [asal, tujuan, n] of edge) {
		const t = nomor.get(tujuan);
		if (dariBrasil.has(asal) && t?.liga === 'PO1') ke.set(t.i, (ke.get(t.i) ?? 0) + n);
	}
	const tiga = klub.filter((k) => k.liga === 'PO1').sort((a, b) => b.nilai - a.nilai).slice(0, 3);
	let pemain = 0;
	for (const n of ke.values()) pemain += n;
	return {
		klub: dariBrasil.size,
		pemain,
		keTiga: tiga.reduce((jumlah, k) => jumlah + (ke.get(k.i) ?? 0), 0),
		tiga: tiga.map((k) => k.pendek),
		ke: [...ke].map(([i, n]) => ({ i, n }))
	};
}

const angka = (v: number) => v.toLocaleString('id-ID');

export function judulJaringan(isi: {
	tampilan: Tampilan;
	warna: Warna;
	minimal: number;
	anggota: Klub[];
	tampak: number;
	semua: number;
	pasarUtama: number;
	ukuran: Ukuran;
	/** Klub di tengah gambar bintang (satu klub dan mitranya), bila langkah itu yang tampil. */
	ego: Klub | null;
	/** Klub yang sedang disorot; judul lalu membicarakan klub itu. */
	terpilih: Klub | null;
	/** Banyak mitra klub terpilih yang garisnya tampak di gambar. */
	mitraTampak: number;
}) {
	const { tampilan, warna, minimal, anggota, tampak, semua, pasarUtama, ukuran, ego, terpilih, mitraTampak } = isi;
	if (ego) return `${ego.pendek} bertransfer dengan ${angka(ego.mitra)} klub`;
	if (terpilih) {
		const judul = `${terpilih.pendek} bertransfer dengan ${angka(terpilih.mitra)} klub`;
		return mitraTampak < terpilih.mitra ? `${judul}; ${angka(mitraTampak)} tampak di gambar ini` : judul;
	}
	if (tampilan === 'semua')
		return minimal === 1
			? `${angka(anggota.length)} klub sekaligus menjadi gumpalan yang tidak bisa dibaca`
			: `Hanya ${angka(tampak)} dari ${angka(semua)} hubungan berisi ${minimal} transfer atau lebih`;

	const di = tampilan === 'lima' ? 'lima liga top' : 'tujuh liga';
	// Komunitas didahulukan karena warnanya yang dibicarakan; selain itu yang dibicarakan besar lingkaran.
	if (warna !== 'komunitas' && ukuran !== 'seragam') {
		const [a, b] = [...anggota].sort((x, y) => y[ukuran] - x[ukuran]);
		if (ukuran === 'mitra') return `Di ${di}, ${a.pendek} bertransfer dengan klub terbanyak: ${angka(a.mitra)}`;
		const peran = ukuran === 'betweenness' ? 'perantara' : 'muara pemain';
		return `Di ${di}, ${peran} terbesar ${a.pendek} dan ${b.pendek}`;
	}
	if (warna === 'saldo') {
		const jual = anggota.filter((k) => k.saldo < 0).length;
		return `Di ${di}, ${jual} dari ${anggota.length} klub lebih banyak melepas daripada merekrut`;
	}
	if (warna === 'komunitas') {
		const dipilih = tampilan === 'lima' ? anggota : anggota.filter((k) => !LIMA.includes(k.liga));
		const masuk = dipilih.filter((k) => k.komunitas === pasarUtama).length;
		return tampilan === 'lima'
			? `${masuk} dari ${dipilih.length} klub lima liga top berada dalam satu pasar`
			: `Hanya ${masuk} dari ${dipilih.length} klub Portugal dan Belanda yang satu kelompok dengan klub lima liga top`;
	}
	return `Jaringan ${di}: ${anggota.length} klub`;
}
