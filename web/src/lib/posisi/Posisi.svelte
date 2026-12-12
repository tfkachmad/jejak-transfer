<script lang="ts">
	// Komposisi posisi: heatmap ubin, satu baris per konfederasi, liga, atau klub.
	import { onMount, tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { fade } from 'svelte/transition';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { deret, persen, ringkas, uang } from '#lib/format.ts';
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

	type Meta = {
		sumber: string;
		tautan: string;
		lisensi: string;
		data_sampai: string;
		/** Porsi nilai pemain depan Arab Saudi tanpa lima pemain depan termahalnya (dihitung skrip 08). */
		saudi_depan_tanpa_lima: number;
	};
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
			return semuaLiga ? data.liga : data.liga.filter((b, i) => i < 8 || b.saudi);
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

	// --- Cerita: dari liga ke klub ---------------------------------------------
	const saudi = data.liga.find((b) => b.saudi)!;
	// Juara kolom dihitung di antara sepuluh klub yang tampil, bukan dari peringkat semua klub.
	const sepuluh = data.klub.slice(0, 10);
	const juaraKolom = POSISI.map((_, i) => sepuluh.reduce((a, b) => (b.v[i] > a.v[i] ? b : a)).nama);
	const juaraBeda = new Set(juaraKolom).size === juaraKolom.length;
	const tanpaLima = untrack(() => meta.saudi_depan_tanpa_lima);
	const LANGKAH = [
		{
			nama: 'Premier League teratas di keempat posisi',
			isi: 'Tiap baris satu liga, tiap kolom satu posisi. Makin hijau tua, makin dekat ke nilai tertinggi di kolomnya. Premier League teratas di keempat kolom, jadi keunggulannya tidak bertumpu pada satu posisi.'
		},
		{
			nama: `Arab Saudi menaruh ${persen(saudi.v[3] / saudi.total)} nilainya di pemain depan`,
			isi: `Kini warna menunjukkan porsi tiap posisi di dalam satu liga. Premier League dekat rata-rata. Arab Saudi menaruh ${persen(saudi.v[3] / saudi.total)} nilainya di pemain depan, jauh di atas rata-rata ${persen(data.rata[3])}. Ini bukan ulah satu-dua bintang: tanpa lima pemain depan termahalnya, porsinya masih ${persen(tanpaLima)}.`
		},
		{
			nama: juaraBeda ? 'Setiap klub besar kuat di posisi yang berbeda' : 'Tidak ada klub yang teratas di semua posisi',
			isi: `Turun ke tingkat sepuluh klub termahal, juara tiap kolom${juaraBeda ? ' berbeda' : ''}: ${deret(KEPALA.map((p, i) => `${p.toLowerCase()} ${juaraKolom[i]}`))}. Sekarang giliran Anda: tambahkan klub lain, misalnya Atlético.`
		}
	];

	// Hanya pergantian dari cerita yang menunggu warna; tombol pembaca langsung menampilkan angka.
	let gerak = $state(false);

	function ganti(i: number) {
		gerak = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		setTimeout(() => (gerak = false), 800);
		tingkat = i === 2 ? 'klub' : 'liga';
		ukuran = i === 1 ? 'porsi' : 'nilai';
		semuaLiga = false;
		cari = '';
		// Alamat lama dari tombol pembaca disesuaikan, agar muat ulang tidak membuka keadaan lain.
		if (location.hash.startsWith('#posisi-')) tulisAlamat();
	}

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
	<Cerita kunci="posisi" langkah={LANGKAH} onganti={ganti}>
	<h2 id="judul-posisi">{JUDUL[`${tingkat}-${ukuran}`]}</h2>
	<p class="sub">
		Posisi adalah tempat pemain bermain: kiper, belakang (bek), tengah (gelandang), dan depan (penyerang).
	</p>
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
			Porsi nilai pasar di dalam satu baris. Ungu di bawah rata-rata 32 liga, hijau di atasnya.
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
			{#each isi as b, k (b.kunci)}
				<tr in:fade={{ duration: 300, delay: k * 35 }}>
					<th scope="row">
						{b.nama}
						{#if b.ket}<span class="ket">{b.ket}</span>{/if}
						{#if b === tambahan}<span class="ket">ditambahkan</span>{/if}
					</th>
					{#each POSISI as p, i (p)}
						{@const latar = warna(b, i)}
						<td
							class:sorot={disorot(b, i, tingkat, ukuran)}
							style:background-color={latar}
							style:color={teksDi(latar)}
							title="{b.nama}, {p}: {uang(b.v[i])}, {persen(b.v[i] / b.total)} dari nilai barisnya"
						>
							<!-- Angka baru muncul setelah warna ubin selesai berganti, agar tidak sempat kurang kontras. -->
							{#key ukuran}
								<span class="isi" in:fade={{ duration: 200, delay: gerak ? 550 : 0 }}>
									<span class="angka">
										{ukuran === 'porsi' ? persen(b.v[i] / b.total) : ringkas(b.v[i])}
									</span>
									{#if ukuran === 'nilai' && tingkat !== 'konfederasi'}
										<small>ke-{b.peringkat[i]}</small>
									{/if}
								</span>
							{/key}
						</td>
					{/each}
				</tr>
			{/each}
		</tbody>
	</table>

	<p class="cakupan">
		{#if tingkat === 'liga' && !semuaLiga}
			Ditampilkan: 8 liga termahal dan Arab Saudi (peringkat ke-{peringkatSaudi}).
		{:else if tingkat === 'klub'}
			Ditampilkan: 10 klub termahal. Klub lain bisa ditambahkan lewat kotak pencarian.
		{/if}
	</p>

	</Cerita>
</section>

<style>
	section {
		margin-top: 72px;
		padding-top: 8px;
	}

	/* Judul dibuat pendek agar cukup satu baris di laptop; lebarnya tidak dibatasi. */
	h2 {
		margin: 0;
		font-size: clamp(1.35rem, 2.6vw, 2rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.sub {
		margin: 6px 0 0;
		color: var(--tinta2);
		font-size: 15px;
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
		/* Warna ubin berganti perlahan saat langkah cerita berpindah dari nilai ke porsi. */
		transition: background-color 0.5s;
	}

	/* Di dalam cerita bergulir, heatmap dirapatkan agar muat di samping teks. */
	:global(.tempel) table {
		border-spacing: 4px;
	}

	:global(.tempel) tbody td {
		height: 42px;
		border-radius: 8px;
	}

	:global(.tempel) .angka {
		font-size: 18px;
	}

	:global(.tempel) small {
		font-size: 11.5px;
	}

	:global(.tempel) thead th {
		padding: 4px 0 2px;
		font-size: 15px;
	}

	:global(.tempel) tbody th {
		font-size: 15px;
	}

	:global(.tempel) .ket {
		font-size: 12px;
	}

	:global(.tempel) .skala {
		margin: 8px 0 2px;
		font-size: 13px;
	}

	:global(.tempel) .cakupan {
		min-height: 0;
	}

	/* Ponsel dengan tombol langkah: ubin lebih pendek agar teks langkah tetap di dalam layar. */
	@media (max-width: 600px) {
		:global(.tombol) tbody td {
			height: 34px;
		}

		:global(.tombol) .angka {
			font-size: 15px;
		}

		:global(.tombol) small {
			font-size: 11px;
		}

		:global(.tombol) tbody th {
			font-size: 12px;
			line-height: 1.1;
		}

		:global(.tombol) .ket {
			display: none;
		}

		:global(.tombol) thead th {
			font-size: 12px;
		}

		:global(.tombol) .skala {
			font-size: 12px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		tbody td {
			transition: none;
		}
	}

	/* Sel yang dibicarakan judul: bingkai emas di dalam tepi ubin, jadi tidak menabrak ubin sebelah.
	   Garis putih tipis di sisi dalam memisahkan emas dari warna ubin, segelap atau semuda apa pun. */
	td.sorot {
		box-shadow:
			inset 0 0 0 3px var(--emas),
			inset 0 0 0 4.5px #fff;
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


	@media (max-width: 899px) {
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
			box-shadow:
				inset 0 0 0 2px var(--emas),
				inset 0 0 0 3px #fff;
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

		/* Di cerita bertombol, aturan ponsel di atas lebih kuat, jadi ukurannya diulang untuk layar 320. */
		:global(.tombol) .angka {
			font-size: 12.5px;
		}

		:global(.tombol) thead th {
			font-size: 11px;
		}
	}
</style>
