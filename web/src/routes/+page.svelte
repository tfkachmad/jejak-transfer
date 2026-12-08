<script lang="ts">
	import Hierarki from '#lib/hierarki/Hierarki.svelte';
	import Posisi from '#lib/posisi/Posisi.svelte';
	import Jaringan from '#lib/jaringan/Jaringan.svelte';
	import Antarliga from '#lib/liga/Antarliga.svelte';
	import Perantara from '#lib/perantara/Perantara.svelte';
	import { TAMPILAN, type Tampilan } from '#lib/hierarki/tampilan.ts';
	import { tanggal } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let view = $state<Tampilan>('treemap');
</script>

<svelte:head>
	<title>Jejak Transfer: Perjalanan Pemain dari Klub ke Klub</title>
	<meta
		name="description"
		content="Nilai pasar pemain sepak bola menurut konfederasi, liga, klub, dan posisi, serta jaringan transfer antarklub dan antarliga, dalam grafik interaktif."
	/>
</svelte:head>

<main>
	<h1>{TAMPILAN[view].judul}</h1>
	<p class="sub">{TAMPILAN[view].sub}</p>

	<Hierarki pohon={data.pohon} bind:view />

	<footer>
		<span>Makin pekat warnanya, makin mahal klubnya. Arahkan kursor atau ketuk untuk rinciannya.</span>
		<span>
			Sumber: <a href={data.meta.tautan} rel="external">{data.meta.sumber}</a>, {data.meta.lisensi}, data
			sampai {tanggal(data.meta.data_sampai)}.
		</span>
	</footer>

	<Posisi pohon={data.pohon} meta={data.meta} />
	<Jaringan jaringan={data.jaringan} liga={data.antarliga.liga} tata={data.tata} meta={data.meta} />
	<Antarliga
		data={data.antarliga}
		biaya={data.biaya}
		klub={data.jaringan.node.length}
		meta={data.meta}
	/>
	<Perantara jaringan={data.jaringan} liga={data.antarliga.liga} meta={data.meta} />
</main>

<style>
	main {
		max-width: 1280px;
		margin: 0 auto;
		padding: 22px 24px 24px;
	}

	h1 {
		margin: 0;
		max-width: 48ch;
		font-size: clamp(1.35rem, 2.6vw, 2rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.sub {
		margin: 8px 0 0;
		max-width: 72ch;
		min-height: 1.5em;
		color: var(--tinta2);
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 6px 24px;
		margin-top: 14px;
		color: var(--tinta2);
		font-size: 13px;
	}

	@media (max-width: 600px) {
		main {
			padding: 16px 12px 20px;
		}
	}
</style>
