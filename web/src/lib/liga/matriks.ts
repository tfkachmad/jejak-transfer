// Matriks asal-tujuan 32 liga. Nama baris diam, kolom bisa digeser ke samping di layar sempit.
import * as d3 from 'd3';
import { tintaDi } from '#lib/hierarki/warna.ts';
import { lamaGerak, tinggalkan, tunjukKeterangan } from './alat.ts';
import { juta, KONF, pendekNegara, type Arus, type IsiLiga } from './data.ts';

export const warnaSel = (maks: number) =>
	d3
		.scaleSqrt<string>([1, 8, 20, maks], ['#c7cdbf', '#8f9a8c', '#4f5d54', '#10231a'])
		.interpolate(d3.interpolateLab);

/** Tinggi matriks dengan sel terkecil (10 piksel) dan ruang nama kolom 92 piksel. */
export const tinggiMinMatriks = (banyakLiga: number) => 92 + banyakLiga * 10 + 4;

export function buatMatriks(
	wadah: HTMLElement,
	{ liga, arus, maks }: IsiLiga,
	pilih: (i: number) => void,
	maksTinggi = Infinity
) {
	wadah.textContent = '';
	const sempit = wadah.clientWidth < 600;
	const kiri = sempit ? 96 : 118;
	// Nama kolom yang miring menjorok sejauh ini melewati kolom terakhir.
	const menjorok = 40;
	const ruang = wadah.clientWidth - kiri - menjorok;
	const lebarSel = Math.max(16, Math.min(22, Math.floor(ruang / liga.length)));
	// Di dalam cerita seluruh tabel harus muat di layar, jadi selnya boleh mengecil.
	const s = Math.max(10, Math.min(lebarSel, Math.floor((maksTinggi - 96) / liga.length)));
	// Nama kolom yang mengecil tidak butuh ruang setinggi itu.
	const atas = s < 16 ? 92 : 104;
	const N = s * liga.length;
	const semua = d3.range(liga.length);
	const warna = warnaSel(maks);
	let urut = semua;

	const akar = d3.select(wadah);
	const baris = akar.append('svg').attr('width', kiri).attr('height', atas + N + 4);
	const gulir = akar.append('div').attr('class', 'gulirm');
	const svg = gulir
		.append('svg')
		.attr('width', N + menjorok)
		.attr('height', atas + N + 4);
	// Diagonal (liga ke dirinya sendiri) tidak dihitung: diberi arsir agar tidak terbaca sebagai sel kosong.
	svg
		.append('defs')
		.append('pattern')
		.attr('id', 'arsir-diagonal')
		.attr('width', 4)
		.attr('height', 4)
		.attr('patternUnits', 'userSpaceOnUse')
		.attr('patternTransform', 'rotate(45)')
		.call((p) => p.append('rect').attr('width', 4).attr('height', 4).attr('fill', '#f7f6ee'))
		.call((p) => p.append('line').attr('y2', 4).attr('stroke', '#848e85').attr('stroke-width', 1.2));
	const g = svg.append('g').attr('transform', `translate(1,${atas})`);
	g.append('rect').attr('width', N).attr('height', N).attr('fill', '#ecebdf');
	g.append('path')
		.attr('stroke', '#f7f6ee')
		.attr(
			'd',
			d3
				.range(1, liga.length)
				.map((k) => `M${k * s},0V${N}M0,${k * s}H${N}`)
				.join('')
		);
	const diagonal = g
		.append('g')
		.selectAll('rect')
		.data(semua)
		.join('rect')
		.attr('width', s - 1)
		.attr('height', s - 1)
		.attr('fill', 'url(#arsir-diagonal)');
	const kotak = g.append('g').selectAll('g').data(arus).join('g');
	kotak
		.append('rect')
		.attr('width', s - 1)
		.attr('height', s - 1)
		.attr('fill', (d) => warna(d[2]));
	kotak
		// Di bawah 13 piksel angkanya tidak terbaca; keterangan saat menunjuk tetap ada.
		.filter((d) => d[2] >= 10 && s >= 13)
		.append('text')
		.attr('x', (s - 1) / 2)
		.attr('y', (s - 1) / 2)
		.attr('dy', '.35em')
		.attr('text-anchor', 'middle')
		.style('fill', (d) => tintaDi(warna(d[2])))
		.style('font-size', `${s < 20 ? 10 : 11}px`)
		.style('font-weight', 700)
		.text((d) => d[2]);
	const blok = g.append('g').attr('fill', 'none').attr('stroke', '#10231a').attr('stroke-width', 1.5);
	// Liga yang dibahas langkah cerita; bingkai kelompoknya ditebalkan.
	let ligaAksen = new Set<number>();
	const tandai = () =>
		blok
			.selectAll<SVGRectElement, [number, number[]]>('rect')
			.attr('stroke-width', ([, v]) => (v.some((i) => ligaAksen.has(i)) ? 4 : 1.5));
	const silang = g
		.append('g')
		.attr('fill', 'none')
		.attr('stroke', '#10231a')
		.attr('pointer-events', 'none');

	const namaBaris = baris
		.append('g')
		.selectAll('g')
		.data(semua)
		.join('g')
		.attr('class', 'nama')
		.on('click', (_, i) => pilih(i));
	namaBaris.append('rect').attr('width', kiri).attr('height', s).attr('fill', 'transparent');
	namaBaris
		.append('path')
		.attr('transform', `translate(${kiri - 8},${s / 2})`)
		.attr('d', (i) => d3.symbol(KONF[liga[i].konf].bentuk, 40)())
		.attr('fill', (i) => KONF[liga[i].konf].warna);
	namaBaris
		.append('text')
		.attr('x', kiri - 17)
		.attr('y', s / 2)
		.attr('dy', '.35em')
		.attr('text-anchor', 'end')
		.style('font-size', `${Math.min(12, s)}px`)
		.text((i) => (sempit ? pendekNegara(liga[i].negara) : liga[i].negara));
	baris
		.append('text')
		.attr('class', 'sumbu')
		.attr('x', kiri - 4)
		.attr('y', atas - 8)
		.attr('text-anchor', 'end')
		.text('Asal ↓  Tujuan →');
	const namaKolom = svg
		.append('g')
		.selectAll('text')
		.data(semua)
		.join('text')
		.attr('class', 'nama')
		.on('click', (_, i) => pilih(i))
		.style('font-size', `${Math.min(12, s)}px`)
		.text((i) => liga[i].negara);

	const sel = new Map<string, Arus>(arus.map((f) => [`${f[0]},${f[1]}`, f]));
	g.on('pointermove pointerdown', (e: PointerEvent) => {
		const [x, y] = d3.pointer(e);
		const kolom = Math.floor(x / s);
		const bar = Math.floor(y / s);
		const a = urut[bar];
		const b = urut[kolom];
		if (a === undefined || b === undefined) return;
		silang
			.selectAll('rect')
			.data([
				[0, bar * s, N, s],
				[kolom * s, 0, s, N]
			])
			.join('rect')
			.attr('x', (d) => d[0])
			.attr('y', (d) => d[1])
			.attr('width', (d) => d[2])
			.attr('height', (d) => d[3]);
		const f = sel.get(`${a},${b}`);
		tunjukKeterangan(
			a === b
				? [liga[a].negara, 'transfer di dalam liga tidak digambar']
				: [
						`${liga[a].negara} → ${liga[b].negara}`,
						f
							? `${f[2]} transfer${f[4] ? `, biaya tercatat ${juta(f[4] / 1e6)}` : ''}`
							: 'tidak ada transfer'
					],
			e
		);
	}).on('pointerleave', (e: PointerEvent) => {
		if (e.pointerType !== 'touch') silang.selectAll('rect').remove();
		tinggalkan(e);
	});

	let tersusun = false;
	return {
		/** Menaruh liga menurut urutan; `berblok` membungkus liga sekomunitas dengan garis. */
		susun(baru: number[], berblok: boolean) {
			urut = baru;
			const lama = tersusun ? lamaGerak() : 0;
			tersusun = true;
			const pos: number[] = [];
			urut.forEach((i, k) => (pos[i] = k));
			kotak
				.transition()
				.duration(lama)
				.attr('transform', (d) => `translate(${pos[d[1]] * s},${pos[d[0]] * s})`);
			diagonal
				.transition()
				.duration(lama)
				.attr('x', (i) => pos[i] * s)
				.attr('y', (i) => pos[i] * s);
			namaBaris
				.transition()
				.duration(lama)
				.attr('transform', (i) => `translate(0,${atas + pos[i] * s})`);
			namaKolom
				.transition()
				.duration(lama)
				.attr(
					'transform',
					(i) => `translate(${1 + pos[i] * s + s / 2 + 4},${atas - 6}) rotate(-60)`
				);
			const kelompok = berblok
				? d3.groups(urut, (i) => liga[i].kom).filter(([, v]) => v.length > 1)
				: [];
			blok
				.selectAll('rect')
				.data(kelompok)
				.join('rect')
				.attr('x', ([, v]) => pos[v[0]] * s - 0.5)
				.attr('y', ([, v]) => pos[v[0]] * s - 0.5)
				.attr('width', ([, v]) => v.length * s)
				.attr('height', ([, v]) => v.length * s);
			tandai();
		},
		sorot(disorot: number | null, aksen: Arus[] = []) {
			// Warna kotak tidak diredupkan untuk aksen: gradasinya harus tetap cocok dengan legenda.
			ligaAksen = disorot === null ? new Set(aksen.flatMap((f) => [f[0], f[1]])) : new Set();
			kotak.attr('opacity', (d) => (disorot === null || d[0] === disorot || d[1] === disorot ? 1 : 0.14));
			namaBaris.classed('disorot', (i) => i === disorot || ligaAksen.has(i));
			namaKolom.classed('disorot', (i) => i === disorot || ligaAksen.has(i));
			tandai();
		}
	};
}
