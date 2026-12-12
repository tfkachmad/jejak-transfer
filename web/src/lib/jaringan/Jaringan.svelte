<script lang="ts">
	// Node-link transfer antarklub: semua klub, lima liga top, atau tujuh liga.
	import { teksAlt } from '#lib/alt.ts';
	import * as d3 from 'd3';
	import { onMount, tick, untrack } from 'svelte';
	import { ikutiPanel, PORSI_SEMPIT, sempit, sisaLayar, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	import { goto } from '$app/navigation';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { HURUF } from '#lib/warna.ts';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { ikutiLayar } from '#lib/liga/alat.ts';
	import { cacah, deret, uang } from '#lib/format.ts';
	import { cariNama, namaKlub, polos } from '#lib/hierarki/data.ts';
	import {
		BAWAAN,
		ikut,
		judulJaringan,
		klubJembatan,
		komunitasUtama,
		LIGA,
		LUAS,
		MINIMAL_MAKS,
		ringkasBrasil,
		susunHubungan,
		susunKlub,
		type DataJaringan,
		type Hubungan,
		type Klub,
		type Konfederasi,
		type Tampilan,
		type TataLetak,
		type Ukuran,
		type Warna
	} from './data.ts';
	import {
		EMAS,
		LAIN,
		lukis,
		PITA_SALDO,
		RUPA_KOMUNITAS,
		rupaKlub,
		WARNA_BENUA,
		type Kelompok,
		type SimpulBrasil,
		type Titik,
		kotakTerakhir
	} from './gambar.ts';

	let {
		jaringan,
		liga,
		tata,
		penerima
	}: {
		jaringan: DataJaringan;
		liga: { id: string; negara: string; konfederasi: Konfederasi }[];
		tata: TataLetak;
		/** Negara yang menerima uang bersih terbanyak di bab sebelumnya. */
		penerima: string;
	} = $props();

	const klub = untrack(() => susunKlub(jaringan, liga));
	const hubungan = untrack(() => susunHubungan(jaringan));
	// Build gagal bila tata letak tertinggal dari data, agar tidak ada klub yang hilang diam-diam.
	untrack(() => {
		const tampilanAda = Object.keys(LIGA) as Tampilan[];
		if (klub.some((k) => tampilanAda.some((t) => ikut(k.liga, t) && !tata[t][k.id])))
			throw new Error('tata_jaringan.json tertinggal dari jaringan_klub.json: jalankan pnpm run tata');
	});
	const utama = untrack(() => komunitasUtama(klub, jaringan.komunitas));
	const rupaUtama = new Map(utama.map((k, i) => [k.nomor, RUPA_KOMUNITAS[i]]));
	const legendaKomunitas = [
		...utama.map((k, i) => ({ ...RUPA_KOMUNITAS[i], nama: k.nama })),
		{ ...LAIN, nama: 'Komunitas lain' }
	];

	const ANGKA_MINIMAL = Array.from({ length: MINIMAL_MAKS }, (_, n) => n + 1);
	const TAMPILAN: [Tampilan, string][] = [
		['semua', 'Semua 547'],
		['lima', 'Lima liga top'],
		['tujuh', 'Tujuh liga']
	];
	const UKURAN: [Ukuran, string][] = [
		['seragam', 'Seragam'],
		['betweenness', 'Perantara'],
		['pagerank', 'PageRank'],
		['mitra', 'Mitra']
	];
	const WARNA: [Warna, string][] = [
		['seragam', 'Seragam'],
		['benua', 'Benua'],
		['saldo', 'Saldo'],
		['komunitas', 'Komunitas']
	];
	const ARTI: Record<Ukuran, string> = {
		seragam: 'Semua lingkaran sama besar.',
		betweenness:
			'Makin besar, makin sering klub berada di jalur terpendek antara dua klub lain (betweenness).',
		pagerank:
			'Makin besar, makin banyak klub menerima pemain dari klub yang juga banyak menerima (PageRank). Di jaringan transfer ini ukuran tersebut menandai muara pemain, bukan gengsi.',
		mitra: 'Makin besar, makin banyak klub lain yang bertransfer dengannya (degree).'
	};
	// Arti warna lingkaran, untuk teks alternatif.
	const ARTI_WARNA: Record<Warna, string> = {
		seragam: 'Semua lingkaran sewarna.',
		benua: 'Warna menandai benua klub: Eropa hijau, Amerika oranye, Asia ungu.',
		saldo: 'Warna menandai saldo pemain: klub yang lebih banyak merekrut dibedakan dari yang lebih banyak melepas.',
		komunitas: 'Warna menandai komunitas Louvain, kelompok klub yang lebih sering bertransfer satu sama lain.'
	};
	let tampilan = $state<Tampilan>('semua');
	let ukuran = $state<Ukuran>('seragam');
	let warna = $state<Warna>('seragam');
	let minimal = $state(1);
	// Klub yang menjadi pusat gambar bintang (satu klub dan mitranya); null bila bukan langkah itu.
	let ego = $state<number | null>(null);
	let cari = $state('');
	let takAda = $state(false);
	let kotakCari: HTMLInputElement;
	let pilih = $state<number | null>(null);
	let tunjuk = $state<number | null>(null);
	let lebar = $state(0);
	let tempat = $state({ x: 0, y: 0 });

	const fokus = $derived(tunjuk ?? pilih);
	const anggota = $derived(klub.filter((k) => ikut(k.liga, tampilan)));
	// Klub yang bisa dicari: pada tampilan semua dengan ambang 2+, hanya klub yang masih tergambar.
	const dicari = $derived(
		tampilan === 'semua' && minimal >= 2
			? anggota.filter((k) => tata.langganan[minimal]?.pos[k.id])
			: anggota
	);
	const tampak = $derived.by(() => {
		if (ego !== null) return hubungan.filter(([a, b]) => a === ego || b === ego);
		const ada = new Set(anggota.map((k) => k.i));
		return hubungan.filter(([a, b, jumlah]) => ada.has(a) && ada.has(b) && jumlah >= minimal);
	});
	const tetangga = $derived.by(() => {
		const peta = new Map<number, Set<number>>();
		for (const [a, b] of tampak) {
			if (!peta.has(a)) peta.set(a, new Set());
			if (!peta.has(b)) peta.set(b, new Set());
			peta.get(a)!.add(b);
			peta.get(b)!.add(a);
		}
		return peta;
	});
	const judul = $derived(
		judulJaringan({
			tampilan,
			warna,
			minimal,
			anggota,
			tampak: tampak.length,
			semua: hubungan.length,
			pasarUtama: utama[0].nomor,
			ukuran,
			ego: ego === null ? null : klub[ego],
			terpilih: pilih === null ? null : klub[pilih],
			mitraTampak: pilih === null ? 0 : tampak.filter(([a, b]) => a === pilih || b === pilih).length
		})
	);

	// --- Cerita bergulir -------------------------------------------------------
	type Langkah = {
		nama: string;
		isi: string;
		tampilan: Tampilan;
		minimal?: number;
		/** Nama pendek klub di tengah gambar bintang (satu klub dan mitranya). */
		ego?: string;
		/** Nama pendek klub yang disorot. */
		klub?: string;
		/** Anotasi langsung di grafik, per nama pendek klub. */
		catatan?: { klub: string; teks: string[] }[];
		/** Klub selain yang beranotasi diredupkan. */
		redup?: boolean;
	};
	const urutGlobal = untrack(() => [...klub].sort((a, b) => b.betweenness - a.betweenness).map((k) => k.i));
	// Peringkat di antara semua klub, untuk kartu klub: lebih mudah dibaca daripada angka desimal.
	// Klub dengan nilai sama mendapat peringkat sama (1 ditambah banyak klub yang nilainya lebih besar).
	const peringkat = (u: 'betweenness' | 'pagerank') =>
		untrack(() => {
			const nilai = klub.map((k) => k[u]).sort((a, b) => b - a);
			const pertama = new Map<number, number>();
			nilai.forEach((v, n) => pertama.has(v) || pertama.set(v, n + 1));
			return new Map(klub.map((k) => [k.i, pertama.get(k[u])!]));
		});
	const ke = { betweenness: peringkat('betweenness'), pagerank: peringkat('pagerank') };
	const perantaraLima = untrack(() =>
		klub
			.filter((k) => ikut(k.liga, 'lima'))
			.sort((a, b) => b.betweenness - a.betweenness)
			.slice(0, 2)
			.map((k, n) => ({
				klub: k.pendek,
				teks: [
					k.pendek,
					n === 0 ? 'perantara terbesar di lima liga top,' : 'perantara kedua di lima liga top,',
					`urutan ke-${urutGlobal.indexOf(k.i) + 1} dari ${klub.length} klub`
				]
			}))
	);
	// Untuk teks langkah Lens: dari berapa liga mitranya, dan urutan skuadnya di liganya sendiri.
	const lens = untrack(() => {
		const i = klub.findIndex((k) => k.pendek === 'Lens');
		if (i < 0) return null;
		const k = klub[i];
		const liga = new Set<string>();
		for (const [a, b] of hubungan) if (a === i || b === i) liga.add(klub[a === i ? b : a].liga);
		const urutSkuad = klub.filter((m) => m.liga === k.liga && m.nilai > k.nilai).length + 1;
		return { mitra: k.mitra, liga: liga.size, urutSkuad, negara: k.negara };
	});
	const perantaraSatuNegara = untrack(() => {
		const dua = klub.filter((k) => ikut(k.liga, 'lima')).sort((a, b) => b.betweenness - a.betweenness).slice(0, 2);
		return dua[0].liga === dua[1].liga ? dua[0].negara : null;
	});
	const negaraPenerima = untrack(() => penerima);
	const namaPerantara = perantaraLima.map((c) => c.klub).join(' dan ');

	// Ringkasan pasangan klub dengan paling sedikit m transfer (m = 1 sampai MINIMAL_MAKS): bahan teks
	// langkah, keterangan di bawah tombol, dan aturan nama (klub dengan pasangan terbanyak).
	function hitungRingkasan(m: number) {
		const pas = hubungan.filter(([, , n]) => n >= m);
		const derajat = new Map<number, number>();
		for (const [a, b] of pas) {
			derajat.set(a, (derajat.get(a) ?? 0) + 1);
			derajat.set(b, (derajat.get(b) ?? 0) + 1);
		}
		const induk = new Map<number, number>([...derajat.keys()].map((i) => [i, i]));
		const akar = (x: number): number => (induk.get(x) === x ? x : (induk.set(x, akar(induk.get(x)!)), induk.get(x)!));
		for (const [a, b] of pas) induk.set(akar(a), akar(b));
		const kelompok = d3.group([...derajat.keys()], akar);
		const terbesar = d3.greatest(kelompok.values(), (v) => v.length) ?? [];
		const maks = d3.max(derajat.values()) ?? 0;
		const unggul = [...derajat]
			.filter(([, n]) => n >= maks - 2)
			.sort((x, y) => y[1] - x[1] || klub[x[0]].nama.localeCompare(klub[y[0]].nama))
			.slice(0, 8);
		const persen = (f: (a: Klub, b: Klub) => boolean) =>
			Math.round((pas.filter(([a, b]) => f(klub[a], klub[b])).length / Math.max(1, pas.length)) * 100);
		return {
			pasangan: pas.length,
			banyakKlub: derajat.size,
			kelompok: kelompok.size,
			terbesar: terbesar.length,
			negaraTerbesar: new Set(terbesar.map((i) => klub[i].negara)).size,
			persenNegara: persen((a, b) => a.negara === b.negara),
			persenBenua: persen((a, b) => a.konf === b.konf),
			derajat,
			unggul,
			/** Pasangan dengan transfer terbanyak, untuk disebut di teks. */
			terkuat: [...pas].sort((x, y) => y[2] - x[2]).slice(0, 3)
		};
	}
	const ringkasan = untrack(() => Array.from({ length: MINIMAL_MAKS }, (_, n) => hitungRingkasan(n + 1)));
	const sebutUnggul = (m: number) =>
		deret(ringkasan[m - 1].unggul.map(([i, n]) => `${klub[i].pendek} (${n})`));

	// Klub di tengah gambar bintang, dan mitranya: dikelompokkan menurut negara supaya warnanya berdekatan.
	const arsenal = untrack(() => klub.findIndex((k) => k.pendek === 'Arsenal'));
	const mitraArsenal = untrack(() =>
		arsenal < 0
			? []
			: hubungan
					.filter(([a, b]) => a === arsenal || b === arsenal)
					.map(([a, b]) => (a === arsenal ? b : a))
					.sort(
						(x, y) =>
							klub[x].konf.localeCompare(klub[y].konf) ||
							klub[x].negara.localeCompare(klub[y].negara) ||
							klub[y].nilai - klub[x].nilai
					)
	);

	// Tujuh liga: klub jembatan, kelompok pasar, dan simpul Brasil.
	const jembatan = untrack(() => klubJembatan(klub, utama[0].nomor).map((id) => klub.findIndex((k) => k.id === id)));
	const jembatanAda = new Set(jembatan);
	// Kelompok tiap klub di tujuh liga: tiga komunitas utama menurut urutan, sisanya 3.
	const kunciKelompok = untrack(
		() =>
			new Map(
				klub.map((k) => {
					const g = utama.findIndex((u) => u.nomor === k.komunitas);
					return [k.i, g < 0 ? 3 : g];
				})
			)
	);

	const kelompokTujuh: Kelompok[] = untrack(() => {
		const isi = klub.filter((k) => ikut(k.liga, 'tujuh') && !jembatanAda.has(k.i));
		return [0, 1, 2, 3].map((g) => {
			const anggota = isi.filter((k) => kunciKelompok.get(k.i) === g);
			const dominan = d3.greatest(d3.rollup(anggota, (v) => v.length, (k) => k.negara), ([, n]) => n)?.[0] ?? '';
			const nama =
				g === 0
					? `Pasar lima liga top · ${anggota.length} klub`
					: g === 3
						? `Lainnya · ${anggota.length} klub`
						: `Pasar ${dominan} · ${anggota.length} klub`;
			return { warna: (RUPA_KOMUNITAS[g] ?? LAIN).warna, anggota: anggota.map((k) => k.i), nama, bawah: g === 3, bawahKecil: g === 2 };
		});
	});
	const brasil = untrack(() => ringkasBrasil(klub, jaringan.edge));
	// Legenda tujuh liga memakai nama kelompok yang tertulis di gambar.
	const legendaTujuh = kelompokTujuh.map((g, n) => ({
		...(RUPA_KOMUNITAS[n] ?? LAIN),
		warna: g.warna,
		nama: g.nama.replace(/ · .*$/, '')
	}));
	const bukanLima = untrack(() => klub.filter((k) => ikut(k.liga, 'tujuh') && !ikut(k.liga, 'lima')).length);

	const r1 = ringkasan[0];
	const r2 = ringkasan[1];
	const r4 = ringkasan[3];
	const LANGKAH: Langkah[] = [
		{
			tampilan: 'semua',
			nama: `${untrack(() => cacah(klub.length))} klub sekaligus menjadi gumpalan`,
			isi: `Satu lingkaran adalah satu klub, dan satu garis berarti dua klub bertukar pemain pada musim 2025/26. Warnanya menunjukkan benua klub itu. Seluruh klub dan ${untrack(() => cacah(r1.pasangan))} garisnya digambar sekaligus. Mitra sebuah klub adalah klub lain yang bertukar pemain dengannya. Hanya klub dengan mitra terbanyak yang diberi nama: ${untrack(() => sebutUnggul(1))}. Sisanya tidak bisa dikenali.`
		},
		{
			tampilan: 'semua',
			minimal: 2,
			nama: `Dua transfer atau lebih memecah gumpalan menjadi ${untrack(() => r2.kelompok)} kelompok`,
			isi: `Satu transfer antara dua klub bisa kebetulan. Hanya ${untrack(() => cacah(r2.pasangan))} pasangan yang bertukar pemain dua kali atau lebih, dan ${untrack(() => klub.length - r2.banyakKlub)} klub tidak punya pasangan seperti itu. Kelompok terbesar masih ${untrack(() => r2.terbesar)} klub dari ${untrack(() => r2.negaraTerbesar)} negara. ${untrack(() => r2.persenBenua)}% pasangannya sebenua dan ${untrack(() => r2.persenNegara)}% senegara. Klub dengan pasangan terbanyak (bernama): ${untrack(() => sebutUnggul(2))}.`
		},
		{
			tampilan: 'semua',
			minimal: 4,
			nama: `Empat transfer atau lebih menyisakan ${untrack(() => r4.pasangan)} pasangan, kebanyakan hanya dua klub`,
			isi: `Klubnya sudah sedikit, jadi semuanya diberi nama, dan angka di garis adalah jumlah transfer. Pasangan terkuat: ${untrack(() => deret(r4.terkuat.map(([a, b, n]) => `${klub[a].pendek} dan ${klub[b].pendek} (${n})`)))}. ${untrack(() => r4.persenNegara)}% pasangan ini senegara.`
		},
		{
			tampilan: 'semua',
			ego: 'Arsenal',
			nama: `Arsenal bertransfer dengan ${untrack(() => mitraArsenal.length)} klub dari ${untrack(() => new Set(mitraArsenal.map((i) => klub[i].negara)).size)} negara`,
			isi: `Dari gumpalan tadi, ambil satu klub dengan semua transfernya. Mitra Arsenal adalah ${untrack(() => mitraArsenal.length)} klub yang bertukar pemain dengannya musim ini. Garis yang lebih tebal berarti lebih banyak pemain yang berpindah.`
		},
		{
			tampilan: 'lima',
			catatan: perantaraLima,
			redup: true,
			nama: perantaraSatuNegara
				? `Di lima liga top, dua perantara terbesar sama-sama dari ${perantaraSatuNegara}: ${namaPerantara}`
				: `Di lima liga top, perantara terbesar ${namaPerantara}`,
			isi: `Besar lingkaran kini menunjukkan peran perantara: seberapa sering klub berada di jalur antara dua klub lain. Warnanya saldo pemain: ungu lebih banyak melepas, hijau lebih banyak merekrut. ${namaPerantara} bukan klub terkaya.${perantaraSatuNegara === negaraPenerima ? ` ${negaraPenerima} juga negara yang menerima uang bersih terbanyak.` : ''}`
		},
		{
			tampilan: 'lima',
			klub: 'Lens',
			nama: lens ? `Lens bertransfer dengan ${lens.mitra} klub dari ${lens.liga} liga` : 'Lens dan mitranya',
			isi: `Hanya Lens dan mitranya di lima liga top yang tetap terang.${lens ? ` Seluruhnya ${lens.mitra} klub dari ${lens.liga} liga, padahal skuad Lens hanya urutan ke-${lens.urutSkuad} di ${lens.negara}.` : ''}`
		},
		{
			tampilan: 'tujuh',
			nama: `Hanya ${untrack(() => jembatan.length)} dari ${untrack(() => bukanLima)} klub Portugal dan Belanda yang satu kelompok dengan klub lima liga top`,
			isi: `Portugal dan Belanda ditambahkan. ${untrack(() => deret(jembatan.map((i) => klub[i].pendek)))} (emas) berbelanja di pasar yang sama dengan lima liga top, sehingga menjadi jembatan; klub Belanda lain dan klub Portugal lain membentuk pasar sendiri. ${untrack(() => `${brasil.pemain} pemain Brasil pindah ke klub Portugal, tetapi hanya ${brasil.keTiga} ke ${deret(brasil.tiga)}`)}. Sekarang giliran Anda: ganti ukuran atau warna, cari klub lain, atau pilih satu lingkaran.`
		}
	];

	function terapkan(i: number) {
		const l = LANGKAH[i];
		const [u, w] = BAWAAN[l.tampilan];
		const egoBaru = l.ego ? klub.findIndex((k) => k.pendek === l.ego) : -1;
		const gerak =
			l.tampilan !== tampilan ||
			u !== ukuran ||
			(egoBaru < 0 ? null : egoBaru) !== ego ||
			(l.minimal ?? 1) !== minimal;
		ego = egoBaru < 0 ? null : egoBaru;
		tampilan = l.tampilan;
		ukuran = u;
		warna = w;
		minimal = l.minimal ?? 1;
		catat = i;
		tunjuk = null;
		cari = '';
		takAda = false;
		const nomor = klub.findIndex((k) => k.pendek === l.klub);
		pilih = nomor < 0 ? null : nomor;
		if (gerak) susunUlang(true);
		else gambar();
		tempatkanKartu();
	}

	// --- Kanvas ---------------------------------------------------------------
	let bagian: HTMLElement;
	let bidang: HTMLDivElement;
	let kanvas: HTMLCanvasElement;
	let kartu = $state<HTMLDivElement>();
	let ctx: CanvasRenderingContext2D | null = null;
	let tinggi = 0;
	// Tinggi judul, tombol, legenda, dan sumber di panel menempel; null sampai diukur.
	let lain: number | null = null;
	let posisi: (Titik | null)[] = [];
	let jari: number[] = [];
	let hadir: number[] = [];
	let jam: d3.Timer | null = null;

/** Koordinat layar dari koordinat bidang rancangan (0..1). Di layar tegak, susunan diputar. */
	function petak(a: number, b: number): Titik {
		const [p, q] = tinggi > lebar ? [b, a] : [a, b];
		const tepi = lebar < 600 ? 14 : 28;
		return [tepi + p * (lebar - 2 * tepi), tepi + q * (tinggi - 2 * tepi)];
	}

	/** Pengali ukuran lingkaran agar tata letak tujuh liga dan langganan, yang dirancang di bidang LUAS, tidak bertabrakan. */
	function skalaBidang() {
		const s = tinggi > lebar ? Math.min(lebar / LUAS.tinggi, tinggi / LUAS.lebar) : Math.min(lebar / LUAS.lebar, tinggi / LUAS.tinggi);
		return Math.max(0.6, Math.min(1.5, s));
	}

	/** Gambar bintang: klub di tengah, mitranya melingkar menurut benua dan negara. */
	const mitraEgo = $derived(
		ego === null
			? []
			: hubungan
					.filter(([a, b]) => a === ego || b === ego)
					.map(([a, b]) => (a === ego ? b : a))
					.sort(
						(x, y) =>
							klub[x].konf.localeCompare(klub[y].konf) ||
							klub[x].negara.localeCompare(klub[y].negara) ||
							klub[y].nilai - klub[x].nilai
					)
	);

	function tujuan(k: Klub): Titik | null {
		if (ego !== null) {
			if (k.i === ego) return [lebar / 2, tinggi / 2];
			const n = mitraEgo.indexOf(k.i);
			if (n < 0) return null;
			const sudut = -Math.PI / 2 + (2 * Math.PI * n) / mitraEgo.length;
			const rx = Math.max(80, lebar / 2 - (lebar < 600 ? 56 : 90));
			const ry = Math.max(60, tinggi / 2 - 34);
			return [lebar / 2 + rx * Math.cos(sudut), tinggi / 2 + ry * Math.sin(sudut)];
		}
		const p = tampilan === 'semua' && minimal >= 2 ? tata.langganan[minimal]?.pos[k.id] : tata[tampilan][k.id];
		if (!p) return null;
		if (tampilan === 'semua' && minimal < 2) {
			const [a, b] = tinggi > lebar ? [p[1], p[0]] : p;
			const tepi = lebar < 600 ? 14 : 28;
			return [tepi + a * (lebar - 2 * tepi), tepi + b * (tinggi - 2 * tepi)];
		}
		return petak(p[0], p[1]);
	}

	function hitungJari() {
		const kecil = lebar < 600 ? 0.65 : 1;
		const penuh = tampilan === 'semua';
		if (ego !== null) {
			jari = klub.map((k) => (k.i === ego ? 13 : 8) * kecil);
			return;
		}
		if (ukuran === 'seragam') {
			if (tampilan === 'tujuh') {
				jari = klub.map((k) => (jembatanAda.has(k.i) ? 10 : [3.8, 6, 6, 4.6][kunciKelompok.get(k.i) ?? 3]) * skalaBidang());
				return;
			}
			if (penuh && minimal >= 2) {
				const r = Math.max(2.6, Math.min(9, 5.2 * (tata.langganan[minimal]?.skala ?? 1))) * skalaBidang();
				jari = klub.map(() => r);
				return;
			}
			jari = klub.map(() => (penuh ? 3 : 5.5) * kecil);
			return;
		}
		const u = ukuran;
		const r = d3.scaleSqrt([0, d3.max(anggota, (k) => k[u])!], [2, penuh ? 14 : 22]);
		jari = klub.map((k) => r(k[u]) * kecil);
	}

	// Anotasi langkah yang sedang diceritakan; hanya tampil selama grafik masih seperti langkah itu.
	let catat = $state(-1);
	function catatanKini() {
		const l = catat >= 0 ? LANGKAH[catat] : null;
		if (!l?.catatan || fokus !== null || cari) return [];
		const [u, w] = BAWAAN[l.tampilan];
		if (tampilan !== l.tampilan || ukuran !== u || warna !== w || minimal !== (l.minimal ?? 1)) return [];
		return l.catatan
			.map((c) => ({ i: klub.findIndex((k) => k.pendek === c.klub), teks: c.teks }))
			.filter((c) => c.i >= 0);
	}

	/**
	 * Klub yang diberi nama. Aturannya satu: yang dinamai adalah klub yang dibicarakan teks langkah.
	 * Bila klub terlalu banyak untuk dinamai semua (lebih dari 60), hanya klub dengan pasangan terbanyak.
	 */
	function labelKini(): { label: number[]; wajib: boolean } {
		if (ego !== null) return { label: [ego, ...mitraEgo], wajib: true };
		if (ukuran === 'seragam') {
			if (tampilan === 'semua') {
				const r = ringkasan[Math.min(minimal, MINIMAL_MAKS) - 1];
				if (r.banyakKlub > 60) return { label: r.unggul.map(([i]) => i), wajib: true };
				// Di layar sempit lima puluhan nama tidak muat; yang dinamai pasangan dengan lima transfer atau lebih.
				if (lebar < 600 && r.banyakKlub > 24)
					return { label: [...new Set(hubungan.filter(([, , n]) => n >= 5).flatMap(([x, y]) => [x, y]))].filter((i) => r.derajat.has(i)), wajib: true };
				return { label: [...r.derajat.keys()], wajib: true };
			}
			if (tampilan === 'tujuh') return { label: jembatan, wajib: true };
		}
		// Selain itu: klub teratas menurut ukuran yang sedang dipakai.
		const urut = ukuran === 'seragam' ? 'mitra' : ukuran;
		return {
			label: [...anggota]
				.sort((a, b) => b[urut] - a[urut])
				.slice(0, lebar < 600 ? 8 : 18)
				.map((k) => k.i),
			wajib: false
		};
	}

	// Hubungan yang terakhir digambar penuh, supaya gerak bertahap tahu garis mana yang akan hilang.
	let hubunganTerakhir: Hubungan[] = [];

	function gambar(ekstra: { hubungan?: Hubungan[]; alphaGaris?: (i: number, j: number) => number; bergerak?: boolean } = {}) {
		if (!ctx) return;
		const hub = ekstra.hubungan ?? tampak;
		if (!ekstra.hubungan) hubunganTerakhir = hub;
		const { label, wajib } = labelKini();
		const tujuh = tampilan === 'tujuh';
		const posBrasil = tata.tujuh.brasil;
		const simpul: SimpulBrasil | undefined =
			tujuh && posBrasil && ego === null
				? {
						posisi: petak(posBrasil[0], posBrasil[1]),
						ke: brasil.ke,
						catatan: [`${brasil.pemain} pemain Brasil ke klub Portugal`, `hanya ${brasil.keTiga} ke ${deret(brasil.tiga)}`],
						nama: ['Klub Brasil', `(${brasil.klub} klub digabung)`]
					}
				: undefined;
		lukis(ctx, {
			lebar,
			tinggi,
			klub,
			hubungan: hub,
			alphaGaris: ekstra.alphaGaris,
			posisi,
			jari,
			hadir,
			rupa: (k) => rupaKlub(k, warna, rupaUtama),
			fokus,
			tetangga,
			label,
			wajib,
			tanpaNama: ekstra.bergerak && wajib,
			padat: tampilan === 'semua' && minimal === 1,
			catatan: catatanKini(),
			redup: catat >= 0 && LANGKAH[catat].redup === true && catatanKini().length > 0,
			sorot: tujuh && warna === 'komunitas' && ukuran === 'seragam' ? jembatanAda : undefined,
			kelompok: tujuh && warna === 'komunitas' && ukuran === 'seragam' ? kelompokTujuh : undefined,
			brasil: simpul,
			tegas: ego !== null,
			angka: tampilan === 'semua' && ego === null && minimal >= 2 && tampak.length <= 40
		});
	}

	type Kotak4 = [number, number, number, number];

	/** Kartu rincian di samping klub; di layar sempit menempel di sisi yang berseberangan. */
	async function tempatkanKartu() {
		await tick();
		const i = fokus;
		if (!ctx || !kartu || i === null || !posisi[i]) return;
		const [x, y] = posisi[i];
		const w = kartu.offsetWidth;
		const h = kartu.offsetHeight;
		if (lebar < 600) {
			tempat = { x: 0, y: y > tinggi / 2 ? 0 : tinggi - h };
			return;
		}
		ctx.font = `800 13px ${HURUF}`;
		const jarak = Math.max(jari[i], ctx.measureText(klub[i].pendek).width / 2) + 10;
		// Calon letak: kanan, kiri, atas, bawah, dan kanan atau kiri yang rata atas atau bawah. Dipilih yang
		// paling sedikit menutupi nama klub, catatan, dan lingkaran lain.
		const jepit = (p: number, panjang: number, batas: number) => Math.max(4, Math.min(batas - panjang - 4, p));
		const kanan = x + jarak;
		const kiri = x - jarak - w;
		const tengahY = y - h / 2;
		const calon: [number, number][] = [
			[kanan, tengahY],
			[kiri, tengahY],
			[x - w / 2, y - jarak - h],
			[x - w / 2, y + jarak],
			[kanan, y - h - 4],
			[kanan, y + 4],
			[kiri, y - h - 4],
			[kiri, y + 4]
		].map(([cx, cy]) => [jepit(cx, w, lebar), jepit(cy, h, tinggi)]);
		// Letak lain di sekitar klub, dengan penalti jarak supaya kartu tetap terasa milik klubnya.
		const pokok = calon.length;
		for (let cx = 4; cx <= lebar - w - 4; cx += 36)
			for (let cy = 4; cy <= tinggi - h - 4; cy += 36) calon.push([cx, cy]);
		const irisan = (p: Kotak4, q: Kotak4) =>
			Math.max(0, Math.min(p[2], q[2]) - Math.max(p[0], q[0])) * Math.max(0, Math.min(p[3], q[3]) - Math.max(p[1], q[1]));
		const teks = kotakTerakhir();
		let terbaik = calon[0];
		let skorTerbaik = Infinity;
		calon.forEach(([cx, cy], n) => {
			const kotak: Kotak4 = [cx, cy, cx + w, cy + h];
			const jauh = Math.hypot(cx + w / 2 - x, cy + h / 2 - y);
			let skor = n < pokok ? n * 30 : 80 + jauh * 0.9;
			for (const t of teks) skor += 4 * irisan(kotak, t);
			posisi.forEach((q, j) => {
				if (!q || j === i) return;
				skor += irisan(kotak, [q[0] - jari[j], q[1] - jari[j], q[0] + jari[j], q[1] + jari[j]]);
			});
			// Kartu yang menutup klub yang ditunjuk tidak boleh dipilih.
			if (irisan(kotak, [x - jari[i], y - jari[i], x + jari[i], y + jari[i]]) > 0) skor += 1e6;
			if (skor < skorTerbaik) {
				skorTerbaik = skor;
				terbaik = [cx, cy];
			}
		});
		tempat = { x: terbaik[0], y: terbaik[1] };
	}

	const TAHAP_KELUAR = 450;
	const TAHAP_GERAK = 800;

	/**
	 * Menggambar ulang. Dengan gerak, klub yang bertahan pindah ke tempat barunya dan lingkarannya
	 * berubah ukuran. Bila klubnya hanya berkurang (misalnya transfer minimal dinaikkan), geraknya dua
	 * tahap: klub dan garis yang gugur memudar dulu, baru yang tersisa menyusun ulang dan membesar.
	 */
	function susunUlang(gerak = false) {
		if (!ctx) return;
		const jariAsal = jari;
		const hubunganAsal = hubunganTerakhir;
		hitungJari();
		const jariAkhir = jari;
		const asal = posisi;
		const akhir = klub.map(tujuan);
		jam?.stop();
		if (!gerak || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			posisi = akhir;
			hadir = [];
			gambar();
			tempatkanKartu();
			return;
		}
		const ruas = akhir.map((p, i) => p && d3.interpolateArray(asal[i] ?? p, p));
		const baru = akhir.map((p, i) => !!p && !asal[i]);
		const pergi = asal.map((p, i) => !!p && !akhir[i]);
		const bertahap = pergi.some(Boolean) && !baru.some(Boolean);
		const tahap1 = bertahap ? TAHAP_KELUAR : 0;
		const tetap = new Set(tampak.map(([a, b]) => `${a},${b}`));
		jam = d3.timer((lewat) => {
			if (lewat < tahap1) {
				const t = d3.easeCubicInOut(lewat / tahap1);
				posisi = asal;
				jari = jariAsal;
				hadir = pergi.map((p) => (p ? 1 - t : 1));
				gambar({ hubungan: hubunganAsal, alphaGaris: (i, j) => (tetap.has(`${i},${j}`) ? 1 : 1 - t) });
				return;
			}
			const t = d3.easeCubicInOut(Math.min(1, (lewat - tahap1) / TAHAP_GERAK));
			posisi = ruas.map((f) => (f ? ([...f(t)] as Titik) : null));
			jari = jariAkhir.map((r, i) => (jariAsal[i] ?? r) + (r - (jariAsal[i] ?? r)) * t);
			hadir = baru.map((b) => (b ? t : 1));
			gambar({ bergerak: lewat < tahap1 + TAHAP_GERAK });
			if (lewat >= tahap1 + TAHAP_GERAK) {
				jam?.stop();
				jari = jariAkhir;
				hadir = [];
				gambar();
				tempatkanKartu();
			}
		});
	}

	function sorot(i: number | null) {
		pilih = i;
		gambar();
		tempatkanKartu();
	}

	// --- Kontrol --------------------------------------------------------------
	// Alamat ikut berubah agar tautan dan muat ulang membuka tampilan yang sedang dilihat.
	function tulisAlamat() {
		goto(`#jaringan-${tampilan}-${ukuran}-${warna}${tampilan === 'semua' && minimal > 1 ? `-m${minimal}` : ''}`, { shallow: true, replace: true, state: {} });
	}

	function pilihTampilan(t: Tampilan) {
		if (t === tampilan) return;
		tampilan = t;
		[ukuran, warna] = BAWAAN[t];
		minimal = 1;
		ego = null;
		tunjuk = null;
		if (takAda || (pilih !== null && !ikut(klub[pilih].liga, t))) {
			pilih = null;
			cari = '';
			takAda = false;
		}
		susunUlang(true);
		tulisAlamat();
	}

	function pilihUkuran(u: Ukuran) {
		ukuran = u;
		ego = null;
		susunUlang(true);
		tulisAlamat();
	}

	/** Menaikkan atau menurunkan transfer minimal: klub yang gugur hilang, sisanya menyusun ulang. */
	function pilihMinimal(n: number) {
		if (n === minimal && ego === null) return;
		minimal = n;
		ego = null;
		tunjuk = null;
		// Klub terpilih yang tidak punya pasangan sekuat itu ikut hilang dari gambar.
		if (pilih !== null && n >= 2 && !tata.langganan[n]?.pos[klub[pilih].id]) pilih = null;
		susunUlang(true);
		tulisAlamat();
	}

	function pilihWarna(w: Warna) {
		warna = w;
		gambar();
		tulisAlamat();
	}

	function ketik() {
		if (ego !== null) {
			ego = null;
			susunUlang(true);
		}
		const hasil = cariNama(
			dicari,
			cari,
			(k) => [k.nama, namaKlub(k.nama), k.pendek],
			(k) => k.nilai
		);
		takAda = polos(cari).length >= 3 && !hasil;
		sorot(hasil?.i ?? null);
	}

	// Klub yang dicari tetapi tidak ada di tampilan ini, bila ada di antara semua klub.
	const diLuar = $derived(
		takAda && tampilan !== 'semua'
			? cariNama(klub, cari, (k) => [k.nama, namaKlub(k.nama), k.pendek], (k) => k.nilai)
			: undefined
	);

	// Klub yang dicari ada di tampilan semua, tetapi gugur oleh ambang transfer.
	const tersaring = $derived(
		takAda && tampilan === 'semua' && minimal >= 2
			? cariNama(anggota, cari, (k) => [k.nama, namaKlub(k.nama), k.pendek], (k) => k.nilai)
			: undefined
	);

	async function tampilkanSemua() {
		const i = diLuar?.i;
		if (i === undefined) return;
		pilihTampilan('semua');
		// Judul di atas grafik ikut berubah tinggi, jadi gulir setelah DOM selesai diperbarui.
		await tick();
		// Klub dipilih lalu grafiknya digulir ke layar (di ponsel grafik di atas kotak cari).
		pilihDanGulir(i);
		// Tombol ini hilang setelah ditekan, jadi fokus keyboard dipindah ke kotak cari.
		kotakCari.focus({ preventScroll: true });
	}

	/** Memilih tanpa lewat pencarian, jadi isi kotak cari tidak berlaku lagi. */
	function pilihKlub(i: number | null) {
		cari = '';
		takAda = false;
		sorot(i);
	}

	function tutup() {
		tunjuk = null;
		pilihKlub(null);
	}

	function terdekat(e: MouseEvent) {
		const kotak = kanvas.getBoundingClientRect();
		const x = e.clientX - kotak.left;
		const y = e.clientY - kotak.top;
		const longgar = (e as PointerEvent).pointerType === 'touch' ? 14 : 5;
		let hasil: number | null = null;
		let jarak = Infinity;
		posisi.forEach((p, i) => {
			if (!p) return;
			const d = Math.hypot(p[0] - x, p[1] - y);
			if (d < jarak && d <= jari[i] + longgar) [hasil, jarak] = [i, d];
		});
		return hasil as number | null;
	}

	function gerakKursor(e: PointerEvent) {
		if (e.pointerType === 'touch') return;
		const i = terdekat(e);
		kanvas.style.cursor = i === null ? 'default' : 'pointer';
		if (i === tunjuk) return;
		tunjuk = i;
		gambar();
		tempatkanKartu();
	}

	function keluarKursor() {
		if (tunjuk === null) return;
		tunjuk = null;
		gambar();
		tempatkanKartu();
	}

	function pilihDanGulir(i: number) {
		pilihKlub(i);
		gulirTanpaCerita(bidang, {
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'nearest'
		});
	}

	// Alamat seperti #jaringan-lima-pagerank-saldo membuka keadaan itu (dipakai untuk mengambil gambar).
	async function bacaAlamat() {
		const cocok = location.hash.match(
			/^#jaringan-(semua|lima|tujuh)(?:-(seragam|betweenness|pagerank|mitra))?(?:-(seragam|benua|saldo|komunitas))?(?:-m([1-9]))?$/
		);
		if (!cocok) return;
		tampilan = cocok[1] as Tampilan;
		ukuran = (cocok[2] as Ukuran) ?? BAWAAN[tampilan][0];
		warna = (cocok[3] as Warna) ?? BAWAAN[tampilan][1];
		minimal = tampilan === 'semua' ? Number(cocok[4] ?? 1) : 1;
		ego = null;
		tutup();
		susunUlang();
		// Tunggu grafik di atasnya selesai mengatur tinggi, baru menggulir.
		await tick();
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(bagian)));
	}

	function ukurBidang() {
		lebar = bidang.clientWidth;
		// Judul, tombol, dan keterangan ikut menempel, jadi bidang mengisi sisa tinggi layar.
		tinggi =
			sempit()
				? Math.max(TINGGI_MIN_SEMPIT, Math.min(500, innerHeight * PORSI_SEMPIT))
				: // Sebelum diukur: di bawah 1100 piksel tombolnya melipat menjadi lebih banyak baris.
					Math.max(280, Math.min(660, lain === null ? innerHeight - (innerWidth < 1100 ? 420 : 365) : sisaLayar(lain)));
		const rasio = devicePixelRatio || 1;
		kanvas.width = lebar * rasio;
		kanvas.height = tinggi * rasio;
		kanvas.style.height = `${tinggi}px`;
		ctx?.setTransform(rasio, 0, 0, rasio, 0, 0);
	}

	onMount(() => {
		ctx = kanvas.getContext('2d');
		ukurBidang();
		bacaAlamat();
		// Semua nama diikutkan agar bagian huruf untuk ş, ğ, atau ł ikut dimuat.
		document.fonts
			.load(`700 13px ${HURUF}`, klub.map((k) => k.pendek).join(''))
			.finally(() => susunUlang());
		const pengamat = new ResizeObserver(() => {
			if (bidang.clientWidth === lebar) return;
			ukurBidang();
			susunUlang();
		});
		pengamat.observe(bidang);
		// Ukuran pertama hanya mengatur tinggi; gambar pertama menunggu huruf dimuat.
		const lepasPanel = ikutiPanel(bidang, (l) => {
			const awal = lain === null;
			lain = l;
			// Di mode tombol tinggi grafik tidak bergantung pada panel; teks langkah yang berganti
			// tidak perlu menggambar ulang.
			if (sempit()) return;
			ukurBidang();
			if (!awal) susunUlang();
		});
		const lepas = ikutiLayar(() => {
			ukurBidang();
			susunUlang();
		});
		return () => {
			lepas();
			lepasPanel();
			pengamat.disconnect();
			jam?.stop();
		};
	});
</script>

<svelte:window
	onhashchange={bacaAlamat}
	onkeydown={(e) => {
		// Setelah mengklik kanvas, fokus ada di body.
		const dari = e.target as Node;
		if (e.key === 'Escape' && (dari === document.body || bagian.contains(dari))) tutup();
	}}
/>

<section bind:this={bagian} aria-labelledby="judul-jaringan">
	<Cerita kunci="jaringan" langkah={LANGKAH} onganti={terapkan}>
		<h2 id="judul-jaringan">{judul}</h2>

		<div class="alat">
			<div class="grup">
				<span>Klub yang digambar</span>
				<div class="pil" role="group" aria-label="Klub yang digambar">
					{#each TAMPILAN as [kunci, nama] (kunci)}
						<button type="button" aria-pressed={tampilan === kunci} onclick={() => pilihTampilan(kunci)}>
							{nama}
						</button>
					{/each}
				</div>
			</div>
			<div class="grup">
				<span>Besar lingkaran</span>
				<div class="pil" role="group" aria-label="Besar lingkaran">
					{#each UKURAN as [kunci, nama] (kunci)}
						<button type="button" aria-pressed={ukuran === kunci} onclick={() => pilihUkuran(kunci)}>
							{nama}
						</button>
					{/each}
				</div>
			</div>
			<div class="grup">
				<span>Warna</span>
				<div class="pil" role="group" aria-label="Warna">
					{#each WARNA as [kunci, nama] (kunci)}
						<button type="button" aria-pressed={warna === kunci} onclick={() => pilihWarna(kunci)}>
							{nama}
						</button>
					{/each}
				</div>
			</div>
		</div>

		<div class="alat">
			<input
				class="kotak-cari"
				type="search"
				list="daftar-jaringan"
				placeholder="Cari klub, misalnya Atlético"
				aria-label="Cari klub di jaringan"
				aria-describedby="hasil-jaringan"
				bind:this={kotakCari}
				bind:value={cari}
				oninput={ketik}
			/>
			<datalist id="daftar-jaringan">
				{#each dicari as k (k.id)}<option value={k.nama}></option>{/each}
			</datalist>
			{#if tampilan === 'semua'}
				<div class="grup">
					<span>Transfer minimal per pasangan</span>
					<div class="pil minimal" role="group" aria-label="Transfer minimal per pasangan">
						{#each ANGKA_MINIMAL as n (n)}
							<button type="button" aria-pressed={minimal === n && ego === null} onclick={() => pilihMinimal(n)}>
								{n}+
							</button>
						{/each}
					</div>
				</div>
			{/if}
			<span id="hasil-jaringan" class="pesan" aria-live="polite">
				{#if diLuar}
					{diLuar.pendek} tidak termasuk {tampilan === 'lima' ? 'lima liga top' : 'tujuh liga ini'}.
				{:else if tersaring}
						{tersaring.pendek} tidak punya pasangan dengan {minimal} transfer atau lebih.
					{:else if takAda}
					Klub tidak ditemukan.
				{:else if pilih !== null}
					{@const k = klub[pilih]}
					<span class="pembaca">
						{k.nama}: {k.masuk} masuk, {k.keluar} keluar, {k.mitra} mitra.
					</span>
				{/if}
			</span>
			{#if diLuar}
				<button type="button" class="tautan" onclick={tampilkanSemua}>
					Tampilkan di semua {klub.length} klub
				</button>
			{/if}
		</div>

		{#if tampilan === 'semua' && ego === null}
			{@const r = ringkasan[minimal - 1]}
			<p class="ringkas" aria-live="polite">
				{cacah(r.pasangan)} pasangan, {cacah(r.banyakKlub)} klub punya paling sedikit {minimal} transfer.
				{r.persenNegara}% pasangan berasal dari negara yang sama.
				{#if minimal >= 2 && r.terbesar > 8}Kelompok terbesar: {r.terbesar} klub.{/if}
			</p>
		{/if}

		<div class="bidang" bind:this={bidang}>
			<!-- Memilih klub dengan keyboard lewat kotak pencarian. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_interactive_element_to_noninteractive_role -->
			<canvas
				bind:this={kanvas}
				tabindex="-1"
				role="img"
				aria-label={teksAlt(
					`Grafik node-link jaringan transfer musim 2025/26, ${tampilan === 'semua' ? `semua ${anggota.length} klub` : `${anggota.length} klub di ${tampilan === 'lima' ? 'lima liga top' : 'tujuh liga'}`}: lingkaran adalah klub, garis adalah transfer antara dua klub`,
					judul,
					`${ARTI[ukuran]} ${ARTI_WARNA[warna]} Angka tiap klub bisa dilihat lewat kotak pencarian.`
				)}
				onpointermove={gerakKursor}
				onpointerleave={keluarKursor}
				onclick={(e) => pilihKlub(terdekat(e))}
			></canvas>
			{#if fokus !== null}
				{@const k = klub[fokus]}
				<div class="kartu" bind:this={kartu} style:left="{tempat.x}px" style:top="{tempat.y}px">
					<strong>{k.nama}</strong>
					<span>{k.negara}, nilai skuad {uang(k.nilai)}</span>
					<dl>
						<dt>Masuk / keluar</dt>
						<dd>{k.masuk} / {k.keluar}</dd>
						<dt>Mitra</dt>
						<dd>{k.mitra}</dd>
						<dt>Perantara (betweenness)</dt>
						<dd>ke-{ke.betweenness.get(k.i)} dari {klub.length}</dd>
						<dt>Muara pemain (PageRank)</dt>
						<dd>ke-{ke.pagerank.get(k.i)} dari {klub.length}</dd>
					</dl>
				</div>
			{/if}
		</div>

		<div class="legenda">
			{#if warna === 'saldo'}
				<p class="baris">
					<span>
						<i style:background={PITA_SALDO} aria-hidden="true"></i>Ungu: lebih banyak melepas. Hijau:
						lebih banyak merekrut.
					</span>
				</p>
			{:else if warna === 'benua'}
				<p class="baris">
					{#each Object.entries(WARNA_BENUA) as [nama, w] (nama)}
						<span>
							<svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
								<circle r="6" fill={w} />
							</svg>{nama}
						</span>
					{/each}
				</p>
			{:else if warna === 'komunitas'}
				<p class="baris">
					{#each tampilan === 'tujuh' ? legendaTujuh : legendaKomunitas as k (k.nama)}
						<span>
							<svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
								<path d={d3.symbol(k.bentuk, 90)()} fill={k.warna} />
							</svg>{k.nama}
						</span>
					{/each}
					{#if tampilan === 'tujuh' && ukuran === 'seragam'}
						<span>
							<svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
								<circle r="5.5" fill={EMAS} stroke="#10231a" stroke-width="1.6" />
							</svg>Klub jembatan
						</span>
					{/if}
				</p>
			{/if}
			<p>
				{ARTI[ukuran]}
				Garis menghubungkan dua klub yang bertransfer; makin tebal, makin banyak pemain. Masuk, keluar,
				mitra, dan ukuran jaringan dihitung pada jaringan penuh {cacah(klub.length)} klub.
			</p>
		</div>
	</Cerita>
</section>

<style>
	section {
		margin-top: 72px;
		padding-top: 8px;
	}

	h2 {
		margin: 0;
		max-width: 48ch;
		font-size: clamp(1.35rem, 2.6vw, 2rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	p {
		margin: 0;
	}

	.alat {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 10px 18px;
		margin-top: 14px;
	}

	.grup {
		max-width: 100%;
	}

	.grup > span {
		display: block;
		margin: 0 0 3px 4px;
		color: var(--tinta2);
		font-size: 12px;
		font-weight: 600;
	}

	.kotak-cari {
		width: 280px;
	}

	.ringkas {
		max-width: 80ch;
		margin-top: 8px;
		color: var(--tinta2);
		font-size: 14px;
	}

	.pesan {
		color: var(--tinta2);
		font-size: 13px;
	}

	.tautan {
		min-height: 32px;
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--aksen);
		font: 700 13px var(--huruf);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.pembaca {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.bidang {
		position: relative;
		min-height: 280px;
		margin-top: 8px;
	}

	canvas {
		display: block;
		width: 100%;
	}

	.kartu {
		position: absolute;
		width: 230px;
		padding: 10px 12px;
		border: 1px solid var(--tinta);
		border-radius: 10px;
		background: #fff;
		font-size: 13px;
		line-height: 1.4;
		pointer-events: none;
	}

	.kartu strong {
		display: block;
		font-size: 14px;
		line-height: 1.25;
	}

	.kartu span {
		display: block;
		color: var(--tinta2);
	}

	.kartu dl {
		display: grid;
		grid-template-columns: 1fr auto;
		gap: 1px 10px;
		margin: 6px 0 0;
	}

	.kartu dt {
		color: var(--tinta2);
	}

	.kartu dd {
		margin: 0;
		font-weight: 700;
		text-align: right;
	}

	.legenda {
		color: var(--tinta2);
		font-size: 14px;
	}

	.baris {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 18px;
		margin-bottom: 4px;
	}

	.baris span {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.baris i {
		flex: none;
		width: 120px;
		height: 10px;
		border-radius: 5px;
	}

	.legenda p:not(.baris) {
		max-width: 68ch;
		font-size: 13px;
	}

	/* Di mode tombol (layar sempit atau pendek) penjelasan legenda disembunyikan; teks langkah sudah
	   menjelaskannya. Kelas .tombol sudah mencakup ponsel mendatar, jadi tidak perlu kueri lebar. */
	:global(.cerita.tombol) .legenda p:not(.baris) {
		display: none;
	}

	@media (max-width: 600px) {
		.kotak-cari {
			width: 100%;
		}

		.grup :global(.pil button) {
			padding: 7px 11px;
			font-size: 13px;
		}

		/* Sembilan tombol ambang tetap sebaris dan cukup tinggi untuk jari. */
		.grup:has(> .minimal) {
			width: 100%;
		}

		.grup :global(.pil.minimal) {
			flex-wrap: nowrap;
		}

		.grup :global(.pil.minimal button) {
			flex: 1;
			min-height: 40px;
			padding: 8px 0;
		}

		.kartu {
			width: 100%;
		}

		.kartu dl {
			grid-template-columns: 1fr auto;
		}
	}

	@media (max-width: 360px) {
		/* Empat pilihan ukuran tetap sebaris. */
		.grup :global(.pil button) {
			padding: 7px 7px;
		}
	}
</style>
