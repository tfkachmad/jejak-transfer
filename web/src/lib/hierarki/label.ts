// Label tiap tata letak. Nama hanya ditulis bila muat; sisanya lewat tooltip.
import type * as d3 from 'd3';
import { cacah, persen, ringkas } from '#lib/format.ts';
import { namaKlub, namaLiga, negara, type Simpul } from './data.ts';
import type { Bentuk, Bulat, Busur, Kotak } from './geometri.ts';
import type { Tampilan } from './tampilan.ts';
import { tintaDi } from './warna.ts';

type Grup = d3.Selection<SVGGElement, unknown, null, undefined>;
type Defs = d3.Selection<SVGDefsElement, unknown, null, undefined>;

export type Kanvas = {
	view: Tampilan;
	W: number;
	H: number;
	total: number;
	pemain: number;
	simpul: Simpul[];
	bentuk: Map<number, Bentuk>;
	warna: (s: Simpul) => string;
	g: Grup;
	defs: Defs;
};

const HURUF = "'Archivo Variable'";
let ctx: CanvasRenderingContext2D;

function lebar(s: string, ukuran: number, tebal: number) {
	ctx ??= document.createElement('canvas').getContext('2d')!;
	ctx.font = `${tebal} ${ukuran}px ${HURUF}`;
	return ctx.measureText(s).width;
}

/** Kandidat pertama yang muat, dari yang paling lengkap. */
const pilih = (kandidat: string[], ukuran: number, tebal: number, maks: number) =>
	kandidat.find((s) => lebar(s, ukuran, tebal) <= maks);

function teks(
	g: Grup,
	x: number,
	y: number,
	isi: string,
	ukuran: number,
	tebal: number,
	warna = '#10231a',
	jangkar = 'start'
) {
	return g
		.append('text')
		.attr('x', x)
		.attr('y', y)
		.attr('font-size', ukuran)
		.attr('font-weight', tebal)
		.attr('fill', warna)
		.attr('text-anchor', jangkar)
		.text(isi);
}

const bagian = (k: Kanvas, s: Simpul) => persen(s.nilai / k.total);

function treemap(k: Kanvas) {
	for (const s of k.simpul) {
		const b = k.bentuk.get(s.no) as Kotak;
		const w = b.x1 - b.x0;
		const h = b.y1 - b.y0;
		if (s.depth === 1) {
			const t = pilih([`${s.data.nama} ${bagian(k, s)}`, s.data.nama], 16, 800, w - 4);
			if (t) teks(k.g, b.x0 + 2, b.y0 + 17, t, 16, 800);
		} else if (s.depth === 2) {
			if (h <= 20) continue;
			// Persen liga diutamakan: huruf dikecilkan dulu sebelum persennya dibuang.
			const nama = namaLiga(s.data.nama);
			const [p, ng] = [bagian(k, s), negara(s.data.nama)];
			const pas = (
				[
					[`${nama}  ${p}`, 12.5],
					[`${nama} ${p}`, 11],
					[`${ng} ${p}`, 11],
					[`${ng.replace('Amerika Serikat', 'AS')} ${p}`, 11],
					[nama, 11],
					[ng, 11]
				] as const
			).find(([t, u]) => lebar(t, u, 700) <= w - 10);
			if (pas) teks(k.g, b.x0 + 5, b.y0 + 14, pas[0], pas[1], 700);
		} else {
			const u = Math.min(20, Math.max(12, Math.sqrt(w * h) / 8.5));
			const nama = namaKlub(s.data.nama);
			const isi = tintaDi(k.warna(s));
			if (h < u + 8 || lebar(nama, u, 700) > w - 12) {
				// Kotak tinggi yang sempit (misalnya Liverpool di layar pendek): nama ditulis tegak,
				// hanya untuk lima klub teratas tiap liga agar liga kecil tidak penuh tulisan.
				const atas = (s.parent?.children ?? []).indexOf(s) < 5;
				const ut = Math.min(14, w - 6);
				if (!atas || h < w * 1.6 || ut < 10.5) continue;
				const t = pilih([`${nama}  ${ringkas(s.nilai)}`, nama], ut, 700, h - 12);
				if (!t) continue;
				const [x, y] = [b.x0 + w / 2 + ut * 0.35, b.y1 - 6];
				teks(k.g, x, y, t, ut, 700, isi).attr('transform', `rotate(-90 ${x} ${y})`);
				continue;
			}
			teks(k.g, b.x0 + 6, b.y0 + u + 3, nama, u, 700, isi);
			if (h >= u * 2 + 14 && lebar(ringkas(s.nilai), 12, 500) <= w - 12)
				teks(k.g, b.x0 + 6, b.y0 + u + 20, ringkas(s.nilai), 12, 500, isi);
		}
	}
}

function icicle(k: Kanvas) {
	for (const s of k.simpul) {
		const b = k.bentuk.get(s.no) as Kotak;
		const w = b.x1 - b.x0;
		const h = b.y1 - b.y0;
		if (h < 11) continue;
		const isi = tintaDi(k.warna(s));
		const y = (b.y0 + b.y1) / 2;
		if (s.depth === 1) {
			const besar = h > 40;
			const u = besar ? 18 : 12.5;
			if (lebar(s.data.nama, u, 800) > w - 14) continue;
			// Konfederasi kecil (Asia): nama dan persennya satu baris.
			const satuBaris = `${s.data.nama} ${bagian(k, s)}`;
			const nama = !besar && lebar(satuBaris, u, 800) <= w - 14 ? satuBaris : s.data.nama;
			teks(k.g, b.x0 + 10, y, nama, u, 800, isi).attr('dy', besar ? '-.1em' : '.35em');
			if (besar) teks(k.g, b.x0 + 10, y + 19, bagian(k, s), 14, 500, isi);
			continue;
		}
		const liga = s.depth === 2;
		const u = liga ? Math.min(18, Math.max(12, h / 3.2)) : Math.min(14, Math.max(11.5, h * 0.7));
		const tebal = liga ? 700 : 500;
		const nama = liga ? namaLiga(s.data.nama) : namaKlub(s.data.nama);
		const nilai = liga ? bagian(k, s) : ringkas(s.nilai);
		// Nama liga dan persennya diutamakan: huruf dikecilkan dulu sebelum memakai nama negara.
		const pas = [
			...[`${nama}   ${nilai}`, nama].flatMap((t) => [[t, u] as const, [t, Math.min(u, 12)] as const]),
			...(liga ? [[negara(s.data.nama), u] as const] : [])
		].find(([t, uk]) => lebar(t, uk, tebal) <= w - 18);
		if (pas) teks(k.g, b.x0 + 9, y, pas[0], pas[1], tebal, isi).attr('dy', '.35em');
	}
}

function sunburst(k: Kanvas) {
	const { cx, cy, R } = k.bentuk.get(k.simpul[0].no) as Busur;
	teks(k.g, cx, cy - 4, ringkas(k.total), Math.max(18, R * 0.085), 800, undefined, 'middle');
	// Di lingkaran kecil keterangan jumlah pemain tidak muat di lubang tengah.
	const jumlah = `${cacah(k.pemain)} pemain`;
	if (lebar(jumlah, 12.5, 500) <= 2 * 0.26 * R - 14)
		teks(k.g, cx, cy + 18, jumlah, 12.5, 500, '#4f5d54', 'middle');

	// Nama konfederasi dan liga mengikuti lengkungan irisannya.
	for (const s of k.simpul) {
		if (s.depth === 3) continue;
		const b = k.bentuk.get(s.no) as Busur;
		const r = (b.r0 + b.r1) / 2;
		const tengah = (b.a0 + b.a1) / 2;
		const kandidat =
			s.depth === 1
				? [`${s.data.nama} ${bagian(k, s)}`, s.data.nama]
				: [`${namaLiga(s.data.nama)} ${bagian(k, s)}`, namaLiga(s.data.nama), negara(s.data.nama)];
		const panjang = (b.a1 - b.a0) * r - 10;
		// Persen diutamakan: coba huruf lebih kecil sebelum persennya dibuang.
		const t =
			pilih(kandidat.slice(0, 1), 12.5, 700, panjang) ??
			pilih(kandidat.slice(0, 1), 11, 700, panjang) ??
			pilih(kandidat.slice(1), 12.5, 700, panjang);
		const u = t && lebar(t, 12.5, 700) <= panjang ? 12.5 : 11;
		if (!t) {
			// Irisan sempit (Brasil, Amerika): tulis searah jari-jari bila tebal cincinnya cukup.
			const tegak = (b.a1 - b.a0) * r >= 13 && pilih(kandidat, 11, 700, b.r1 - b.r0 - 8);
			if (!tegak) continue;
			const [x, y] = [cx + Math.sin(tengah) * r, cy - Math.cos(tengah) * r];
			const sudut = (tengah * 180) / Math.PI - 90;
			teks(k.g, x, y, tegak, 11, 700, tintaDi(k.warna(s)), 'middle')
				.attr('dy', '.35em')
				.attr('transform', `rotate(${tengah > Math.PI ? sudut - 180 : sudut} ${x} ${y})`);
			continue;
		}
		// Di separuh bawah arah lengkung dibalik agar teks tidak terbalik.
		const terbalik = tengah > Math.PI / 2 && tengah < 1.5 * Math.PI;
		const [dari, ke] = terbalik ? [b.a1, b.a0] : [b.a0, b.a1];
		const P = (a: number) => `${cx + Math.sin(a) * r},${cy - Math.cos(a) * r}`;
		const busurBesar = b.a1 - b.a0 > Math.PI ? 1 : 0;
		k.defs
			.append('path')
			.attr('id', `lengkung-${s.no}`)
			.attr('d', `M${P(dari)}A${r},${r} 0 ${busurBesar} ${terbalik ? 0 : 1} ${P(ke)}`);
		k.g
			.append('text')
			.attr('font-size', u)
			.attr('font-weight', 700)
			.attr('fill', tintaDi(k.warna(s)))
			.attr('dy', '.35em')
			.append('textPath')
			.attr('href', `#lengkung-${s.no}`)
			.attr('startOffset', '50%')
			.attr('text-anchor', 'middle')
			.text(t);
	}

	if (k.W / 2 - R < 180) return; // tidak cukup ruang untuk label di luar lingkaran
	const luar = k.simpul
		.filter((s) => s.depth === 3)
		.sort((a, b) => b.nilai - a.nilai)
		.slice(0, 14)
		.map((s) => {
			const b = k.bentuk.get(s.no) as Busur;
			const m = (b.a0 + b.a1) / 2;
			return {
				s,
				m,
				kanan: m < Math.PI,
				x: cx + Math.sin(m) * R,
				y: cy - Math.cos(m) * R,
				ty: cy - Math.cos(m) * (R + 6)
			};
		});

	for (const kanan of [true, false]) {
		const sisi = luar.filter((l) => l.kanan === kanan).sort((a, b) => a.ty - b.ty);
		// Renggangkan label yang bertumpuk: dorong ke bawah, lalu tahan di tepi bawah.
		sisi.forEach((l, i) => (l.ty = Math.max(l.ty, i ? sisi[i - 1].ty + 21 : 14)));
		let batas = k.H - 8;
		for (let i = sisi.length - 1; i >= 0; i--) {
			sisi[i].ty = Math.min(sisi[i].ty, batas);
			batas = sisi[i].ty - 21;
		}
		const arah = kanan ? 1 : -1;
		for (const l of sisi) {
			const x = cx + arah * (R + 34);
			const siku = `${cx + Math.sin(l.m) * (R + 10)},${cy - Math.cos(l.m) * (R + 10)}`;
			k.g
				.append('path')
				.attr('fill', 'none')
				.attr('stroke', '#848e85')
				.attr('d', `M${l.x},${l.y}L${siku}L${x},${l.ty}h${8 * arah}`);
			const t = teks(k.g, x + 13 * arah, l.ty, '', 13.5, 700, undefined, kanan ? 'start' : 'end');
			t.attr('dy', '.35em');
			t.append('tspan').text(namaKlub(l.s.data.nama));
			t.append('tspan')
				.attr('font-weight', 400)
				.attr('fill', '#4f5d54')
				.text(`  ${ringkas(l.s.nilai)}`);
		}
	}
}

function pack(k: Kanvas) {
	for (const s of k.simpul) {
		if (s.depth !== 3) continue;
		const b = k.bentuk.get(s.no) as Bulat;
		const u = Math.min(17, Math.max(11, b.r / 3.4));
		const nama = namaKlub(s.data.nama);
		const isi = tintaDi(k.warna(s));
		if (lebar(nama, u, 700) <= b.r * 1.88) {
			const duaBaris = b.r >= 30;
			teks(k.g, b.x, b.y + (duaBaris ? -2 : u * 0.35), nama, u, 700, isi, 'middle');
			if (duaBaris) teks(k.g, b.x, b.y + 15, ringkas(s.nilai), 11.5, 500, isi, 'middle');
			continue;
		}
		const kata = nama.split(' ');
		if (kata.length === 2 && b.r >= 22 && kata.every((w) => lebar(w, u, 700) <= b.r * 1.75)) {
			teks(k.g, b.x, b.y - u * 0.15, kata[0], u, 700, isi, 'middle');
			teks(k.g, b.x, b.y + u * 0.95, kata[1], u, 700, isi, 'middle');
			continue;
		}
		// Tiga klub teratas tiap liga tetap diberi nama: hurufnya dikecilkan sampai muat, paling kecil 10 piksel.
		const atas = (s.parent?.children ?? []).indexOf(s) < 3 && b.r >= 16;
		const muat = (u * b.r * 1.88) / lebar(nama, u, 700);
		if (atas && muat >= 10) teks(k.g, b.x, b.y + muat * 0.35, nama, muat, 700, isi, 'middle');
	}
	// Nama liga dan konfederasi ditulis terakhir, di atas lingkaran klub.
	for (const s of k.simpul) {
		if (s.depth === 3) continue;
		const b = k.bentuk.get(s.no) as Bulat;
		const konf = s.depth === 1;
		// Liga kecil (Brasil) juga diberi nama, dengan huruf lebih kecil.
		if (!konf && b.r < 28) continue;
		const t = konf ? `${s.data.nama} ${bagian(k, s)}` : namaLiga(s.data.nama);
		const y = konf ? Math.min(k.H - 4, b.y + b.r + 4) : b.y - b.r + 4;
		const u = konf ? 16 : b.r < 46 ? 11 : 12.5;
		const tebal = konf ? 800 : 700;
		// Dijepit ke dalam bidang agar nama di lingkaran tepi tidak terpotong.
		const tepi = lebar(t, u, tebal) / 2 + 2;
		const x = Math.max(tepi, Math.min(k.W - tepi, b.x));
		teks(k.g, x, y, t, u, tebal, undefined, 'middle')
			.attr('paint-order', 'stroke')
			.attr('stroke', '#f7f6ee')
			.attr('stroke-width', 4);
	}
}

const LABEL = { treemap, sunburst, icicle, pack };

export function gambarLabel(k: Kanvas) {
	k.g.selectAll('*').remove();
	k.defs.selectAll('*').remove();
	LABEL[k.view](k);
}
