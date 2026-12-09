<script lang="ts">
	// Node-link transfer antarklub: semua klub, lima liga top, atau tujuh liga.
	import { teksAlt } from '#lib/alt.ts';
	import * as d3 from 'd3';
	import { onMount, tick, untrack } from 'svelte';
	import { PORSI_SEMPIT, sempit, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	import { goto } from '$app/navigation';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { ikutiLayar } from '#lib/liga/alat.ts';
	import { cacah, ringkas, tanggal, uang } from '#lib/format.ts';
	import { cariNama, namaKlub, polos } from '#lib/hierarki/data.ts';
	import {
		BAWAAN,
		ikut,
		judulJaringan,
		komunitasUtama,
		LIGA,
		susunHubungan,
		susunKlub,
		type DataJaringan,
		type Klub,
		type Tampilan,
		type TataLetak,
		type Ukuran,
		type Warna
	} from './data.ts';
	import {
		HURUF,
		LAIN,
		lukis,
		PITA_SALDO,
		RUPA_KOMUNITAS,
		rupaKlub,
		type Titik
	} from './gambar.ts';

	type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };
	let {
		jaringan,
		liga,
		tata,
		meta
	}: {
		jaringan: DataJaringan;
		liga: { id: string; negara: string }[];
		tata: TataLetak;
		meta: Meta;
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
		saldo: 'Warna menandai saldo pemain: klub yang lebih banyak merekrut dibedakan dari yang lebih banyak melepas.',
		komunitas: 'Warna menandai komunitas Louvain, kelompok klub yang lebih sering bertransfer satu sama lain.'
	};
	const desimal = (v: number, d: number) =>
		v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
	const angkaUkuran = (k: Klub, u: Exclude<Ukuran, 'seragam'>) =>
		u === 'mitra' ? cacah(k.mitra) : desimal(k[u], u === 'betweenness' ? 3 : 4);

	let tampilan = $state<Tampilan>('semua');
	let ukuran = $state<Ukuran>('seragam');
	let warna = $state<Warna>('seragam');
	let minimal = $state(1);
	let cari = $state('');
	let takAda = $state(false);
	let kotakCari: HTMLInputElement;
	let pilih = $state<number | null>(null);
	let tunjuk = $state<number | null>(null);
	let lebar = $state(0);
	let tempat = $state({ x: 0, y: 0 });

	const fokus = $derived(tunjuk ?? pilih);
	const anggota = $derived(klub.filter((k) => ikut(k.liga, tampilan)));
	const tampak = $derived.by(() => {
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
			terpilih: pilih === null ? null : klub[pilih],
			mitraTampak: pilih === null ? 0 : tampak.filter(([a, b]) => a === pilih || b === pilih).length
		})
	);
	const kolom = $derived(ukuran === 'seragam' ? 'betweenness' : ukuran);
	const teratas = $derived([...anggota].sort((a, b) => b[kolom] - a[kolom]).slice(0, 10));

	// --- Cerita bergulir -------------------------------------------------------
	type Langkah = {
		nama: string;
		isi: string;
		tampilan: Tampilan;
		minimal?: number;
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
	const kuat = untrack(() => hubungan.filter(([, , n]) => n >= 3).length);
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
	const namaPerantara = perantaraLima.map((c) => c.klub).join(' dan ');
	const LANGKAH: Langkah[] = [
		{
			tampilan: 'semua',
			nama: `${untrack(() => cacah(klub.length))} klub sekaligus menjadi gumpalan`,
			isi: `Setiap lingkaran satu klub, setiap garis sepasang klub yang bertransfer pada musim 2025/26. Dengan ${untrack(() => cacah(hubungan.length))} garis, klub Inggris dan Prancis pun tidak bisa dikenali.`
		},
		{
			tampilan: 'semua',
			minimal: 3,
			nama: `Hanya ${kuat} hubungan berisi tiga transfer atau lebih`,
			isi: 'Kebanyakan pasangan klub hanya bertransfer sekali atau dua kali. Tanpa hubungan lemah, gumpalannya menipis, tetapi klubnya masih terlalu banyak untuk dikenali.'
		},
		{
			tampilan: 'lima',
			catatan: perantaraLima,
			redup: true,
			nama: perantaraSatuNegara
				? `Di lima liga top, dua perantara terbesar sama-sama dari ${perantaraSatuNegara}: ${namaPerantara}`
				: `Di lima liga top, perantara terbesar ${namaPerantara}`,
			isi: `Besar lingkaran kini menunjukkan peran perantara: seberapa sering klub berada di jalur antara dua klub lain. Warnanya saldo pemain: merah lebih banyak melepas, biru lebih banyak merekrut. ${namaPerantara} bukan klub terkaya.`
		},
		{
			tampilan: 'tujuh',
			catatan: [{ klub: 'Porto', teks: ['Porto dan Braga', 'sekelompok dengan klub Brasil'] }],
			nama: 'Porto dan Braga sekelompok dengan klub Brasil',
			isi: 'Portugal dan Belanda ditambahkan, dan klub yang sering bertukar pemain diberi warna sama. Sporting, Benfica, PSV, dan Ajax ikut pasar lima liga top, sedangkan Porto dan Braga sekelompok dengan Brasil.'
		},
		{
			tampilan: 'lima',
			klub: 'Lens',
			nama: lens ? `Lens bertransfer dengan ${lens.mitra} klub dari ${lens.liga} liga` : 'Lens dan mitranya',
			isi: `Hanya Lens dan mitranya di lima liga top yang tetap terang.${lens ? ` Seluruhnya ${lens.mitra} klub dari ${lens.liga} liga, padahal skuad Lens hanya urutan ke-${lens.urutSkuad} di ${lens.negara}.` : ''} Sekarang giliran Anda: ganti ukuran atau warna, cari klub lain, atau pilih satu lingkaran.`
		}
	];

	function terapkan(i: number) {
		const l = LANGKAH[i];
		const [u, w] = BAWAAN[l.tampilan];
		const gerak = l.tampilan !== tampilan || u !== ukuran;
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
	let posisi: (Titik | null)[] = [];
	let jari: number[] = [];
	let hadir: number[] = [];
	let jam: d3.Timer | null = null;

	/** Koordinat layar. Di layar tegak, susunan diputar agar memenuhi bidang. */
	function tujuan(k: Klub): Titik | null {
		const p = tata[tampilan][k.id];
		if (!p) return null;
		const [a, b] = tinggi > lebar ? [p[1], p[0]] : p;
		const tepi = lebar < 600 ? 14 : 28;
		return [tepi + a * (lebar - 2 * tepi), tepi + b * (tinggi - 2 * tepi)];
	}

	function hitungJari() {
		const kecil = lebar < 600 ? 0.65 : 1;
		const penuh = tampilan === 'semua';
		if (ukuran === 'seragam') {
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

	function gambar() {
		if (!ctx) return;
		const polosan = tampilan === 'semua' && ukuran === 'seragam';
		// Yang diberi nama: klub teratas menurut ukuran yang sedang dipakai.
		const urut = ukuran === 'seragam' ? 'mitra' : ukuran;
		lukis(ctx, {
			lebar,
			tinggi,
			klub,
			hubungan: tampak,
			posisi,
			jari,
			hadir,
			rupa: (k) => rupaKlub(k, warna, rupaUtama),
			fokus,
			tetangga,
			label: polosan
				? []
				: [...anggota]
						.sort((a, b) => b[urut] - a[urut])
						.slice(0, lebar < 600 ? 8 : 18)
						.map((k) => k.i),
			padat: tampilan === 'semua' && minimal === 1,
			catatan: catatanKini(),
			redup: catat >= 0 && LANGKAH[catat].redup === true && catatanKini().length > 0
		});
	}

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
		tempat = {
			x: Math.max(4, x + jarak + w > lebar ? x - jarak - w : x + jarak),
			y: Math.max(4, Math.min(tinggi - h - 4, y - h / 2))
		};
	}

	/** Menggambar ulang; dengan gerak, klub yang bertahan pindah ke tempat barunya. */
	function susunUlang(gerak = false) {
		if (!ctx) return;
		hitungJari();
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
		jam = d3.timer((lewat) => {
			const t = d3.easeCubicInOut(Math.min(1, lewat / 800));
			posisi = ruas.map((f) => (f ? ([...f(t)] as Titik) : null));
			hadir = baru.map((b) => (b ? t : 1));
			gambar();
			if (lewat >= 800) {
				jam?.stop();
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
		goto(`#jaringan-${tampilan}-${ukuran}-${warna}`, { shallow: true, replace: true, state: {} });
	}

	function pilihTampilan(t: Tampilan) {
		if (t === tampilan) return;
		tampilan = t;
		[ukuran, warna] = BAWAAN[t];
		minimal = 1;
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
		susunUlang(true);
		tulisAlamat();
	}

	function pilihWarna(w: Warna) {
		warna = w;
		gambar();
		tulisAlamat();
	}

	function ketik() {
		const hasil = cariNama(
			anggota,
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

	async function tampilkanSemua() {
		const i = diLuar?.i;
		if (i === undefined) return;
		pilihTampilan('semua');
		// Judul di atas grafik ikut berubah tinggi, jadi gulir setelah DOM selesai diperbarui.
		await tick();
		// Seperti memilih dari tabel: klub dipilih lalu grafiknya digulir ke layar (di ponsel grafik di atas kotak cari).
		dariTabel(i);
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

	function dariTabel(i: number) {
		pilihKlub(i);
		gulirTanpaCerita(bidang, {
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
			block: 'nearest'
		});
	}

	// Alamat seperti #jaringan-lima-pagerank-saldo membuka keadaan itu (dipakai untuk mengambil gambar).
	async function bacaAlamat() {
		const cocok = location.hash.match(
			/^#jaringan-(semua|lima|tujuh)(?:-(seragam|betweenness|pagerank|mitra))?(?:-(seragam|saldo|komunitas))?$/
		);
		if (!cocok) return;
		tampilan = cocok[1] as Tampilan;
		ukuran = (cocok[2] as Ukuran) ?? BAWAAN[tampilan][0];
		warna = (cocok[3] as Warna) ?? BAWAAN[tampilan][1];
		minimal = 1;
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
				: // Di bawah 1100 piksel tombolnya melipat menjadi lebih banyak baris.
					Math.max(280, Math.min(660, innerHeight - (innerWidth < 1100 ? 420 : 365)));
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
		const lepas = ikutiLayar(() => {
			ukurBidang();
			susunUlang();
		});
		return () => {
			lepas();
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
				{#each anggota as k (k.id)}<option value={k.nama}></option>{/each}
			</datalist>
			{#if tampilan === 'semua'}
				<label class="saring">
					Sembunyikan hubungan lemah: minimal <b>{minimal}</b> transfer
					<input
						type="range"
						min="1"
						max="4"
						step="1"
						value={minimal}
						oninput={(e) => {
							minimal = +e.currentTarget.value;
							gambar();
							tempatkanKartu();
						}}
					/>
				</label>
			{/if}
			<span id="hasil-jaringan" class="pesan" aria-live="polite">
				{#if diLuar}
					{diLuar.pendek} tidak termasuk {tampilan === 'lima' ? 'lima liga top' : 'tujuh liga ini'}.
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

		<div class="bidang" bind:this={bidang}>
			<!-- Memilih klub dengan keyboard lewat kotak pencarian atau tabel di bawah. -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_interactive_element_to_noninteractive_role -->
			<canvas
				bind:this={kanvas}
				tabindex="-1"
				role="img"
				aria-label={teksAlt(
					`Grafik node-link jaringan transfer musim 2025/26, ${tampilan === 'semua' ? `semua ${anggota.length} klub` : `${anggota.length} klub di ${tampilan === 'lima' ? 'lima liga top' : 'tujuh liga'}`}: lingkaran adalah klub, garis adalah transfer antara dua klub`,
					judul,
					`${ARTI[ukuran]} ${ARTI_WARNA[warna]} Angka tiap klub ada di tabel di bawah grafik dan lewat kotak pencarian.`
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
						<i style:background={PITA_SALDO} aria-hidden="true"></i>Merah: lebih banyak melepas. Biru:
						lebih banyak merekrut.
					</span>
				</p>
			{:else if warna === 'komunitas'}
				<p class="baris">
					{#each legendaKomunitas as k (k.nama)}
						<span>
							<svg width="14" height="14" viewBox="-7 -7 14 14" aria-hidden="true">
								<path d={d3.symbol(k.bentuk, 90)()} fill={k.warna} />
							</svg>{k.nama}
						</span>
					{/each}
				</p>
			{/if}
			<p>
				{ARTI[ukuran]}
				Garis menghubungkan dua klub yang bertransfer; makin tebal, makin banyak pemain. Masuk, keluar,
				mitra, dan ukuran jaringan dihitung pada jaringan penuh {cacah(klub.length)} klub.
			</p>
		</div>

		<footer>
			Sumber: <a href={meta.tautan} rel="external">{meta.sumber}</a>, {meta.lisensi}, data sampai {tanggal(
				meta.data_sampai
			)}. Transfer musim 2025/26 antarklub divisi utama di 32 liga, tanpa kepulangan pinjaman.
		</footer>
	</Cerita>

	<table>
		<caption>
			Sepuluh klub teratas menurut {kolom === 'betweenness'
				? 'betweenness (perantara)'
				: kolom === 'mitra'
					? 'jumlah mitra'
					: 'PageRank'},
			{tampilan === 'semua'
				? `dari semua ${anggota.length} klub`
				: `di ${tampilan === 'lima' ? 'lima liga top' : 'tujuh liga'} (${anggota.length} klub yang sedang digambar)`}
		</caption>
		<thead>
			<tr>
				<th scope="col">Klub</th>
				<th scope="col" class="tambahan">Negara</th>
				<th scope="col">{UKURAN.find(([u]) => u === kolom)![1]}</th>
				<th scope="col">Masuk</th>
				<th scope="col">Keluar</th>
				<th scope="col">Nilai skuad</th>
			</tr>
		</thead>
		<tbody>
			{#each teratas as k (k.id)}
				<tr class:dipilih={k.i === pilih}>
					<th scope="row"><button type="button" onclick={() => dariTabel(k.i)}>{k.pendek}</button></th>
					<td class="tambahan">{k.negara}</td>
					<td>{angkaUkuran(k, kolom)}</td>
					<td>{k.masuk}</td>
					<td>{k.keluar}</td>
					<td>{ringkas(k.nilai)}</td>
				</tr>
			{/each}
		</tbody>
	</table>

	<h3>Cara gumpalan diurai</h3>
	<p class="teks">
		Dengan semua klub, hampir tidak ada yang bisa dikenali. Ada empat cara yang dipakai: menyaring
		ke liga tertentu, menyembunyikan hubungan yang hanya berisi sedikit transfer, memetakan ukuran
		jaringan ke besar dan warna lingkaran, dan menyorot satu klub beserta mitranya.
	</p>
	<h3>Mengapa tata letaknya gaya tarik dan tolak</h3>
	<p class="teks">
		Klub yang bertransfer saling menarik dan semua klub saling menolak, sehingga klub yang sering
		bertukar pemain berkumpul dan kelompok pasar bisa terlihat. Jarak dan arah di layar tidak punya
		satuan: yang bisa dibaca hanyalah siapa berkumpul dengan siapa.
	</p>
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

	h3 {
		margin: 34px 0 6px;
		font-size: 1.05rem;
		font-weight: 800;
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

	.saring {
		color: var(--tinta2);
		font-size: 14px;
	}

	.saring input {
		width: 180px;
		height: 24px;
		accent-color: var(--aksen);
		vertical-align: middle;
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

	table {
		width: 100%;
		border-collapse: collapse;
		font-size: 14px;
		font-variant-numeric: tabular-nums;
	}

	caption {
		margin-top: 30px;
		text-align: left;
		font-size: 1.05rem;
		font-weight: 800;
	}

	th,
	td {
		padding: 6px 10px 6px 0;
		border-bottom: 1px solid var(--garis);
		text-align: left;
	}

	thead th {
		border-bottom-color: var(--tinta);
		font-size: 13px;
	}

	th button {
		padding: 5px 0;
		border: 0;
		background: none;
		color: var(--tinta);
		font: 600 14px var(--huruf);
		text-align: left;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	tr.dipilih {
		background: var(--hover);
	}

	.legenda p:not(.baris) {
		max-width: 68ch;
		font-size: 13px;
	}

	.teks {
		max-width: 64ch;
		text-wrap: pretty;
	}

	footer {
		margin-top: 8px;
		color: var(--tinta2);
		font-size: 13px;
	}

	@media (max-width: 899px) {
		/* Di mode tombol penjelasan legenda disembunyikan; teks langkah sudah menjelaskannya. */
		:global(.cerita.tombol) .legenda p:not(.baris) {
			display: none;
		}
	}

	@media (max-width: 600px) {
		.kotak-cari {
			width: 100%;
		}

		.grup :global(.pil button) {
			padding: 7px 11px;
			font-size: 13px;
		}

		.kartu {
			width: 100%;
		}

		.kartu dl {
			grid-template-columns: 1fr auto;
		}

		.tambahan {
			display: none;
		}
	}

	@media (max-width: 360px) {
		/* Empat pilihan ukuran tetap sebaris. */
		.grup :global(.pil button) {
			padding: 7px 7px;
		}

		/* Lima kolom tabel tetap muat di layar 320 piksel. */
		table,
		th button {
			font-size: 13px;
		}

		th,
		td {
			padding-right: 6px;
		}
	}
</style>
