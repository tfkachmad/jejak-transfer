// Menyusun pohon konfederasi → liga → klub dari hierarki.json, beserta nama pendek.
import * as d3 from 'd3';

export type Pohon = { nama: string; anak?: Pohon[]; nilai?: number; pemain?: number };
export type Konfederasi = 'Eropa' | 'Amerika' | 'Asia';

/** Kedalaman: 0 akar, 1 konfederasi, 2 liga, 3 klub. */
export type Simpul = d3.HierarchyNode<Pohon> & {
	no: number;
	konf: Konfederasi;
	nilai: number;
	pemain: number;
};

const NAMA_PENDEK: Record<string, string> = {
	'Manchester City': 'Man City',
	'Manchester United': 'Man United',
	'Paris Saint-Germain': 'PSG',
	'FC Barcelona': 'Barça',
	'Atlético de Madrid': 'Atlético',
	'Tottenham Hotspur': 'Tottenham',
	'Newcastle United': 'Newcastle',
	'Brighton & Hove Albion': 'Brighton',
	'Wolverhampton Wanderers': 'Wolves',
	'Bayer 04 Leverkusen': 'Leverkusen',
	'Borussia Dortmund': 'Dortmund',
	'Bayern Munich': 'Bayern',
	'Inter Milan': 'Inter',
	'Associazione Sportiva Roma': 'Roma',
	'RC Strasbourg Alsace': 'Strasbourg',
	'Olympique Marseille': 'Marseille',
	'Eintracht Frankfurt': 'Frankfurt',
	'Nottingham Forest': 'Nottingham',
	'West Ham United': 'West Ham',
	'AFC Bournemouth': 'Bournemouth',
	'Olympique Lyon': 'Lyon',
	'Sporting CP': 'Sporting',
	'Paris FC': 'Paris FC'
};

export const namaKlub = (n: string) =>
	NAMA_PENDEK[n] ?? n.replace(/ (FC|CF|AFC|KV|BC)$/, '').replace(/^(FC|SC|SL|AFC|RC) /, '');

const LIMA_BESAR = [
	'Premier League (Inggris)',
	'LaLiga (Spanyol)',
	'Serie A (Italia)',
	'Bundesliga (Jerman)',
	'Ligue 1 (Prancis)'
];

/** "Superliga (Denmark)" menjadi "Denmark". */
export const negara = (liga: string) => liga.slice(liga.lastIndexOf('(') + 1, -1);

/** Lima liga top disebut nama liganya; lainnya negaranya, karena banyak nama liga kembar. */
export const namaLiga = (liga: string) =>
	LIMA_BESAR.includes(liga) ? liga.split(' (')[0] : negara(liga);

export function susun(pohon: Pohon) {
	// Klub dijadikan daun; rincian per posisi tetap tersimpan di data.anak.
	const berjenjang = (d: Pohon) => Boolean(d.anak?.[0]?.anak);
	const akar = d3
		.hierarchy<Pohon>(pohon, (d) => (berjenjang(d) ? d.anak : undefined))
		.sum((d) => (berjenjang(d) ? 0 : d3.sum(d.anak ?? [], (p) => p.nilai ?? 0)))
		.sort((a, b) => (b.value ?? 0) - (a.value ?? 0)) as Simpul;

	akar.eachAfter((n) => {
		const s = n as Simpul;
		s.nilai = s.value ?? 0;
		s.pemain = s.children
			? d3.sum(s.children as Simpul[], (c) => c.pemain)
			: d3.sum(s.data.anak ?? [], (p) => p.pemain ?? 0);
	});

	const simpul = akar.descendants().slice(1) as Simpul[];
	simpul.forEach((s, i) => {
		s.no = i;
		s.konf = s.ancestors().at(-2)!.data.nama as Konfederasi;
	});

	return { akar, simpul, klub: simpul.filter((s) => s.depth === 3) };
}

// Huruf yang tidak terurai oleh NFD, diganti dengan yang ada di keyboard biasa.
const PADANAN: Record<string, string> = { ø: 'o', ł: 'l', ß: 'ss', '’': "'" };

/** Huruf kecil tanpa aksen, untuk membandingkan nama. */
export const polos = (s: string) =>
	s
		.normalize('NFD')
		.replace(/\p{M}/gu, '')
		.toLowerCase()
		.replace(/[øłß’]/g, (h) => PADANAN[h])
		.trim();

/**
 * Klub yang paling cocok dengan ketikan, tanpa memedulikan aksen dan huruf besar.
 * Nama yang sama persis menang atas awalan, awalan atas bagian tengah; lalu yang nilainya tertinggi.
 */
export function cariNama<T>(
	daftar: T[],
	ketikan: string,
	namanya: (k: T) => string[],
	nilai: (k: T) => number
): T | null {
	const q = polos(ketikan);
	if (q.length < 2) return null;
	const aturan = [
		(n: string) => n === q,
		(n: string) => q.length >= 3 && n.startsWith(q),
		(n: string) => q.length >= 4 && n.includes(q)
	];
	for (const cocok of aturan) {
		const hasil = daftar.filter((k) => namanya(k).some((n) => cocok(polos(n))));
		if (hasil.length) return d3.greatest(hasil, nilai)!;
	}
	return null;
}

export const cariKlub = (klub: Simpul[], ketikan: string) =>
	cariNama(
		klub,
		ketikan,
		(k) => [k.data.nama, namaKlub(k.data.nama)],
		(k) => k.nilai
	);
