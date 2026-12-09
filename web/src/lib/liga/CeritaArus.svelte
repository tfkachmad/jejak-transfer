<script lang="ts">
	// Satu cerita untuk empat cara menggambar arus antarliga: matriks, chord, Sankey, dan arc.
	import { teksAlt } from '#lib/alt.ts';
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import { PORSI_SEMPIT, sempit, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { cacah } from '#lib/format.ts';
	import { ikutiLayar, ikutiLebar, tutupKeterangan } from './alat.ts';
	import { arc, chord, sankey, type Penyorot } from './arus.ts';
	import {
		judulArus,
		judulMatriks,
		pilihanArus,
		tanda,
		type Arus,
		type IsiLiga,
		type Urutan
	} from './data.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import { buatMatriks, tinggiMinMatriks, warnaSel } from './matriks.ts';
	import PilihSorot from './PilihSorot.svelte';
	import Sumber, { type Meta } from './Sumber.svelte';

	let {
		isi,
		meta,
		sorot = $bindable()
	}: { isi: IsiLiga; meta: Meta; sorot: number | null } = $props();

	type Teknik = 'matriks' | 'chord' | 'sankey' | 'arc';
	// Jenis grafik dan datanya, untuk teks alternatif.
	const ALT: Record<Teknik, string> = {
		matriks: 'Matriks ketetanggaan transfer antar-32 liga musim 2025/26: baris liga asal, kolom liga tujuan, warna sel jumlah transfer',
		chord: 'Diagram chord transfer antar-32 liga musim 2025/26: busur di tepi adalah liga, pita adalah transfer antara dua liga',
		sankey: 'Diagram Sankey transfer antarliga musim 2025/26: liga asal di kiri, liga tujuan di kanan, tebal pita sebanding dengan jumlah transfer',
		arc: 'Diagram arc transfer antarliga musim 2025/26: liga berjajar di satu garis, lengkung menghubungkan liga yang bertukar pemain'
	};
	const TEKNIK: [Teknik, string][] = [
		['matriks', 'Matriks'],
		['chord', 'Chord'],
		['sankey', 'Sankey'],
		['arc', 'Arc']
	];
	const URUTAN: [Urutan, string][] = [
		['komunitas', 'Komunitas'],
		['volume', 'Volume'],
		['abjad', 'Abjad']
	];
	const GAMBAR = { chord, sankey, arc };

	const pilihan = untrack(() => pilihanArus(isi.arus.length));
	const empatPuluh = pilihan.indexOf(40);
	const semuanya = pilihan.length - 1;

	let teknik = $state<Teknik>('matriks');
	let urutan = $state<Urutan>('komunitas');
	let geser = $state(empatPuluh);
	let lebar = $state(0);
	// Ruang tegak yang tersisa di panel. Matriks butuh paling sedikit selnya 10 piksel, jadi di layar
	// lebar yang pendek matriks boleh lebih tinggi daripada ruang itu agar tidak ada baris yang terpotong.
	let ruang = $state(520);
	let lebarPenuh = $state(true);
	const tinggi = $derived(
		teknik === 'matriks' && lebarPenuh ? Math.max(tinggiMinMatriks(isi.liga.length), ruang) : ruang
	);
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let matriks = $state.raw<ReturnType<typeof buatMatriks>>();
	let sorotkan = $state.raw<Penyorot>();

	const n = $derived(pilihan[geser]);
	const data = $derived(isi.besar.slice(0, n));
	const urut = $derived(
		isi.urut.komunitas.filter((i) => data.some((f) => f[0] === i || f[1] === i))
	);
	const total = untrack(() => d3.sum(isi.arus, (f) => f[2]));
	const porsiDari = (k: number) => Math.round((d3.sum(isi.besar.slice(0, k), (f) => f[2]) / total) * 100);
	const tanpaArus = $derived(
		teknik !== 'matriks' && sorot !== null && !urut.includes(sorot)
			? `${isi.liga[sorot].negara} tidak punya arus di antara ${n} terbesar. Naikkan jumlah arusnya.`
			: ''
	);
	// Arus berjumlah sama di batas bawah hanya ikut sebagian.
	const seri = $derived(n < isi.arus.length && isi.besar[n][2] === isi.besar[n - 1][2]);
	const pita = untrack(
		() => `linear-gradient(90deg, ${[1, 8, 20, isi.maks].map(warnaSel(isi.maks)).join(', ')})`
	);
	const lima = (ujung: 0 | 1) => isi.besar.filter((f: Arus) => f[ujung] === sorot).slice(0, 5);
	const pilih = (i: number) => (sorot = i === sorot ? null : i);

	// Arus yang dibahas langkah Sankey (dua terbesar) dan langkah arc (arus ke Turki).
	const keTurkiArus = untrack(() => isi.besar.slice(0, 40).filter((f) => isi.liga[f[1]].id === 'TR1'));
	const AKSEN: Record<number, Arus[]> = untrack(() => {
		const inggris = isi.liga.findIndex((l) => l.id === 'GB1');
		// Matriks: arus di dalam kelompok Portugal (yang disebut judulnya). Chord: arus besar keluar dan masuk Inggris.
		const kom = isi.liga.find((l) => l.id === 'PO1')?.kom;
		return {
			0: isi.arus.filter((f) => isi.liga[f[0]].kom === kom && isi.liga[f[1]].kom === kom),
			2: isi.besar.slice(0, 40).filter((f) => f[0] === inggris || f[1] === inggris),
			3: isi.besar.slice(0, 2),
			4: keTurkiArus
		};
	});
	// Judul ikut membicarakan arus yang disorot, bila langkahnya punya judul sendiri.
	const JUDUL_AKSEN: Record<number, string> = untrack(() => ({
		2: `${isi.liga.find((l) => l.id === 'GB1')?.negara} ada di ${AKSEN[2].length} dari 40 jalur terbesar`
	}));
	// Aksen hanya berlaku selama teknik dan jumlah arus masih seperti yang diatur langkahnya.
	let aksen = $state.raw<{ kunci: string; arus: Arus[]; judul?: string }>({ kunci: '', arus: [] });
	const aksenAktif = $derived(aksen.kunci === `${teknik}-${geser}` ? aksen.arus : []);
	const judul = $derived(
		aksenAktif.length && aksen.judul
			? aksen.judul
			: teknik === 'matriks'
			? judulMatriks(isi, urutan)
			: judulArus(isi, data)[teknik === 'chord' ? 0 : teknik === 'sankey' ? 1 : 2]
	);
	// Begitu pembaca memilih sendiri (teknik, jumlah arus, atau liga), aksen langkah dilepas.
	const lepasAksen = () => (aksen = { kunci: '', arus: [] });
	function pilihTeknik(kunci: Teknik) {
		lepasAksen();
		teknik = kunci;
	}
	$effect(() => {
		if (sorot !== null) untrack(lepasAksen);
	});

	const LANGKAH = untrack(() => {
		const negara = (i: number) => isi.liga[i].negara;
		const [a, b] = isi.besar;
		const keTurki = keTurkiArus.length;
		const inggris = isi.liga.findIndex((l) => l.id === 'GB1');
		// Liga yang melepas paling banyak, dan ke berapa liga pemain Inggris pergi.
		const lepas = d3.rollup(isi.arus, (v) => d3.sum(v, (f) => f[2]), (f) => f[0]);
		const pelepas = d3.greatest(lepas, ([, v]) => v)![0];
		const tujuanInggris = isi.arus.filter((f) => f[0] === inggris).length;
		// Busur terpanjang di chord 40 arus: liga yang paling banyak ikut di arus besar.
		const busur = new Map<number, number>();
		for (const f of isi.besar.slice(0, 40))
			for (const u of [f[0], f[1]]) busur.set(u, (busur.get(u) ?? 0) + f[2]);
		const terpanjang = d3.greatest(busur, ([, v]) => v)![0];
		const dariInggris = keTurkiArus.some((f) => f[0] === inggris);
		return [
			{
				nama: judulMatriks(isi, 'komunitas'),
				isi: `Tiap kotak adalah pemain yang pindah dari liga di baris ke liga di kolom, makin gelap makin banyak. Garis tebal membungkus liga yang sering bertukar pemain.${pelepas === inggris ? ` Baris Inggris melepas paling banyak, ke ${tujuanInggris} liga lain.` : ''}`
			},
			{
				nama: 'Terlalu banyak jalur untuk diikuti sekaligus',
				isi: `${cacah(isi.arus.length)} arus antarliga digambar sekaligus sebagai pita, dan pitanya saling menimpa. Untuk mengikuti pemain Inggris, ambil jalur terbesar saja.`
			},
			{
				nama: `${negara(inggris)} ada di ${AKSEN[2].length} dari 40 jalur terbesar`,
				isi: `Empat puluh jalur terbesar memuat ${porsiDari(40)}% perpindahan antarliga. Busur ${negara(terpanjang)} paling panjang: liga inilah yang paling sering muncul di jalur besar.`
			},
			{
				nama: `Jalur terbesar: ${negara(a[0])} ke ${negara(a[1])}, ${a[2]} pemain`,
				isi: `Kiri melepas, kanan merekrut. Sesudahnya ${negara(b[0])} ke ${negara(b[1])} (${b[2]} pemain).${isi.liga[a[1]].saldo < 0 ? ` ${negara(a[1])} menerima pemain ${negara(a[0])} paling banyak, padahal ${negara(a[1])} sendiri lebih banyak melepas daripada merekrut.` : ''}`
			},
			{
				nama: 'Turki menjadi muara',
				isi: `Turki menerima ${keTurki} dari 40 jalur terbesar${dariInggris ? ', termasuk dari Inggris' : ''}. Sekarang giliran Anda: ganti teknik, jumlah arus, atau sorot satu liga.`
			}
		];
	});

	// Alamat seperti #sankey membuka teknik itu (dipakai untuk mengambil gambar).
	function bacaAlamat() {
		const nama = location.hash.slice(1);
		const cocok = nama === 'matriks-liga' ? 'matriks' : TEKNIK.find(([t]) => t === nama)?.[0];
		if (!cocok) return;
		teknik = cocok;
		geser = empatPuluh;
		// Tunggu grafik di atasnya selesai mengatur tinggi, baru menggulir.
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(bagian)));
	}

	function ganti(i: number) {
		teknik = (['matriks', 'chord', 'chord', 'sankey', 'arc'] as const)[i];
		geser = i === 1 ? semuanya : empatPuluh;
		if (i === 0) urutan = 'komunitas';
		aksen = { kunci: `${teknik}-${geser}`, arus: AKSEN[i] ?? [], judul: JUDUL_AKSEN[i] };
		tutupKeterangan();
	}

	// Saat teknik atau jumlah arus berganti, gambar lama memudar di atas gambar baru yang muncul.
	let kunciLama = '';
	function silang(kunci: string) {
		const lama = wadah.firstElementChild as HTMLElement | null;
		if (!kunciLama || kunci === kunciLama || !lama || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			kunciLama = kunci;
			return () => {};
		}
		const dariMatriks = kunciLama.startsWith('matriks-');
		kunciLama = kunci;
		// Salinan yang masih memudar dari pergantian sebelumnya dibuang dulu agar tidak ikut tersalin.
		for (const s of wadah.querySelectorAll(':scope > [data-salinan]')) s.remove();
		// Seluruh isi bidang disalin (matriks terdiri dari beberapa bagian), lalu diletakkan di atas yang baru.
		// Kelas wadah sudah mengikuti teknik baru, jadi kelas matriks dipulihkan pada salinannya.
		const salinan = wadah.cloneNode(true) as HTMLElement;
		salinan.classList.toggle('matriks', dariMatriks);
		salinan.dataset.salinan = '';
		const gulirLama = [...wadah.querySelectorAll<HTMLElement>('.gulirm')].map((g) => [g.scrollLeft, g.scrollTop]);
		salinan.removeAttribute('role');
		salinan.setAttribute('aria-hidden', 'true');
		return () => {
			for (const anak of wadah.children)
				if (!(anak as HTMLElement).dataset.salinan)
					(anak as HTMLElement).animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 450,
					delay: 120,
					fill: 'backwards'
				});
			salinan.style.cssText += `;position:absolute;left:0;top:0;width:${wadah.clientWidth}px;height:${wadah.clientHeight}px;pointer-events:none;overflow:hidden;margin:0`;
			wadah.append(salinan);
			salinan.querySelectorAll<HTMLElement>('.gulirm').forEach((g, i) => {
				[g.scrollLeft, g.scrollTop] = gulirLama[i] ?? [0, 0];
			});
			salinan.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' }).onfinish = () =>
				salinan.remove();
		};
	}

	// Gambar ulang bila teknik, jumlah arus, atau ukurannya berubah.
	$effect(() => {
		if (!lebar) return;
		const selesai = untrack(() => silang(`${teknik}-${geser}`));
		if (teknik === 'matriks') {
			const m = buatMatriks(wadah, isi, pilih, tinggi);
			matriks = m;
			sorotkan = m.sorot;
		} else {
			matriks = undefined;
			// Sankey memberi ruang tambahan untuk nama simpul kecil di bagian bawah.
			sorotkan = GAMBAR[teknik](wadah, { liga: isi.liga, data, urut, pilih, tinggi: tinggi - 22 });
		}
		selesai();
	});
	$effect(() => matriks?.susun(isi.urut[urutan], urutan === 'komunitas'));
	$effect(() => sorotkan?.(sorot, aksenAktif));

	onMount(() => {
		// Tinggi bidang tetap, agar berganti teknik tidak menggeser teks cerita.
		// Di layar lebar tingginya diukur: layar dikurangi judul, tombol, legenda, dan sumber yang benar-benar
		// tampil di panel, agar seluruh panel muat juga di laptop kecil (misalnya 900x700).
		const panel = wadah.closest<HTMLElement>('.tempel');
		const baris = wadah.parentElement!;
		const ukur = () => {
			lebarPenuh = !sempit();
			const lain = panel ? panel.offsetHeight - baris.offsetHeight : 300;
			const sisa = lebarPenuh ? innerHeight - lain - 8 : innerHeight * PORSI_SEMPIT;
			ruang = Math.round(Math.max(lebarPenuh ? 340 : TINGGI_MIN_SEMPIT, Math.min(700, sisa)));
		};
		ukur();
		bacaAlamat();
		const lepas = ikutiLayar(ukur);
		const berhenti = ikutiLebar(wadah, (l) => (lebar = l));
		// Isi panel lain ikut berubah tinggi: tombol berbeda per teknik, baris status bisa dua baris, huruf
		// web dimuat belakangan, dan teks langkah hilang saat berpindah dari mode tombol. Ukur ulang setelah
		// DOM selesai berubah. Tinggi yang sama tidak menggambar ulang, jadi pengamat ini tidak berputar.
		let bingkai = 0;
		const amati = new ResizeObserver(() => {
			cancelAnimationFrame(bingkai);
			bingkai = requestAnimationFrame(ukur);
		});
		if (panel) amati.observe(panel);
		return () => {
			lepas();
			berhenti();
			amati.disconnect();
			cancelAnimationFrame(bingkai);
		};
	});
</script>

<svelte:window onhashchange={bacaAlamat} />

{#snippet rincian()}
	{#if sorot === null}
		<p>Tiap baris melepas, tiap kolom merekrut. Klik nama liga untuk melihat angkanya.</p>
		<div class="skala">
			<span>1</span><i style:background={pita} aria-hidden="true"></i><span>{isi.maks} transfer</span>
		</div>
	{:else}
		{@const l = isi.liga[sorot]}
		<h3 class="utama">{l.negara}</h3>
		<p>{cacah(l.volume)} transfer antarliga, saldo {tanda(l.saldo)} pemain.</p>
		<h3>Paling banyak melepas ke</h3>
		<ol>
			{#each lima(0) as f (f[1])}
				<li><span>{isi.liga[f[1]].negara}</span><b>{f[2]}</b></li>
			{/each}
		</ol>
		<h3>Paling banyak merekrut dari</h3>
		<ol>
			{#each lima(1) as f (f[0])}
				<li><span>{isi.liga[f[0]].negara}</span><b>{f[2]}</b></li>
			{/each}
		</ol>
	{/if}
{/snippet}

<section class="bagian" id="arus-liga" bind:this={bagian} aria-labelledby="judul-arus">
	<Cerita kunci="arus" langkah={LANGKAH} onganti={ganti}>
		<h2 id="judul-arus">{judul}</h2>
		<div class="alat">
			<div class="grup">
				<span>Teknik</span>
				<div class="pil" role="group" aria-label="Teknik">
					{#each TEKNIK as [kunci, nama] (kunci)}
						<button type="button" aria-pressed={teknik === kunci} onclick={() => pilihTeknik(kunci)}>
							{nama}
						</button>
					{/each}
				</div>
			</div>
			{#if teknik === 'matriks'}
				<div class="grup">
					<span>Urutan liga</span>
					<div class="pil" role="group" aria-label="Urutan liga">
						{#each URUTAN as [kunci, nama] (kunci)}
							<button type="button" aria-pressed={urutan === kunci} onclick={() => {
								lepasAksen();
								urutan = kunci;
							}}>
								{nama}
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<label class="grup geser">
					<span>Arus terbesar yang digambar: <b>{n}</b></span>
					<input
						type="range"
						min="0"
						max={semuanya}
						step="1"
						aria-valuetext="{n} arus"
						bind:value={geser}
						oninput={lepasAksen}
					/>
				</label>
			{/if}
			<PilihSorot {isi} bind:sorot />
		</div>
		<p class="kecil status" aria-live="polite">
			{#if tanpaArus}
				{tanpaArus}
			{:else if teknik === 'matriks' && sorot !== null}
				<!-- Ringkasan di dekat grafik, karena rincian lengkapnya bisa berada di luar layar. -->
				{isi.liga[sorot].negara}: saldo {tanda(isi.liga[sorot].saldo)} pemain. Terbanyak melepas ke {isi
					.liga[lima(0)[0]?.[1]]?.negara ?? 'tidak ada'}, merekrut dari {isi.liga[lima(1)[0]?.[0]]
					?.negara ?? 'tidak ada'}.
			{:else if teknik === 'matriks'}
				Semua {isi.arus.length} arus, {cacah(total)} transfer antarliga.
			{:else if teknik === 'arc'}
				{n} arus. Busur atas (layar sempit: kanan) ke liga sesudahnya, bawah (kiri) ke sebelumnya.
			{:else}
				{n === isi.arus.length ? 'Semua ' : ''}{n} arus, {porsiDari(n)}% dari {cacah(total)} transfer antarliga.
			{/if}
		</p>
		<div class="baris" style:height="{tinggi}px">
			<div
				class="gambar"
				class:matriks={teknik === 'matriks'}
				bind:this={wadah}
				role="img"
				aria-label={teksAlt(ALT[teknik], judul, 'Angkanya ada di tabel di bawah grafik.')}
			></div>
			{#if teknik === 'matriks'}
				<div class="panel">{@render rincian()}</div>
			{/if}
		</div>
		<LegendaKonf label={teknik === 'matriks' ? 'Tanda di samping nama' : 'Warna menurut liga asal'} />
		<Sumber {meta}>
			Transfer antarliga musim 2025/26, tanpa kepulangan pinjaman. Liga disebut dengan nama
			negaranya.
		</Sumber>
	</Cerita>

	{#if teknik === 'matriks'}
		<div class="bawah">{@render rincian()}</div>
	{/if}

	<details>
		<summary>Tampilkan angka {n} arus terbesar</summary>
		{#if seri}
			<p class="kecil">
				Di batas bawah ada beberapa arus berisi {isi.besar[n][2]} transfer; hanya sebagian yang ikut.
			</p>
		{/if}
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
</section>

<style>
	.baris {
		display: flex;
		align-items: flex-start;
		gap: 24px;
		margin-top: 4px;
	}

	.gambar {
		flex: 1 1 0;
		min-width: 0;
		max-height: 100%;
		overflow: auto;
		position: relative;
	}

	.matriks {
		display: flex;
	}

	.gambar > :global(svg) {
		flex: none;
	}

	.gambar > :global(.gulirm) {
		min-width: 0;
		overflow-x: auto;
		overflow-y: hidden;
	}

	.panel {
		flex: 0 0 230px;
		max-height: 100%;
		overflow: auto;
		color: var(--tinta2);
		font-size: 14px;
	}

	.bawah {
		display: none;
		margin-top: 10px;
		color: var(--tinta2);
		font-size: 14px;
	}

	.skala {
		display: flex;
		align-items: center;
		gap: 8px;
		margin-top: 12px;
	}

	.skala i {
		width: 120px;
		height: 10px;
		border-radius: 5px;
	}

	.daftar {
		max-width: 560px;
		max-height: 360px;
		overflow: auto;
	}

	/* Tinggi judul dan keterangan tetap di layar sempit, agar teks cerita tidak bergeser. */
	@media (max-width: 899px) {
		h2 {
			min-height: 3.45em;
		}

		.status {
			min-height: 3em;
		}
	}

	/* Rincian pindah ke bawah cerita bila tidak muat di samping matriks. */
	@media (max-width: 1099px) {
		.panel {
			display: none;
		}

		.bawah {
			display: block;
		}
	}
</style>
