<script lang="ts">
	// Saldo pemain lawan saldo uang tiap liga, dengan rincian aliran uang liga yang dipilih.
	import { teksAlt } from '#lib/alt.ts';
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import { ikutiPanel, PORSI_SEMPIT, sempit, sisaLayar } from '#lib/cerita/layar.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { cacah, deret } from '#lib/format.ts';
	import { ikutiLayar, ikutiLebar, keAlamat } from './alat.ts';
	import { judulKuadran, juta, jutaRingkas, tanda, tandaJuta, type IsiLiga, type Mode } from './data.ts';
	import { buatKuadran } from './kuadran.ts';
	import LegendaKonf from './LegendaKonf.svelte';
	import PilihSorot from './PilihSorot.svelte';

	let {
		isi,
		sorot = $bindable()
	}: { isi: IsiLiga; sorot: number | null } = $props();

	const MODE: [Mode, string][] = [
		['uang', 'Pemain dan uang'],
		['pemain', 'Pemain saja']
	];

	let mode = $state<Mode>('lajur');
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatKuadran>>();

	const inggris = untrack(() => isi.liga.findIndex((l) => l.id === 'GB1'));
	// Selama diatur cerita, sorotan hanya berlaku di grafik ini: kalau ikut dibagi ke grafik di atas,
	// tingginya berubah dan teks yang sedang dibaca terdorong. `undefined` berarti ikut pilihan pembaca.
	let cerita = $state<number | null>();
	const disorot = $derived(cerita === undefined ? sorot : cerita);
	// Pilihan liga dari grafik mana pun mengambil alih dari cerita, termasuk anotasinya.
	// Jalan pertama dilewati: saat itu belum ada pilihan pembaca, dan langkah dari ?langkah= bisa sudah aktif.
	let awal = true;
	$effect(() => {
		void sorot;
		if (awal) {
			awal = false;
			return;
		}
		cerita = undefined;
		catat = -1;
	});

	const judul = $derived(judulKuadran(isi, mode));
	const tabel = $derived([...isi.liga].sort((a, b) => b.uang - a.uang));
	const tanpaBiaya = $derived(
		Math.round((1 - d3.sum(isi.arus, (f) => f[3]) / d3.sum(isi.arus, (f) => f[2])) * 100)
	);
	/** Tiga liga dengan uang terbanyak; `ujung` 0 berarti asal pemain, 1 berarti tujuannya. */
	const uang = (ujung: 0 | 1) =>
		isi.arus
			.filter((f) => f[ujung === 0 ? 1 : 0] === disorot && f[4] > 0)
			.sort((a, b) => b[4] - a[4])
			.slice(0, 3)
			.map((f) => ({ liga: isi.liga[f[ujung]].negara, biaya: jutaRingkas(f[4] / 1e6) }));
	function setel(i: number | null) {
		cerita = undefined;
		catat = -1;
		sorot = i;
	}
	const pilih = (i: number) => setel(i === disorot ? null : i);

	const tujuanUang = untrack(() =>
		isi.arus
			.filter((f) => f[1] === inggris && f[4] > 0)
			.sort((a, b) => b[4] - a[4])
			.slice(0, 3)
			.map((f) => `${isi.liga[f[0]].negara} (${juta(f[4] / 1e6)})`)
	);
	const LANGKAH = untrack(() => {
		const urut = [...isi.liga].sort((a, b) => a.saldo - b.saldo);
		const pen = isi.liga.reduce((a, l) => (l.uang > a.uang ? l : a));
		// "Justru" hanya bila liga yang paling banyak melepas pemain juga paling banyak membayar.
		const beli = isi.liga.reduce((a, l) => (l.uang < a.uang ? l : a));
		return [
			{
				nama: 'Liga yang sama, kini dihitung untung ruginya',
				isi: 'Setiap tanda adalah satu liga, berderet sama seperti di grafik arus tadi. Pada langkah berikutnya setiap liga bergeser menurut saldo pemainnya: direkrut dikurangi dilepas.'
			},
			{
				nama: `Dihitung per pemain, ${urut[0].negara} penjual terbesar`,
				isi: `Di kiri nol, liga yang lebih banyak melepas daripada merekrut. ${urut[0].negara} paling jauh di kiri, disusul ${urut[1].negara}.`
			},
			{
				nama:
					beli.id === urut[0].id
						? `Dihitung dengan uang, ${beli.negara} justru pembeli terbesar`
						: `Dihitung dengan uang, ${beli.negara} pembeli terbesar`,
				isi: `Sumbu tegak menunjukkan uang diterima dikurangi dibayar. Inggris jatuh jauh ke bawah: pemain yang pergi banyak, tetapi yang datang jauh lebih mahal.${pen.saldo < 0 ? ` ${pen.negara} sebaliknya: melepas ${-pen.saldo} pemain lebih banyak daripada yang direkrut dan menerima bersih ${juta(pen.uang)}, terbanyak dari ${isi.liga.length} liga.` : ''}`
			},
			{
				nama: 'Ke mana uang Inggris pergi',
				isi: `Inggris membayar ${juta(isi.liga[inggris].belanja)} ke liga lain, paling banyak ke ${deret(tujuanUang)}. Sekarang giliran Anda: pilih liga lain.`
			}
		];
	});

	// Anotasi mengikuti langkah yang sedang diceritakan; -1 bila pembaca sudah mengatur sendiri.
	let catat = $state(0);
	const penerima = untrack(() => isi.liga.reduce((a, l, i) => (l.uang > isi.liga[a].uang ? i : a), 0));
	const CATATAN = untrack(() => {
		const ing = isi.liga[inggris];
		const pen = isi.liga[penerima];
		return [
			[],
			[{ i: inggris, teks: ['Inggris', `melepas ${-ing.saldo} pemain lebih banyak`, 'daripada yang direkrut'] }],
			[
				{ i: inggris, teks: ['Inggris', `membayar bersih ${jutaRingkas(-ing.uang)}`, 'meski melepas paling banyak'] },
				{ i: penerima, teks: [pen.negara, `menerima bersih ${jutaRingkas(pen.uang)}`] }
			],
			[]
		];
	});
	const catatan = $derived(catat >= 0 ? CATATAN[catat] : []);
	// Liga yang diterangi langkah: yang disebut kartunya dan yang diberi anotasi. Liga lain diredupkan.
	const TERANG = untrack(() => {
		const perSaldo = [...isi.liga.keys()].sort((a, b) => isi.liga[a].saldo - isi.liga[b].saldo);
		const pembeli = isi.liga.reduce((a, l, i) => (l.uang < isi.liga[a].uang ? i : a), 0);
		const unik = (d: number[]) => [...new Set(d)];
		return [[], unik([perSaldo[0], perSaldo[1], inggris]), unik([pembeli, inggris, penerima]), []];
	});
	const terang = $derived(catat >= 0 ? TERANG[catat] : []);

	function ganti(i: number) {
		catat = i;
		mode = i === 0 ? 'lajur' : i === 1 ? 'pemain' : 'uang';
		cerita = i === 3 ? inggris : null;
	}

	// Tinggi judul, tombol, legenda, dan sumber di panel menempel; null sampai diukur.
	let lain: number | null = null;

	function gambar() {
		const sisa = sempit() ? innerHeight * PORSI_SEMPIT : lain === null ? innerHeight - 340 : sisaLayar(lain);
		grafik = buatKuadran(wadah, isi.liga, pilih, sisa, isi.urut.komunitas);
	}

	onMount(() => {
		// Tautan ke bagian ini harus menampilkan grafik lengkapnya, bukan langkah pertama cerita.
		if (location.hash === '#pemain-uang') mode = 'uang';
		const berhenti = ikutiLebar(wadah, () => {
			gambar();
			keAlamat(bagian);
		});
		const lepas = ikutiLayar(gambar);
		// Gambar ulang bila panel berubah tinggi (huruf termuat, judul melipat); di mode tombol tidak perlu.
		const lepasPanel = ikutiPanel(wadah, (l) => {
			lain = l;
			if (grafik && !sempit()) gambar();
		});
		return () => {
			berhenti();
			lepas();
			lepasPanel();
		};
	});
	$effect(() => grafik?.susun(mode, catatan));
	$effect(() => grafik?.sorot(disorot, terang));
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key !== 'Escape') return;
		cerita = undefined;
		catat = -1;
	}}
/>

<section class="bagian" id="pemain-uang" bind:this={bagian} aria-labelledby="judul-kuadran">
	<Cerita kunci="uang" langkah={LANGKAH} onganti={ganti}>
		<h2 id="judul-kuadran">{judul}</h2>
		<div class="alat">
			<div class="grup">
				<span>Yang dihitung</span>
				<div class="pil" role="group" aria-label="Yang dihitung">
					{#each MODE as [kunci, nama] (kunci)}
						<button type="button" aria-pressed={(mode === 'lajur' ? 'pemain' : mode) === kunci} onclick={() => ((mode = kunci), (catat = -1))}>
							{nama}
						</button>
					{/each}
				</div>
			</div>
			<PilihSorot {isi} bind:sorot={() => disorot, setel} />
		</div>
		<LegendaKonf label="Konfederasi" petunjuk="Pilih titik liga untuk melihat ke mana uangnya mengalir." />
		<div
			class="gambar"
			bind:this={wadah}
			role="img"
			aria-label={teksAlt(
				mode === 'uang'
					? 'Diagram pencar 32 liga musim 2025/26: sumbu datar selisih pemain yang direkrut dan dilepas, sumbu tegak selisih uang yang diterima dan dibayar'
					: 'Diagram lebah 32 liga musim 2025/26: tiap titik satu liga, letaknya menurut selisih pemain yang direkrut dan dilepas',
				judul,
				'Angkanya ada di tabel di bawah grafik.'
			)}
		></div>
		<div class="rincian" aria-live="polite">
			{#if disorot === null}
				<p>Rincian uang liga yang dipilih muncul di sini.</p>
			{:else}
				{@const l = isi.liga[disorot]}
				<p><b>{l.negara}</b>: membayar {juta(l.belanja)}, menerima {juta(l.pendapatan)}.</p>
				{#each [['Dibayar ke', uang(0)], ['Diterima dari', uang(1)]] as const as [kepala, daftar] (kepala)}
					<p>
						{kepala}: {daftar.map((u) => `${u.liga} ${u.biaya}`).join(', ') || 'tidak ada'}.
					</p>
				{/each}
			{/if}
		</div>
		<footer>
			Uang hanya dari transfer yang biayanya tercatat; {cacah(tanpaBiaya)}% transfer antarliga tidak
			berbayar atau biayanya tidak diketahui.
		</footer>
	</Cerita>

	<details>
		<summary>Tampilkan angka {isi.liga.length} liga</summary>
		<div class="gulir">
			<table>
				<thead>
					<tr>
						<th scope="col">Liga</th>
						<th scope="col">Saldo pemain</th>
						<th scope="col">Dibayar</th>
						<th scope="col">Diterima</th>
						<th scope="col">Saldo uang</th>
					</tr>
				</thead>
				<tbody>
					{#each tabel as l (l.id)}
						<tr>
							<th scope="row">{l.negara}</th>
							<td>{tanda(l.saldo)}</td>
							<td>{jutaRingkas(l.belanja)}</td>
							<td>{jutaRingkas(l.pendapatan)}</td>
							<td>{tandaJuta(l.uang)}</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</details>
</section>

<style>
	.gambar {
		min-height: 340px;
	}

	/* Tingginya tetap, agar memilih liga tidak menggeser teks cerita. */
	.rincian {
		min-height: 4.5em;
		margin-top: 4px;
		font-size: 13px;
	}
</style>
