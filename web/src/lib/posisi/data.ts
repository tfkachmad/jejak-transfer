// Baris heatmap komposisi posisi, beserta judul temuan dan sel yang disorot judul itu.
import * as d3 from 'd3';
import {
	namaKlub,
	namaLiga,
	susun,
	type Konfederasi,
	type Pohon,
	type Simpul
} from '#lib/hierarki/data.ts';

/** Pemain tanpa data posisi (kurang dari 0,1% nilai) sengaja tidak ikut. */
export const POSISI = ['Penjaga gawang', 'Belakang', 'Tengah', 'Depan'] as const;
/** Kepala kolom, urut seperti POSISI. */
export const KEPALA = ['Kiper', 'Belakang', 'Tengah', 'Depan'] as const;
const DEPAN = 3;

export type Tingkat = 'konfederasi' | 'liga' | 'klub';
export type Ukuran = 'nilai' | 'porsi';

export type Baris = {
	kunci: string;
	nama: string;
	konf: Konfederasi;
	/** Keterangan kecil di bawah nama baris. */
	ket: string;
	/** Nilai pasar tiap posisi, urut seperti POSISI. */
	v: number[];
	total: number;
	/** Peringkat tiap posisi di antara semua anggota tingkatnya. */
	peringkat: number[];
	saudi?: boolean;
};

const adalahSaudi = (liga: Simpul) => liga.data.nama.includes('Arab Saudi');

const nilaiPosisi = (klub: Simpul[]) =>
	POSISI.map((p) => d3.sum(klub, (k) => k.data.anak?.find((a) => a.nama === p)?.nilai ?? 0));

function baris(
	kunci: string,
	nama: string,
	konf: Konfederasi,
	klub: Simpul[],
	ket: string = konf
): Baris {
	const v = nilaiPosisi(klub);
	return { kunci, nama, konf, ket, v, total: d3.sum(v), peringkat: [] };
}

/** Mengisi peringkat tiap posisi, lalu mengurutkan menurut nilai total. */
function urutkan(daftar: Baris[]) {
	POSISI.forEach((_, i) => {
		const turun = daftar.map((b) => b.v[i]).sort(d3.descending);
		for (const b of daftar) b.peringkat[i] = turun.indexOf(b.v[i]) + 1;
	});
	return daftar.sort((a, b) => b.total - a.total);
}

export function susunPosisi(pohon: Pohon) {
	const { akar, simpul, klub: simpulKlub } = susun(pohon);
	const daun = (s: Simpul) => s.leaves() as Simpul[];
	const ligaSimpul = simpul.filter((s) => s.depth === 2);

	const liga = urutkan(
		ligaSimpul.map((s) => ({
			...baris(`liga-${s.no}`, namaLiga(s.data.nama), s.konf, daun(s)),
			saudi: adalahSaudi(s)
		}))
	);
	const klub = urutkan(
		simpulKlub.map((s) => baris(`klub-${s.no}`, namaKlub(s.data.nama), s.konf, [s]))
	);

	const asia = ligaSimpul.filter((s) => s.konf === 'Asia');
	const rinci = (kunci: string, nama: string, ket: string, daftar: Simpul[]) =>
		baris(kunci, nama, 'Asia', daftar.flatMap(daun), ket);
	const konfederasi: Baris[] = [
		...simpul
			.filter((s) => s.depth === 1)
			.map((s) => baris(`konf-${s.no}`, s.data.nama, s.konf, daun(s), '')),
		rinci('saudi', 'Arab Saudi', 'bagian Asia', asia.filter(adalahSaudi)),
		rinci(
			'asia-lain',
			'Asia lainnya',
			'tanpa Arab Saudi',
			asia.filter((s) => !adalahSaudi(s))
		)
	];

	const semua = nilaiPosisi(daun(akar));
	const rata = semua.map((v) => v / d3.sum(semua));

	return { konfederasi, liga, klub, rata, simpulKlub };
}

/** Judul temuan, cukup pendek untuk satu baris di layar laptop. */
export const JUDUL: Record<`${Tingkat}-${Ukuran}`, string> = {
	'konfederasi-porsi': 'Asia condong ke pemain depan karena Arab Saudi',
	'konfederasi-nilai': 'Eropa jauh di atas Amerika dan Asia di keempat posisi',
	'liga-porsi': 'Arab Saudi paling condong ke pemain depan',
	'liga-nilai': 'Premier League unggul di keempat posisi',
	'klub-porsi': 'Klub termahal bertumpu pada posisi yang berbeda-beda',
	'klub-nilai': 'Tidak ada klub yang teratas di semua posisi'
};

// Contoh yang disorot pada porsi klub: posisi terbesar masing-masing.
const CONTOH_KLUB = ['Arsenal', 'Real Madrid', 'Liverpool'];

/** Apakah sel ini yang sedang dibicarakan judul. */
export function disorot(b: Baris, i: number, tingkat: Tingkat, ukuran: Ukuran) {
	if (tingkat === 'konfederasi') return ukuran === 'porsi' && i === DEPAN && b.konf === 'Asia';
	if (ukuran === 'nilai') return b.peringkat[i] === 1;
	if (tingkat === 'liga') return !!b.saudi && i === DEPAN;
	return CONTOH_KLUB.includes(b.nama) && b.v[i] === Math.max(...b.v);
}
