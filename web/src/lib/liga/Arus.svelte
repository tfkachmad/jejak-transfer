<script lang="ts">
	// Chord, Sankey, dan arc untuk arus terbesar, diatur satu penggeser.
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import { cacah } from '#lib/format.ts';
	import { ikutiLebar, keAlamat } from './alat.ts';
	import { arc, chord, sankey, type Penyorot } from './arus.ts';
	import { judulArus, pilihanArus, type IsiLiga } from './data.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import PilihSorot from './PilihSorot.svelte';
	import Sumber, { type Meta } from './Sumber.svelte';

	let {
		isi,
		meta,
		sorot = $bindable()
	}: { isi: IsiLiga; meta: Meta; sorot: number | null } = $props();

	const pilihan = untrack(() => pilihanArus(isi.arus.length));
	let langkah = $state(pilihan.indexOf(40));
	const n = $derived(pilihan[langkah]);
	const data = $derived(isi.besar.slice(0, n));
	const urut = $derived(
		isi.urut.komunitas.filter((i) => data.some((f) => f[0] === i || f[1] === i))
	);
	const judul = $derived(judulArus(isi, data));
	const total = $derived(d3.sum(isi.arus, (f) => f[2]));
	const tanpaArus = $derived(
		sorot !== null && !urut.includes(sorot)
			? `${isi.liga[sorot].negara} tidak punya arus di antara ${n} terbesar. Naikkan jumlah arusnya.`
			: ''
	);
	const porsi = $derived(Math.round((d3.sum(data, (f) => f[2]) / total) * 100));
	// Arus berjumlah sama di batas bawah hanya ikut sebagian.
	const seri = $derived(n < isi.arus.length && isi.besar[n][2] === isi.besar[n - 1][2]);

	const wadah: HTMLDivElement[] = [];
	const bagian: HTMLElement[] = [];
	const lebar = $state([0, 0, 0]);
	const pilih = (i: number) => (sorot = i === sorot ? null : i);

	// Tiap grafik digambar ulang bila datanya atau lebarnya berubah; sorotan tidak menggambar ulang.
	[chord, sankey, arc].forEach((gambar, k) => {
		let terapkan = $state.raw<Penyorot>();
		$effect(() => {
			if (!lebar[k]) return;
			terapkan = gambar(wadah[k], { liga: isi.liga, data, urut, pilih });
			keAlamat(bagian[k]);
		});
		$effect(() => terapkan?.(sorot));
	});

	onMount(() => {
		const berhenti = wadah.map((w, k) => ikutiLebar(w, (l) => (lebar[k] = l)));
		return () => berhenti.forEach((b) => b());
	});
</script>

<section class="bagian" id="chord" bind:this={bagian[0]} aria-labelledby="judul-chord">
	<h2 id="judul-chord">{judul[0]}</h2>
	<div class="alat">
		<label class="grup">
			<span>Arus terbesar yang digambar di chord, Sankey, dan arc: <b>{n}</b></span>
			<input
				type="range"
				min="0"
				max={pilihan.length - 1}
				step="1"
				aria-valuetext="{n} arus"
				bind:value={langkah}
			/>
		</label>
		<PilihSorot {isi} bind:sorot />
	</div>
	<p class="kecil" aria-live="polite">
		{n === isi.arus.length ? 'Semua ' : ''}{n} arus, {porsi}% dari {cacah(total)} transfer antarliga.
		{#if seri}
			Di batas bawah ada beberapa arus berisi {isi.besar[n][2]} transfer; hanya sebagian yang ikut.
		{/if}
		{tanpaArus}
	</p>
	<div class="gambar" bind:this={wadah[0]} role="img" aria-labelledby="judul-chord"></div>
	<LegendaKonf label="Warna pita menurut liga asal" />
	<p class="banding">
		Chord memperlihatkan seberapa besar bagian tiap liga dari seluruh arus. Mata panah menunjuk liga
		tujuan, tetapi pita yang bersilangan di tengah sulit diikuti dan lebarnya sulit dibandingkan.
	</p>
	<Sumber {meta}>
		Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman. Liga disebut dengan nama negaranya.
	</Sumber>
</section>

<section class="bagian" id="sankey" bind:this={bagian[1]} aria-labelledby="judul-sankey">
	<h2 id="judul-sankey">{judul[1]}</h2>
	{#if tanpaArus}<p class="kecil">{tanpaArus}</p>{/if}
	<div class="gambar atas" bind:this={wadah[1]} role="img" aria-labelledby="judul-sankey"></div>
	<LegendaKonf label="Warna pita menurut liga asal" />
	<p class="banding">
		Sankey paling jelas untuk arah: kiri melepas, kanan merekrut. Kekurangannya, satu liga muncul
		dua kali sehingga hubungan timbal balik tidak terlihat sebagai satu hubungan.
	</p>
	<details>
		<summary>Tampilkan angka arus yang digambar</summary>
		<div class="daftar">
			<table>
				<thead>
					<tr>
						<th scope="col">Dari</th>
						<th scope="col">Ke</th>
						<th scope="col">Transfer</th>
					</tr>
				</thead>
				<tbody>
					{#each data as f (`${f[0]},${f[1]}`)}
						<tr>
							<td>{isi.liga[f[0]].negara}</td>
							<td>{isi.liga[f[1]].negara}</td>
							<td>{f[2]}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
	<Sumber {meta}>
		Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman. Liga disebut dengan nama negaranya.
	</Sumber>
</section>

<section class="bagian" id="arc" bind:this={bagian[2]} aria-labelledby="judul-arc">
	<h2 id="judul-arc">{judul[2]}</h2>
	{#if tanpaArus}<p class="kecil">{tanpaArus}</p>{/if}
	<div class="gambar atas" bind:this={wadah[2]} role="img" aria-labelledby="judul-arc"></div>
	<p class="legenda">
		Busur atas: arus menuju liga di sebelah kanan. Busur bawah: arus menuju liga di sebelah kiri. Di
		layar sempit: kanan berarti ke bawah, kiri berarti ke atas.
	</p>
	<LegendaKonf label="Warna busur menurut liga asal" />
	<p class="banding">
		Arc memakai urutan liga yang sama dengan matriks, sehingga liga yang menjadi muara terlihat dari
		banyaknya busur yang datang. Busur panjang mendominasi pandangan walaupun belum tentu paling
		besar.
	</p>
	<Sumber {meta}>
		Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman. Liga disebut dengan nama negaranya.
	</Sumber>
</section>

<style>
	.gambar {
		min-height: 360px;
	}

	.atas {
		margin-top: 12px;
	}

	.daftar {
		max-width: 560px;
		max-height: 360px;
		overflow: auto;
	}
</style>
