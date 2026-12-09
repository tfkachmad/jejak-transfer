<script lang="ts">
	// Satu halaman cerita: lima pertanyaan dari gambaran dunia sampai satu klub, lalu jawabannya.
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import Bab from '#lib/cerita/Bab.svelte';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import Penutup from '#lib/cerita/Penutup.svelte';
	import Hierarki from '#lib/hierarki/Hierarki.svelte';
	import Posisi from '#lib/posisi/Posisi.svelte';
	import Jaringan from '#lib/jaringan/Jaringan.svelte';
	import Antarliga from '#lib/liga/Antarliga.svelte';
	import Perantara from '#lib/perantara/Perantara.svelte';
	import { klubSeparuh, susun } from '#lib/hierarki/data.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from '#lib/hierarki/tampilan.ts';
	import { cacah, persen, tanggal, uang } from '#lib/format.ts';
	import { susunLiga } from '#lib/liga/data.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { akar, klub } = untrack(() => susun(data.pohon));
	const transfer = untrack(() => d3.sum(data.jaringan.edge, (e) => e[2]));
	const banyakKlub = untrack(() => data.jaringan.node.length);

	const BAB = [
		['bab-nilai', 'Di mana nilai pemain menumpuk?'],
		['bab-arus', 'Ke mana pemain berpindah?'],
		['bab-uang', 'Siapa penjual, siapa pembeli?'],
		['bab-klub', 'Bagaimana klub-klubnya terhubung?'],
		['bab-perantara', 'Klub mana yang menjadi perantara?']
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
			keenam: persen(porsi(liga[5])),
			// Liga ketujuh ikut disebut bila persennya sama setelah dibulatkan (Portugal dan Brasil).
			negaraKeenam:
				persen(porsi(liga[6])) === persen(porsi(liga[5]))
					? `${negara(liga[5])} dan ${negara(liga[6])}`
					: negara(liga[5]),
			kembar: persen(porsi(liga[6])) === persen(porsi(liga[5])),
			negaraAmerika: negara(diAmerika[0]),
			laliga: persen(tigaLaliga / laliga.nilai),
			ingPemain: -ing.saldo,
			ingUang: uang(-ing.uang * 1e6),
			separuh: separuh.length,
			klubSemua: skuad.length,
			separuhInggris: separuh.filter((s) => s.parent!.data.nama === 'Premier League (Inggris)').length
		};
	});

	// Langkah cerita hierarki: judulnya temuan, teknik ditulis kecil di atasnya.
	// Judul grafik memuat angkanya; judul langkah menyebut pokoknya. Keduanya membahas hal yang sama.
	const JUDUL_GRAFIK: Record<Tampilan, string> = {
		treemap: `Eropa memegang ${fakta.eropa} nilai pasar pemain; Premier League sendiri ${fakta.premier}`,
		sunburst: `Amerika memegang ${fakta.amerika} nilai pasar, dan ${fakta.brasil} di antaranya ada di ${fakta.negaraAmerika}`,
		icicle: `Lima liga top memegang ${fakta.lima} nilai pasar; ${fakta.kembar ? `liga berikutnya, ${fakta.negaraKeenam}, masing-masing` : `liga keenam, ${fakta.negaraKeenam},`} hanya ${fakta.keenam}`,
		pack: `Tiga klub teratas LaLiga memegang ${fakta.laliga} nilai liganya`
	};

	const LANGKAH: { nama: string; isi: string; teknik?: string; bentuk: Tampilan; cari?: string }[] = [
		{
			bentuk: 'treemap',
			teknik: 'Treemap',
			nama: 'Nilai pemain menumpuk di Eropa, terutama di Inggris',
			isi: `Luas kotak sebanding dengan nilai pasar. Separuh nilai ${fakta.klubSemua} klub dipegang hanya oleh ${fakta.separuh} klub, ${fakta.separuhInggris} di antaranya dari Inggris. Treemap paling hemat ruang, tetapi luas antarliga sulit dibandingkan dengan tepat.`
		},
		{
			bentuk: 'sunburst',
			teknik: 'Sunburst',
			nama: `Di luar Eropa, ${fakta.negaraAmerika} memimpin`,
			isi: 'Data yang sama menjadi cincin: konfederasi di dalam, liga di tengah, klub di luar. Jenjangnya paling jelas, sehingga liga di luar Eropa mudah dicari, tetapi klub kecil tinggal irisan tipis.'
		},
		{
			bentuk: 'icicle',
			teknik: 'Icicle',
			nama: 'Ada jurang sesudah lima liga top',
			isi: `Cincinnya diluruskan. Tinggi balok sejajar, sehingga liga mudah diurutkan. Sesudah lima liga top ada jurang: ${fakta.negaraKeenam} ${fakta.kembar ? 'menyusul dengan nilai hampir sama' : 'di urutan keenam'}.`
		},
		{
			bentuk: 'pack',
			teknik: 'Lingkaran bersarang',
			nama: 'Di dalam satu liga pun nilainya timpang',
			isi: 'Klub berada di dalam liganya, liga di dalam konfederasinya, jadi ketimpangan di dalam satu liga terlihat. Ruang paling banyak terbuang dan luas lingkaran paling sulit dibandingkan. Sekarang giliran Anda: ganti bentuknya atau cari klub.'
		}
	];
	let view = $state<Tampilan>('treemap');
	let cari = $state('');
	let hierarki: HTMLDivElement;

	function ganti(i: number) {
		view = LANGKAH[i].bentuk;
		cari = LANGKAH[i].cari ?? '';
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
		<h1>Ke mana uang dan pemain sepak bola mengalir?</h1>
		<p>
			Musim 2025/26, Inggris melepas {fakta.ingPemain} pemain lebih banyak daripada yang direkrut,
			tetapi tetap membayar {fakta.ingUang} lebih banyak daripada yang diterima. Untuk memahaminya,
			halaman ini berjalan dari yang paling umum ke yang paling rinci: di mana nilai pemain menumpuk, ke mana
			pemain berpindah, siapa yang untung, bagaimana klub terhubung, dan klub mana yang menjadi perantara.
		</p>
		<p class="kecil">
			Data: nilai pasar {cacah(akar.pemain)} pemain di {klub.length} klub dari 32 liga, dan {cacah(transfer)}
			transfer musim 2025/26. Grafik berubah mengikuti cerita: di layar lebar saat digulir, di ponsel lewat
			tombol di bawah grafik.
		</p>
		<nav aria-label="Isi halaman" id="isi-halaman">
			<ol>
				{#each BAB as [id, nama] (id)}
					<li><a href="#{id}">{nama}</a></li>
				{/each}
			</ol>
		</nav>
	</header>

	<Bab id="bab-nilai" judul="Di mana nilai pemain menumpuk?">
		Mulai dari harga, dari yang paling umum. Nilai pasar pemain dijumlahkan dari klub ke liga ke
		konfederasi, digambar dengan empat bentuk hierarki, lalu dipecah menurut posisi.
	</Bab>

	<div class="hierarki" bind:this={hierarki}>
		<Cerita kunci="nilai" langkah={LANGKAH} onganti={ganti}>
			<h2>{JUDUL_GRAFIK[view]}</h2>
			<p class="sub">{TAMPILAN[view].sub}</p>
			<Hierarki pohon={data.pohon} bind:view bind:cari sisa={260} paling={340} judul={JUDUL_GRAFIK[view]} />
			<footer>
				<span>Makin pekat warnanya, makin mahal klubnya.</span>
				<span>
					Sumber: <a href={data.meta.tautan} rel="external">{data.meta.sumber}</a>, {data.meta
						.lisensi}, data sampai {tanggal(data.meta.data_sampai)}.
				</span>
			</footer>
		</Cerita>
	</div>

	<p class="sambung">
		Premier League memimpin secara total. Apakah ia juga memimpin di setiap posisi?
	</p>
	<Posisi pohon={data.pohon} meta={data.meta} />

	<Antarliga data={data.antarliga} biaya={data.biaya} {transfer} meta={data.meta} />

	<Bab id="bab-klub" judul="Bagaimana klub-klubnya terhubung?">
		Liga hanyalah ringkasan. Dibuka lagi menjadi {cacah(banyakKlub)} klub, rinciannya jauh lebih banyak
		dan masalah baru muncul: gambarnya menjadi gumpalan.
	</Bab>
	<Jaringan jaringan={data.jaringan} liga={data.antarliga.liga} tata={data.tata} meta={data.meta} />

	<Bab id="bab-perantara" judul="Klub mana yang menjadi perantara?">
		Di jaringan tadi, Lens tampak berada di antara banyak klub. Apakah peran seperti itu dipegang klub
		kaya?
	</Bab>
	<Perantara tata={data.tata} jaringan={data.jaringan} liga={data.antarliga.liga} meta={data.meta} />

	<Penutup
		pohon={data.pohon}
		jaringan={data.jaringan}
		antarliga={data.antarliga}
		biaya={data.biaya}
		meta={data.meta}
	/>
</main>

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

	nav ol {
		margin: 20px 0 0;
		padding-left: 1.2em;
		font-weight: 700;
	}

	nav li::marker {
		font-weight: 850;
	}

	nav a {
		display: inline-block;
		padding: 3px 0;
	}

	.sambung {
		margin: 12vh 0 0;
		max-width: 30ch;
		font-size: clamp(1.3rem, 2.4vw, 1.8rem);
		font-weight: 800;
		line-height: 1.2;
		text-wrap: balance;
	}

	.sambung + :global(section) {
		margin-top: 24px;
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
