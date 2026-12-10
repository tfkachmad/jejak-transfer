<script lang="ts">
	// Gambar pembuka: satu ikon satu pemain yang dilepas Inggris ke liga lain; yang pindah ke Prancis berwarna.
	import * as d3 from 'd3';
	import { onMount } from 'svelte';
	import { cacah } from '#lib/format.ts';
	import type { DataLiga } from '#lib/liga/data.ts';

	let { antarliga }: { antarliga: DataLiga } = $props();

	const ASAL = 'GB1';
	const TUJUAN = 'FR1';

	// Arus keluar Inggris ke liga lain; transfer di dalam liga Inggris tidak dihitung.
	const keluar = $derived(antarliga.arus.filter(([a, b]) => a === ASAL && b !== ASAL));
	const total = $derived(d3.sum(keluar, (f) => f[2]));
	const keTujuan = $derived(keluar.find(([, b]) => b === TUJUAN)?.[2] ?? 0);
	const ligaLain = $derived(keluar.filter(([, b]) => b !== TUJUAN).length);
	const namaTujuan = $derived(antarliga.liga.find((l) => l.id === TUJUAN)?.negara ?? TUJUAN);

	// Ikon pemain digambar sekitar titik (0, 0): kepala di atas, badan dan kaki di bawah.
	const BADAN = 'M-4.6,-3.2h9.2l2.4,7.4h-2.6l-1.2,-3.6v12.4h-2.6v-6.6h-1.2v6.6h-2.6v-12.4l-1.2,3.6h-2.6z';
	const DX = 25;
	const DY = 27;

	let lebar = $state(540);
	// Di layar sempit ikon tetap kira-kira sebesar di laptop; kisinya yang dibuat lebih sempit.
	const kolom = $derived(lebar < 440 ? 14 : 20);
	const baris = $derived(Math.ceil(total / kolom));

	// Ikon muncul satu per satu dari kiri atas ke kanan bawah saat kisi pertama kali terlihat. Bila
	// pembaca mengurangi gerak, atau skrip tidak berjalan, semua ikon langsung tampak.
	let kisi: HTMLElement;
	let tahap = $state<'diam' | 'tunggu' | 'jalan'>('diam');
	onMount(() => {
		if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		tahap = 'tunggu';
		const pengamat = new IntersectionObserver(
			([e]) => {
				if (!e.isIntersecting) return;
				tahap = 'jalan';
				pengamat.disconnect();
			},
			{ threshold: 0.3 }
		);
		pengamat.observe(kisi);
		return () => pengamat.disconnect();
	});
</script>

<figure class="kisi {tahap}" bind:clientWidth={lebar} bind:this={kisi}>
	<figcaption>
		<span class="judul">{cacah(total)} transfer keluar dari Inggris</span>
		<span class="kunci">
			<span class="tujuan"
				><svg viewBox="-8 -14 16 28" aria-hidden="true"
					><circle cy="-9" r="3.4" /><path d={BADAN} /></svg
				>{keTujuan} ke {namaTujuan}</span
			>
			<span class="lain"
				><svg viewBox="-8 -14 16 28" aria-hidden="true"
					><circle cy="-9" r="3.4" /><path d={BADAN} /></svg
				>{cacah(total - keTujuan)} ke {ligaLain} liga lain</span
			>
		</span>
	</figcaption>
	<svg
		viewBox="-12 -14 {kolom * DX} {baris * DY}"
		role="img"
		aria-label="{cacah(total)} ikon pemain, satu ikon satu transfer. {keTujuan} ikon hijau untuk transfer ke {namaTujuan}."
	>
		{#each { length: total } as _, i (i)}
			<g
				transform="translate({(i % kolom) * DX},{Math.floor(i / kolom) * DY})"
				class:tujuan={i < keTujuan}
				style:--k={i}
			>
				<circle cy="-9" r="3.4" />
				<path d={BADAN} />
			</g>
		{/each}
	</svg>
	<p class="sumber">
		Satu ikon satu transfer; pemain yang pindah dua kali dihitung dua kali. Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman.
	</p>
</figure>

<style>
	.kisi {
		margin: 0;
		min-width: 0;
		max-width: 560px;
	}

	figcaption {
		display: flex;
		flex-direction: column;
		gap: 6px;
		margin-bottom: 14px;
	}

	.judul {
		font-size: 1rem;
		font-weight: 800;
	}

	.kunci {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 20px;
		font-size: 13px;
	}

	.kunci > span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.kunci svg {
		width: 10px;
		height: 18px;
	}

	.tujuan {
		color: var(--aksen);
		font-weight: 750;
		fill: var(--aksen);
	}

	.lain {
		color: var(--tinta2);
		fill: #b9c0b4;
	}

	svg[role='img'] {
		display: block;
		width: 100%;
		height: auto;
		fill: #b9c0b4;
	}

	g.tujuan {
		fill: var(--aksen);
	}

	/* Sebelum terlihat ikon disembunyikan; begitu terlihat, tiap ikon muncul 8 ms sesudah ikon
	   sebelumnya (178 ikon, sekitar 1,4 detik). */
	.tunggu svg[role='img'] g {
		opacity: 0;
	}

	.jalan svg[role='img'] g {
		animation: muncul 320ms ease-out backwards;
		animation-delay: calc(var(--k) * 8ms);
	}

	@keyframes muncul {
		from {
			opacity: 0;
			translate: 0 -6px;
		}
	}

	.sumber {
		margin: 10px 0 0;
		color: var(--tinta2);
		font-size: 12px;
		line-height: 1.45;
	}
</style>
