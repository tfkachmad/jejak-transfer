<script lang="ts">
	// Satu halaman cerita: lima pertanyaan dari gambaran dunia sampai satu klub, lalu jawabannya.
	import * as d3 from 'd3';
	import { onMount, untrack } from 'svelte';
	import Bab from '#lib/cerita/Bab.svelte';
	import Sambung from '#lib/cerita/Sambung.svelte';
	import { LIMA } from '#lib/jaringan/data.ts';
	import { namaKlub } from '#lib/nama.ts';
	import Cerita from '#lib/cerita/Cerita.svelte';
	import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
	import Penutup from '#lib/cerita/Penutup.svelte';
	import KisiPemain from '#lib/cerita/KisiPemain.svelte';
	import Hierarki from '#lib/hierarki/Hierarki.svelte';
	import Posisi from '#lib/posisi/Posisi.svelte';
	import KakiHalaman from '#lib/KakiHalaman.svelte';
	import KembaliKeAtas from '#lib/KembaliKeAtas.svelte';
	import Jaringan from '#lib/jaringan/Jaringan.svelte';
	import Antarliga from '#lib/liga/Antarliga.svelte';
	import Perantara from '#lib/perantara/Perantara.svelte';
	import { klubSeparuh, susun } from '#lib/hierarki/data.ts';
	import { adalahTampilan, TAMPILAN, type Tampilan } from '#lib/hierarki/tampilan.ts';
	import { BATAS } from '#lib/hierarki/jelajah.ts';
	import { cacah, persen, uang } from '#lib/format.ts';
	import { susunLiga } from '#lib/liga/data.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { akar, klub } = untrack(() => susun(data.pohon));
	const transfer = untrack(() => d3.sum(data.jaringan.edge, (e) => e[2]));
	const banyakKlub = untrack(() => data.jaringan.node.length);

	// Petunjuk tiap bab dihitung dari data yang sama dengan grafiknya.
	const jalur = untrack(() => {
		const liga = susunLiga(data.antarliga, data.biaya).liga;
		// Liga yang menerima uang bersih terbanyak.
		const pen = liga.reduce((a, l) => (l.uang > a.uang ? l : a));
		const pemain = data.antarliga.arus.find(([a, b]) => a === 'GB1' && b === 'FR1')?.[2] ?? 0;
		return { pemain, penerima: pen.negara, untung: `${pen.negara} untung ${uang(pen.uang * 1e6)}` };
	});
	const BAB = [
		['bab-nilai', 'Di mana nilai pemain menumpuk?', 'Mulai dari Inggris'],
		['bab-arus', 'Ke mana pemain berpindah?', `Inggris ke Prancis, ${jalur.pemain} pemain`],
		['bab-uang', 'Siapa penjual, siapa pembeli?', jalur.untung],
		['bab-klub', 'Bagaimana klub-klubnya terhubung?', 'Pasar klub lintas negara'],
		['bab-perantara', 'Klub mana yang menjadi perantara?', 'Perantara bukan klub kaya']
	];

	// Angka untuk judul langkah dan pembuka, dihitung dari data yang sama dengan grafiknya.
	const fakta = untrack(() => {
		const { simpul, klub: skuad } = susun(data.pohon);
		const separuh = klubSeparuh(skuad);
		const porsi = (s: { nilai: number }) => s.nilai / akar.nilai;
		const konf = (n: string) => simpul.find((s) => s.depth === 1 && s.data.nama === n)!;
		const liga = simpul.filter((s) => s.depth === 2).sort((a, b) => b.nilai - a.nilai);
		const amerika = konf('Amerika');
		const diAmerika = liga.filter((s) => s.konf === 'Amerika');
		const lima = d3.sum(liga.slice(0, 5), (s) => s.nilai);
		// Liga Eropa yang digabung dalam satu kotak di grafik hierarki.
		const eropaLain = liga.filter((s) => s.konf === 'Eropa' && porsi(s) < BATAS.Eropa).length;
		const laliga = liga.find((s) => s.data.nama.startsWith('LaLiga'))!;
		const tigaLaliga = d3.sum((laliga.children ?? []).slice(0, 3), (s) => (s as typeof laliga).nilai);
		// Nama negara diambil dari kurung di nama liga, misalnya "Série A (Brasil)".
		const negara = (s: (typeof liga)[number]) => s.data.nama.slice(s.data.nama.lastIndexOf('(') + 1, -1);
		return {
			eropa: persen(porsi(konf('Eropa'))),
			premier: persen(porsi(liga[0])),
			amerika: persen(porsi(amerika)),
			brasil: persen(diAmerika[0].nilai / amerika.nilai),
			lima: persen(lima / akar.nilai),
			eropaLain,
			keenam: persen(porsi(liga[5])),
			// Liga ketujuh ikut disebut bila persennya sama setelah dibulatkan (Portugal dan Brasil).
			negaraKeenam:
				persen(porsi(liga[6])) === persen(porsi(liga[5]))
					? `${negara(liga[5])} dan ${negara(liga[6])}`
					: negara(liga[5]),
			kembar: persen(porsi(liga[6])) === persen(porsi(liga[5])),
			negaraAmerika: negara(diAmerika[0]),
			// Negara Amerika itu asal salah satu dari lima rute antarliga teramai (dipakai bab arus).
			muncul: data.antarliga.arus
				.filter(([a, b]) => a !== b)
				.sort((p, q) => q[2] - p[2])
				.slice(0, 5)
				.some(([a]) => data.antarliga.liga.find((l) => l.id === a)?.negara === negara(diAmerika[0])),
			laliga: persen(tigaLaliga / laliga.nilai),
			kali: (liga[0].nilai / liga[1].nilai).toLocaleString('id-ID', { maximumFractionDigits: 1 }),
			ligaKedua: negara(liga[1]),
			separuh: separuh.length,
			klubSemua: skuad.length,
			separuhInggris: separuh.filter((s) => s.parent!.data.nama === 'Premier League (Inggris)').length
		};
	});

	const perantaraLima = untrack(() =>
		data.jaringan.node
			.filter((n) => LIMA.includes(n.liga))
			.sort((a, b) => b.betweenness - a.betweenness)
			.slice(0, 2)
			.map((n) => namaKlub(n.nama))
	);

	// Langkah cerita hierarki: judulnya temuan; nama teknik hanya ada di tombol.
	// Judul grafik memuat angkanya; judul langkah menyebut pokoknya. Keduanya membahas hal yang sama.
	const JUDUL_GRAFIK: Record<Tampilan, string> = {
		treemap: `Premier League sendiri memegang ${fakta.premier} nilai pasar pemain; seluruh Eropa ${fakta.eropa}`,
		sunburst: `Amerika memegang ${fakta.amerika} nilai pasar, dan ${fakta.brasil} di antaranya ada di ${fakta.negaraAmerika}`,
		icicle: `Lima liga top memegang ${fakta.lima} nilai pasar; ${fakta.kembar ? `liga berikutnya, ${fakta.negaraKeenam}, masing-masing` : `liga keenam, ${fakta.negaraKeenam},`} hanya ${fakta.keenam}`,
		pack: `Tiga klub teratas LaLiga memegang ${fakta.laliga} nilai liganya`
	};

	// buka: liga (nama negara) yang dibuka langkah itu, agar grafik menampilkan yang dibicarakan judulnya.
	const LANGKAH: { nama: string; isi: string; bentuk: Tampilan; cari?: string; buka?: string }[] = [
		{
			bentuk: 'treemap',
			nama: `Satu liga memegang ${fakta.premier} nilai pemain: Premier League`,
			isi: `Luas kotak sebanding dengan nilai pasar. Separuh nilai ${fakta.klubSemua} klub dipegang hanya oleh ${fakta.separuh} klub, dan ${fakta.separuhInggris} di antaranya dari Inggris. Sebanyak ${fakta.eropaLain} liga Eropa di luar lima liga top digabung dalam satu kotak yang bisa dibuka.`
		},
		{
			bentuk: 'sunburst',
			nama: `Di luar Eropa, ${fakta.negaraAmerika} memegang ${fakta.brasil} nilai Amerika`,
			isi: `Cincin dalam adalah konfederasi, cincin tengah liga, cincin luar klub. Di luar Eropa nilainya jauh lebih tipis: seluruh Amerika hanya ${fakta.amerika}.${fakta.muncul ? ` Ingat ${fakta.negaraAmerika}: negara itu muncul lagi sebagai pemasok pemain di bab arus.` : ''}`
		},
		{
			bentuk: 'icicle',
			nama: 'Sesudah lima liga top, nilainya anjlok',
			isi: `Liga diurutkan dari atas. Premier League bernilai ${fakta.kali} kali ${fakta.ligaKedua}, liga kedua. Sesudah lima liga top ada jurang: ${fakta.negaraKeenam} ${fakta.kembar ? 'menyusul dengan nilai hampir sama' : 'di urutan keenam'}.`
		},
		{
			bentuk: 'pack',
			buka: 'Spanyol',
			nama: `Di LaLiga, tiga klub memegang ${fakta.laliga} nilai liganya`,
			isi: 'Klub berada di dalam liganya, dan liga di dalam konfederasinya. LaLiga dibuka: tiga lingkaran terbesar, Real Madrid, Barcelona, dan Atlético, jauh lebih besar daripada klub lain. Sekarang giliran Anda: kembali ke semua liga, ganti bentuknya, atau cari klub.'
		}
	];
	let view = $state<Tampilan>('treemap');
	let cari = $state('');
	// Temuan tampilan yang sedang dibuka di grafik; null berarti tampilan semua liga.
	let temuanHierarki = $state<{ judul: string; sub: string } | null>(null);
	let ulangHierarki = $state(0);
	let bukaHierarki = $state<string | null>(null);
	let hierarki: HTMLDivElement;

	function ganti(i: number) {
		view = LANGKAH[i].bentuk;
		cari = LANGKAH[i].cari ?? '';
		bukaHierarki = LANGKAH[i].buka ?? null;
		ulangHierarki++;
	}

	// Alamat seperti #sunburst membuka bentuk itu; grafiknya tidak lagi di paling atas halaman.
	onMount(() => {
		if (!adalahTampilan(location.hash.slice(1))) return;
		requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(hierarki)));
	});
</script>

<svelte:head>
	<title>Jejak Transfer: Perjalanan Pemain dari Klub ke Klub</title>
	<meta
		name="description"
		content="Nilai pasar pemain sepak bola menurut konfederasi, liga, klub, dan posisi, serta jaringan transfer antarklub dan antarliga, dalam grafik interaktif."
	/>
</svelte:head>

<main>
	<header>
		<!-- Pembuka bergaya halaman depan tabloid olahraga. -->
		<div class="koran">
			<div class="badan">
				<div class="kop">
					<span class="nama">Jejak Transfer</span>
					<span>{klub.length} klub · 32 liga</span>
				</div>
				<div class="pembuka">
					<div class="berita">
						<div class="cap">Musim <strong>25/26</strong></div>
						<h1>
							Ke mana<br /><span class="uang">uang</span> dan <span class="pemain">pemain</span><br />sepak bola<br />mengalir?
						</h1>
						<p class="lede">
							Inggris melepas lebih banyak pemain daripada yang datang, tetapi uangnya tetap keluar
							banyak. Ke mana perginya?
						</p>
						<p class="data">
							Data: nilai pasar {cacah(akar.pemain)} pemain di {klub.length} klub dari 32 liga, dan {cacah(
								transfer
							)} transfer musim 2025/26.
						</p>
					</div>
					<KisiPemain antarliga={data.antarliga} />
				</div>
			</div>
			<!-- Daftar isi sebagai pita hitam di kaki lembar. -->
			<nav aria-label="Isi halaman" id="isi-halaman">
				<ol>
					{#each BAB as [id, nama, petunjuk], n (id)}
						<li>
							<a href="#{id}">
								<span class="nomor" aria-hidden="true">{n + 1}</span>
								<span class="tanya">{nama}</span>
								<span class="petunjuk">{petunjuk}</span>
							</a>
						</li>
					{/each}
				</ol>
			</nav>
		</div>
	</header>

	<Bab id="bab-nilai" judul="Di mana nilai pemain menumpuk?">
		Jalurnya dimulai dari tempat uang paling banyak berkumpul. Nilai pasar pemain dijumlahkan dari klub ke
		liga ke konfederasi, lalu dipecah menurut posisi.
	</Bab>

	<div class="hierarki" bind:this={hierarki}>
		<Cerita kunci="nilai" langkah={LANGKAH} onganti={ganti}>
			<h2>{temuanHierarki?.judul ?? JUDUL_GRAFIK[view]}</h2>
			<p class="sub">{temuanHierarki?.sub ?? TAMPILAN[view].sub}</p>
			<Hierarki
				pohon={data.pohon}
				bind:view
				bind:cari
				bind:temuan={temuanHierarki}
				ulang={ulangHierarki}
				buka={bukaHierarki}
				sisa={300}
				paling={340}
				judul={temuanHierarki?.judul ?? JUDUL_GRAFIK[view]}
			/>
			<footer>
				<span>Makin pekat warnanya, makin mahal klubnya.</span>
			</footer>
		</Cerita>
	</div>

	<Sambung
		tahu="Premier League memegang {fakta.premier} nilai pemain, {fakta.kali} kali liga kedua."
		tanya="Apakah keunggulannya merata di setiap posisi?"
	/>
	<Posisi pohon={data.pohon} meta={data.meta} />
	<Sambung
		tahu="Inggris memegang nilai pemain terbesar, di setiap posisi."
		tanya="Dengan skuad semahal itu, ke mana pemain yang tidak lagi dibutuhkan pergi?"
	/>

	<Antarliga data={data.antarliga} biaya={data.biaya} {transfer} />

	<Bab id="bab-klub" judul="Bagaimana klub-klubnya terhubung?">
		Dibuka menjadi {cacah(banyakKlub)} klub, jaringannya terlalu rapat untuk dibaca sekaligus. Saring
		sedikit demi sedikit sampai klub penghubungnya terlihat.
	</Bab>
	<Jaringan jaringan={data.jaringan} liga={data.antarliga.liga} tata={data.tata} penerima={jalur.penerima} />

	<Sambung
		tahu="Di lima liga top, perantara terbesar adalah {perantaraLima.join(' dan ')}, bukan klub terkaya."
		tanya="Apakah itu berlaku untuk seluruh {cacah(banyakKlub)} klub, bukan hanya lima liga top?"
	/>
	<Bab id="bab-perantara" judul="Klub mana yang menjadi perantara?">
		Apakah klub kaya juga klub perantara? Perantara adalah klub yang sering berada di tengah rantai
		transfer antara dua klub lain, sehingga pemain dari satu pasar bisa sampai ke pasar lain lewat klub
		itu. Kini semua {cacah(banyakKlub)} klub dibandingkan dengan satu ukuran lain: seberapa mahal skuadnya.
	</Bab>
	<Perantara jaringan={data.jaringan} liga={data.antarliga.liga} />

	<Penutup
		pohon={data.pohon}
		jaringan={data.jaringan}
		antarliga={data.antarliga}
		biaya={data.biaya}
		meta={data.meta}
	/>
</main>

<KakiHalaman meta={data.meta} />
<KembaliKeAtas />

<style>
	main {
		max-width: 1280px;
		margin: 0 auto;
		padding: 22px 24px 24px;
	}

	header {
		padding: 1vh 0 3vh;
	}

	.koran {
		overflow: hidden;
		border: 3px solid var(--tinta);
		border-radius: 6px;
	}

	.badan {
		padding: clamp(16px, 3vw, 36px);
	}

	.kop {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 4px 16px;
		padding-bottom: 10px;
		border-bottom: 3px solid var(--tinta);
		font-size: 0.85rem;
		font-weight: 800;
	}

	.nama {
		font-size: 1.25rem;
		font-weight: 900;
		font-stretch: 125%;
		text-transform: uppercase;
	}

	.pembuka {
		display: grid;
		grid-template-columns: minmax(0, 1.05fr) minmax(0, 0.95fr);
		gap: 40px;
		align-items: center;
		padding-top: 20px;
	}

	.berita {
		position: relative;
	}

	h1 {
		margin: 0;
		font-size: clamp(2.6rem, 5.4vw, 4.75rem);
		font-weight: 900;
		font-stretch: 62%;
		line-height: 1.12;
		text-transform: uppercase;
	}

	h1 span {
		padding: 0 0.12em;
	}

	h1 .uang {
		background: var(--aksen);
		color: #fff;
	}

	h1 .pemain {
		background: var(--emas-sorot);
	}

	/* Cap musim di sebelah baris judul pertama yang pendek, naik sedikit ke garis kop. */
	.cap {
		position: absolute;
		top: -18px;
		right: 0;
		display: grid;
		place-content: center;
		/* Tidak lebih tinggi daripada satu baris judul, agar tidak menutupi "pemain". */
		width: clamp(72px, 5.6vw, 80px);
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--tinta);
		color: var(--emas-muda);
		font-size: 0.72rem;
		font-weight: 800;
		line-height: 1.1;
		text-align: center;
		transform: rotate(8deg);
	}

	.cap strong {
		display: block;
		font-size: 1.6rem;
		font-weight: 900;
		font-stretch: 65%;
	}

	.lede {
		margin: 18px 0 0;
		max-width: 40ch;
		font-size: clamp(1.1rem, 1.7vw, 1.4rem);
		font-weight: 650;
		line-height: 1.4;
		text-wrap: balance;
	}

	.data {
		margin: 12px 0 0;
		max-width: 62ch;
		color: var(--tinta2);
		font-size: 0.9rem;
		line-height: 1.5;
		text-wrap: pretty;
	}

	/* Daftar isi: pita hitam, nomor emas berhuruf rapat seperti cap musim. */
	nav ol {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		margin: 0;
		padding: 0;
		background: var(--tinta);
		list-style: none;
	}

	nav li + li {
		border-left: 1px solid #2c4638;
	}

	nav a {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		gap: 0 12px;
		align-content: start;
		height: 100%;
		padding: 18px 16px;
		color: var(--latar);
		text-decoration: none;
		transition: background-color 0.15s;
	}

	nav a:hover {
		background: #1c3628;
	}

	nav a:focus-visible {
		outline: 3px solid var(--emas-sorot);
		outline-offset: -3px;
	}

	.nomor {
		grid-row: span 2;
		color: var(--emas-sorot);
		font-size: 3.4rem;
		font-weight: 900;
		font-stretch: 65%;
		line-height: 1;
	}

	.tanya {
		font-weight: 800;
		line-height: 1.3;
		text-wrap: balance;
	}

	.petunjuk {
		margin-top: 4px;
		color: #b9ccbf;
		font-size: 0.9rem;
		line-height: 1.4;
	}

	/* Kolom yang sempit: nomor di atas teks, agar pertanyaan tidak terpotong-potong. */
	@media (min-width: 900px) and (max-width: 1150px) {
		nav a {
			grid-template-columns: minmax(0, 1fr);
		}

		.nomor {
			grid-row: auto;
			margin-bottom: 8px;
		}
	}

	/* Teks dan gambar baru berdampingan bila kolom gambar cukup lebar untuk kisi 20 ikon. */
	@media (max-width: 1023px) {
		.pembuka {
			grid-template-columns: minmax(0, 1fr);
			gap: 28px;
		}

		h1 {
			font-size: clamp(2.2rem, 11vw, 4.75rem);
		}

		.cap {
			top: -20px;
			width: 62px;
		}
	}

	@media (max-width: 899px) {
		nav ol {
			grid-template-columns: minmax(0, 1fr);
		}

		nav li + li {
			border-left: 0;
			border-top: 1px solid #2c4638;
		}
	}

	h2 {
		margin: 0;
		max-width: 48ch;
		font-size: clamp(1.2rem, 2.2vw, 1.7rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.sub {
		margin: 6px 0 0;
		max-width: 72ch;
		color: var(--tinta2);
		font-size: 14px;
	}

	footer {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 24px;
		margin-top: 10px;
		color: var(--tinta2);
		font-size: 12px;
	}

	@media (max-width: 600px) {
		main {
			padding: 16px 12px 20px;
		}

		.sub {
			font-size: 12.5px;
		}
	}
</style>
