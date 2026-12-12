// Diagram pencar nilai skuad lawan seberapa sering klub menjadi perantara (betweenness) semua klub.
import { ABU, EMAS, GARIS, LATAR, TINTA, TINTA2 } from '#lib/warna.ts';
import * as d3 from 'd3';
import type { Klub } from '#lib/jaringan/data.ts';
import {
	beriNama,
	tinggalkan,
	tunjukKeterangan,
	tutupKeterangan,
	type Kotak
} from '#lib/liga/alat.ts';
import type { IsiPerantara } from './data.ts';
import { catatSVG, kotakCatatan, tataCatatan } from '#lib/anotasi.ts';

/** Apa yang disorot pada satu langkah cerita. */
export type SorotanPerantara = {
	/** Nama negara yang disorot lewat pilihan liga. */
	negara: string | null;
	/** Klub yang dicari. */
	dipilih: number | null;
	/** Kelompok yang ditandai: sepuluh perantara teratas, sepuluh klub termahal, atau keduanya. */
	kelompok: 'perantara' | 'termahal' | 'dua' | null;
	/** Hanya klub ini yang digambar (langkah contoh); null berarti semua klub. */
	contoh: number | null;
	/** Garis rata-rata klub dengan harga skuad serupa. */
	tren: boolean;
	/** Empat daerah: mahal atau tidak, sering menjadi perantara atau tidak. */
	kuadran: boolean;
	catatan: { i: number; teks: string[] }[];
};

const TICK_X = [5e6, 10e6, 25e6, 50e6, 100e6, 250e6, 500e6, 1e9];
const namaNilai = (v: number) => (v >= 1e9 ? `€${v / 1e9} miliar` : `€${Math.round(v / 1e6)} jt`);

export function buatPencar(
	wadah: HTMLElement,
	klub: Klub[],
	{ urutB, urutV, teratas, termahal }: IsiPerantara,
	rincian: (i: number) => string[],
	maksTinggi = Infinity
) {
	const w = wadah.clientWidth;
	const sempit = w < 560;
	const h = Math.max(sempit ? 240 : 340, Math.min(sempit ? 480 : 600, maksTinggi));
	const m = { k: 44, n: 14, a: 10, b: 44 };
	// Batas dilonggarkan bila data melewatinya.
	const x = d3.scaleLog(
		[Math.min(2.8e6, d3.min(klub, (k) => k.nilai)!), Math.max(1.6e9, d3.max(klub, (k) => k.nilai)!)],
		[m.k, w - m.n]
	);
	const y = d3.scaleLinear(
		[0, Math.max(0.0305, d3.max(klub, (k) => k.betweenness)! * 1.03)],
		[h - m.b, m.a]
	);
	const cx = (i: number) => x(klub[i].nilai);
	const cy = (i: number) => y(klub[i].betweenness);
	wadah.textContent = '';
	const svg = d3.select(wadah).append('svg').attr('width', w).attr('height', h);

	// Garis bantu mendatar tanpa angka: pembaca cukup tahu atas berarti sering dan bawah berarti jarang.
	svg
		.append('g')
		.attr('class', 'poros')
		.attr('transform', `translate(${m.k},0)`)
		.call(
			d3
				.axisLeft(y)
				.ticks(6)
				.tickFormat(() => '')
				.tickSize(-(w - m.k - m.n))
		)
		.select('.domain')
		.remove();
	svg
		.append('g')
		.attr('class', 'poros')
		.attr('transform', `translate(0,${h - m.b})`)
		.call(
			d3
				.axisBottom(x)
				.tickValues(sempit ? [5e6, 25e6, 100e6, 500e6] : TICK_X)
				.tickFormat((v) => namaNilai(v.valueOf()))
				.tickSizeOuter(0)
		);
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', w - m.n)
		.attr('y', h - 6)
		.attr('text-anchor', 'end')
		.text(sempit ? 'Harga skuad (tiap penanda 4–5× lipat) →' : 'Harga skuad (tiap penanda kira-kira dua kali lipat) →');
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', m.k + 8)
		.attr('y', m.a + 12)
		.text('↑ Sering menjadi perantara');
	svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', m.k + 8)
		.attr('y', h - m.b - 8)
		.attr('font-weight', 500)
		.text('jarang');

	// Kuadran: batas kanan adalah skuad ke-10 termahal, batas atas adalah perantara ke-10 teratas.
	// Daerah kanan atas, mahal sekaligus sering menjadi perantara, diberi tanda beserta isinya.
	const ganda = urutB.slice(0, 10).filter((i) => termahal.has(i)).length;
	const xT = x(klub[urutV[9]].nilai) - 8;
	const yT = y(klub[urutB[9]].betweenness) + 8;
	const tepiK = w - m.n;
	const dasar = h - m.b;
	const lebarPita = tepiK - xT;
	const ukTeks = lebarPita < 90 ? 10.5 : 11.5;
	const zona = svg.append('g').attr('pointer-events', 'none').attr('opacity', 0);
	const kotakZona = (x0: number, y0: number, x1: number, y1: number, isi: string, opasitas: number, tepi = false) =>
		zona
			.append('rect')
			.attr('x', x0)
			.attr('y', y0)
			.attr('width', x1 - x0)
			.attr('height', y1 - y0)
			.attr('fill', isi)
			.attr('fill-opacity', opasitas)
			.attr('stroke', tepi ? TINTA2 : 'none')
			.attr('stroke-dasharray', tepi ? '4 3' : null);
	const garisZona = (x0: number, y0: number, x1: number, y1: number) =>
		zona.append('line').attr('x1', x0).attr('y1', y0).attr('x2', x1).attr('y2', y1).attr('stroke', TINTA2).attr('stroke-dasharray', '5 4');
	const teksZona = (baris: string[], px: number, py: number) =>
		baris.forEach((b, r) =>
			zona
				.append('text')
				.attr('x', px)
				.attr('y', py + r * 13)
				.attr('font-size', ukTeks)
				.attr('font-weight', r ? 600 : 800)
				.attr('fill', TINTA)
				.attr('paint-order', 'stroke')
				.attr('stroke', LATAR)
				.attr('stroke-width', 3)
				.attr('stroke-linejoin', 'round')
				.text(b)
		);
	kotakZona(m.k, m.a, xT, yT, TINTA, 0.045);
	kotakZona(xT, yT, tepiK, dasar, EMAS, 0.17);
	kotakZona(xT, m.a, tepiK, yT, 'none', 1, true);
	garisZona(xT, m.a, xT, dasar);
	garisZona(m.k, yT, tepiK, yT);
	// Pita kanan sempit di layar kecil, jadi tulisannya dipersingkat.
	const pendekZona = lebarPita < 90;
	// Di layar sempit nama daerah kiri atas menimpa nama klub, dan daerahnya sudah jelas dari sumbu tegak.
	if (!pendekZona) teksZona(['Sering perantara,', 'tidak mahal'], m.k + 8, yT - 22);
	teksZona(pendekZona ? ['Mahal &', 'sering:', ...(ganda ? [`${ganda}`, 'klub'] : ['tidak', 'ada'])] : ['Mahal dan', 'sering jadi', 'perantara:', ganda ? `${ganda} klub` : 'tidak ada'], xT + 6, m.a + 16);
	teksZona(pendekZona ? ['Mahal,', 'jarang'] : ['Mahal,', 'jarang jadi', 'perantara'], xT + 6, yT + 18);
	// Tulisan daerah ikut dihindari catatan.
	const kotakTulisan: Kotak[] = [
		[m.k + 8, yT - 34, 130, 28],
		[xT, m.a, lebarPita, 60],
		[xT, yT + 6, lebarPita, 46]
	];

	// Rata-rata tingkat perantara klub dengan harga skuad serupa (delapan kelompok sama banyak).
	const urutNilai = d3.range(klub.length).sort((a, b) => klub[a].nilai - klub[b].nilai);
	const tren: [number, number][] = d3.range(8).map((g) => {
		const isi = urutNilai.slice(Math.floor((g * klub.length) / 8), Math.floor(((g + 1) * klub.length) / 8));
		return [d3.mean(isi, (i) => x(klub[i].nilai))!, y(d3.mean(isi, (i) => klub[i].betweenness)!)];
	});
	const garisTren = svg
		.append('path')
		.attr('d', d3.line().curve(d3.curveMonotoneX)(tren)!)
		.attr('fill', 'none')
		.attr('stroke', TINTA)
		.attr('stroke-width', 2)
		.attr('stroke-dasharray', '6 5')
		.attr('opacity', 0)
		.attr('pointer-events', 'none');
	const ujung = tren[tren.length - 2];
	const labelTren = svg
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', ujung[0] + 6)
		.attr('y', ujung[1] - 12)
		.attr('text-anchor', 'end')
		.attr('opacity', 0)
		.attr('pointer-events', 'none')
		.text('rata-rata klub dengan harga serupa');
	// Teksnya rata kanan; di layar sangat sempit digeser agar huruf awalnya tidak keluar grafik.
	labelTren.attr('x', Math.max(ujung[0] + 6, m.k + 8 + labelTren.node()!.getComputedTextLength()));

	// Perantara: lingkaran tinta penuh. Klub termahal: persegi emas bertepi tinta. Warna biru dan merah
	// muda sudah berarti komunitas di grafik jaringan, jadi di sini tidak dipakai.
	type Kelompok = SorotanPerantara['kelompok'];
	const rupa = (i: number, kelompok: Kelompok): [isi: string, garis: string, bentuk: d3.SymbolType, r: number] =>
		teratas.has(i) && (kelompok === 'perantara' || kelompok === 'dua')
			? [TINTA, 'none', d3.symbolCircle, 6.5]
			: termahal.has(i) && (kelompok === 'termahal' || kelompok === 'dua')
				? [EMAS, TINTA, d3.symbolSquare, 6]
				: [ABU, 'none', d3.symbolCircle, 3.5];
	const penting = (i: number) => teratas.has(i) || termahal.has(i);
	const titik = svg
		.append('g')
		.selectAll('path')
		// Dua kelompok yang ditandai digambar paling atas.
		.data(d3.range(klub.length).sort((a, b) => Number(penting(a)) - Number(penting(b))))
		.join('path')
		.attr('transform', (i) => `translate(${cx(i)},${cy(i)})`)
		.attr('stroke-width', 1.75);
	const penunjuk = svg
		.append('path')
		.attr('fill', 'none')
		.attr('stroke', GARIS)
		.attr('pointer-events', 'none');
	const nama = svg.append('g').attr('class', 'label-titik').attr('pointer-events', 'none');
	const lapisCatatan = svg.append('g');
	const cincin = svg
		.append('circle')
		.attr('r', 10)
		.attr('fill', 'none')
		.attr('stroke', TINTA)
		.attr('stroke-width', 2.5)
		.attr('pointer-events', 'none');

	const jala = d3.Delaunay.from(d3.range(klub.length), cx, cy);
	// Pada langkah contoh klub lain disembunyikan, jadi tidak boleh ikut menunjukkan keterangan.
	let contohKini: number | null = null;
	svg
		.on('pointermove pointerdown', (e: PointerEvent) => {
			const [px, py] = d3.pointer(e);
			const i = jala.find(px, py);
			const jangkau = e.pointerType === 'touch' ? 22 : 12;
			if ((contohKini !== null && i !== contohKini) || Math.hypot(cx(i) - px, cy(i) - py) >= jangkau)
				return tutupKeterangan();
			tunjukKeterangan(rincian(i), e);
		})
		.on('pointerleave', tinggalkan);

	return {
		/** Menyorot satu langkah cerita, satu liga, dan satu klub yang dicari. */
		sorot({ negara, dipilih, kelompok, contoh: contohLangkah, tren: adaTren, kuadran, catatan }: SorotanPerantara) {
			// Mencari klub atau menyorot liga membuka semua klub, juga di langkah contoh.
			const bebas = negara !== null || dipilih !== null;
			const contoh = bebas ? null : contohLangkah;
			contohKini = contoh;
			titik
				.attr('d', (i) => {
					const [, , bentuk, r0] = rupa(i, kelompok);
					const r = i === contoh ? 7.5 : r0;
					return d3.symbol(bentuk, Math.PI * (r * (sempit ? 0.8 : 1)) ** 2)();
				})
				.attr('fill', (i) => (i === contoh ? TINTA : rupa(i, kelompok)[0]))
				.attr('stroke', (i) => rupa(i, kelompok)[1]);
			zona.transition('zona').duration(350).attr('opacity', kuadran && contoh === null ? 1 : 0);
			garisTren.transition('tren').duration(350).attr('opacity', adaTren && !bebas ? 1 : 0);
			labelTren.transition('tren').duration(350).attr('opacity', adaTren && !bebas ? 1 : 0);

			const titikPenting = [...urutB.slice(0, 10), ...urutV.slice(0, 10)];
			const letak = tataCatatan(
				catatan.map((c) => ({ x: cx(c.i), y: cy(c.i), r: 7, teks: c.teks })),
				w,
				h - m.b,
				// Titik penting dan tulisan sumbu tegak tidak boleh tertimpa catatan.
				[...titikPenting.map((i): Kotak => [cx(i) - 7, cy(i) - 7, 14, 14]), [m.k, m.a, Math.min(190, w - m.k - m.n), 20] as Kotak, ...(kuadran ? kotakTulisan : [])],
				m.k + 4
			);
			catatSVG(lapisCatatan, letak, w);
			const dicatat = new Set(catatan.map((c) => c.i));
			const anggota =
				kelompok === 'perantara'
					? teratas
					: kelompok === 'termahal'
						? termahal
						: kelompok === 'dua'
							? new Set([...teratas, ...termahal])
							: null;
			titik.transition('sorot').duration(350).attr('opacity', (i) => {
				if (i === dipilih) return 1;
				if (contoh !== null) return i === contoh ? 1 : 0;
				if (negara !== null) return klub[i].negara === negara ? 0.95 : 0.08;
				if (anggota) return anggota.has(i) ? 1 : 0.4;
				return 0.6;
			});
			const dariPerantara = kelompok === 'perantara' || kelompok === 'dua';
			const dariTermahal = kelompok === 'termahal' || kelompok === 'dua';
			// Klub termahal berdesakan di tepi kanan, jadi namanya diderek di kirinya dengan garis penunjuk.
			const dideret = dariTermahal && negara === null && dipilih === null;
			const calonDasar =
				negara !== null
					? urutB.filter((i) => klub[i].negara === negara).slice(0, 8)
					: contoh !== null
						? []
						: dariPerantara
							? urutB.slice(0, 10).filter((i) => !(dideret && termahal.has(i)))
							: [];
			// Tanpa deretan nama (saat mencari atau menyaring), klub termahal tetap diberi nama di titiknya.
			const calon =
				dariTermahal && !dideret && contoh === null
					? [...calonDasar, ...urutV.slice(0, 10).filter((i) => negara === null || klub[i].negara === negara)]
					: calonDasar;
			const bahan = (i: number) => ({ i, teks: klub[i].pendek, x: cx(i), y: cy(i), r: 7 });
			// Klub yang dicari diberi nama lebih dulu tanpa menghindari titik lain, agar selalu tertulis.
			const utama = dipilih === null ? [] : beriNama([bahan(dipilih)], [], w, h - m.b);
			const sepuluh = urutV.slice(0, 10).sort((a, b) => cy(a) - cy(b));
			const kanan = d3.min(sepuluh, cx)! - 60;
			const atas = Math.min(cy(sepuluh[0]) - 6, h - m.b - 8 - 14 * 10);
			const deretan = dideret
				? sepuluh.map((i, k) => ({ i, teks: klub[i].pendek, tx: kanan, ty: atas + 14 * k + 11 }))
				: [];
			penunjuk.attr(
				'd',
				deretan.map((l) => `M${kanan + 4},${l.ty - 4}L${cx(l.i) - 7},${cy(l.i)}`).join('')
			);
			const label = [
				...utama,
				...beriNama(
					[...new Set(calon)].filter((i) => i !== dipilih && !dicatat.has(i)).map(bahan),
					[
						...kotakCatatan(letak),
						...calon.map((i): Kotak => [cx(i) - 6, cy(i) - 6, 12, 12]),
						...utama.map((l): Kotak => [l.tx, l.ty - 11, l.lebar, 14]),
						...deretan.map((l): Kotak => [l.tx - 7.5 * l.teks.length, l.ty - 11, 7.5 * l.teks.length + 8, 14])
					],
					w,
					h - m.b
				),
				...deretan
			];
			const kiriDeret = new Set(deretan.map((l) => l.i));
			nama
				.selectAll('text')
				.data(label, (d) => (d as (typeof label)[number]).i)
				.join('text')
				.attr('x', (d) => d.tx)
				.attr('y', (d) => d.ty)
				.attr('text-anchor', (d) => (kiriDeret.has(d.i) ? 'end' : 'start'))
				.text((d) => d.teks);
			cincin.attr('display', dipilih === null ? 'none' : null);
			if (dipilih !== null) cincin.attr('cx', cx(dipilih)).attr('cy', cy(dipilih));
		}
	};
}
