<script lang="ts">
	// Matriks asal-tujuan, teknik jaringan kedua di samping node-link.
	import { onMount } from 'svelte';
	import { cacah } from '#lib/format.ts';
	import { ikutiLebar, keAlamat } from './alat.ts';
	import { judulMatriks, tanda, type Arus, type IsiLiga, type Urutan } from './data.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import { buatMatriks, warnaSel } from './matriks.ts';
	import PilihSorot from './PilihSorot.svelte';
	import Sumber, { type Meta } from './Sumber.svelte';

	let {
		isi,
		klub,
		meta,
		sorot = $bindable()
	}: { isi: IsiLiga; klub: number; meta: Meta; sorot: number | null } = $props();

	const URUTAN: [Urutan, string][] = [
		['komunitas', 'Komunitas'],
		['volume', 'Volume'],
		['abjad', 'Abjad']
	];

	let urutan = $state<Urutan>('komunitas');
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatMatriks>>();

	const judul = $derived(judulMatriks(isi, urutan));
	const padat = $derived(isi.arus.length / (isi.liga.length * (isi.liga.length - 1)));
	const pita = $derived(
		`linear-gradient(90deg, ${[1, 8, 20, isi.maks].map(warnaSel(isi.maks)).join(', ')})`
	);
	const lima = (ujung: 0 | 1) =>
		isi.besar.filter((f: Arus) => f[ujung] === sorot).slice(0, 5);
	const pilih = (i: number) => (sorot = i === sorot ? null : i);

	onMount(() =>
		ikutiLebar(wadah, () => {
			grafik = buatMatriks(wadah, isi, pilih);
			keAlamat(bagian);
		})
	);
	$effect(() => grafik?.susun(isi.urut[urutan], urutan === 'komunitas'));
	$effect(() => grafik?.sorot(sorot));
</script>

<section class="bagian" id="matriks-liga" bind:this={bagian} aria-labelledby="judul-matriks">
	<h2 id="judul-matriks">{judul}</h2>
	<p class="sub">
		{cacah(klub)} klub diringkas menjadi {isi.liga.length} liga. Jaringannya padat ({Math.round(
			padat * 100
		)}% dari semua pasangan liga terisi), sehingga tabel lebih terbaca daripada garis.
	</p>
	<div class="alat">
		<div class="grup">
			<span>Urutan liga</span>
			<div class="pil" role="group" aria-label="Urutan liga">
				{#each URUTAN as [kunci, nama] (kunci)}
					<button type="button" aria-pressed={urutan === kunci} onclick={() => (urutan = kunci)}>
						{nama}
					</button>
				{/each}
			</div>
		</div>
		<PilihSorot {isi} bind:sorot />
	</div>

	<div class="baris">
		<div
			class="matriks"
			bind:this={wadah}
			role="img"
			aria-label="Matriks transfer antarliga, baris liga asal dan kolom liga tujuan. Angka tiap liga muncul di samping lewat pilihan Sorot liga."
		></div>
		<div class="panel" aria-live="polite">
			{#if sorot === null}
				<h3>Cara membaca</h3>
				<p>
					Tiap kotak adalah pemain yang pindah dari liga di baris ke liga di kolom. Makin gelap,
					makin banyak. Angka ditulis mulai 10 transfer. Kotak abu-abu di diagonal tidak dihitung.
				</p>
				<p>
					{#if urutan === 'komunitas'}Garis tebal membungkus liga yang berada dalam satu komunitas.{/if}
					Klik nama liga untuk menyorotnya di semua grafik antarliga.
				</p>
				<div class="skala">
					<span>1</span><i style:background={pita} aria-hidden="true"></i><span
						>{isi.maks} transfer</span
					>
				</div>
			{:else}
				{@const l = isi.liga[sorot]}
				<h3 class="utama">{l.negara}</h3>
				<p>{cacah(l.volume)} transfer antarliga, saldo {tanda(l.saldo)} pemain.</p>
				<h3>Paling banyak melepas ke</h3>
				<ol>
					{#each lima(0) as f (f[1])}
						<li><span>{isi.liga[f[1]].negara}</span><b>{f[2]}</b></li>
					{/each}
				</ol>
				<h3>Paling banyak merekrut dari</h3>
				<ol>
					{#each lima(1) as f (f[0])}
						<li><span>{isi.liga[f[0]].negara}</span><b>{f[2]}</b></li>
					{/each}
				</ol>
			{/if}
		</div>
	</div>

	<LegendaKonf label="Tanda di samping nama" />
	<Sumber {meta}>
		Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman. Liga disebut dengan nama negaranya.
	</Sumber>
</section>

<style>
	.baris {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		gap: 20px 36px;
	}

	.matriks {
		display: flex;
		flex: 0 1 880px;
		min-width: 0;
		min-height: 620px;
	}

	.matriks > :global(svg) {
		flex: none;
	}

	.matriks > :global(.gulirm) {
		min-width: 0;
		overflow-x: auto;
	}

	.panel {
		flex: 1 1 260px;
		max-width: 360px;
		padding-top: 8px;
		color: var(--tinta2);
		font-size: 14px;
	}

	.panel p + p {
		margin-top: 8px;
	}

	.skala {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 12px;
	}

	.skala i {
		width: 140px;
		height: 10px;
		border-radius: 5px;
	}
</style>
