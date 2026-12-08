<script lang="ts">
	// Teks bergulir di samping grafik yang menempel. Tiap langkah yang lewat mengubah grafik.
	import scrollama from 'scrollama';
	import { onMount, tick, type Snippet } from 'svelte';
	import { sedangDiarahkan } from './gulir.ts';

	let {
		langkah,
		onganti,
		children
	}: {
		langkah: { nama: string; isi: string }[];
		/** Dipanggil saat langkah aktif berganti, juga saat menggulir balik. */
		onganti: (i: number) => void;
		children: Snippet;
	} = $props();

	let aktif = $state(0);
	// Hanya untuk layar sempit: cerita disingkirkan agar tombol grafik bisa dipakai.
	let bebas = $state(false);
	let akar: HTMLDivElement;
	let daftar: HTMLOListElement;

	async function atur(nilai: boolean) {
		bebas = nilai;
		await tick();
		akar.scrollIntoView();
	}

	// Layar pendek (ponsel mendatar): grafik tidak muat ditempel, jadi langkahnya dipilih lewat tombol.
	const PENDEK = '(max-height: 540px)';

	function tampilkan(i: number) {
		aktif = i;
		onganti(i);
		akar.scrollIntoView();
	}

	onMount(() => {
		const sempit = matchMedia('(max-width: 899px)');
		const pendek = matchMedia(PENDEK);
		let pengamat: ReturnType<typeof scrollama> | undefined;
		const pasang = () => {
			pengamat?.destroy();
			pengamat = undefined;
			if (pendek.matches) return;
			pengamat = scrollama();
			pengamat
				// Di layar sempit teks lewat di atas grafik, jadi pemicunya lebih dekat ke bawah layar.
				// Tipe pustaka hanya mengenal kelipatan 0,1, padahal angka 0 sampai 1 diterima.
				.setup({
					step: [...daftar.children] as HTMLElement[],
					offset: sempit.matches ? (0.85 as 0.9) : 0.6
				})
				.onStepEnter(({ index }) => {
					if (index === aktif) return;
					aktif = index;
					if (!sedangDiarahkan()) onganti(index);
				});
		};
		pasang();
		sempit.addEventListener('change', pasang);
		pendek.addEventListener('change', pasang);
		return () => {
			sempit.removeEventListener('change', pasang);
			pendek.removeEventListener('change', pasang);
			pengamat?.destroy();
		};
	});
</script>

<div class="cerita" class:bebas bind:this={akar}>
	<div class="tempel">
		{#if bebas}
			<button type="button" class="balik" onclick={() => atur(false)}>Kembali ke cerita</button>
		{/if}
		{@render children()}
	</div>
	<ol bind:this={daftar}>
		{#each langkah as l, i (l.nama)}
			<li class:aktif={i === aktif} aria-current={i === aktif ? 'step' : undefined}>
				<div>
					<h3>{l.nama}</h3>
					<p>{l.isi}</p>
					<button type="button" class="tampil" onclick={() => tampilkan(i)}>Tampilkan di grafik</button>
					{#if i === langkah.length - 1}
						<button type="button" class="atur" onclick={() => atur(true)}>Atur grafik sendiri</button>
					{/if}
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

	button {
		border: 1px solid var(--tinta);
		border-radius: 999px;
		background: var(--tinta);
		color: var(--latar);
		font: 600 14px var(--huruf);
		cursor: pointer;
	}

	.cerita li button,
	.balik {
		display: none;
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

	@media (max-width: 899px) {
		.cerita {
			display: block;
		}

		.tempel {
			z-index: 1;
			background: var(--latar);
		}

		/* Selama cerita berjalan tombol grafik disembunyikan agar grafik dan teks muat. */
		.cerita:not(.bebas) .tempel > :global(.alat) {
			display: none;
		}

		.bebas .tempel {
			position: static;
		}

		.bebas ol {
			display: none;
		}

		.cerita li .atur {
			display: block;
			margin-top: 10px;
			padding: 8px 16px;
		}

		.balik {
			display: block;
			align-self: flex-start;
			margin-bottom: 10px;
			padding: 8px 16px;
		}

		ol {
			position: relative;
			z-index: 2;
			pointer-events: none;
		}

		.cerita li,
		.cerita li:first-child {
			align-items: flex-start;
			min-height: 90vh;
			padding-top: 0;
		}

		.cerita li > div,
		.cerita li.aktif > div {
			background: #fff;
			box-shadow: 0 8px 24px rgb(16 35 26 / 0.16);
		}

		.cerita li > div {
			pointer-events: auto;
		}
	}

	@media (max-height: 540px) {
		.cerita {
			display: block;
		}

		.cerita .tempel {
			position: static;
		}

		.cerita:not(.bebas) .tempel > :global(.alat) {
			display: flex;
		}

		.cerita ol {
			pointer-events: auto;
		}

		.cerita li,
		.cerita li:first-child {
			min-height: 0;
			padding-top: 12px;
		}

		.cerita li .tampil {
			display: block;
			margin-top: 10px;
			padding: 8px 16px;
		}

		.cerita li .atur,
		.balik {
			display: none;
		}
	}
</style>
