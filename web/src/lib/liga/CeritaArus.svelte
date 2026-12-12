<script lang="ts">
	// Satu cerita untuk tiga cara menggambar arus antarliga: chord, Sankey, dan arc.
	import { teksAlt } from '#lib/alt.ts';
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import { ikutiPanel, PORSI_SEMPIT, sempit, sisaLayar, TINGGI_MIN_SEMPIT } from '#lib/cerita/layar.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import { cacah } from '#lib/format.ts';
	import { ikutiLayar, ikutiLebar, tutupKeterangan } from './alat.ts';
	import { arc, aturAlur, chord, sankey, type Penyorot } from './arus.ts';
	import { judulArus, pilihanArus, type Arus, type IsiLiga } from './data.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import PilihSorot from './PilihSorot.svelte';

	let {
		isi,
		sorot = $bindable()
	}: { isi: IsiLiga; sorot: number | null } = $props();

	type Teknik = 'chord' | 'sankey' | 'arc';
	// Jenis grafik dan datanya, untuk teks alternatif.
	const ALT: Record<Teknik, string> = {
		chord: 'Diagram chord transfer antar-32 liga musim 2025/26: busur di tepi adalah liga, pita adalah transfer antara dua liga',
		sankey: 'Diagram Sankey transfer antarliga musim 2025/26: liga asal di kiri, liga tujuan di kanan, tebal pita sebanding dengan jumlah transfer',
		arc: 'Diagram arc transfer antarliga musim 2025/26: liga berjajar di satu garis, lengkung menghubungkan liga yang bertukar pemain'
	};
	const TEKNIK: [Teknik, string][] = [
		['chord', 'Chord'],
		['sankey', 'Sankey'],
		['arc', 'Arc']
	];
	const GAMBAR = { chord, sankey, arc };

	const pilihan = untrack(() => pilihanArus(isi.arus.length));
	const empatPuluh = pilihan.indexOf(40);
	const semuanya = pilihan.length - 1;

	let teknik = $state<Teknik>('chord');
	let geser = $state(semuanya);
	let lebar = $state(0);
	// Ruang tegak yang tersisa di panel.
	let tinggi = $state(520);
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let sorotkan = $state.raw<Penyorot>();
	// Garis aliran bergerak terus, jadi pembaca bisa menjedanya. Aliran juga berhenti sendiri selama
	// grafiknya tidak terlihat. Tanpa gerak (prefers-reduced-motion) tidak ada aliran dan tidak ada tombol.
	let alurDijeda = $state(false);
	let terlihat = $state(false);
	let bisaGerak = $state(false);

	const n = $derived(pilihan[geser]);
	const data = $derived(isi.besar.slice(0, n));
	const urut = $derived(
		isi.urut.komunitas.filter((i) => data.some((f) => f[0] === i || f[1] === i))
	);
	const total = untrack(() => d3.sum(isi.arus, (f) => f[2]));
	const porsiDari = (k: number) => Math.round((d3.sum(isi.besar.slice(0, k), (f) => f[2]) / total) * 100);
	// Ringkasan liga yang disorot: semua perpindahannya semusim, lalu posisinya di rute yang digambar.
	const ringkasan = $derived.by(() => {
		if (sorot === null) return null;
		const i = sorot;
		const negara = (j: number) => isi.liga[j].negara;
		const masuk = isi.arus.filter((f) => f[1] === i);
		const keluar = isi.arus.filter((f) => f[0] === i);
		const dari = d3.greatest(masuk, (f) => f[2]);
		const ke = d3.greatest(keluar, (f) => f[2]);
		const tampil = data.filter((f) => f[0] === i || f[1] === i).length;
		const asalTujuan = [
			dari && `paling banyak datang dari ${negara(dari[0])} (${dari[2]} pemain)`,
			ke && `paling banyak pergi ke ${negara(ke[1])} (${ke[2]})`
		].filter(Boolean);
		return {
			utama: `${negara(i)} merekrut ${cacah(d3.sum(masuk, (f) => f[2]))} pemain dari ${masuk.length} liga lain dan melepas ${cacah(d3.sum(keluar, (f) => f[2]))} ke ${keluar.length} liga.`,
			rinci:
				(asalTujuan.length ? `Musim ini ${asalTujuan.join(', ')}. ` : '') +
				(tampil
					? `Ada di ${tampil} dari ${n} rute yang digambar.`
					: `Tidak ada di ${n} rute paling ramai; tambah jumlah rutenya.`)
		};
	});
	// Arus berjumlah sama di batas bawah hanya ikut sebagian.
	const seri = $derived(n < isi.arus.length && isi.besar[n][2] === isi.besar[n - 1][2]);
	const pilih = (i: number) => (sorot = i === sorot ? null : i);

	// Arus yang dibahas langkah chord 40 arus (Inggris), Sankey (dua terbesar), dan arc (arus ke Turki).
	const keTurkiArus = untrack(() => isi.besar.slice(0, 40).filter((f) => isi.liga[f[1]].id === 'TR1'));
	const AKSEN: Record<number, Arus[]> = untrack(() => {
		const inggris = isi.liga.findIndex((l) => l.id === 'GB1');
		return {
			1: isi.besar.slice(0, 40).filter((f) => f[0] === inggris || f[1] === inggris),
			2: isi.besar.slice(0, 2),
			3: keTurkiArus
		};
	});
	// Judul ikut membicarakan arus yang disorot, bila langkahnya punya judul sendiri.
	const JUDUL_AKSEN: Record<number, string> = untrack(() => ({
		1: `${isi.liga.find((l) => l.id === 'GB1')?.negara} ada di ${AKSEN[1].length} dari 40 rute paling ramai`
	}));
	// Aksen hanya berlaku selama teknik dan jumlah arus masih seperti yang diatur langkahnya.
	let aksen = $state.raw<{ kunci: string; arus: Arus[]; judul?: string }>({ kunci: '', arus: [] });
	const aksenAktif = $derived(aksen.kunci === `${teknik}-${geser}` ? aksen.arus : []);
	const judul = $derived(
		aksenAktif.length && aksen.judul
			? aksen.judul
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
		// Busur terpanjang di chord 40 arus: liga yang paling banyak ikut di arus besar.
		const busur = new Map<number, number>();
		for (const f of isi.besar.slice(0, 40))
			for (const u of [f[0], f[1]]) busur.set(u, (busur.get(u) ?? 0) + f[2]);
		const terpanjang = d3.greatest(busur, ([, v]) => v)![0];
		const dariInggris = keTurkiArus.some((f) => f[0] === inggris);
		// Tujuan kedua terbesar asal rute kedua, untuk menunjukkan seberapa menonjol tujuan pertamanya.
		const tujuanLain = d3.max(isi.arus.filter((f) => f[0] === b[0] && f[1] !== b[1]), (f) => f[2]) ?? 0;
		return [
			{
				nama: 'Terlalu banyak rute untuk diikuti sekaligus',
				isi: `${cacah(isi.arus.length)} rute antarliga digambar sekaligus. Satu pita adalah satu rute: pemain yang pindah dari satu liga ke liga lain. Pitanya saling menimpa, jadi untuk mengikuti pemain Inggris, ambil rute yang paling ramai saja.`
			},
			{
				nama: `${negara(inggris)} ada di ${AKSEN[1].length} dari 40 rute paling ramai`,
				isi: `Empat puluh rute paling ramai memuat ${porsiDari(40)}% perpindahan antarliga. Busur ${negara(terpanjang)} paling panjang: liga inilah yang paling sering muncul di rute ramai.`
			},
			{
				nama: `Rute paling ramai: ${negara(a[0])} ke ${negara(a[1])}, ${a[2]} pemain`,
				isi: `Kiri melepas, kanan merekrut. Sesudahnya ${negara(b[0])} ke ${negara(b[1])} (${b[2]} pemain)${tujuanLain > 0 && b[2] >= 2 * tujuanLain ? `, jauh di atas tujuan ${negara(b[0])} lainnya (paling banyak ${tujuanLain})` : ''}.${isi.liga[a[1]].saldo < 0 ? ` ${negara(a[1])} menerima pemain ${negara(a[0])} paling banyak, padahal ${negara(a[1])} sendiri lebih banyak melepas daripada merekrut.` : ''}`
			},
			{
				nama: 'Turki menjadi muara',
				isi: `Turki menerima ${keTurki} dari 40 rute paling ramai${dariInggris ? ', termasuk dari Inggris' : ''}. Sekarang giliran Anda: ganti teknik, jumlah rute, atau sorot satu liga.`
			}
		];
	});

	// Alamat seperti #sankey membuka teknik itu (dipakai untuk mengambil gambar).
	function bacaAlamat() {
		const nama = location.hash.slice(1);
		const cocok = TEKNIK.find(([t]) => t === nama)?.[0];
		if (!cocok) return;
		teknik = cocok;
		geser = empatPuluh;
		// Tunggu grafik di atasnya selesai mengatur tinggi, baru menggulir.
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(bagian)));
	}

	function ganti(i: number) {
		teknik = (['chord', 'chord', 'sankey', 'arc'] as const)[i];
		geser = i === 0 ? semuanya : empatPuluh;
		aksen = { kunci: `${teknik}-${geser}`, arus: AKSEN[i] ?? [], judul: JUDUL_AKSEN[i] };
		tutupKeterangan();
	}

	// Saat teknik atau jumlah arus berganti, tanda di grafik lama memudar, tanda di grafik baru muncul, dan
	// nama tiap liga meluncur dari tempatnya di grafik lama ke tempatnya di grafik baru. Dengan begitu mata
	// bisa mengikuti liga yang sama dari chord ke Sankey ke arc.
	let kunciLama = '';
	// Tempat nama di grafik lama dan batas waktu perpindahan yang sedang berjalan. Bila grafik baru
	// digambar ulang di tengah perpindahan (misalnya lebarnya berubah), kemunculannya diulang dari sini.
	let tempatBerjalan: Map<string, number[][]> | null = null;
	let berjalanSampai = 0;
	const LAMA_PINDAH = 1300;

	function silang(kunci: string) {
		const lama = wadah.querySelector<SVGSVGElement>(':scope > svg:not([data-salinan])');
		if (kunci === kunciLama && tempatBerjalan && performance.now() < berjalanSampai) {
			const tempat = tempatBerjalan;
			// Ukuran wadah sudah berubah, jadi tempat lama tidak cocok lagi: nama cukup muncul perlahan.
			return () => munculkan(tempat, false);
		}
		if (!kunciLama || kunci === kunciLama || !lama || matchMedia('(prefers-reduced-motion: reduce)').matches) {
			kunciLama = kunci;
			return () => {};
		}
		kunciLama = kunci;
		// Salinan yang masih memudar dari pergantian sebelumnya dibuang dulu.
		for (const s of wadah.querySelectorAll(':scope > [data-salinan]')) s.remove();
		// Satu liga bisa punya dua nama (Sankey: kiri dan kanan); semua tempatnya disimpan.
		const tempatLama = new Map<string, number[][]>();
		for (const t of lama.querySelectorAll<SVGTextElement>('.nama[data-i]')) {
			const daftar = tempatLama.get(t.dataset.i!) ?? [];
			daftar.push(pusat(t));
			tempatLama.set(t.dataset.i!, daftar);
		}
		// Salinan grafik lama tanpa nama: namanya tidak memudar, tetapi pindah bersama nama di grafik baru.
		const salinan = lama.cloneNode(true) as SVGSVGElement;
		salinan.querySelectorAll('.nama').forEach((t) => t.remove());
		salinan.dataset.salinan = '';
		salinan.setAttribute('aria-hidden', 'true');
		tempatBerjalan = tempatLama;
		berjalanSampai = performance.now() + LAMA_PINDAH;
		return () => {
			salinan.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none';
			wadah.append(salinan);
			salinan.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in-out' }).onfinish = () =>
				salinan.remove();
			munculkan(tempatLama);
		};
	}

	function pusat(e: Element) {
		const asal = wadah.getBoundingClientRect();
		const b = e.getBoundingClientRect();
		return [b.x + b.width / 2 - asal.x, b.y + b.height / 2 - asal.y];
	}

	// Tanda di grafik baru muncul perlahan, nama meluncur dari tempatnya di grafik lama.
	function munculkan(tempat: Map<string, number[][]>, luncurkan = true) {
		const baru = wadah.querySelector<SVGSVGElement>(':scope > svg:not([data-salinan])');
		if (!baru) return;
		const muncul = { duration: 500, delay: 300, easing: 'ease-out', fill: 'backwards' as const };
		// Busur arc digambar dari liga asal ke liga tujuan, lalu ujung panahnya muncul: arah rute terbaca
		// dari geraknya. Tanda lain cukup muncul perlahan.
		const rute = baru.querySelectorAll<SVGPathElement>('path.rute');
		const gambar = { duration: 900, delay: 250, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' as const };
		for (const e of rute) {
			const p = e.getTotalLength();
			e.animate(
				[
					{ strokeDasharray: `${p} ${p}`, strokeDashoffset: p },
					{ strokeDasharray: `${p} ${p}`, strokeDashoffset: 0 }
				],
				gambar
			);
		}
		for (const e of baru.querySelectorAll<SVGElement>('path:not(.rute), circle, line, rect'))
			e.animate([{ opacity: 0 }, { opacity: 1 }], e.closest('marker') && rute.length ? { ...muncul, delay: 1000, duration: 250 } : muncul);
		const luncur = { duration: 800, easing: 'cubic-bezier(.25,.7,.2,1)' };
		// Daftar disalin agar tempat lama tetap utuh bila kemunculan perlu diulang.
		const sisa = new Map([...tempat].map(([k, v]) => [k, [...v]]));
		for (const t of baru.querySelectorAll<SVGTextElement>('.nama[data-i]')) {
			const daftar = luncurkan ? sisa.get(t.dataset.i!) : undefined;
			if (!daftar?.length) {
				t.animate([{ opacity: 0 }, { opacity: 1 }], muncul);
				continue;
			}
			const [x, y] = pusat(t);
			// Nama meluncur dari tempat lama yang terdekat; tempat itu tidak dipakai nama berikutnya,
			// kecuali tinggal satu (Sankey ke chord: dua nama berasal dari satu tempat).
			const k = d3.minIndex(daftar, ([a, b]) => (a - x) ** 2 + (b - y) ** 2);
			const dulu = daftar.length > 1 ? daftar.splice(k, 1)[0] : daftar[0];
			t.animate([{ translate: `${dulu[0] - x}px ${dulu[1] - y}px` }, { translate: '0px 0px' }], luncur);
		}
	}

	// Gambar ulang bila teknik, jumlah arus, atau ukurannya berubah.
	$effect(() => {
		if (!lebar) return;
		const selesai = untrack(() => silang(`${teknik}-${geser}`));
		// Sankey memberi ruang tambahan untuk nama simpul kecil di bagian bawah.
		sorotkan = GAMBAR[teknik](wadah, { liga: isi.liga, data, urut, pilih, tinggi: tinggi - 22 });
		selesai();
	});
	$effect(() => sorotkan?.(sorot, aksenAktif));
	$effect(() => aturAlur(wadah, !alurDijeda && terlihat));

	onMount(() => {
		// Tinggi bidang tetap, agar berganti teknik tidak menggeser teks cerita. Di layar lebar bidang
		// mengisi sisa layar sesudah judul, tombol, legenda, dan sumber; di mode tombol separuh layar.
		const baris = wadah.parentElement!;
		let lain: number | null = null;
		const ukur = () => {
			const sisa = !sempit() && lain !== null ? sisaLayar(lain) : innerHeight * PORSI_SEMPIT;
			tinggi = Math.round(Math.max(sempit() ? TINGGI_MIN_SEMPIT : 340, Math.min(700, sisa)));
		};
		const lepasPanel = ikutiPanel(baris, (l) => {
			lain = l;
			ukur();
		});
		bacaAlamat();
		bisaGerak = !matchMedia('(prefers-reduced-motion: reduce)').matches;
		const pengamat = new IntersectionObserver(([e]) => (terlihat = e.isIntersecting));
		pengamat.observe(wadah);
		const lepas = ikutiLayar(ukur);
		const berhenti = ikutiLebar(wadah, (l) => (lebar = l));
		return () => {
			lepas();
			lepasPanel();
			berhenti();
			pengamat.disconnect();
		};
	});
</script>

<svelte:window onhashchange={bacaAlamat} />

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
			<label class="grup geser">
				<span>Jumlah rute yang digambar: <b>{n}</b></span>
				<input
					type="range"
					min="0"
					max={semuanya}
					step="1"
					aria-valuetext="{n} rute paling ramai"
					bind:value={geser}
					oninput={lepasAksen}
				/>
			</label>
			<PilihSorot {isi} bind:sorot />
			{#if bisaGerak}
				<button type="button" class="jeda" onclick={() => (alurDijeda = !alurDijeda)}>
					<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
						{#if alurDijeda}<path d="M2.5 1.5 10.5 6 2.5 10.5Z" />{:else}<path
								d="M2 1.5h3v9H2zM7 1.5h3v9H7z"
							/>{/if}
					</svg>
					{alurDijeda ? 'Jalankan aliran' : 'Jeda aliran'}
				</button>
			{/if}
		</div>
		<!-- Ringkasan liga yang disorot menggantikan keterangan dan legenda di tempat yang sama, agar tinggi
		     panel tidak berubah saat pembaca mengklik nama liga. -->
		<div class="penjelas">
			<div class="biasa" inert={ringkasan !== null}>
				<p class="kecil status">
					{#if teknik === 'arc'}
						{n} rute paling ramai. Tiap busur satu rute; panah menunjuk liga tujuan.
					{:else}
						{n === isi.arus.length ? `Semua ${n} rute` : `${n} rute paling ramai`}, {porsiDari(n)}% dari {cacah(total)} transfer antarliga.
					{/if}
				</p>
				<LegendaKonf label="Warna menurut liga asal" petunjuk="Pilih nama liga untuk menyorot rutenya." />
			</div>
			<div class="ringkas" aria-live="polite">
				{#if ringkasan}
					<p>
						<b>{ringkasan.utama}</b>
						<button type="button" class="lepas" onclick={() => (sorot = null)}>Lepas sorotan</button>
					</p>
					<p class="kecil">{ringkasan.rinci}</p>
				{/if}
			</div>
		</div>
		<div class="baris" style:height="{tinggi}px">
			<div
				class="gambar"
				bind:this={wadah}
				role="img"
				aria-label={teksAlt(ALT[teknik], judul, 'Angkanya ada di tabel di bawah grafik.')}
			></div>
		</div>
	</Cerita>

	<details>
		<summary>Tampilkan angka {n} rute paling ramai</summary>
		{#if seri}
			<p class="kecil">
				Di batas bawah ada beberapa rute berisi {isi.besar[n][2]} transfer; hanya sebagian yang ikut.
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

	/* Grafik selalu selebar bidangnya, jadi bidang tidak perlu digulir. Salinan grafik lama diletakkan
	   di atasnya selama perpindahan antarteknik. */
	.gambar {
		flex: 1 1 0;
		min-width: 0;
		/* Setinggi bidangnya, bukan setinggi isinya: salinan grafik lama yang lebih tinggi daripada grafik
		   baru tidak memunculkan bilah gulir (yang mengubah lebar lalu menggambar ulang di tengah perpindahan). */
		height: 100%;
		/* Arc tegak di kolom sempit bisa lebih tinggi daripada bidangnya: boleh digulir ke bawah,
		   tetapi tidak ke samping (nama negara di tepi chord sedikit melewati kotak). */
		overflow: hidden auto;
		position: relative;
	}

	.gambar > :global(svg) {
		display: block;
		flex: none;
	}

	.daftar {
		max-width: 560px;
		max-height: 360px;
		overflow: auto;
	}

	/* Keterangan satu baris di layar lebar (semua kalimatnya pendek) dan dua baris di layar sempit, agar
	   tingginya tetap saat teknik berganti: tinggi panel hanya diukur saat dipasang atau saat jendela
	   berubah ukuran. */
	.status {
		min-height: 1.5em;
		margin-bottom: 0;
	}

	/* Keterangan biasa dan ringkasan liga menempati sel yang sama; yang tidak dipakai disembunyikan
	   tanpa melepas ruangnya. */
	.penjelas {
		display: grid;
	}

	.penjelas > * {
		grid-area: 1 / 1;
		min-width: 0;
	}

	.biasa[inert] {
		visibility: hidden;
	}

	.ringkas p {
		margin: 0;
		max-width: none;
	}

	.ringkas p:first-child {
		margin-top: 2px;
		color: var(--tinta);
		font-size: 15px;
	}

	.ringkas .kecil {
		margin-top: 4px;
	}

	/* Setinggi pilihan liga di sebelahnya. */
	.jeda {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		padding: 9px 14px;
		border: 1px solid var(--garis);
		border-radius: 999px;
		background: #fff;
		color: var(--tinta);
		font: 600 14px/1.3 var(--huruf);
		cursor: pointer;
	}

	.jeda svg {
		fill: currentColor;
	}

	.jeda:hover {
		background: var(--hover);
	}

	.lepas {
		min-height: 28px;
		margin-left: 8px;
		padding: 0 4px;
		border: 0;
		background: none;
		color: var(--aksen);
		font: 700 13px var(--huruf);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	/* Di laptop kecil kolom grafik lebih sempit dan keterangan bisa jadi dua baris. */
	@media (max-width: 1279px) {
		.status {
			min-height: 3em;
		}
	}

	/* Tinggi judul tetap di layar sempit, agar teks cerita tidak bergeser. */
	@media (max-width: 899px) {
		h2 {
			min-height: 3.45em;
		}

		.status {
			min-height: 3em;
		}
	}

</style>
