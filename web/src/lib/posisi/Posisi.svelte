<script lang="ts">
	// Komposisi posisi: heatmap ubin, satu baris per konfederasi, liga, atau klub.
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { persen, ringkas, tanggal, uang } from '#lib/format.ts';
	import { cariKlub, type Pohon } from '#lib/hierarki/data.ts';
	import {
		disorot,
		JUDUL,
		KEPALA,
		POSISI,
		susunPosisi,
		type Baris,
		type Tingkat,
		type Ukuran
	} from './data.ts';
	import { pita, teksDi, warnaNilai, warnaPorsi } from './warna.ts';

	type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };
	let { pohon, meta }: { pohon: Pohon; meta: Meta } = $props();

	const data = susunPosisi(untrack(() => pohon));
	const TINGKAT: [Tingkat, string][] = [
		['konfederasi', 'Konfederasi'],
		['liga', 'Liga'],
		['klub', 'Klub']
	];
	const UKURAN: [Ukuran, string][] = [
		['nilai', 'Nilai'],
		['porsi', 'Porsi']
	];

	let tingkat = $state<Tingkat>('liga');
	let ukuran = $state<Ukuran>('nilai');
	let semuaLiga = $state(false);
	let cari = $state('');
	let bagian: HTMLElement;

	const dicari = $derived.by(() => {
		const s = cariKlub(data.simpulKlub, cari);
		return s ? data.klub.find((b) => b.kunci === `klub-${s.no}`) : undefined;
	});
	const teratas = data.klub.slice(0, 10);
	const tambahan = $derived(dicari && !teratas.includes(dicari) ? dicari : undefined);

	const isi = $derived.by(() => {
		if (tingkat === 'konfederasi') return data.konfederasi;
		if (tingkat === 'liga')
			return semuaLiga ? data.liga : data.liga.filter((b, i) => i < 10 || b.saudi);
		return tambahan ? [...teratas, tambahan] : teratas;
	});

	// Warna nilai diukur terhadap yang tertinggi di kolomnya.
	const maks = $derived(POSISI.map((_, i) => Math.max(...isi.map((b) => b.v[i]))));

	function warna(b: Baris, i: number) {
		return ukuran === 'nilai'
			? warnaNilai(Math.sqrt(b.v[i] / maks[i]))
			: warnaPorsi(b.v[i] / b.total - data.rata[i]);
	}

	const peringkatSaudi = data.liga.findIndex((b) => b.saudi) + 1;

	// Alamat ikut berubah agar tautan dan muat ulang membuka tampilan yang sedang dilihat.
	function tulisAlamat() {
		goto(`#posisi-${tingkat}-${ukuran}`, { shallow: true, replace: true, state: {} });
	}

	function pilihTingkat(t: Tingkat) {
		if (t === tingkat) return;
		tingkat = t;
		ukuran = t === 'konfederasi' ? 'porsi' : 'nilai';
		tulisAlamat();
	}

	function pilihUkuran(u: Ukuran) {
		ukuran = u;
		tulisAlamat();
	}

	// Alamat seperti #posisi-klub-porsi membuka keadaan itu (dipakai untuk mengambil gambar).
	async function bacaAlamat() {
		const cocok = location.hash.match(/^#posisi-(konfederasi|liga|klub)-(nilai|porsi)$/);
		if (!cocok) return;
		tingkat = cocok[1] as Tingkat;
		ukuran = cocok[2] as Ukuran;
		// Tunggu grafik di atasnya selesai mengatur tinggi, baru menggulir.
		await tick();
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(bagian)));
	}

	onMount(bacaAlamat);
</script>

<svelte:window onhashchange={bacaAlamat} />

<section bind:this={bagian} aria-labelledby="judul-posisi">
	<h2 id="judul-posisi">{JUDUL[`${tingkat}-${ukuran}`]}</h2>
	<div class="alat">
		<div class="pil" role="group" aria-label="Tingkat hierarki">
			{#each TINGKAT as [kunci, nama] (kunci)}
				<button type="button" aria-pressed={tingkat === kunci} onclick={() => pilihTingkat(kunci)}>
					{nama}
				</button>
			{/each}
		</div>
		<div class="pil" role="group" aria-label="Yang dibandingkan">
			{#each UKURAN as [kunci, nama] (kunci)}
				<button type="button" aria-pressed={ukuran === kunci} onclick={() => pilihUkuran(kunci)}>
					{nama}
				</button>
			{/each}
		</div>
		{#if tingkat === 'liga'}
			<button type="button" class="lagi" onclick={() => (semuaLiga = !semuaLiga)}>
				{semuaLiga ? 'Ringkas lagi' : 'Tampilkan 32 liga'}
			</button>
		{:else if tingkat === 'klub'}
			<!-- Saran nama memakai datalist milik grafik hierarki. Escape di sini tidak diteruskan,
			     agar pencarian di grafik hierarki tidak ikut terhapus. -->
			<input
				class="kotak-cari"
				type="search"
				list="daftar-klub"
				placeholder="Tambahkan klub, misalnya Atlético"
				aria-label="Tambahkan klub ke tabel"
				bind:value={cari}
			/>
			<span class="pesan" aria-live="polite">
				{#if dicari && !tambahan}
					{dicari.nama} sudah ada di tabel.
				{:else if cari.trim().length >= 4 && !dicari}
					Klub tidak ditemukan di 32 liga ini.
				{/if}
			</span>
		{/if}
	</div>

	<p class="skala" aria-live="polite">
		<i style:background={pita(ukuran)} aria-hidden="true"></i>
		{#if ukuran === 'porsi'}
			Porsi nilai pasar di dalam satu baris. Merah di bawah rata-rata 32 liga, biru di atasnya.
			Rata-rata: {KEPALA.map((p, i) => `${p.toLowerCase()} ${persen(data.rata[i])}`).join(', ')}.
		{:else}
			Makin hijau tua, makin dekat ke nilai tertinggi di kolomnya (skala akar).
			{#if tingkat !== 'konfederasi'}
				Angka kecil: peringkat di antara {tingkat === 'liga' ? '32 liga' : '548 klub'}.
			{/if}
		{/if}
	</p>

	<table aria-labelledby="judul-posisi">
		<colgroup>
			<col class="nama" />
			{#each POSISI as p (p)}<col />{/each}
		</colgroup>
		<thead>
			<tr>
				<td></td>
				{#each KEPALA as p (p)}<th scope="col">{p}</th>{/each}
			</tr>
		</thead>
		<tbody>
			{#each isi as b (b.kunci)}
				<tr>
					<th scope="row">
						{b.nama}
						{#if b.ket}<span class="ket">{b.ket}</span>{/if}
						{#if b === tambahan}<span class="ket">ditambahkan</span>{/if}
					</th>
					{#each POSISI as p, i (p)}
						{@const latar = warna(b, i)}
						<td
							class:sorot={disorot(b, i, tingkat, ukuran)}
							style:background={latar}
							style:color={teksDi(latar)}
							title="{b.nama}, {p}: {uang(b.v[i])}, {persen(b.v[i] / b.total)} dari nilai barisnya"
						>
							<span class="angka">
								{ukuran === 'porsi' ? persen(b.v[i] / b.total) : ringkas(b.v[i])}
							</span>
							{#if ukuran === 'nilai' && tingkat !== 'konfederasi'}
								<small>ke-{b.peringkat[i]}</small>
							{/if}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>

	<p class="cakupan">
		{#if tingkat === 'liga' && !semuaLiga}
			Ditampilkan: 10 liga termahal dan Arab Saudi (peringkat ke-{peringkatSaudi}).
		{:else if tingkat === 'klub'}
			Ditampilkan: 10 klub termahal. Klub lain bisa ditambahkan lewat kotak pencarian.
		{/if}
	</p>

	<footer>
		Sumber: <a href={meta.tautan} rel="external">{meta.sumber}</a>, {meta.lisensi}, data sampai {tanggal(
			meta.data_sampai
		)}. Pemain tanpa data posisi tidak ditampilkan.
	</footer>
</section>

<style>
	section {
		margin-top: 72px;
		padding-top: 8px;
	}

	h2 {
		margin: 0;
		max-width: 48ch;
		font-size: clamp(1.35rem, 2.6vw, 2rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.alat {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 16px;
		margin-top: 14px;
	}

	.lagi {
		padding: 7px 16px;
		border: 1px solid var(--garis);
		border-radius: 999px;
		background: none;
		color: var(--tinta);
		font: 600 14px var(--huruf);
		cursor: pointer;
	}

	.lagi:hover {
		background: var(--hover);
	}

	input {
		width: 320px;
	}

	.pesan {
		color: var(--tinta2);
		font-size: 13px;
	}

	.skala {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px 10px;
		margin: 14px 0 6px;
		color: var(--tinta2);
		font-size: 14px;
	}

	.skala i {
		width: 160px;
		height: 10px;
		border-radius: 5px;
	}

	table {
		width: calc(100% + 12px);
		margin: 0 -6px;
		border-collapse: separate;
		border-spacing: 6px;
		table-layout: fixed;
		font-variant-numeric: tabular-nums;
	}

	col.nama {
		width: 220px;
	}

	/* Nama kolom tetap terlihat saat 32 liga digulir. Bayangan menutup celah antarkotak. */
	thead td,
	thead th {
		position: sticky;
		top: 0;
		z-index: 1;
		background: var(--latar);
		box-shadow:
			6px 0 var(--latar),
			-6px 0 var(--latar),
			0 -6px var(--latar);
	}

	thead th {
		padding: 8px 0 4px;
		font-size: 17px;
		font-weight: 800;
	}

	tbody th {
		padding-right: 10px;
		overflow-wrap: anywhere; /* nama klub panjang tidak menimpa ubin di ponsel */
		text-align: right;
		font-size: 17px;
		line-height: 1.2;
	}

	.ket {
		display: block;
		color: var(--tinta2);
		font-size: 13px;
		font-weight: 500;
	}

	tbody td {
		height: 64px;
		border-radius: 10px;
		text-align: center;
		line-height: 1.15;
	}

	td.sorot {
		outline: 3px solid var(--tinta);
		outline-offset: 2px;
	}

	.angka {
		display: block;
		font-size: 24px;
		font-weight: 800;
		white-space: nowrap;
	}

	small {
		display: block;
		font-size: 14px;
		font-weight: 600;
	}

	.cakupan {
		margin: 4px 0 0;
		min-height: 1.5em;
		color: var(--tinta2);
		font-size: 13px;
	}

	footer {
		margin-top: 14px;
		color: var(--tinta2);
		font-size: 13px;
	}

	@media (max-width: 900px) {
		col.nama {
			width: 150px;
		}

		tbody th {
			font-size: 15px;
		}

		.angka {
			font-size: 18px;
		}
	}

	@media (max-width: 600px) {
		table {
			width: calc(100% + 6px);
			margin: 0 -3px;
			border-spacing: 3px;
		}

		col.nama {
			width: 84px;
		}

		thead td,
		thead th {
			box-shadow:
				3px 0 var(--latar),
				-3px 0 var(--latar),
				0 -3px var(--latar);
		}

		thead th {
			font-size: 13px;
		}

		tbody th {
			padding-right: 3px;
			font-size: 12.5px;
		}

		.ket {
			font-size: 12px;
		}

		tbody td {
			height: 52px;
			border-radius: 7px;
		}

		td.sorot {
			outline-width: 2px;
			outline-offset: 0;
		}

		.angka {
			font-size: 14px;
		}

		small {
			font-size: 12px;
		}

		input {
			width: 100%;
		}
	}

	@media (max-width: 360px) {
		col.nama {
			width: 72px;
		}

		thead th {
			font-size: 11px;
		}

		tbody th {
			font-size: 11.5px;
		}

		.ket {
			font-size: 11px;
		}

		.angka {
			font-size: 12px;
		}
	}
</style>
