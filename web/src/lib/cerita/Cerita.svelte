<script module lang="ts">
	export type Langkah = {
		/** Judul langkah, berupa temuan. */
		nama: string;
		/** Penjelasan langkah. */
		isi: string;
		/** Nama teknik grafik, ditulis kecil di atas judul. */
		teknik?: string;
	};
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
					{#if langkah[aktif].teknik}<p class="teknik">{langkah[aktif].teknik}</p>{/if}
					<h3>
						<span class="nomor">Langkah {aktif + 1} dari {langkah.length}.</span>
						{langkah[aktif].nama}
					</h3>
					<p>{langkah[aktif].isi}</p>
				</div>
			</div>
		{/if}
	</div>
	<ol bind:this={daftar}>
		{#each langkah as l, i (l.nama)}
			<li class:aktif={i === aktif} aria-current={i === aktif ? 'step' : undefined}>
				<div>
					{#if l.teknik}<p class="teknik">{l.teknik}</p>{/if}
					<h3>{l.nama}</h3>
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

	.cerita li:first-child {
		align-items: flex-start;
		padding-top: 18vh;
		min-height: 70vh;
	}

	.cerita li > div {
		width: 100%;
		padding: 16px 18px;
		border: 1px solid var(--garis);
		border-radius: 14px;
		color: var(--tinta2);
	}

	.cerita li.aktif > div {
		border-color: var(--tinta);
		background: #fff;
		color: var(--tinta);
	}

	.cerita h3 {
		margin: 0 0 6px;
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

	/* Nama teknik di atas judul temuan: kecil dan pudar, karena yang dibaca dulu adalah temuannya. */
	p.teknik {
		margin-bottom: 3px;
		color: var(--tinta2);
		font-size: 12.5px;
		font-weight: 700;
		letter-spacing: 0.02em;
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
	.tombol .tempel > :global(.status) {
		order: 1;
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
