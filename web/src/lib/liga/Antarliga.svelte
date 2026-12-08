<script lang="ts">
	// Dua bab antarliga yang berbagi satu liga sorotan.
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import Bab from '#lib/cerita/Bab.svelte';
	import { cacah } from '#lib/format.ts';
	import { tutupKeterangan } from './alat.ts';
	import CeritaArus from './CeritaArus.svelte';
	import { susunLiga, type DataBiaya, type DataLiga } from './data.ts';
	import Kuadran from './Kuadran.svelte';
	import type { Meta } from './Sumber.svelte';
	import './grafik.css';

	let {
		data,
		biaya,
		transfer,
		meta
	}: { data: DataLiga; biaya: DataBiaya; transfer: number; meta: Meta } = $props();

	const isi = untrack(() => susunLiga(data, biaya));
	const lintas = d3.sum(isi.arus, (f) => f[2]);
	let sorot = $state<number | null>(null);
	let wadah: HTMLDivElement;
</script>

<svelte:window
	onkeydown={(e) => {
		// Setelah mengklik grafik, fokus ada di body.
		const dari = e.target as Node;
		if (e.key !== 'Escape' || !(dari === document.body || wadah.contains(dari))) return;
		sorot = null;
		tutupKeterangan();
	}}
/>

<div bind:this={wadah}>
	<Bab id="bab-arus" judul="Ke mana pemain berpindah?">
		Nilai menumpuk di Eropa, terutama di Inggris. Sekarang pergerakannya: dari {cacah(transfer)} transfer
		musim 2025/26, {cacah(lintas)} melintasi liga. Arus yang sama bisa digambar dengan empat cara.
	</Bab>
	<CeritaArus {isi} {meta} bind:sorot />
	<Bab id="bab-uang" judul="Siapa penjual, siapa pembeli?">
		Arus tadi menunjukkan arah, belum untung ruginya. Hitung dulu orangnya, lalu uangnya. Jawabannya
		berbalik.
	</Bab>
	<Kuadran {isi} {meta} bind:sorot />
</div>
