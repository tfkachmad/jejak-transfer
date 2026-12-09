<script lang="ts">
	// Grafik hierarki: satu data, empat bentuk yang saling berubah.
	import * as d3 from 'd3';
	import { PORSI_SEMPIT, sempit, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	// Wajib diimpor langsung: tanpa ini build membuang .transition() dan .interrupt().
	import 'd3-transition';
	import { onMount, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { teksAlt } from '#lib/alt.ts';
	import { cacah, persen, uang } from '#lib/format.ts';
	import { cariKlub, susun, type Pohon, type Simpul } from './data.ts';
	import { jalur, tataLetak, titik, type Titik } from './geometri.ts';
	import { gambarLabel } from './label.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from './tampilan.ts';
	import { pewarna } from './warna.ts';

	let {
		pohon,
		view = $bindable(),
		cari = $bindable(''),
		sisa = 300,
		paling = 440,
		judul = ''
	}: {
		pohon: Pohon;
		view: Tampilan;
		/** Judul temuan yang tampil di atas grafik, untuk teks alternatif. */
		judul?: string;
		cari?: string;
		/** Tinggi layar yang dipakai judul dan tombol, dan tinggi grafik terkecil. */
		sisa?: number;
		paling?: number;
	} = $props();

	const { akar, simpul, klub } = susun(untrack(() => pohon));
	const warnaSimpul = pewarna(d3.max(klub, (k) => k.nilai)!);
	const titikKini = new Map<number, Titik>(); // posisi tiap simpul di layar saat ini

	let gBentuk: SVGGElement;
	let gLabel: SVGGElement;
	let defs: SVGDefsElement;
	let svg: SVGSVGElement;

	let W = $state(0);
	let tinggiJendela = $state(0);
	// Di layar sempit grafik mengambil separuh layar, sisanya untuk tombol dan teks langkah.
	const H = $derived(
		W
			? sempit()
				? Math.max(TINGGI_MIN_SEMPIT, Math.min(720, W * 1.1, tinggiJendela * PORSI_SEMPIT))
				: Math.max(paling, Math.min(720, tinggiJendela - sisa, W * 1.1))
			: paling
	);
	let siap = $state(false); // huruf sudah termuat, lebar label bisa diukur
	let versi = $state(0); // naik setiap selesai menggambar ulang
	let berubah = $state(false); // selama animasi, sorotan disembunyikan
	let viewTergambar: Tampilan | null = null;

	const terpilih = $derived(cariKlub(klub, cari));
	let tunjuk = $state<{ s: Simpul; x: number; y: number } | null>(null);

	// Yang disorot: simpul di bawah penunjuk, atau hasil pencarian.
	const aktif = $derived(tunjuk?.s ?? terpilih);
	const sorot = $derived.by(() => {
		const t = versi && !berubah && aktif ? titikKini.get(aktif.no) : undefined;
		if (!t) return null;
		return {
			d: jalur(t),
			x: tunjuk?.x ?? d3.mean(t, (p) => p[0])!,
			y: tunjuk?.y ?? d3.mean(t, (p) => p[1])!
		};
	});
	let lebarTip = $state(0);
	let tinggiTip = $state(0);

	function gambar(v: Tampilan, w: number, h: number) {
		const bentuk = tataLetak(v, akar, w, h);
		const bergerak =
			viewTergambar !== null &&
			viewTergambar !== v &&
			!window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const lama = bergerak ? 900 : 0;
		viewTergambar = v;
		berubah = bergerak;

		const label = d3.select(gLabel);
		label.interrupt().attr('opacity', 0);

		d3.select(gBentuk)
			.selectAll<SVGPathElement, Simpul>('path')
			.data(simpul)
			.join('path')
			.on('pointermove', (e: PointerEvent, s) => e.pointerType === 'mouse' && tunjukkan(e, s))
			.on('pointerleave', (e: PointerEvent) => e.pointerType === 'mouse' && (tunjuk = null))
			.on('click', (e: PointerEvent, s) => tunjukkan(e, s)) // ketukan di layar sentuh
			.each(function (s) {
				const el = d3.select(this).interrupt();
				const ke = titik(bentuk.get(s.no)!, s.depth === 3 ? 12 : 64);
				const dari = titikKini.get(s.no) ?? ke;
				const isi = warnaSimpul(s, v);
				if (!lama) {
					titikKini.set(s.no, ke);
					el.attr('d', jalur(ke)).attr('fill', isi);
					return;
				}
				const antara = d3.interpolateArray(dari, ke);
				el.transition()
					.delay((s.depth - 1) * 60)
					.duration(lama)
					.ease(d3.easeCubicInOut)
					.attr('fill', isi)
					.attrTween('d', () => (t) => {
						const p = antara(t) as Titik;
						titikKini.set(s.no, p);
						return jalur(p);
					});
			});

		gambarLabel({
			view: v,
			W: w,
			H: h,
			total: akar.nilai,
			pemain: akar.pemain,
			simpul,
			bentuk,
			warna: (s) => warnaSimpul(s, v),
			g: label,
			defs: d3.select(defs)
		});
		// Label muncul setelah bentuk terakhir sampai (jeda terpanjang 120 ms).
		label
			.transition()
			.delay(lama ? lama + 120 : 0)
			.duration(lama ? 250 : 0)
			.attr('opacity', 1)
			.on('end', () => (berubah = false));
	}

	function tunjukkan(e: PointerEvent, s: Simpul) {
		const [x, y] = d3.pointer(e, svg);
		tunjuk = { s, x, y };
	}

	function tutup() {
		tunjuk = null;
		cari = '';
	}

	function ganti(v: Tampilan) {
		tunjuk = null;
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
		const semuaNama = simpul.map((s) => s.data.nama).join(' ');
		document.fonts
			.load("700 12px 'Archivo Variable'", semuaNama)
			.finally(() => (siap = true));
	});

	$effect(() => {
		if (!siap || !W) return;
		const [v, w, h] = [view, W, H];
		untrack(() => {
			tunjuk = null;
			gambar(v, w, h);
			versi++;
		});
	});
</script>

<svelte:window
	bind:innerHeight={tinggiJendela}
	onhashchange={bacaAlamat}
	onkeydown={(e) => {
		// Escape dari bagian lain di halaman tidak menghapus pencarian di sini.
		if (e.key === 'Escape' && !(e.target as Element).closest('section')) tutup();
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
			{#each klub as k (k.no)}<option value={k.data.nama}></option>{/each}
		</datalist>
		<span id="hasil-cari" aria-live="polite">
			{cari.trim().length >= 4 && !terpilih ? 'Klub tidak ditemukan di 32 liga ini.' : ''}
		</span>
	</div>
</div>

<div class="bidang" bind:clientWidth={W} style:height="{H}px">
	<!-- Klik di bidang kosong menutup tooltip; dengan keyboard memakai tombol Escape. -->
	<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
	<svg
		bind:this={svg}
		viewBox="0 0 {W || 1} {H}"
		height={H}
		role="img"
		aria-label={teksAlt(
			`${TAMPILAN[view].tombol}: nilai pasar ${cacah(akar.pemain)} pemain di ${klub.length} klub`,
			judul,
			TAMPILAN[view].sub
		)}
		onclick={(e) => e.target === svg && tutup()}
	>
		<defs bind:this={defs}></defs>
		<g bind:this={gBentuk} class="isi"></g>
		<g bind:this={gLabel} class="label"></g>
		{#if sorot}<path class="tepi" d={sorot.d} />{/if}
	</svg>

	{#if !siap}<p class="memuat">Memuat grafik…</p>{/if}
	<noscript><p class="memuat">Grafik ini memerlukan JavaScript.</p></noscript>

	<div
		class="tip"
		role="status"
		class:tampil={sorot}
		bind:offsetWidth={lebarTip}
		bind:offsetHeight={tinggiTip}
		style:left="{Math.max(0, Math.min(W - lebarTip, (sorot?.x ?? 0) + 14))}px"
		style:top="{Math.max(0, Math.min(H - tinggiTip, (sorot?.y ?? 0) + 14))}px"
	>
		{#if aktif && sorot}
			<b>{aktif.data.nama}</b>
			<div>
				{aktif.depth === 3
					? aktif.parent!.data.nama
					: aktif.depth === 2
						? 'Liga'
						: 'Konfederasi'}
			</div>
			<div>{uang(aktif.nilai)}, {persen(aktif.nilai / akar.nilai)} dari total</div>
		{/if}
	</div>
</div>

<style>
	.alat {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px 24px;
		margin: 14px 0 12px;
	}

	.cari {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 12px;
		color: var(--tinta2);
		font-size: 13px;
	}

	input {
		width: 280px;
	}

	.bidang {
		position: relative;
		flex: none;
	}

	svg {
		display: block;
		width: 100%;
		font-family: var(--huruf);
		-webkit-tap-highlight-color: transparent;
	}

	.isi :global(path) {
		stroke: var(--latar);
		stroke-width: 1;
	}

	.label {
		pointer-events: none;
		font-variant-numeric: tabular-nums;
	}

	.tepi {
		fill: none;
		stroke: var(--tinta);
		stroke-width: 3;
		stroke-linejoin: round;
		pointer-events: none;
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
	}
</style>
