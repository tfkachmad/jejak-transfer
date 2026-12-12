<script lang="ts">
	// Apakah klub perantara sama dengan klub kaya? Diagram pencar, dibaca langkah demi langkah.
	import { teksAlt } from '#lib/alt.ts';
	import { onMount, untrack } from 'svelte';
	import { ikutiPanel, PORSI_SEMPIT, sempit, sisaLayar } from '#lib/cerita/layar.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { deret, uang } from '#lib/format.ts';
	import { cariNama, namaKlub, polos } from '#lib/hierarki/data.ts';
	import { susunKlub, type DataJaringan, type Konfederasi } from '#lib/jaringan/data.ts';
	import { ikutiLayar, ikutiLebar, keAlamat, tutupKeterangan } from '#lib/liga/alat.ts';
	import '#lib/liga/grafik.css';
	import { ABU, EMAS, TINTA } from '#lib/warna.ts';
	import { susunPerantara } from './data.ts';
	import { buatPencar, type SorotanPerantara } from './gambar.ts';

	let {
		jaringan,
		liga
	}: {
		jaringan: DataJaringan;
		liga: { id: string; negara: string; konfederasi: Konfederasi }[];
	} = $props();

	const klub = untrack(() => susunKlub(jaringan, liga));
	const isi = susunPerantara(klub);
	const negara = [...new Set(klub.map((k) => k.negara))].sort((a, b) => a.localeCompare(b, 'id'));
	const urutan = (i: number) => isi.urutB.indexOf(i) + 1;
	const nilaiUrut = (i: number) => isi.urutV.indexOf(i) + 1;
	const rincian = (i: number) => [
		klub[i].nama,
		`${klub[i].negara}, nilai skuad ${uang(klub[i].nilai)}`,
		`Perantara urutan ke-${urutan(i)} dari ${klub.length}`
	];

	let cari = $state('');
	let dipilih = $state<number | null>(null);
	let saring = $state<string | null>(null);
	let bagian: HTMLElement;
	let wadah: HTMLDivElement;
	let grafik = $state.raw<ReturnType<typeof buatPencar>>();
	let kelompok = $state<SorotanPerantara['kelompok']>(null);
	let tren = $state(false);

	// Klub contoh untuk mengajarkan sumbu: Lens, perantara terbesar di lima liga top.
	const contohKlub = untrack(() => {
		const i = klub.findIndex((k) => k.pendek === 'Lens');
		return i >= 0 ? i : isi.urutB[0];
	});
	let contoh = $state<number | null>(contohKlub);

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
	const kecenderungan = isi.korelasi < 0.3 ? 'lemah' : isi.korelasi < 0.6 ? 'sedang' : 'kuat';
	const LANGKAH = untrack(() => [
		{
			nama: `Satu klub sebagai contoh: ${klub[contohKlub].pendek}`,
			judul: `${klub[contohKlub].pendek}: skuad urutan ke-${nilaiUrut(contohKlub)}, tetapi perantara urutan ke-${urutan(contohKlub)}`,
			isi: `Satu titik adalah satu klub. Makin ke kanan, makin mahal skuadnya. Makin ke atas, makin sering klub itu berada di tengah rantai transfer antara dua klub lain. ${klub[contohKlub].pendek} skuadnya urutan ke-${nilaiUrut(contohKlub)} dari ${klub.length} klub, tetapi urutan ke-${urutan(contohKlub)} sebagai perantara.`
		},
		{
			nama: 'Klub mahal sedikit lebih sering menjadi perantara',
			judul: 'Klub mahal belum tentu jadi perantara',
			isi: `Kini semua ${klub.length} klub. Garis putus-putus adalah rata-rata klub dengan harga skuad serupa: naik pelan pada klub yang lebih murah, lalu hampir mendatar pada klub yang lebih mahal. Kecenderungannya ${kecenderungan}; klub dengan harga yang sama bisa berjauhan tingginya.`
		},
		{
			nama: `${klub[isi.urutB[0]].pendek} perantara terbesar, bukan klub mahal`,
			judul: 'Sepuluh perantara teratas bukan klub mahal',
			isi: `${deret(isi.urutB.slice(0, 4).map((i) => klub[i].pendek))} memimpin. Skuad sepuluh klub ini hanya urutan ke-${Math.min(...nilaiKe)} sampai ke-${Math.max(...nilaiKe)} dari ${klub.length} klub.`
		},
		{
			nama: 'Klub termahal jarang menjadi perantara',
			judul: 'Sepuluh klub termahal hampir tidak menjadi perantara',
			isi: `Urutan perantara mereka: ${deret(isi.urutV.slice(0, 3).map((i) => `${klub[i].pendek} ke-${urutan(i)}`))}.${inggrisMahal ? ` ${deret(inggrisMahal)}, klub Inggris tempat uang paling banyak berkumpul, bukan perantara antarpasar.` : ''}`
		},
		{
			nama: 'Jawabannya: perantara bukan klub kaya',
			judul: isi.judul,
			isi: 'Dua kelompok itu hampir tidak bertemu: perantara ada di atas, klub mahal di kanan bawah. Sekarang giliran Anda: cari klub lain untuk melihat letaknya, atau sorot satu liga.'
		}
	]);

	// Anotasi mengikuti langkah yang sedang diceritakan.
	let catat = $state(0);
	const CATATAN = untrack(() => {
		const murah = isi.urutB.slice(0, 10).reduce((a, i) => (nilaiUrut(i) > nilaiUrut(a) ? i : a));
		return [
			[
				{
					i: contohKlub,
					teks: [klub[contohKlub].pendek, `skuad urutan ke-${nilaiUrut(contohKlub)} dari ${klub.length}`, `perantara urutan ke-${urutan(contohKlub)}`]
				}
			],
			[],
			[{ i: murah, teks: [klub[murah].pendek, `perantara urutan ke-${urutan(murah)},`, `skuad hanya urutan ke-${nilaiUrut(murah)}`] }],
			[],
			[]
		];
	});
	const catatan = $derived(saring === null && dipilih === null && catat >= 0 ? CATATAN[catat] : []);
	const KELOMPOK: SorotanPerantara['kelompok'][] = [null, null, 'perantara', 'termahal', 'dua'];

	function ganti(i: number) {
		catat = i;
		// Pencarian dan filter lama akan menutupi sorotan yang diceritakan.
		cari = '';
		dipilih = null;
		saring = null;
		tutupKeterangan();
		kelompok = KELOMPOK[i];
		contoh = i === 0 ? contohKlub : null;
		tren = i === 1;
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
		// Lebar nol muncul sesaat saat ukuran layar diganti; grafik digambar lagi setelah lebarnya kembali.
		if (wadah.clientWidth < 240) return;
		const sisa = sempit() ? innerHeight * PORSI_SEMPIT : lain === null ? innerHeight - 250 : sisaLayar(lain);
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
	$effect(() => grafik?.sorot({ negara: saring, dipilih, kelompok, contoh, tren, kuadran: catat >= 1, catatan }));
	// Legenda hanya memuat tanda yang sedang tampak di grafik.
	const adaLain = $derived(catat >= 1 || dipilih !== null || saring !== null);
	const adaPerantara = $derived(kelompok === 'perantara' || kelompok === 'dua');
	const adaMahal = $derived(kelompok === 'termahal' || kelompok === 'dua');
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
		<h2 id="judul-perantara">{LANGKAH[catat]?.judul ?? isi.judul}</h2>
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
				`Diagram pencar ${klub.length} klub: sumbu datar harga skuad, sumbu tegak seberapa sering klub menjadi perantara dalam jaringan transfer 2025/26`,
				LANGKAH[catat]?.judul ?? isi.judul,
				'Angka tiap klub bisa dilihat lewat kotak pencarian.'
			)}
		></div>
		<p class="legenda">
			{#if adaPerantara}
				<span>
					<svg width="12" height="12" aria-hidden="true"
						><circle cx="6" cy="6" r="5.5" fill={TINTA} /></svg
					>10 perantara teratas
				</span>
			{/if}
			{#if adaMahal}
				<span>
					<svg width="12" height="12" aria-hidden="true"
						><rect x="1.5" y="1.5" width="9" height="9" fill={EMAS} stroke={TINTA} stroke-width="1.75" /></svg
					>10 klub termahal
				</span>
			{/if}
			{#if adaLain}
				<span>
					<svg width="12" height="12" aria-hidden="true"
						><circle cx="6" cy="6" r="3.5" fill={ABU} /></svg
					>{adaPerantara || adaMahal ? 'klub lain' : 'satu klub'}
				</span>
			{/if}
			{#if tren && dipilih === null && saring === null}
				<span>
					<svg width="22" height="12" aria-hidden="true"
						><line x1="1" x2="21" y1="6" y2="6" stroke={TINTA} stroke-width="2" stroke-dasharray="5 4" /></svg
					>rata-rata klub dengan harga skuad serupa
				</span>
			{/if}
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

	/* Tempat legenda tetap ada di langkah tanpa legenda, agar tinggi panel tidak berubah. */
	.legenda {
		min-height: 1.6em;
	}

	@media (max-width: 600px) {
		.kotak-cari {
			width: 100%;
		}
	}
</style>
