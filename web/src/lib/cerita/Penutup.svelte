<script lang="ts">
	// Jawaban pertanyaan pembuka, satu per bab, dengan angka yang dihitung dari data yang sama.
	import * as d3 from 'd3';
	import { untrack } from 'svelte';
	import { cacah, deret, persen, tanggal } from '#lib/format.ts';
	import { klubSeparuh, susun, type Pohon } from '#lib/hierarki/data.ts';
	import {
		klubJembatan,
		komunitasUtama,
		LIMA,
		ringkasBrasil,
		susunKlub,
		type DataJaringan
	} from '#lib/jaringan/data.ts';
	import { juta, susunLiga, type DataBiaya, type DataLiga } from '#lib/liga/data.ts';
	import type { Meta } from '#lib/KakiHalaman.svelte';
	import { susunPerantara } from '#lib/perantara/data.ts';
	import { susunPosisi } from '#lib/posisi/data.ts';

	let {
		pohon,
		jaringan,
		antarliga,
		biaya,
		meta
	}: {
		pohon: Pohon;
		jaringan: DataJaringan;
		antarliga: DataLiga;
		biaya: DataBiaya;
		meta: Meta;
	} = $props();

	let saran = $state<[string, string, string][]>([]);

	const jawaban = untrack(() => {
		const { akar, simpul, klub: skuad } = susun(pohon);
		const eropa = simpul.find((s) => s.depth === 1 && s.data.nama === 'Eropa')!;
		const premier = simpul.find((s) => s.data.nama === 'Premier League (Inggris)')!;
		const separuh = klubSeparuh(skuad).length;
		const bagi = (v: number) => persen(v / akar.nilai);

		const isi = susunLiga(antarliga, biaya);
		const [a] = isi.besar;
		const inggris = isi.liga.find((l) => l.id === 'GB1')!;
		const penerima = d3.greatest(isi.liga, (l) => l.uang)!;

		const lima = jaringan.node.filter((k) => LIMA.includes(k.liga));
		const terbanyak = d3.max(d3.rollup(lima, (v) => v.length, (k) => k.komunitas).values())!;

		const klub = susunKlub(jaringan, antarliga.liga);
		const jembatan = klubJembatan(klub, komunitasUtama(klub, jaringan.komunitas)[0].nomor).map(
			(id) => klub.find((k) => k.id === id)!.pendek
		);
		const brasil = ringkasBrasil(klub, jaringan.edge);
		const perantara = susunPerantara(klub);
		const [satu, dua, tiga] = perantara.urutB.slice(0, 3).map((i) => klub[i].pendek);
		const mahal = perantara.urutV[0];
		// Dua perantara terbesar lima liga top di luar tiga teratas, agar tidak ada klub yang disebut dua kali.
		const [lens, lille] = klub
			.filter((k) => LIMA.includes(k.liga) && ![satu, dua, tiga].includes(k.pendek))
			.sort((p, q) => q.betweenness - p.betweenness)
			.slice(0, 2)
			.map((k) => k.pendek);
		const keTurki = isi.besar.slice(0, 40).filter((f) => isi.liga[f[1]].id === 'TR1').length;
		const posisi = susunPosisi(pohon);
		const saudi = posisi.liga.find((b) => b.saudi)!;
		const depanSaudi = persen(saudi.v[3] / saudi.total);

		saran = [
			[
				'Saat membaca kabar transfer',
				'Ukur liga dengan *uangnya*, bukan hanya jumlah pemainnya.',
				`Dihitung per pemain, Inggris tampak sebagai penjual terbesar, padahal Inggris membayar ${juta(-inggris.uang)} lebih banyak daripada yang diterima. Tanyakan juga berapa uang yang masuk.`
			],
			[
				'Saat mengikuti arus pemain',
				'Ikuti klub *perantara*, bukan klub termahal.',
				`${satu}, ${dua}, dan ${tiga}, serta ${lens} dan ${lille} di lima liga top, menyentuh banyak pasar sekaligus. Klub termahal jarang berada di posisi itu.`
			],
			[
				'Saat membaca Portugal dan Belanda',
				'Anggap keduanya pintu, tetapi *hanya sedikit klubnya* yang menjadi jembatan.',
				`${deret(jembatan)} berbelanja di pasar yang sama dengan lima liga top. ${brasil.pemain} pemain Brasil pindah ke klub Portugal, tetapi hanya ${brasil.keTiga} ke ${deret(brasil.tiga)}.`
			],
			[
				'Saat membandingkan tujuan baru',
				'Turki dan Arab Saudi punya *pola berbeda*.',
				`Turki menerima ${keTurki} dari 40 rute antarliga paling ramai, jadi menyerap pemain dari banyak liga. Arab Saudi memusatkan nilainya pada pemain depan: ${depanSaudi} nilai liganya ada di posisi itu.`
			]
		];

		return [
			[
				`Eropa memegang *${bagi(eropa.nilai)}* nilai pemain, Premier League sendiri *${bagi(premier.nilai)}*.`,
				`Separuh nilai seluruh ${skuad.length} klub dipegang hanya oleh ${separuh} klub. Premier League unggul di keempat posisi, sedangkan Arab Saudi menaruh ${depanSaudi} nilainya di pemain depan.`
			],
			[
				`Rute teramai ${isi.liga[a[0]].negara} ke ${isi.liga[a[1]].negara}, *${a[2]} pemain*; empat puluh rute teramai memuat *${Math.round((isi.besar.slice(0, 40).reduce((j, f) => j + f[2], 0) / isi.arus.reduce((j, f) => j + f[2], 0)) * 100)}%* perpindahan antarliga.`,
				'Di luar empat puluh rute itu, perpindahan antarliga tersebar di banyak rute yang masing-masing dilalui sedikit pemain.'
			],
			[
				`Inggris melepas *${-inggris.saldo} pemain* lebih banyak daripada yang direkrut, tetapi membayar *${juta(-inggris.uang)}* lebih banyak daripada yang diterima.`,
				`Menghitung orang dan menghitung uang memberi jawaban berbeda. ${penerima.negara} menerima uang bersih terbanyak, ${juta(penerima.uang)}.`
			],
			[
				`*${terbanyak} dari ${lima.length}* klub lima liga top berada dalam satu kelompok pasar lintas negara.`,
				'Kelompok pasar lainnya mengikuti kawasan.'
			],
			[
				`${klub[mahal].pendek}, skuad termahal, hanya *urutan ke-${perantara.urutB.indexOf(mahal) + 1}* sebagai perantara.`,
				`Perantara bukan klub termahal: ${satu}, ${dua}, dan ${tiga} paling sering berada di tengah jalur.`
			]
		];
	});

	const tanpaBiaya = untrack(() => {
		const arus = susunLiga(antarliga, biaya).arus;
		return Math.round((1 - d3.sum(arus, (f) => f[3]) / d3.sum(arus, (f) => f[2])) * 100);
	});
</script>

<section aria-labelledby="judul-jawaban" id="bab-jawaban">
	<h2 id="judul-jawaban">Jadi, ke mana uang dan pemain mengalir?</h2>
	<ol class="tabel">
		{#each jawaban as [kalimat, rincian], n (kalimat)}
			<li><details>
				<summary>
					<span class="no" aria-hidden="true">{n + 1}</span>
					<span class="jawab">{#each kalimat.split('*') as bagian, i}{#if i % 2}<b>{bagian}</b>{:else}{bagian}{/if}{/each}</span>
				</summary>
				<p class="rinci">{rincian}</p>
			</details></li>
		{/each}
	</ol>

	<h2 class="saran">Apa artinya bagi pengamat dan penggemar?</h2>
	<ul class="tabel saran">
		{#each saran as [saat, kalimat, rincian] (kalimat)}
			<li>
				<p class="saat">{saat}</p>
				<p class="jawab">{#each kalimat.split('*') as bagian, i}{#if i % 2}<b>{bagian}</b>{:else}{bagian}{/if}{/each}</p>
				<p class="rinci">{rincian}</p>
			</li>
		{/each}
	</ul>

	<h3 class="batas">Batas data</h3>
	<ul>
		<li>Hanya satu musim (2025/26) dan 32 liga divisi utama.</li>
		<li>
			Data tidak menandai pinjaman. Pemain yang pulang dari masa pinjaman dikenali dari polanya dan
			tidak dihitung sebagai transfer.
		</li>
		<li>
			{cacah(tanpaBiaya)}% transfer antarliga gratis atau biayanya tidak diketahui, jadi angka uang
			hanya dihitung dari transfer yang biayanya tercatat.
		</li>
		<li>Nilai pasar adalah taksiran Transfermarkt, bukan harga jual.</li>
		<li>
			Klub pemain mengikuti transfer terakhir yang tercatat sampai {tanggal(meta.data_sampai)}.
			Pemain yang pindah sesudah tanggal itu masih tercatat di klub lamanya.
		</li>
	</ul>
	<p class="atas"><a href="#isi-halaman">Kembali ke daftar isi</a></p>
</section>

<style>
	section {
		margin-top: 14vh;
		padding: 28px 0 12vh;
		border-top: 2px solid var(--tinta);
		font-variant-numeric: tabular-nums;
	}

	h2 {
		margin: 0;
		max-width: 24ch;
		font-size: clamp(1.6rem, 3.6vw, 2.7rem);
		font-weight: 850;
		line-height: 1.1;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}

	.tabel {
		margin: 22px 0 0;
		padding: 4px 0 0;
		border-top: 1.5px solid var(--tinta);
	}

	ol.tabel,
	ul.saran {
		list-style: none;
		max-width: none;
		color: inherit;
	}

	details,
	ul.saran li {
		border-bottom: 1px solid color-mix(in srgb, var(--garis) 45%, transparent);
	}

	p {
		margin: 0;
		text-wrap: pretty;
	}

	summary {
		display: grid;
		grid-template-columns: 34px minmax(0, 1fr) 24px;
		gap: 10px;
		align-items: baseline;
		padding: 16px 0;
		list-style: none;
		cursor: pointer;
	}

	summary::-webkit-details-marker {
		display: none;
	}

	summary::after {
		content: '+';
		font-size: 1.4rem;
		font-weight: 800;
		line-height: 1;
		color: var(--tinta2);
		text-align: center;
	}

	details[open] summary::after {
		content: '\2212';
	}

	.no {
		font-size: 1.2rem;
		font-weight: 850;
		color: var(--aksen);
	}

	.jawab {
		font-size: 1.2rem;
		font-weight: 800;
		line-height: 1.3;
		text-wrap: balance;
	}

	.jawab b {
		font-weight: inherit;
		background: linear-gradient(transparent 62%, color-mix(in srgb, var(--emas) 45%, transparent) 62%);
	}

	.rinci {
		max-width: 68ch;
		color: var(--tinta2);
	}

	details .rinci {
		padding: 0 34px 18px 44px;
	}

	ul.saran li {
		margin: 0;
		padding: 16px 0 18px;
	}

	ul.saran .rinci {
		margin-top: 4px;
		font-size: 0.95rem;
	}

	.saat {
		margin-bottom: 2px;
		font-size: 0.78rem;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--aksen);
	}

	.batas {
		margin: 40px 0 0;
		font-size: 1.15rem;
		font-weight: 800;
		line-height: 1.3;
	}

	h2.saran {
		margin-top: 56px;
		font-size: clamp(1.3rem, 2.6vw, 1.9rem);
	}

	ul {
		margin: 8px 0 0;
		padding-left: 1.2em;
		max-width: 68ch;
		color: var(--tinta2);
	}

	ul li {
		margin-top: 4px;
		text-wrap: pretty;
	}

	.atas {
		margin-top: 28px;
		font-weight: 700;
	}

</style>
