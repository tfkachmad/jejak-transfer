// Jaringan transfer antarklub: klub, hubungan tak berarah, nama pendek, komunitas, dan judul.
// File ini juga dibaca scripts/tata_jaringan.mjs lewat Node, jadi hanya boleh mengimpor tipe.

export const LIMA = ['GB1', 'ES1', 'IT1', 'L1', 'FR1'];

export type Tampilan = 'semua' | 'lima' | 'tujuh';
export type Ukuran = 'seragam' | 'betweenness' | 'pagerank' | 'mitra';
export type Warna = 'seragam' | 'saldo' | 'komunitas';

/** Liga yang digambar tiap tampilan; null berarti semua. */
export const LIGA: Record<Tampilan, string[] | null> = {
	semua: null,
	lima: LIMA,
	tujuh: [...LIMA, 'PO1', 'NL1']
};

/** Ukuran dan warna yang dipasang saat tampilan dipilih. */
export const BAWAAN: Record<Tampilan, [Ukuran, Warna]> = {
	semua: ['seragam', 'seragam'],
	lima: ['betweenness', 'saldo'],
	tujuh: ['betweenness', 'komunitas']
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

export type Klub = KlubMentah & { i: number; negara: string; pendek: string };
/** Nomor urut dua klub dan jumlah transfer di antara keduanya, ke arah mana pun. */
export type Hubungan = [a: number, b: number, jumlah: number];
/** Koordinat 0..1 tiap klub (kuncinya id klub) untuk tiap tampilan. */
export type TataLetak = Record<Tampilan, Record<string, [number, number]>>;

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

const ringkas = (nama: string) =>
	nama
		.replace(/,? (Football Club|Futebol Clube|Club de Fútbol|S\.p\.A\.|S\.A\.D\.|a\.s\.).*$/i, '')
		.replace(/^(Futebol Clube|Football Club|Sport Lisboa e|Association Sportive|Olympique de) /i, '')
		.replace(/ (Jimnastik Kulübü|Athlitikos Omilos|Calcio|Sport Club|Foot Ball Club)$/i, '')
		.replace(/ (FC|CF|SC|AFC)$/, '')
		.replace(/^(FC|AC|SC|SL|AS|RC|US|ACF|SSC|LOSC) /, '')
		.trim();

// Nama yang lazim dipakai untuk klub yang sering muncul sebagai label.
const LAZIM: Record<string, string> = {
	'Olympique Marseille': 'Marseille',
	'Olympique Lyon': 'Lyon',
	'Wolverhampton Wanderers': 'Wolves',
	'AFC Bournemouth': 'Bournemouth',
	'Parma Calcio 1913': 'Parma',
	'Como 1907': 'Como',
	'Ajax Amsterdam': 'Ajax',
	'Feyenoord Rotterdam': 'Feyenoord',
	'BSC Young Boys': 'Young Boys',
	'CF Estrela Amadora': 'Estrela Amadora',
	'Fortuna Sittardia Combinatie': 'Fortuna Sittard',
	'Twente Enschede': 'Twente',
	'Pisa Sporting Club': 'Pisa',
	'GD Estoril Praia': 'Estoril',
	'RCD Mallorca': 'Mallorca',
	'1. Fußballclub Heidenheim 1846': 'Heidenheim',
	'1.FSV Mainz 05': 'Mainz 05'
};

export function susunKlub(data: DataJaringan, liga: { id: string; negara: string }[]): Klub[] {
	const negara = new Map(liga.map((l) => [l.id, l.negara]));
	return data.node.map((n, i) => ({
		...n,
		i,
		negara: negara.get(n.liga) ?? n.liga,
		pendek: LAZIM[ringkas(n.nama)] ?? ringkas(n.nama)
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

const angka = (v: number) => v.toLocaleString('id-ID');

export function judulJaringan(isi: {
	tampilan: Tampilan;
	warna: Warna;
	minimal: number;
	anggota: Klub[];
	tampak: number;
	semua: number;
	pasarUtama: number;
}) {
	const { tampilan, warna, minimal, anggota, tampak, semua, pasarUtama } = isi;
	if (tampilan === 'semua')
		return minimal === 1
			? `${angka(anggota.length)} klub sekaligus menjadi gumpalan yang tidak bisa dibaca`
			: `Hanya ${angka(tampak)} dari ${angka(semua)} hubungan berisi ${minimal} transfer atau lebih`;

	const di = tampilan === 'lima' ? 'lima liga top' : 'tujuh liga';
	if (warna === 'saldo') {
		const jual = anggota.filter((k) => k.saldo < 0).length;
		return `Di ${di}, ${jual} dari ${anggota.length} klub lebih banyak melepas daripada merekrut`;
	}
	if (warna === 'komunitas') {
		const dipilih = tampilan === 'lima' ? anggota : anggota.filter((k) => !LIMA.includes(k.liga));
		const masuk = dipilih.filter((k) => k.komunitas === pasarUtama).length;
		return tampilan === 'lima'
			? `${masuk} dari ${dipilih.length} klub lima liga top berada dalam satu pasar`
			: `Hanya ${masuk} dari ${dipilih.length} klub Portugal dan Belanda masuk pasar lima liga top`;
	}
	return `Jaringan ${di}: ${anggota.length} klub`;
}
