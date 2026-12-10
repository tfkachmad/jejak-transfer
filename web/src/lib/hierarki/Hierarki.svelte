<script lang="ts">
	// Grafik hierarki yang bisa dijelajahi: liga dulu, lalu klub di dalam satu liga,
	// dalam empat bentuk yang saling berubah.
	import { ikutiPanel, PORSI_SEMPIT, sempit, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { teksAlt } from '#lib/alt.ts';
	import { cacah, persen, uang } from '#lib/format.ts';
	import type { Pohon } from './data.ts';
	import {
		buatJelajah,
		cariDiModel,
		jalurKe,
		susunModel,
		temuan as temuanDi,
		type Buka,
		type Jelajah,
		type Liga,
		type Tunjuk,
		type Ukur
	} from './jelajah.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from './tampilan.ts';

	let {
		pohon,
		view = $bindable(),
		cari = $bindable(''),
		temuan = $bindable(null),
		ulang = 0,
		buka = null,
		sisa = 300,
		paling = 440,
		judul = ''
	}: {
		pohon: Pohon;
		view: Tampilan;
		cari?: string;
		/** Judul dan keterangan temuan untuk tampilan yang sedang dibuka; null di tampilan semua liga. */
		temuan?: { judul: string; sub: string } | null;
		/** Naik setiap langkah cerita berganti: grafik kembali ke tampilan semua liga. */
		ulang?: number;
		/** Liga (nama negara) yang dibuka langkah cerita; null untuk tampilan semua liga. */
		buka?: string | null;
		/** Judul temuan yang tampil di atas grafik, untuk teks alternatif. */
		judul?: string;
		/** Perkiraan awal tinggi judul dan tombol (lalu diukur), dan tinggi grafik terkecil. */
		sisa?: number;
		paling?: number;
	} = $props();

	const model = susunModel(untrack(() => pohon));
	let svg: SVGSVGElement;
	let akar: HTMLDivElement | undefined;
	// Bukan $state: efek di bawah tidak perlu berjalan ulang saat mesin dibuat, karena
	// pembuatannya sendiri sudah memberi bentuk dan ukuran awal.
	let jelajah: Jelajah | null = null;

	let W = $state(0);
	let tinggiJendela = $state(0);
	// Tinggi judul, tombol, dan keterangan di panel menempel; diukur setelah tampil.
	let lain = $state(untrack(() => sisa));
	let bidang: HTMLDivElement;
	// Di layar sempit grafik mengambil separuh layar, sisanya untuk tombol dan teks langkah.
	const H = $derived(
		W
			? sempit()
				? Math.max(TINGGI_MIN_SEMPIT, Math.min(720, W * 1.1, tinggiJendela * PORSI_SEMPIT))
				: Math.max(paling, Math.min(720, tinggiJendela - lain - 8, W * 1.1))
			: paling
	);
	let siap = $state(false); // huruf sudah termuat, lebar label bisa diukur
	let ukur = $state<Ukur>('nilai');
	// Mentah (bukan proksi): mesin gambar membandingkan simpul menurut identitasnya.
	let jalur = $state.raw<Buka[]>([]);
	let tetangga = $state.raw<ReturnType<Jelajah['tetangga']>>(null);
	// Liga yang dibuka langkah cerita, beserta bentuknya: selama tampilan itu yang tampak, judul langkah
	// tetap dipakai, bukan temuan liganya.
	let langkahBuka = $state.raw<{ bentuk: Tampilan; liga: Liga } | null>(null);
	$effect(() => {
		const akhir = jalur.at(-1);
		const dariLangkah = !!langkahBuka && akhir === langkahBuka.liga && view === langkahBuka.bentuk && ukur === 'nilai';
		temuan = dariLangkah ? null : temuanDi(model, akhir, ukur);
	});
	let diperbesar = $state(false);
	let tunjuk = $state.raw<Tunjuk>(null);
	let lebarTip = $state(0);
	let tinggiTip = $state(0);

	const terpilih = $derived(cariDiModel(model, cari));

	function tutup() {
		tunjuk = null;
		cari = '';
	}

	function ganti(v: Tampilan) {
		view = v;
		// Alamat ikut berubah (#sunburst dan seterusnya) tanpa memuat ulang halaman.
		goto(`#${v}`, { shallow: true, replace: true, state: {} });
	}

	function bacaAlamat() {
		const bentuk = location.hash.slice(1);
		if (adalahTampilan(bentuk)) view = bentuk;
	}

	onMount(() => {
		bacaAlamat();
		const lepas = ikutiPanel(bidang, (l) => (lain = l));
		const semuaNama = model.klub.map((k) => k.nama).join(' ');
		document.fonts.load("700 12px 'Archivo Variable'", semuaNama).finally(() => (siap = true));
		return () => {
			lepas();
			jelajah?.berhenti();
		};
	});

	// Mesin gambar dibuat sekali, setelah huruf termuat dan lebar bidang diketahui.
	$effect(() => {
		if (!siap || !W || jelajah) return;
		untrack(() => {
			jelajah = buatJelajah(svg, model, {
				ubah: (j) => {
					jalur = [...j];
					tetangga = jelajah?.tetangga() ?? null;
				},
				tunjuk: (t) => (tunjuk = t),
				skala: (k) => (diperbesar = k > 1.01)
			});
			// Bentuk dan ukuran yang dipilih selagi huruf dimuat ikut dipakai di gambar pertama.
			jelajah.mulai(view, ukur, W, H, sempit());
			// Langkah cerita yang dibuka dari alamat sudah memilih liganya sebelum grafik dibuat.
			const ligaAwal = buka ? model.liga.find((l) => l.nama === buka) : null;
			langkahBuka = ligaAwal ? { bentuk: view, liga: ligaAwal } : null;
			if (ligaAwal) jelajah.langkahKe(view, jalurKe(ligaAwal));
			jelajah.sorot(terpilih);
		});
	});
	$effect(() => {
		const [w, h] = [W, H];
		if (jelajah && w) untrack(() => jelajah!.ukuran(w, h, sempit()));
	});
	// Langkah cerita berganti: kembali ke tampilan semua liga dalam bentuk langkah itu.
	// Efek ini harus di atas efek bentuk, agar keduanya menjadi satu gerak, bukan dua yang saling memotong.
	let ulangTerakhir = untrack(() => ulang);
	$effect(() => {
		const u = ulang;
		if (u === ulangTerakhir) return;
		ulangTerakhir = u;
		untrack(() => {
			ukur = 'nilai';
			const liga = buka ? model.liga.find((l) => l.nama === buka) : null;
			langkahBuka = liga ? { bentuk: view, liga } : null;
			if (liga) jelajah?.langkahKe(view, jalurKe(liga));
			else jelajah?.langkah(view);
		});
	});
	$effect(() => {
		const v = view;
		if (jelajah) untrack(() => jelajah!.bentuk(v));
	});
	$effect(() => {
		const u = ukur;
		if (jelajah) untrack(() => jelajah!.ukur(u));
	});
	$effect(() => {
		const k = terpilih;
		if (jelajah) untrack(() => jelajah!.sorot(k));
	});

	const kendaliTombol = (e: KeyboardEvent) => {
		const t = e.target as Element;
		if (t.closest('input, .pil')) return;
		if (e.key === 'Escape' && jalur.length) {
			e.preventDefault();
			// Escape di sini hanya naik satu tingkat; pencarian tidak ikut terhapus.
			e.stopPropagation();
			jelajah?.naik();
		} else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && tetangga) {
			e.preventDefault();
			jelajah?.geser(e.key === 'ArrowRight' ? 1 : -1);
		}
	};

	const posisiTip = $derived({
		x: Math.max(0, Math.min(W - lebarTip, (tunjuk?.x ?? 0) + 14)),
		y: Math.max(0, Math.min(H - tinggiTip, (tunjuk?.y ?? 0) + 14))
	});
</script>

<svelte:window
	bind:innerHeight={tinggiJendela}
	onhashchange={bacaAlamat}
	onkeydown={(e) => {
		// Escape dari bagian lain di halaman tidak menghapus pencarian di sini.
		// Escape di grafik ini sendiri (di tampilan semua liga) juga menutupnya.
		const t = e.target as Element;
		if (e.key === 'Escape' && (!t.closest('section') || akar?.contains(t))) tutup();
	}}
/>

<div class="alat">
	<div class="pil bentuk" role="group" aria-label="Bentuk grafik">
		{#each Object.entries(TAMPILAN) as [kunci, t] (kunci)}
			<button type="button" aria-pressed={view === kunci} onclick={() => ganti(kunci as Tampilan)}>
				{t.tombol}
			</button>
		{/each}
	</div>
	<div class="pil ukur" role="group" aria-label="Ukuran">
		<button type="button" aria-pressed={ukur === 'nilai'} onclick={() => (ukur = 'nilai')}>Nilai pasar</button>
		<button type="button" aria-pressed={ukur === 'pemain'} onclick={() => (ukur = 'pemain')}>Jumlah pemain</button>
	</div>
	<div class="cari">
		<input
			class="kotak-cari"
			type="search"
			list="daftar-klub"
			placeholder="Cari klub, misalnya Atlético"
			aria-label="Cari klub"
			aria-describedby="hasil-cari"
			bind:value={cari}
			oninput={() => (tunjuk = null)}
		/>
		<datalist id="daftar-klub">
			{#each model.klub as k (k.penuh)}<option value={k.penuh}></option>{/each}
		</datalist>
		<span id="hasil-cari" aria-live="polite">
			{cari.trim().length >= 4 && !terpilih ? 'Klub tidak ditemukan di 32 liga ini.' : ''}
		</span>
	</div>
</div>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="jelajah" bind:this={akar} onkeydown={kendaliTombol}>
	<div class="arah">
		<nav class="jejak" aria-label="Posisi di grafik">
			{#if jalur.length}
				<button type="button" onclick={() => jelajah?.pindah([])}>Semua liga</button>
				{#each jalur as s, i (s)}
					<span class="miring" aria-hidden="true">/</span>
					{#if i < jalur.length - 1}
						<button type="button" onclick={() => jelajah?.pindah(jalur.slice(0, i + 1))}>{s.nama}</button>
					{:else}
						<span class="kini" aria-current="location">{s.nama}</span>
					{/if}
				{/each}
			{:else}
				<span class="ajak">Ketuk satu liga untuk membukanya.</span>
			{/if}
		</nav>
		{#if tetangga}
			<nav class="tetangga" aria-label="Liga sebelah">
				{#if tetangga.sebelum}
					<button type="button" onclick={() => jelajah?.geser(-1)}>Sebelumnya: {tetangga.sebelum.nama}</button>
				{/if}
				<span>{tetangga.urutan} dari {tetangga.jumlah}</span>
				{#if tetangga.sesudah}
					<button type="button" onclick={() => jelajah?.geser(1)}>Berikutnya: {tetangga.sesudah.nama}</button>
				{/if}
			</nav>
		{/if}
		<div class="besar">
			<button type="button" onclick={() => jelajah?.perbesar()}>Perbesar</button>
			{#if diperbesar}<button type="button" onclick={() => jelajah?.semula()}>Ukuran semula</button>{/if}
		</div>
	</div>

	<div class="bidang" bind:this={bidang} bind:clientWidth={W} style:height="{H}px">
		<!-- Klik di bidang kosong menutup tooltip; dengan keyboard memakai tombol Escape. -->
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
		<svg
			bind:this={svg}
			viewBox="0 0 {W || 1} {H}"
			height={H}
			tabindex="-1"
			role="group"
			aria-label={teksAlt(
				`${TAMPILAN[view].tombol}: ${jalur.length ? `isi ${jalur.at(-1)!.nama}` : `${model.liga.length} liga, ${cacah(model.total.pemain)} pemain di ${model.klub.length} klub`}, luas menurut ${ukur === 'nilai' ? 'nilai pasar' : 'jumlah pemain'}`,
				judul,
				TAMPILAN[view].sub
			)}
			onclick={(e) => e.target === svg && tutup()}
		></svg>

		{#if !siap}<p class="memuat">Memuat grafik…</p>{/if}
		<noscript><p class="memuat">Grafik ini memerlukan JavaScript.</p></noscript>

		<div
			class="tip"
			role="status"
			class:tampil={tunjuk}
			bind:offsetWidth={lebarTip}
			bind:offsetHeight={tinggiTip}
			style:left="{posisiTip.x}px"
			style:top="{posisiTip.y}px"
		>
			{#if tunjuk}
				{@const s = tunjuk.s}
				{#if s.jenis === 'klub'}
					<b>{s.nama}</b>
					<div>{uang(s.nilai)}, {s.pemain} pemain</div>
					<div>Peringkat {s.peringkatLiga} di {s.liga.resmi}, {s.peringkat} dari {model.klub.length} klub</div>
				{:else if s.jenis === 'liga'}
					<b>{s.resmi}, {s.nama}</b>
					<div>{uang(s.nilai)}, {s.pemain} pemain di {s.klub.length} klub</div>
					<div>{persen(s.nilai / model.total.nilai)} nilai pasar semua liga</div>
				{:else if s.jenis === 'grup'}
					<b>{s.nama}</b>
					<div>{s.liga.map((l) => l.nama).join(', ')}</div>
					<div>{persen(s.nilai / model.total.nilai)} nilai pasar semua liga</div>
				{:else}
					<b>{s.nama}</b>
					<div>{s.pemain} pemain, {uang(s.nilai)}</div>
				{/if}
			{/if}
		</div>
	</div>
</div>

<style>
	.alat {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 16px;
		margin: 14px 0 8px;
	}

	.cari {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 12px;
		margin-left: auto;
		color: var(--tinta2);
		font-size: 13px;
	}

	input {
		width: 260px;
	}

	.arah {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 18px;
		min-height: 40px;
		margin-bottom: 6px;
		font-size: 14px;
	}

	.jejak,
	.tetangga {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 8px;
	}

	.tetangga {
		margin-left: auto;
		color: var(--tinta2);
	}

	.arah button {
		font: inherit;
		font-weight: 700;
		color: var(--aksen);
		background: none;
		border: 0;
		padding: 6px 2px;
		cursor: pointer;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.arah button:hover {
		color: var(--tinta);
	}

	.besar {
		display: flex;
		gap: 8px;
	}

	.besar button {
		color: var(--tinta);
		text-decoration: none;
		border: 1px solid var(--garis);
		border-radius: 8px;
		padding: 5px 10px;
		font-weight: 600;
	}

	.besar button:hover {
		background: var(--hover);
	}

	.tetangga + .besar,
	.jejak + .besar {
		margin-left: auto;
	}

	.tetangga + .besar {
		margin-left: 0;
	}

	.miring,
	.ajak {
		color: var(--tinta2);
	}

	.kini {
		font-weight: 700;
	}

	.bidang {
		position: relative;
		flex: none;
		overflow: hidden;
	}

	svg {
		display: block;
		width: 100%;
		font-family: var(--huruf);
		-webkit-tap-highlight-color: transparent;
	}

	/* Grafik hanya menerima fokus sebagai tempat singgah setelah tampilan berganti. */
	svg:focus {
		outline: none;
	}

	svg:global(.diperbesar) {
		cursor: grab;
	}

	svg :global(g.buka) {
		cursor: pointer;
	}

	svg :global(g.butir:focus-visible) {
		outline: none;
	}

	svg :global(.tepi) {
		fill: none;
		stroke: var(--tinta);
		stroke-width: 2.5;
		stroke-linejoin: round;
		opacity: 0;
		pointer-events: none;
		vector-effect: non-scaling-stroke;
		transition: opacity 120ms ease-out;
	}

	svg :global(g.buka:hover .tepi),
	svg :global(g.butir:focus-visible .tepi),
	svg :global(g.nyala .tepi) {
		opacity: 1;
	}

	svg :global(.hias) {
		pointer-events: none;
	}

	svg :global(.hias path) {
		vector-effect: non-scaling-stroke;
	}

	svg :global(text) {
		pointer-events: none;
		font-variant-numeric: tabular-nums;
		paint-order: stroke;
		stroke-width: 4px;
		stroke-linejoin: round;
	}

	.memuat {
		position: absolute;
		inset: 40% 0 auto;
		margin: 0;
		text-align: center;
		color: var(--tinta2);
	}

	.tip {
		position: absolute;
		max-width: 260px;
		padding: 10px 14px;
		border-radius: 8px;
		background: var(--tinta);
		color: #fff;
		box-shadow: 0 8px 24px rgb(0 0 0 / 0.22);
		font-size: 14px;
		line-height: 1.4;
		pointer-events: none;
		opacity: 0;
		visibility: hidden;
		transition: opacity 0.12s;
	}

	.tip.tampil {
		opacity: 1;
		visibility: visible;
	}

	.tip b {
		display: block;
		font-size: 16px;
	}

	@media (prefers-reduced-motion: reduce) {
		svg :global(.tepi) {
			transition: none;
		}
	}

	@media (max-width: 600px) {
		.bentuk {
			display: grid;
			grid-template-columns: 1fr 1fr;
			width: 100%;
		}

		.cari,
		input {
			width: 100%;
		}

		.tetangga {
			margin-left: 0;
		}
	}
</style>
