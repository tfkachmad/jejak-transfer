<script module lang="ts">
	export type Langkah = {
		/** Judul langkah, berupa temuan. */
		nama: string;
		/** Penjelasan langkah. */
		isi: string;
	};

	// Angka di judul langkah: persen, euro beserta satuannya, dan bilangan biasa (termasuk 2025/26).
	const ANGKA = /(€?\d+(?:[.,/]\d+)*(?:\s?%|\s(?:miliar|juta|ribu))?)/;

	/** Judul dipecah menjadi teks dan angka, agar angkanya bisa disorot seperti papan skor. */
	export function pecahAngka(judul: string) {
		return judul.split(ANGKA).map((teks, i) => ({ teks, angka: i % 2 === 1 }));
	}
</script>

<script lang="ts">
	// Cerita satu bab: teks langkah dan grafik yang berubah mengikuti langkah aktif.
	// Layar lebar: teks bergulir di samping grafik yang menempel (Scrollama).
	// Layar sempit atau pendek: grafik tidak menempel; langkah dipilih lewat tombol di bawah grafik.
	import scrollama from 'scrollama';
	import { onMount, tick, type Snippet } from 'svelte';
	import { sedangDiarahkan } from './gulir.ts';
	import { KUERI_TOMBOL } from './layar.ts';

	let {
		kunci,
		langkah,
		onganti,
		children
	}: {
		/**
		 * Nama bab untuk alamat, misalnya "uang". Alamat ?langkah=uang-2 membuka langkah kedua bab itu,
		 * berguna saat menyunting satu keadaan grafik.
		 */
		kunci: string;
		langkah: Langkah[];
		/** Dipanggil saat langkah aktif berganti, juga saat menggulir balik. */
		onganti: (i: number) => void;
		children: Snippet;
	} = $props();

	let aktif = $state(0);
	// true di layar sempit atau pendek: langkah dipilih lewat tombol, bukan guliran.
	let tombol = $state(false);
	let akar: HTMLDivElement;
	let daftar: HTMLOListElement;

	function langkahKe(i: number) {
		if (i < 0 || i >= langkah.length || i === aktif) return;
		aktif = i;
		onganti(i);
	}

	/** Membuka langkah yang diminta alamat ?langkah=<kunci>-<nomor>, dengan nomor mulai dari 1. */
	async function bukaDariAlamat() {
		const cocok = new URLSearchParams(location.search).get('langkah')?.match(/^(.+)-(\d+)$/);
		if (!cocok || cocok[1] !== kunci) return;
		const i = Math.min(langkah.length, Math.max(1, Number(cocok[2]))) - 1;
		aktif = i;
		onganti(i);
		await tick();
		// Tunggu grafik di atasnya selesai mengatur tinggi, baru menggulir.
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				if (tombol) akar.scrollIntoView();
				else (daftar.children[i] as HTMLElement).scrollIntoView({ block: 'center' });
			})
		);
	}

	onMount(() => {
		const kecil = matchMedia(KUERI_TOMBOL);
		let pengamat: ReturnType<typeof scrollama> | undefined;
		const pasang = () => {
			pengamat?.destroy();
			pengamat = undefined;
			tombol = kecil.matches;
			if (tombol) return;
			pengamat = scrollama();
			pengamat
				.setup({ step: [...daftar.children] as HTMLElement[], offset: 0.6 })
				.onStepEnter(({ index }) => {
					if (index === aktif) return;
					aktif = index;
					if (!sedangDiarahkan()) onganti(index);
				});
		};
		pasang();
		bukaDariAlamat();
		kecil.addEventListener('change', pasang);
		return () => {
			kecil.removeEventListener('change', pasang);
			pengamat?.destroy();
		};
	});
</script>

<div class="cerita" class:tombol data-kunci={kunci} bind:this={akar}>
	<div class="tempel">
		{@render children()}
		{#if tombol}
			<div class="langkah">
				<div class="kendali">
					<button type="button" disabled={aktif === 0} onclick={() => langkahKe(aktif - 1)}>
						<span aria-hidden="true">←</span> Sebelumnya
					</button>
					<span class="ke" aria-hidden="true">
						{#each langkah as l, i (l.nama)}<i class:kini={i === aktif}></i>{/each}
						<small>{aktif + 1} dari {langkah.length}</small>
					</span>
					<button
						type="button"
						disabled={aktif === langkah.length - 1}
						onclick={() => langkahKe(aktif + 1)}
					>
						Berikutnya <span aria-hidden="true">→</span>
					</button>
				</div>
				<div class="teks" aria-live="polite">
					<h3>
						<span class="nomor">Langkah {aktif + 1} dari {langkah.length}.</span>
						{#each pecahAngka(langkah[aktif].nama) as b, k (k)}{#if b.angka}<span class="angka">{b.teks}</span>{:else}{b.teks}{/if}{/each}
					</h3>
					<p>{langkah[aktif].isi}</p>
				</div>
			</div>
		{/if}
	</div>
	<ol bind:this={daftar}>
		{#each langkah as l, i (l.nama)}
			<li class:aktif={i === aktif} aria-current={i === aktif ? 'step' : undefined}>
				<div class="tiket">
					<h3>
						{#each pecahAngka(l.nama) as b, k (k)}{#if b.angka}<span class="angka">{b.teks}</span>{:else}{b.teks}{/if}{/each}
					</h3>
					<p>{l.isi}</p>
				</div>
			</li>
		{/each}
	</ol>
</div>

<style>
	.cerita {
		display: grid;
		grid-template-columns: minmax(230px, 270px) minmax(0, 1fr);
		gap: 0 28px;
	}

	.tempel {
		grid-area: 1 / 2;
		display: flex;
		flex-direction: column;
		position: sticky;
		top: 0;
		align-self: start;
		min-width: 0;
		padding: 12px 0 6px;
		/* Panel diam di layar, jadi peramban harus berpatokan pada teks saat isi di atas berubah tinggi. */
		overflow-anchor: none;
	}

	/* Judul dan tombol dipadatkan agar grafik yang menempel muat di layar laptop. */
	.tempel > :global(h2) {
		font-size: clamp(1.15rem, 1.9vw, 1.5rem);
	}

	.tempel > :global(.alat) {
		margin: 8px 0 4px;
	}

	.tempel :global(.pil button) {
		padding: 5px 11px;
		font-size: 13px;
	}

	.tempel > :global(footer) {
		margin-top: 6px;
		font-size: 12px;
	}

	ol {
		grid-area: 1 / 1;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.cerita li {
		padding: 0;
		border: 0;
		display: flex;
		align-items: center;
		min-height: 85vh;
	}

	/* Langkah pertama sudah aktif sebelum panel menempel di atas layar (titik pemicu 60% tinggi
	   layar). Ruang di bawah kartunya membuat langkah ini tetap aktif sekitar sepertiga layar lagi
	   sesudah grafiknya terlihat utuh, jadi grafik pertama tidak langsung berganti. */
	.cerita li:first-child {
		align-items: flex-start;
		padding-top: 18vh;
		/* Ruang tambahan masuk ke tinggi, bukan ke padding bawah: kartu yang menempel hanya bisa
		   bergerak di dalam area isi langkah. */
		min-height: 95vh;
	}

	/* Kartu langkah pertama ikut menempel di tengah layar selama langkahnya masih aktif, jadi tidak
	   hilang ke atas sementara grafiknya masih sama. */
	.cerita li:first-child > div {
		position: sticky;
		top: 30vh;
	}

	/* Panel mengisi hampir setinggi layar, jadi langkah terakhir diberi ruang setinggi layar penuh:
	   saat teksnya di tengah layar, akhir bab belum mendorong judul grafik keluar dari atas layar. */
	.cerita li:last-child {
		min-height: 100vh;
	}

	/* Kartu langkah berbentuk tiket pertandingan: judul dan isi dipisah garis sobek, dengan lubang
	   setengah lingkaran di kedua tepi. Lubangnya diisi warna latar halaman dan bertepi sewarna kartu. */
	.cerita li > div {
		--tepi: var(--garis);
		width: 100%;
		overflow: hidden;
		border: 1px solid var(--tepi);
		border-radius: 12px;
		color: var(--tinta2);
	}

	.cerita li.aktif > div {
		--tepi: var(--tinta);
		background: #fff;
		color: var(--tinta);
	}

	.tiket h3 {
		padding: 16px 18px 12px;
	}

	.tiket p {
		position: relative;
		padding: 12px 18px 16px;
		border-top: 2px dashed #b9bfb4;
	}

	.tiket p::before,
	.tiket p::after {
		content: '';
		position: absolute;
		top: -10px;
		width: 18px;
		height: 18px;
		border: 1px solid var(--tepi);
		border-radius: 50%;
		background: var(--latar);
	}

	.tiket p::before {
		left: -10px;
	}

	.tiket p::after {
		right: -10px;
	}

	/* Angka penting di judul ditulis seperti angka papan skor: emas di atas kotak gelap. */
	.angka {
		padding: 0 0.28em;
		border-radius: 4px;
		background: var(--tinta);
		color: var(--emas);
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
		box-decoration-break: clone;
	}

	.cerita li:not(.aktif) .angka {
		background: var(--tinta2);
		color: var(--emas-muda);
	}

	.cerita h3 {
		margin: 0;
		color: inherit;
		font-size: 1.05rem;
		font-weight: 800;
		line-height: 1.25;
		text-wrap: balance;
	}

	p {
		margin: 0;
		text-wrap: pretty;
	}

	/* --- Tombol langkah (layar sempit atau pendek) --------------------------------- */

	/*
	 * Urutan di layar: judul, legenda, grafik, tombol dan teks langkah, lalu alat grafik dan sumber.
	 * Dengan begitu judul, grafik, dan tombol muat dalam satu layar ponsel.
	 */
	.tombol {
		display: block;
	}

	.tombol .tempel {
		position: static;
	}

	.tombol ol {
		display: none;
	}

	.tombol .tempel > :global(*) {
		order: 3;
	}

	.tombol .tempel > :global(h2),
	.tombol .tempel > :global(.sub) {
		order: 0;
	}

	.tombol .tempel > :global(.legenda),
	.tombol .tempel > :global(.status),
	.tombol .tempel > :global(.penjelas) {
		order: 1;
		margin: 2px 0 4px;
		font-size: 11.5px;
	}

	/* Keterangan dan legenda bab perpindahan dibungkus .penjelas; isinya ikut dipadatkan. */
	.tombol .tempel > :global(.penjelas) :global(.legenda),
	.tombol .tempel > :global(.penjelas) :global(.status) {
		margin: 2px 0 4px;
		font-size: 11.5px;
	}

	.tombol .tempel > .langkah {
		order: 4;
		margin-top: 10px;
	}

	.tombol .tempel > :global(.alat) {
		order: 5;
		margin-top: 14px;
	}

	.tombol .tempel > :global(footer) {
		order: 6;
		margin-top: 8px;
		font-size: 11.5px;
	}

	.kendali {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 8px;
	}

	.kendali button {
		min-height: 44px;
		padding: 0 14px;
		border: 1px solid var(--tinta);
		border-radius: 999px;
		background: var(--tinta);
		color: var(--latar);
		font: 600 14px var(--huruf);
		cursor: pointer;
	}

	/* Ponsel sangat sempit (320 piksel): tombol tetap satu baris. */
	@media (max-width: 359px) {
		.kendali button {
			padding: 0 10px;
			font-size: 13px;
			white-space: nowrap;
		}

		.kendali {
			gap: 4px;
		}
	}

	.kendali button:disabled {
		border-color: var(--garis);
		background: transparent;
		color: var(--tinta2);
		cursor: default;
	}

	.ke {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 5px;
	}

	.ke i {
		width: 7px;
		height: 7px;
		border-radius: 50%;
		background: var(--garis);
	}

	.ke i.kini {
		background: var(--tinta);
	}

	.ke small {
		flex-basis: 100%;
		text-align: center;
		color: var(--tinta2);
		font-size: 12px;
	}

	.teks {
		min-height: 8.6em;
		margin-top: 8px;
		padding: 10px 0 0;
		border-top: 1px solid var(--garis);
		font-size: 15px;
		line-height: 1.45;
	}

	.teks h3 {
		margin: 0 0 4px;
		font-size: 1rem;
	}

	.nomor {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
