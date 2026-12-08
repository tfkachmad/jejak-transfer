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
	import { cariKlub, susun } from '#lib/hierarki/data.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from '#lib/hierarki/tampilan.ts';
	import { cacah, tanggal, uang } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { akar, klub } = untrack(() => susun(data.pohon));
	const transfer = untrack(() => d3.sum(data.jaringan.edge, (e) => e[2]));
	const banyakKlub = untrack(() => data.jaringan.node.length);
	const atletico = cariKlub(klub, 'Atlético de Madrid')!;

	const BAB = [
		['bab-nilai', 'Di mana nilai pemain menumpuk?'],
		['bab-arus', 'Ke mana pemain berpindah?'],
		['bab-uang', 'Siapa penjual, siapa pembeli?'],
		['bab-klub', 'Bagaimana klub-klubnya terhubung?'],
		['bab-perantara', 'Klub mana yang menjadi perantara?']
	];

	// Langkah cerita hierarki: bentuk yang ditampilkan dan klub yang dicari.
	const LANGKAH: { nama: string; isi: string; bentuk: Tampilan; cari?: string }[] = [
		{
			bentuk: 'treemap',
			nama: 'Treemap',
			isi: 'Luas kotak sebanding dengan nilai pasar. Cara ini paling hemat ruang, sehingga besarnya Premier League langsung tampak. Luas antarliga sulit dibandingkan dengan tepat.'
		},
		{
			bentuk: 'sunburst',
			nama: 'Sunburst',
			isi: 'Data yang sama menjadi cincin: konfederasi di dalam, liga di tengah, klub di luar. Jenjangnya paling jelas, tetapi klub kecil tinggal irisan tipis.'
		},
		{
			bentuk: 'icicle',
			nama: 'Icicle',
			isi: 'Cincinnya diluruskan. Tinggi balok sejajar, sehingga liga mudah diurutkan dan dibandingkan. Klub kecil tinggal garis.'
		},
		{
			bentuk: 'pack',
			nama: 'Lingkaran bersarang',
			isi: 'Klub berada di dalam liganya, liga di dalam konfederasinya. Hubungan itu mudah ditangkap, tetapi ruang paling banyak terbuang dan luas lingkaran paling sulit dibandingkan.'
		},
		{
			bentuk: 'treemap',
			cari: 'Atlético de Madrid',
			nama: 'Siapa klub termahal ketiga di LaLiga?',
			isi: `Atlético de Madrid, ${uang(atletico.nilai)}, di bawah Real Madrid dan Barcelona. Di treemap jawabannya terbaca langsung. Sekarang giliran Anda: cari klub lain atau ganti bentuknya.`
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
			Nilai pasar {cacah(akar.pemain)} pemain di {klub.length} klub dari 32 liga, dan {cacah(transfer)}
			transfer pada musim 2025/26. Jawabannya disusun dalam lima pertanyaan, dari gambaran dunia sampai
			ke satu klub. Gulir pelan-pelan: grafiknya ikut berubah.
		</p>
		<nav aria-label="Isi halaman">
			<ol>
				{#each BAB as [id, nama] (id)}
					<li><a href="#{id}">{nama}</a></li>
				{/each}
			</ol>
		</nav>
	</header>

	<Bab id="bab-nilai" judul="Di mana nilai pemain menumpuk?">
		Mulai dari harga. Data yang sama, dari konfederasi sampai klub, digambar dengan empat bentuk agar
		kelebihan dan kelemahan tiap bentuk terlihat.
	</Bab>

	<div class="hierarki" bind:this={hierarki}>
		<Cerita langkah={LANGKAH} onganti={ganti}>
			<h2>{TAMPILAN[view].judul}</h2>
			<p class="sub">{TAMPILAN[view].sub}</p>
			<Hierarki pohon={data.pohon} bind:view bind:cari sisa={260} paling={340} />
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
	<Perantara jaringan={data.jaringan} liga={data.antarliga.liga} meta={data.meta} />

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
			display: none;
		}
	}
</style>
