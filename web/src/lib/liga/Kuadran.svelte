<script lang="ts">
	// Saldo pemain lawan saldo uang tiap liga, dengan rincian aliran uang liga yang dipilih.
	import * as d3 from 'd3';
	import { onMount } from 'svelte';
	import { cacah } from '#lib/format.ts';
	import { ikutiLebar, keAlamat } from './alat.ts';
	import { judulKuadran, juta, tanda, tandaJuta, type IsiLiga, type Mode } from './data.ts';
	import { buatKuadran } from './kuadran.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import PilihSorot from './PilihSorot.svelte';
	import Sumber, { type Meta } from './Sumber.svelte';

	let {
		isi,
		meta,
		sorot = $bindable()
	}: { isi: IsiLiga; meta: Meta; sorot: number | null } = $props();

	const MODE: [Mode, string][] = [
		['uang', 'Pemain dan uang'],
		['pemain', 'Pemain saja']
	];

	let mode = $state<Mode>('uang');
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatKuadran>>();

	const judul = $derived(judulKuadran(isi, mode));
	const tabel = $derived([...isi.liga].sort((a, b) => b.uang - a.uang));
	const tanpaBiaya = $derived(
		Math.round((1 - d3.sum(isi.arus, (f) => f[3]) / d3.sum(isi.arus, (f) => f[2])) * 100)
	);
	/** Tiga liga dengan uang terbanyak; `ujung` 0 berarti asal pemain, 1 berarti tujuannya. */
	const uang = (ujung: 0 | 1) =>
		isi.arus
			.filter((f) => f[ujung === 0 ? 1 : 0] === sorot && f[4] > 0)
			.sort((a, b) => b[4] - a[4])
			.slice(0, 3)
			.map((f) => ({ liga: isi.liga[f[ujung]].negara, biaya: juta(f[4] / 1e6) }));
	const pilih = (i: number) => (sorot = i === sorot ? null : i);

	onMount(() =>
		ikutiLebar(wadah, () => {
			grafik = buatKuadran(wadah, isi.liga, pilih);
			keAlamat(bagian);
		})
	);
	$effect(() => grafik?.susun(mode));
	$effect(() => grafik?.sorot(sorot));
</script>

<section class="bagian" id="pemain-uang" bind:this={bagian} aria-labelledby="judul-kuadran">
	<h2 id="judul-kuadran">{judul}</h2>
	<div class="alat">
		<div class="grup">
			<span>Yang dihitung</span>
			<div class="pil" role="group" aria-label="Yang dihitung">
				{#each MODE as [kunci, nama] (kunci)}
					<button type="button" aria-pressed={mode === kunci} onclick={() => (mode = kunci)}>
						{nama}
					</button>
				{/each}
			</div>
		</div>
		<PilihSorot {isi} bind:sorot />
	</div>
	<div class="gambar" bind:this={wadah} role="img" aria-labelledby="judul-kuadran"></div>
	<LegendaKonf label="Konfederasi" />

	<div class="rincian" aria-live="polite">
		{#if sorot === null}
			<p>Pilih satu liga (klik titiknya) untuk melihat ke mana uangnya mengalir.</p>
		{:else}
			{@const l = isi.liga[sorot]}
			<h3 class="utama">{l.negara}</h3>
			<p>Pemain {tanda(l.saldo)}. Membayar {juta(l.belanja)}, menerima {juta(l.pendapatan)}.</p>
			<div class="dua">
				{#each [['Paling banyak dibayar ke', uang(0)], ['Paling banyak diterima dari', uang(1)]] as const as [kepala, daftar] (kepala)}
					<div>
						<h3>{kepala}</h3>
						<ol>
							{#each daftar as u (u.liga)}
								<li><span>{u.liga}</span><b>{u.biaya}</b></li>
							{:else}
								<li><span>Tidak ada</span></li>
							{/each}
						</ol>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<details>
		<summary>Tampilkan angka {isi.liga.length} liga</summary>
		<div class="gulir">
			<table>
				<thead>
					<tr>
						<th scope="col">Liga</th>
						<th scope="col">Saldo pemain</th>
						<th scope="col">Dibayar</th>
						<th scope="col">Diterima</th>
						<th scope="col">Saldo uang</th>
					</tr>
				</thead>
				<tbody>
					{#each tabel as l (l.id)}
						<tr>
							<th scope="row">{l.negara}</th>
							<td>{tanda(l.saldo)}</td>
							<td>{juta(l.belanja)}</td>
							<td>{juta(l.pendapatan)}</td>
							<td>{tandaJuta(l.uang)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
	<Sumber {meta}>
		Pemain dan uang antarliga musim 2025/26. Uang hanya dari transfer yang biayanya tercatat; {cacah(
			tanpaBiaya
		)}% transfer antarliga tidak berbayar atau biayanya tidak diketahui.
	</Sumber>
</section>

<style>
	.gambar {
		min-height: 500px;
	}

	.rincian {
		max-width: 640px;
		margin-top: 10px;
		font-size: 14px;
	}

	.dua {
		display: flex;
		flex-wrap: wrap;
		gap: 0 32px;
	}

	.dua > div {
		flex: 1 1 240px;
	}
</style>
