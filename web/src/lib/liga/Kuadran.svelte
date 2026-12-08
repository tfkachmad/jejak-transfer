<script lang="ts">
	// Saldo pemain lawan saldo uang tiap liga, dengan rincian aliran uang liga yang dipilih.
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { cacah } from '#lib/format.ts';
	import { ikutiLayar, ikutiLebar, keAlamat } from './alat.ts';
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

	let mode = $state<Mode>('pemain');
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatKuadran>>();

	const inggris = untrack(() => isi.liga.findIndex((l) => l.id === 'GB1'));
	// Selama diatur cerita, sorotan hanya berlaku di grafik ini: kalau ikut dibagi ke grafik di atas,
	// tingginya berubah dan teks yang sedang dibaca terdorong. `undefined` berarti ikut pilihan pembaca.
	let cerita = $state<number | null>();
	const disorot = $derived(cerita === undefined ? sorot : cerita);
	// Pilihan liga dari grafik mana pun mengambil alih dari cerita.
	$effect(() => {
		void sorot;
		cerita = undefined;
	});

	const judul = $derived(judulKuadran(isi, mode));
	const tabel = $derived([...isi.liga].sort((a, b) => b.uang - a.uang));
	const tanpaBiaya = $derived(
		Math.round((1 - d3.sum(isi.arus, (f) => f[3]) / d3.sum(isi.arus, (f) => f[2])) * 100)
	);
	/** Tiga liga dengan uang terbanyak; `ujung` 0 berarti asal pemain, 1 berarti tujuannya. */
	const uang = (ujung: 0 | 1) =>
		isi.arus
			.filter((f) => f[ujung === 0 ? 1 : 0] === disorot && f[4] > 0)
			.sort((a, b) => b[4] - a[4])
			.slice(0, 3)
			.map((f) => ({ liga: isi.liga[f[ujung]].negara, biaya: juta(f[4] / 1e6) }));
	function setel(i: number | null) {
		cerita = undefined;
		sorot = i;
	}
	const pilih = (i: number) => setel(i === disorot ? null : i);

	const tujuanUang = untrack(() =>
		isi.arus
			.filter((f) => f[1] === inggris && f[4] > 0)
			.sort((a, b) => b[4] - a[4])
			.slice(0, 3)
			.map((f) => `${isi.liga[f[0]].negara} (${juta(f[4] / 1e6)})`)
	);
	const LANGKAH = untrack(() => [
		{
			nama: 'Dihitung per pemain',
			isi: 'Setiap tanda satu liga. Di kiri nol, liga yang lebih banyak melepas daripada merekrut. Inggris paling jauh di kiri, jadi sekilas tampak sebagai penjual terbesar.'
		},
		{
			nama: 'Tambahkan uangnya',
			isi: 'Sumbu tegak menunjukkan uang diterima dikurangi dibayar. Inggris jatuh jauh ke bawah: pemain yang pergi banyak, tetapi yang datang jauh lebih mahal. Prancis paling banyak menerima.'
		},
		{
			nama: 'Ke mana uang Inggris pergi',
			isi: `Inggris membayar ${juta(isi.liga[inggris].belanja)} ke liga lain, paling banyak ke ${tujuanUang.join(', ')}. Sekarang giliran Anda: pilih liga lain.`
		}
	]);

	function ganti(i: number) {
		mode = i === 0 ? 'pemain' : 'uang';
		cerita = i === 2 ? inggris : null;
	}

	function gambar() {
		const sisa = innerWidth < 900 ? innerHeight * 0.5 : innerHeight - 340;
		grafik = buatKuadran(wadah, isi.liga, pilih, sisa);
	}

	onMount(() => {
		// Tautan ke bagian ini harus menampilkan grafik lengkapnya, bukan langkah pertama cerita.
		if (location.hash === '#pemain-uang') mode = 'uang';
		const berhenti = ikutiLebar(wadah, () => {
			gambar();
			keAlamat(bagian);
		});
		const lepas = ikutiLayar(gambar);
		return () => {
			berhenti();
			lepas();
		};
	});
	$effect(() => grafik?.susun(mode));
	$effect(() => grafik?.sorot(disorot));
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (cerita = undefined)} />

<section class="bagian" id="pemain-uang" bind:this={bagian} aria-labelledby="judul-kuadran">
	<Cerita langkah={LANGKAH} onganti={ganti}>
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
			<PilihSorot {isi} bind:sorot={() => disorot, setel} />
		</div>
		<div class="gambar" bind:this={wadah} role="img" aria-labelledby="judul-kuadran"></div>
		<div class="rincian" aria-live="polite">
			{#if disorot === null}
				<p>Klik atau ketuk satu liga untuk melihat ke mana uangnya mengalir.</p>
			{:else}
				{@const l = isi.liga[disorot]}
				<p><b>{l.negara}</b>: membayar {juta(l.belanja)}, menerima {juta(l.pendapatan)}.</p>
				{#each [['Dibayar ke', uang(0)], ['Diterima dari', uang(1)]] as const as [kepala, daftar] (kepala)}
					<p>
						{kepala}: {daftar.map((u) => `${u.liga} ${u.biaya}`).join(', ') || 'tidak ada'}.
					</p>
				{/each}
			{/if}
		</div>
		<LegendaKonf label="Konfederasi" />
		<Sumber {meta}>
			Pemain dan uang antarliga musim 2025/26. Uang hanya dari transfer yang biayanya tercatat; {cacah(
				tanpaBiaya
			)}% transfer antarliga tidak berbayar atau biayanya tidak diketahui.
		</Sumber>
	</Cerita>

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
</section>

<style>
	.gambar {
		min-height: 340px;
	}

	/* Tingginya tetap, agar memilih liga tidak menggeser teks cerita. */
	.rincian {
		min-height: 4.5em;
		margin-top: 4px;
		font-size: 13px;
	}
</style>
