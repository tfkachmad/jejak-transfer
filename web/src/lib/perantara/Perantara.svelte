<script lang="ts">
	// Apakah klub perantara sama dengan klub kaya? Diagram pencar dan tabel sepuluh teratas.
	import { onMount, untrack } from 'svelte';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { uang } from '#lib/format.ts';
	import { cariNama, namaKlub, polos } from '#lib/hierarki/data.ts';
	import { susunKlub, type DataJaringan } from '#lib/jaringan/data.ts';
	import { ikutiLayar, ikutiLebar, keAlamat, tutupKeterangan } from '#lib/liga/alat.ts';
	import Sumber, { type Meta } from '#lib/liga/Sumber.svelte';
	import '#lib/liga/grafik.css';
	import { susunPerantara } from './data.ts';
	import { buatPencar } from './gambar.ts';

	let {
		jaringan,
		liga,
		meta
	}: { jaringan: DataJaringan; liga: { id: string; negara: string }[]; meta: Meta } = $props();

	const klub = untrack(() => susunKlub(jaringan, liga));
	const isi = susunPerantara(klub);
	const negara = [...new Set(klub.map((k) => k.negara))].sort((a, b) => a.localeCompare(b, 'id'));
	const des = (v: number, d: number) =>
		v.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
	const rincian = (i: number) => [
		klub[i].nama,
		`${klub[i].negara}, nilai skuad ${uang(klub[i].nilai)}`,
		`betweenness ${des(klub[i].betweenness, 3)} (urutan ${isi.urutB.indexOf(i) + 1})`
	];

	let cari = $state('');
	let dipilih = $state<number | null>(null);
	let saring = $state<string | null>(null);
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatPencar>>();
	let kelompok = $state<'perantara' | 'termahal' | null>(null);

	const urutan = (i: number) => isi.urutB.indexOf(i) + 1;
	const nilaiKe = isi.urutB.slice(0, 10).map((i) => isi.urutV.indexOf(i) + 1);
	const LANGKAH = untrack(() => [
		{
			nama: 'Siapa yang di tengah jalur?',
			isi: `Tiap titik satu klub. Makin ke atas, makin sering klub itu berada di jalur terpendek antara dua klub lain. Makin ke kanan, makin mahal skuadnya. Hubungan keduanya hanya sedang (korelasi peringkat ${des(isi.korelasi, 2)}).`
		},
		{
			nama: 'Sepuluh perantara teratas',
			isi: `${isi.urutB
				.slice(0, 4)
				.map((i) => klub[i].pendek)
				.join(', ')} memimpin. Urutan nilai skuad sepuluh perantara ini antara ke-${Math.min(...nilaiKe)} dan ke-${Math.max(...nilaiKe)} dari ${klub.length} klub.`
		},
		{
			nama: 'Sepuluh klub termahal',
			isi: `Klub termahal jarang berada di tengah jalur: ${isi.urutV
				.slice(0, 3)
				.map((i) => `${klub[i].pendek} urutan ke-${urutan(i)}`)
				.join(', ')}. Sekarang giliran Anda: cari klub atau sorot satu liga.`
		}
	]);

	function ganti(i: number) {
		// Pencarian dan filter lama akan menutupi sorotan yang diceritakan.
		cari = '';
		dipilih = null;
		saring = null;
		tutupKeterangan();
		kelompok = i === 1 ? 'perantara' : i === 2 ? 'termahal' : null;
	}

	const takAda = $derived(dipilih === null && polos(cari).length >= 4);

	function ketik() {
		const hasil = cariNama(
			klub,
			cari,
			(k) => [k.nama, namaKlub(k.nama), k.pendek],
			(k) => k.nilai
		);
		dipilih = hasil?.i ?? null;
	}

	function gambar() {
		const sisa = innerWidth < 900 ? innerHeight * 0.55 : innerHeight - 250;
		grafik = buatPencar(wadah, klub, isi, rincian, sisa);
	}

	onMount(() => {
		const berhenti = ikutiLebar(
			wadah,
			() => {
				gambar();
				keAlamat(bagian);
			},
			klub.map((k) => k.pendek).join('')
		);
		const lepas = ikutiLayar(gambar);
		return () => {
			berhenti();
			lepas();
		};
	});
	$effect(() => grafik?.sorot(saring, dipilih, kelompok));
</script>

<svelte:window
	onkeydown={(e) => {
		const dari = e.target as Node;
		if (e.key !== 'Escape' || !(dari === document.body || bagian.contains(dari))) return;
		cari = '';
		dipilih = null;
		tutupKeterangan();
	}}
/>

<section class="bagian" id="perantara" bind:this={bagian} aria-labelledby="judul-perantara">
	<Cerita langkah={LANGKAH} onganti={ganti}>
		<h2 id="judul-perantara">{isi.judul}</h2>
		<div class="alat">
			<label class="grup">
				<span>Cari klub</span>
				<input
					class="kotak-cari"
					type="search"
					list="daftar-perantara"
					placeholder="Misalnya Lens"
					bind:value={cari}
					oninput={ketik}
				/>
			</label>
			<datalist id="daftar-perantara">
				{#each klub as k (k.id)}<option value={k.nama}></option>{/each}
			</datalist>
			<label class="grup">
				<span>Sorot satu liga</span>
				<select bind:value={saring}>
					<option value={null}>Semua liga</option>
					{#each negara as n (n)}<option value={n}>{n}</option>{/each}
				</select>
			</label>
			<span class="kecil" aria-live="polite">
				{#if dipilih !== null}
					{rincian(dipilih).join('. ')}
				{:else if takAda}
					Klub tidak ditemukan.
				{/if}
			</span>
		</div>
		<div
			class="gambar"
			bind:this={wadah}
			role="img"
			aria-label="Diagram pencar {klub.length} klub: nilai skuad dan betweenness. Angka sepuluh teratas ada di tabel di bawah."
		></div>
		<p class="legenda">
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="5.5" fill="#1f4e9c" /></svg
				>10 perantara teratas
			</span>
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><rect x="1" y="1" width="10" height="10" fill="#e0568a" /></svg
				>10 klub termahal
			</span>
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="3.5" fill="#8c928a" /></svg
				>klub lain
			</span>
		</p>
		<Sumber {meta}>
			Betweenness dihitung pada jaringan transfer {klub.length} klub musim 2025/26.
		</Sumber>
	</Cerita>

	<div class="gulir">
		<table>
			<caption>Sepuluh perantara teratas</caption>
			<thead>
				<tr>
					<th scope="col">Klub</th>
					<th scope="col">Negara</th>
					<th scope="col">Betweenness</th>
					<th scope="col">Nilai skuad</th>
					<th scope="col">Urutan nilai</th>
				</tr>
			</thead>
			<tbody>
				{#each isi.urutB.slice(0, 10) as i (i)}
					<tr>
						<th scope="row">{klub[i].pendek}</th>
						<td>{klub[i].negara}</td>
						<td>{des(klub[i].betweenness, 3)}</td>
						<td>{uang(klub[i].nilai)}</td>
						<td>ke-{isi.urutV.indexOf(i) + 1}</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>
</section>

<style>
	.kotak-cari {
		width: 280px;
	}

	.gambar {
		min-height: 340px;
	}

	@media (max-width: 600px) {
		.kotak-cari {
			width: 100%;
		}
	}
</style>
