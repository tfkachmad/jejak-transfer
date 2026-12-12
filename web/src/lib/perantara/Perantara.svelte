<script lang="ts">
	// Apakah klub perantara sama dengan klub kaya? Diagram pencar.
	import { teksAlt } from '#lib/alt.ts';
	import { onMount, untrack } from 'svelte';
	import { ikutiPanel, PORSI_SEMPIT, sempit, sisaLayar } from '#lib/cerita/layar.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { deret, uang } from '#lib/format.ts';
	import { cariNama, namaKlub, polos } from '#lib/hierarki/data.ts';
	import {
		susunHubungan,
		susunKlub,
		type DataJaringan,
		type Konfederasi,
		type TataLetak
	} from '#lib/jaringan/data.ts';
	import { ikutiLayar, ikutiLebar, keAlamat, tutupKeterangan } from '#lib/liga/alat.ts';
	import '#lib/liga/grafik.css';
	import { ABU, LATAR, TINTA } from '#lib/warna.ts';
	import { susunPerantara } from './data.ts';
	import { buatPencar } from './gambar.ts';

	let {
		jaringan,
		liga,
		tata
	}: {
		jaringan: DataJaringan;
		liga: { id: string; negara: string; konfederasi: Konfederasi }[];
		/** Letak klub di grafik jaringan, untuk langkah pertama yang menjembatani dua bab. */
		tata?: TataLetak;
	} = $props();
	const jembatan = untrack(() => (tata ? { tata: tata.lima, hubungan: susunHubungan(jaringan) } : undefined));
	// Langkah pertama: klub masih di letak jaringannya.
	let bentuk = $state<'jaringan' | 'pencar'>(untrack(() => (tata ? 'jaringan' : 'pencar')));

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
	// Klub Inggris di tiga skuad termahal: cerita kembali ke Inggris, tempat uang menumpuk.
	const inggrisMahal = untrack(() => {
		// Hanya klub yang peringkat perantaranya di luar sepersepuluh teratas, agar kalimatnya tidak membantah angka di sebelahnya.
		const nama = isi.urutV
			.slice(0, 3)
			.filter((i) => klub[i].liga === 'GB1' && isi.urutB.indexOf(i) + 1 > klub.length / 10)
			.map((i) => klub[i].pendek);
		return nama.length ? nama : null;
	});
	const nilaiKe = isi.urutB.slice(0, 10).map((i) => isi.urutV.indexOf(i) + 1);
	const jumlahLima = untrack(() => klub.filter((k) => tata?.lima[k.id]).length);
	const LANGKAH = untrack(() => [
		{
			nama: 'Klub yang sama dengan jaringan tadi',
			isi: `Ini ${jumlahLima} klub lima liga top dari jaringan tadi, di tempat yang sama. Pada langkah berikutnya klub dari liga lain ikut muncul, dan setiap klub pindah: makin ke atas, makin sering berada di jalur terpendek antara dua klub lain; makin ke kanan, makin mahal skuadnya.`
		},
		{
			nama: 'Klub mahal hanya sedikit lebih sering menjadi perantara',
			isi: `Tiap titik satu klub. Klub mahal cenderung sedikit lebih sering berada di tengah jalur (korelasi peringkat ${des(isi.korelasi, 2)}), tetapi banyak pengecualian.`
		},
		{
			nama: `${klub[isi.urutB[0]].pendek} perantara terbesar, bukan klub mahal`,
			isi: `${deret(isi.urutB.slice(0, 4).map((i) => klub[i].pendek))} memimpin. Urutan nilai skuad sepuluh perantara ini antara ke-${Math.min(...nilaiKe)} dan ke-${Math.max(...nilaiKe)} dari ${klub.length} klub.`
		},
		{
			nama: 'Klub termahal jarang berada di tengah jalur',
			isi: `Urutan perantara mereka: ${deret(isi.urutV.slice(0, 3).map((i) => `${klub[i].pendek} urutan ke-${urutan(i)}`))}.${inggrisMahal ? ` ${deret(inggrisMahal)}, klub Inggris tempat uang paling banyak berkumpul, bukan penghubung antarpasar.` : ''} Sekarang giliran Anda: cari klub atau sorot satu liga.`
		}
	]);

	// Anotasi mengikuti langkah yang sedang diceritakan; -1 bila pembaca sudah mengatur sendiri.
	let catat = $state(0);
	const nilaiUrut = (i: number) => isi.urutV.indexOf(i) + 1;
	const CATATAN = untrack(() => {
		const puncak = isi.urutB[0];
		const mahal = isi.urutV[0];
		const murah = isi.urutB.slice(0, 10).reduce((a, i) => (nilaiUrut(i) > nilaiUrut(a) ? i : a));
		return [
			[],
			[
				{ i: puncak, teks: [klub[puncak].pendek, 'perantara terbesar;', `nilai skuad urutan ke-${nilaiUrut(puncak)}`] },
				{ i: mahal, teks: [klub[mahal].pendek, 'skuad termahal;', `perantara urutan ke-${urutan(mahal)}`] }
			],
			[{ i: murah, teks: [klub[murah].pendek, `perantara urutan ke-${urutan(murah)},`, `nilai skuad hanya urutan ke-${nilaiUrut(murah)}`] }],
			[]
		];
	});
	const catatan = $derived(catat >= 0 && saring === null && dipilih === null ? CATATAN[catat] : []);

	function ganti(i: number) {
		catat = i;
		// Pencarian dan filter lama akan menutupi sorotan yang diceritakan.
		cari = '';
		dipilih = null;
		saring = null;
		tutupKeterangan();
		kelompok = i === 2 ? 'perantara' : i === 3 ? 'termahal' : null;
		bentuk = i === 0 && tata ? 'jaringan' : 'pencar';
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

	// Tinggi judul, tombol, legenda, dan sumber di panel menempel; null sampai diukur.
	let lain: number | null = null;

	function gambar() {
		const sisa = sempit() ? innerHeight * PORSI_SEMPIT : lain === null ? innerHeight - 250 : sisaLayar(lain);
		grafik = buatPencar(wadah, klub, isi, rincian, sisa, jembatan);
		grafik.bentuk(bentuk, false);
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
	$effect(() => grafik?.sorot(saring, dipilih, kelompok, catatan));
	$effect(() => grafik?.bentuk(bentuk, true));
	// Mencari klub atau menyorot liga hanya bermakna di diagram pencar.
	$effect(() => {
		if (saring !== null || dipilih !== null) bentuk = 'pencar';
	});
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
	<Cerita kunci="perantara" langkah={LANGKAH} onganti={ganti}>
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
			aria-label={teksAlt(
				`Diagram pencar ${klub.length} klub: sumbu datar nilai skuad, sumbu tegak betweenness di jaringan transfer 2025/26`,
				isi.judul,
				'Angka tiap klub bisa dilihat lewat kotak pencarian.'
			)}
		></div>
		<p class="legenda">
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="5.5" fill={TINTA} /></svg
				>10 perantara teratas
			</span>
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><rect x="1.5" y="1.5" width="9" height="9" fill={LATAR} stroke={TINTA} stroke-width="1.75" /></svg
				>10 klub termahal
			</span>
			<span>
				<svg width="12" height="12" aria-hidden="true"
					><circle cx="6" cy="6" r="3.5" fill={ABU} /></svg
				>klub lain
			</span>
		</p>
	</Cerita>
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
