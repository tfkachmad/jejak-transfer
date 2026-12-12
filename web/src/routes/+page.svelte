<script lang="ts">
	// Satu halaman cerita: lima pertanyaan dari gambaran dunia sampai satu klub, lalu jawabannya.
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import Bab from '#lib/cerita/Bab.svelte';
	import Sambung from '#lib/cerita/Sambung.svelte';
	import { LIMA } from '#lib/jaringan/data.ts';
	import { namaKlub } from '#lib/nama.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import Penutup from '#lib/cerita/Penutup.svelte';
	import KisiPemain from '#lib/cerita/KisiPemain.svelte';
	import Hierarki from '#lib/hierarki/Hierarki.svelte';
	import Posisi from '#lib/posisi/Posisi.svelte';
	import KakiHalaman from '#lib/KakiHalaman.svelte';
	import Jaringan from '#lib/jaringan/Jaringan.svelte';
	import Antarliga from '#lib/liga/Antarliga.svelte';
	import Perantara from '#lib/perantara/Perantara.svelte';
	import { klubSeparuh, susun } from '#lib/hierarki/data.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from '#lib/hierarki/tampilan.ts';
	import { BATAS } from '#lib/hierarki/jelajah.ts';
	import { cacah, persen, uang } from '#lib/format.ts';
	import { susunLiga } from '#lib/liga/data.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { akar, klub } = untrack(() => susun(data.pohon));
	const transfer = untrack(() => d3.sum(data.jaringan.edge, (e) => e[2]));
	const banyakKlub = untrack(() => data.jaringan.node.length);

	// Petunjuk tiap bab dihitung dari data yang sama dengan grafiknya.
	const jalur = untrack(() => {
		const liga = susunLiga(data.antarliga, data.biaya).liga;
		// Liga yang menerima uang bersih terbanyak.
		const pen = liga.reduce((a, l) => (l.uang > a.uang ? l : a));
		const pemain = data.antarliga.arus.find(([a, b]) => a === 'GB1' && b === 'FR1')?.[2] ?? 0;
		return { pemain, penerima: pen.negara, untung: `${pen.negara} untung ${uang(pen.uang * 1e6)}` };
	});
	const BAB = [
		['bab-nilai', 'Di mana nilai pemain menumpuk?', 'Mulai dari Inggris'],
		['bab-arus', 'Ke mana pemain berpindah?', `Inggris ke Prancis, ${jalur.pemain} pemain`],
		['bab-uang', 'Siapa penjual, siapa pembeli?', jalur.untung],
		['bab-klub', 'Bagaimana klub-klubnya terhubung?', 'Pasar klub lintas negara'],
		['bab-perantara', 'Klub mana yang menjadi perantara?', 'Perantara bukan klub kaya']
	];

	// Angka untuk judul langkah dan pembuka, dihitung dari data yang sama dengan grafiknya.
	const fakta = untrack(() => {
		const { simpul, klub: skuad } = susun(data.pohon);
		const separuh = klubSeparuh(skuad);
		const porsi = (s: { nilai: number }) => s.nilai / akar.nilai;
		const konf = (n: string) => simpul.find((s) => s.depth === 1 && s.data.nama === n)!;
		const liga = simpul.filter((s) => s.depth === 2).sort((a, b) => b.nilai - a.nilai);
		const amerika = konf('Amerika');
		const diAmerika = liga.filter((s) => s.konf === 'Amerika');
		const lima = d3.sum(liga.slice(0, 5), (s) => s.nilai);
		// Liga Eropa yang digabung dalam satu kotak di grafik hierarki.
		const eropaLain = liga.filter((s) => s.konf === 'Eropa' && porsi(s) < BATAS.Eropa).length;
		const laliga = liga.find((s) => s.data.nama.startsWith('LaLiga'))!;
		const tigaLaliga = d3.sum((laliga.children ?? []).slice(0, 3), (s) => (s as typeof laliga).nilai);
		// Nama negara diambil dari kurung di nama liga, misalnya "Série A (Brasil)".
		const negara = (s: (typeof liga)[number]) => s.data.nama.slice(s.data.nama.lastIndexOf('(') + 1, -1);
		const ing = susunLiga(data.antarliga, data.biaya).liga.find((l) => l.id === 'GB1')!;
		return {
			eropa: persen(porsi(konf('Eropa'))),
			premier: persen(porsi(liga[0])),
			amerika: persen(porsi(amerika)),
			brasil: persen(diAmerika[0].nilai / amerika.nilai),
			lima: persen(lima / akar.nilai),
			eropaLain,
			keenam: persen(porsi(liga[5])),
			// Liga ketujuh ikut disebut bila persennya sama setelah dibulatkan (Portugal dan Brasil).
			negaraKeenam:
				persen(porsi(liga[6])) === persen(porsi(liga[5]))
					? `${negara(liga[5])} dan ${negara(liga[6])}`
					: negara(liga[5]),
			kembar: persen(porsi(liga[6])) === persen(porsi(liga[5])),
			negaraAmerika: negara(diAmerika[0]),
			// Negara Amerika itu asal salah satu dari lima rute antarliga teramai (dipakai bab arus).
			muncul: data.antarliga.arus
				.filter(([a, b]) => a !== b)
				.sort((p, q) => q[2] - p[2])
				.slice(0, 5)
				.some(([a]) => data.antarliga.liga.find((l) => l.id === a)?.negara === negara(diAmerika[0])),
			laliga: persen(tigaLaliga / laliga.nilai),
			ingPemain: -ing.saldo,
			ingUang: uang(-ing.uang * 1e6),
			kali: (liga[0].nilai / liga[1].nilai).toLocaleString('id-ID', { maximumFractionDigits: 1 }),
			ligaKedua: negara(liga[1]),
			separuh: separuh.length,
			klubSemua: skuad.length,
			separuhInggris: separuh.filter((s) => s.parent!.data.nama === 'Premier League (Inggris)').length
		};
	});

	const perantaraLima = untrack(() =>
		data.jaringan.node
			.filter((n) => LIMA.includes(n.liga))
			.sort((a, b) => b.betweenness - a.betweenness)
			.slice(0, 2)
			.map((n) => namaKlub(n.nama))
	);

	// Langkah cerita hierarki: judulnya temuan; nama teknik hanya ada di tombol.
	// Judul grafik memuat angkanya; judul langkah menyebut pokoknya. Keduanya membahas hal yang sama.
	const JUDUL_GRAFIK: Record<Tampilan, string> = {
		treemap: `Premier League sendiri memegang ${fakta.premier} nilai pasar pemain; seluruh Eropa ${fakta.eropa}`,
		sunburst: `Amerika memegang ${fakta.amerika} nilai pasar, dan ${fakta.brasil} di antaranya ada di ${fakta.negaraAmerika}`,
		icicle: `Lima liga top memegang ${fakta.lima} nilai pasar; ${fakta.kembar ? `liga berikutnya, ${fakta.negaraKeenam}, masing-masing` : `liga keenam, ${fakta.negaraKeenam},`} hanya ${fakta.keenam}`,
		pack: `Tiga klub teratas LaLiga memegang ${fakta.laliga} nilai liganya`
	};

	// buka: liga (nama negara) yang dibuka langkah itu, agar grafik menampilkan yang dibicarakan judulnya.
	const LANGKAH: { nama: string; isi: string; bentuk: Tampilan; cari?: string; buka?: string }[] = [
		{
			bentuk: 'treemap',
			nama: `Satu liga memegang ${fakta.premier} nilai pemain: Premier League`,
			isi: `Luas kotak sebanding dengan nilai pasar. Separuh nilai ${fakta.klubSemua} klub dipegang hanya oleh ${fakta.separuh} klub, dan ${fakta.separuhInggris} di antaranya dari Inggris. Sebanyak ${fakta.eropaLain} liga Eropa di luar lima liga top digabung dalam satu kotak yang bisa dibuka.`
		},
		{
			bentuk: 'sunburst',
			nama: `Di luar Eropa, ${fakta.negaraAmerika} memegang ${fakta.brasil} nilai Amerika`,
			isi: `Cincin dalam adalah konfederasi, cincin tengah liga, cincin luar klub. Di luar Eropa nilainya jauh lebih tipis: seluruh Amerika hanya ${fakta.amerika}.${fakta.muncul ? ` Ingat ${fakta.negaraAmerika}: negara itu muncul lagi sebagai pemasok pemain di bab arus.` : ''}`
		},
		{
			bentuk: 'icicle',
			nama: 'Sesudah lima liga top, nilainya anjlok',
			isi: `Liga diurutkan dari atas. Premier League bernilai ${fakta.kali} kali ${fakta.ligaKedua}, liga kedua. Sesudah lima liga top ada jurang: ${fakta.negaraKeenam} ${fakta.kembar ? 'menyusul dengan nilai hampir sama' : 'di urutan keenam'}.`
		},
		{
			bentuk: 'pack',
			buka: 'Spanyol',
			nama: `Di LaLiga, tiga klub memegang ${fakta.laliga} nilai liganya`,
			isi: 'Klub berada di dalam liganya, dan liga di dalam konfederasinya. LaLiga dibuka: tiga lingkaran terbesar, Real Madrid, Barcelona, dan Atlético, jauh lebih besar daripada klub lain. Sekarang giliran Anda: kembali ke semua liga, ganti bentuknya, atau cari klub.'
		}
	];
	let view = $state<Tampilan>('treemap');
	let cari = $state('');
	// Temuan tampilan yang sedang dibuka di grafik; null berarti tampilan semua liga.
	let temuanHierarki = $state<{ judul: string; sub: string } | null>(null);
	let ulangHierarki = $state(0);
	let bukaHierarki = $state<string | null>(null);
	let hierarki: HTMLDivElement;

	function ganti(i: number) {
		view = LANGKAH[i].bentuk;
		cari = LANGKAH[i].cari ?? '';
		bukaHierarki = LANGKAH[i].buka ?? null;
		ulangHierarki++;
	}

	// Alamat seperti #sunburst membuka bentuk itu; grafiknya tidak lagi di paling atas halaman.
	onMount(() => {
		if (!adalahTampilan(location.hash.slice(1))) return;
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(hierarki)));
	});
</script>

<svelte:head>
	<title>Jejak Transfer: Perjalanan Pemain dari Klub ke Klub</title>
	<meta
		name="description"
		content="Nilai pasar pemain sepak bola menurut konfederasi, liga, klub, dan posisi, serta jaringan transfer antarklub dan antarliga, dalam grafik interaktif."
	/>
</svelte:head>

<main>
	<header>
		<div class="pembuka">
			<div>
				<h1>Ke mana uang dan pemain sepak bola mengalir?</h1>
				<p>
					Musim 2025/26, Inggris melepas {fakta.ingPemain} pemain lebih banyak daripada yang direkrut,
					tetapi tetap membayar {fakta.ingUang} lebih banyak daripada yang diterima. Ikuti jalurnya: dari
					liga terkaya, ke Prancis, lalu ke klub-klub yang menghubungkan banyak pasar.
				</p>
				<p class="kecil">
					Data: nilai pasar {cacah(akar.pemain)} pemain di {klub.length} klub dari 32 liga, dan {cacah(transfer)}
					transfer musim 2025/26. Grafik berubah mengikuti cerita: di layar lebar saat digulir, di ponsel lewat
					tombol di bawah grafik.
				</p>
			</div>
			<KisiPemain antarliga={data.antarliga} />
		</div>
		<nav aria-label="Isi halaman" id="isi-halaman">
			<ol>
				{#each BAB as [id, nama, petunjuk] (id)}
					<li><a href="#{id}">{nama}</a><span>{petunjuk}</span></li>
				{/each}
			</ol>
		</nav>
	</header>

	<Bab id="bab-nilai" judul="Di mana nilai pemain menumpuk?">
		Jalurnya dimulai dari tempat uang paling banyak berkumpul. Nilai pasar pemain dijumlahkan dari klub ke
		liga ke konfederasi, lalu dipecah menurut posisi.
	</Bab>

	<div class="hierarki" bind:this={hierarki}>
		<Cerita kunci="nilai" langkah={LANGKAH} onganti={ganti}>
			<h2>{temuanHierarki?.judul ?? JUDUL_GRAFIK[view]}</h2>
			<p class="sub">{temuanHierarki?.sub ?? TAMPILAN[view].sub}</p>
			<Hierarki
				pohon={data.pohon}
				bind:view
				bind:cari
				bind:temuan={temuanHierarki}
				ulang={ulangHierarki}
				buka={bukaHierarki}
				sisa={300}
				paling={340}
				judul={temuanHierarki?.judul ?? JUDUL_GRAFIK[view]}
			/>
			<footer>
				<span>Makin pekat warnanya, makin mahal klubnya.</span>
			</footer>
		</Cerita>
	</div>

	<Sambung
		tahu="Premier League memegang {fakta.premier} nilai pemain, {fakta.kali} kali liga kedua."
		tanya="Apakah keunggulannya merata di setiap posisi?"
	/>
	<Posisi pohon={data.pohon} meta={data.meta} />
	<Sambung
		tahu="Inggris memegang nilai pemain terbesar, di setiap posisi."
		tanya="Dengan skuad semahal itu, ke mana pemain yang tidak lagi dibutuhkan pergi?"
	/>

	<Antarliga data={data.antarliga} biaya={data.biaya} {transfer} />

	<Bab id="bab-klub" judul="Bagaimana klub-klubnya terhubung?">
		Dibuka menjadi {cacah(banyakKlub)} klub, jaringannya terlalu rapat untuk dibaca sekaligus. Saring
		sedikit demi sedikit sampai klub penghubungnya terlihat.
	</Bab>
	<Jaringan jaringan={data.jaringan} liga={data.antarliga.liga} tata={data.tata} penerima={jalur.penerima} />

	<Sambung
		tahu="Di lima liga top, perantara terbesar adalah {perantaraLima.join(' dan ')}, bukan klub terkaya."
		tanya="Apakah perantara memang jarang klub kaya, di semua liga?"
	/>
	<Bab id="bab-perantara" judul="Klub mana yang menjadi perantara?">
		Kini semua {cacah(banyakKlub)} klub diukur dengan dua hal: seberapa sering menjadi perantara, dan
		seberapa mahal skuadnya.
	</Bab>
	<Perantara tata={data.tata} jaringan={data.jaringan} liga={data.antarliga.liga} />

	<Penutup
		pohon={data.pohon}
		jaringan={data.jaringan}
		antarliga={data.antarliga}
		biaya={data.biaya}
		meta={data.meta}
	/>
</main>

<KakiHalaman meta={data.meta} />

<style>
	main {
		max-width: 1280px;
		margin: 0 auto;
		padding: 22px 24px 24px;
	}

	header {
		padding: 5vh 0 3vh;
	}

	h1 {
		margin: 0;
		max-width: 18ch;
		font-size: clamp(2rem, 5.4vw, 3.8rem);
		font-weight: 850;
		line-height: 1.05;
		letter-spacing: -0.025em;
		text-wrap: balance;
	}

	header p {
		margin: 16px 0 0;
		max-width: 62ch;
		font-size: 1.1rem;
		text-wrap: pretty;
	}

	header p.kecil {
		margin-top: 10px;
		color: var(--tinta2);
		font-size: 0.95rem;
	}

	.pembuka {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 56px;
		align-items: center;
	}

	nav ol {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		gap: 0 20px;
		margin: 36px 0 0;
		padding: 0;
		border-top: 1px solid var(--tinta);
		list-style: none;
	}

	nav li {
		padding-top: 12px;
	}

	nav a {
		display: block;
		color: var(--tinta);
		font-weight: 750;
		line-height: 1.3;
		text-decoration: none;
	}

	nav a:hover {
		color: var(--aksen);
		text-decoration: underline;
	}

	nav span {
		display: block;
		margin-top: 4px;
		color: var(--tinta2);
		font-size: 0.9rem;
		line-height: 1.4;
	}

	/* Teks dan gambar baru berdampingan bila kolom gambar cukup lebar untuk kisi 20 ikon. */
	@media (max-width: 1023px) {
		.pembuka {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
		}
	}

	@media (max-width: 899px) {
		nav ol {
			grid-template-columns: minmax(0, 1fr);
		}

		nav li {
			padding: 10px 0;
			border-bottom: 1px solid #dcdfd3;
		}
	}

	h2 {
		margin: 0;
		max-width: 48ch;
		font-size: clamp(1.2rem, 2.2vw, 1.7rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.sub {
		margin: 6px 0 0;
		max-width: 72ch;
		color: var(--tinta2);
		font-size: 14px;
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 24px;
		margin-top: 10px;
		color: var(--tinta2);
		font-size: 12px;
	}

	@media (max-width: 600px) {
		main {
			padding: 16px 12px 20px;
		}

		.sub {
			font-size: 12.5px;
		}
	}
</style>
