<script lang="ts">
	// Dua bab antarliga yang berbagi satu liga sorotan.
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import Bab from '#lib/cerita/Bab.svelte';
	import Sambung from '#lib/cerita/Sambung.svelte';
	import { cacah } from '#lib/format.ts';
	import { tutupKeterangan } from './alat.ts';
	import CeritaArus from './CeritaArus.svelte';
	import { juta, susunLiga, type DataBiaya, type DataLiga } from './data.ts';
	import Kuadran from './Kuadran.svelte';
	import './grafik.css';

	let {
		data,
		biaya,
		transfer
	}: { data: DataLiga; biaya: DataBiaya; transfer: number } = $props();

	const isi = untrack(() => susunLiga(data, biaya));
	const lintas = d3.sum(isi.arus, (f) => f[2]);
	// Penutup tiap bab dihitung dari data yang sama dengan grafiknya.
	const tutup = untrack(() => {
		const inggris = isi.liga.find((l) => l.id === 'GB1')!;
		const [asal, tujuan, n] = isi.besar[0];
		const pen = isi.liga.reduce((a, l) => (l.uang > a.uang ? l : a));
		const lepas = d3.rollup(isi.arus, (v) => d3.sum(v, (f) => f[2]), (f) => f[0]);
		const pelepas = d3.greatest(lepas, ([, n]) => n)![0];
		return {
			arus:
				isi.liga[asal].id === 'GB1' && isi.liga[pelepas].id === 'GB1'
					? `Inggris melepas pemain paling banyak, dan rute paling ramainya ke ${isi.liga[tujuan].negara}: ${n} pemain.`
					: `Rute paling ramai musim ini: ${isi.liga[asal].negara} ke ${isi.liga[tujuan].negara}, ${n} pemain.`,
			uang: `Inggris membayar bersih ${juta(-inggris.uang)}, sedangkan ${pen.negara} menerima bersih ${juta(pen.uang)} dari penjualan pemainnya.`,
			tanyaUang: `Liga hanyalah ringkasan. Klub mana yang menyambungkan pasar-pasar ini, termasuk ${pen.negara} yang menerima uang dan jalur ${isi.liga[isi.besar[1][0]].negara} ke ${isi.liga[isi.besar[1][1]].negara}?`
		};
	});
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
		Dari {cacah(transfer)} transfer musim 2025/26, {cacah(lintas)} melintasi liga. Ikuti yang keluar dari
		Inggris.
	</Bab>
	<CeritaArus {isi} bind:sorot />
	<Sambung tahu={tutup.arus} tanya="Kalau Inggris melepas sebanyak itu, mengapa uangnya tetap keluar?" />
	<Bab id="bab-uang" judul="Siapa penjual, siapa pembeli?">
		Arus tadi menunjukkan arah, belum untung ruginya. Hitung dulu orangnya, lalu uangnya.
	</Bab>
	<Kuadran {isi} bind:sorot />
	<Sambung
		tahu={tutup.uang}
		tanya={tutup.tanyaUang}
	/>
</div>
