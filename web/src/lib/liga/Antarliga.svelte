<script lang="ts">
	// Lima grafik antarliga yang berbagi satu liga sorotan.
	import { untrack } from 'svelte';
	import { tutupKeterangan } from './alat.ts';
	import Arus from './Arus.svelte';
	import { susunLiga, type DataBiaya, type DataLiga } from './data.ts';
	import Kuadran from './Kuadran.svelte';
	import Matriks from './Matriks.svelte';
	import type { Meta } from './Sumber.svelte';
	import './grafik.css';

	let {
		data,
		biaya,
		klub,
		meta
	}: { data: DataLiga; biaya: DataBiaya; klub: number; meta: Meta } = $props();

	const isi = untrack(() => susunLiga(data, biaya));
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
	<Matriks {isi} {klub} {meta} bind:sorot />
	<Arus {isi} {meta} bind:sorot />
	<Kuadran {isi} {meta} bind:sorot />
</div>
