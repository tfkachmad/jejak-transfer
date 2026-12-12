// Menghitung tata letak node-link sekali saja, agar peramban tidak perlu menghitungnya.
// Gaya tarik dan tolak d3-force dengan benih tetap, jadi hasilnya sama setiap kali dijalankan.
//
// Tiga jenis tata letak:
//   semua, lima  gaya tarik dan tolak seluruh klub yang digambar.
//   tujuh        susunan poros tengah: pasar Belanda, Portugal, dan lima liga top mengelilingi
//                klub jembatan (Portugal dan Belanda yang berbelanja di pasar lima liga top).
//   langganan    untuk tiap ambang jumlah transfer, klub yang tersisa dikelompokkan per
//                pasangan lalu disusun berderet dan diperbesar sampai memenuhi bidang.
//
// Jalankan dari folder web/ setiap kali jaringan_klub.json berubah:
//     pnpm run tata
import { readFileSync, writeFileSync } from 'node:fs';
import * as d3 from 'd3';
import { ikut, klubJembatan, komunitasUtama, LIGA, LUAS, MINIMAL_MAKS, susunHubungan } from '../src/lib/jaringan/data.ts';

const folder = new URL('../static/data/', import.meta.url);
const data = JSON.parse(readFileSync(new URL('jaringan_klub.json', folder), 'utf8'));
const hubungan = susunHubungan(data);
const { lebar: W, tinggi: H } = LUAS;

function tataLetak(tampilan) {
	const ada = data.node.map((n) => ikut(n.liga, tampilan));
	const node = data.node.map((n, i) => ({ i, id: n.id })).filter((n) => ada[n.i]);
	const garis = hubungan
		.filter(([a, b]) => ada[a] && ada[b])
		.map(([source, target, jumlah]) => ({ source, target, jumlah }));
	// Jaringan penuh jauh lebih padat, jadi jarak dan gaya tolaknya lebih kecil.
	const penuh = tampilan === 'semua';

	d3.forceSimulation(node)
		.randomSource(d3.randomLcg(42))
		.force(
			'garis',
			d3
				.forceLink(garis)
				.id((n) => n.i)
				.distance(penuh ? 30 : 48)
				.strength((e) => Math.min(0.5, (penuh ? 0.08 : 0.1) * e.jumlah))
		)
		.force('tolak', d3.forceManyBody().strength(penuh ? -24 : -120))
		.force('x', d3.forceX().strength(penuh ? 0.06 : 0.07))
		.force('y', d3.forceY().strength(penuh ? 0.1 : 0.12))
		.force('tabrak', d3.forceCollide(penuh ? 4 : 11))
		.stop()
		.tick(500);

	const x = d3.scaleLinear(d3.extent(node, (n) => n.x), [0, 1]);
	const y = d3.scaleLinear(d3.extent(node, (n) => n.y), [0, 1]);
	return Object.fromEntries(node.map((n) => [n.id, [+x(n.x).toFixed(4), +y(n.y).toFixed(4)]]));
}

// --- Tujuh liga: susunan poros tengah -----------------------------------------------------
// Koordinat dirancang dalam bidang LUAS (piksel), lalu dibagi lebar dan tinggi bidang itu.
const LETAK_JEMBATAN_X = 360;
const PUSAT = [
	[588, 210], // pasar lima liga top
	[150, 80], // pasar Belanda
	[158, 328], // pasar Portugal
	[450, 378] // klub lainnya
];
const JARI = [3.8, 6, 6, 4.6]; // jari-jari klub per kelompok, sama dengan yang dipakai saat menggambar
const JARI_JEMBATAN = 10;
const BRASIL = [34, 238];

function tebar(daftar, pusat, { kuat, jarak, tetap }) {
	const acak = d3.randomLcg(11);
	const s = daftar.map((d) => ({
		...d,
		x: pusat[0] + (acak() - 0.5) * 50,
		y: pusat[1] + (acak() - 0.5) * 50
	}));
	for (const t of tetap) s.push({ r: t.r, x: t.x, y: t.y, fx: t.x, fy: t.y, tetap: true });
	d3.forceSimulation(s)
		.alphaDecay(0)
		.velocityDecay(0.4)
		.stop()
		.force('x', d3.forceX(pusat[0]).strength(kuat))
		.force('y', d3.forceY(pusat[1]).strength(kuat))
		.force('tumbuk', d3.forceCollide((q) => q.r + jarak).strength(1).iterations(3))
		.tick(420);
	return s.filter((q) => !q.tetap);
}

function tataTujuh() {
	const utama = komunitasUtama(data.node, data.komunitas);
	const jembatan = klubJembatan(data.node, utama[0].nomor);
	const kunci = (n) => {
		const k = utama.findIndex((u) => u.nomor === n.komunitas);
		return k < 0 ? 3 : k;
	};
	const tetap = jembatan.map((id, i) => ({
		x: LETAK_JEMBATAN_X,
		y: 113 + i * ((297 - 113) / Math.max(1, jembatan.length - 1)),
		r: JARI_JEMBATAN + 2
	}));
	const hasil = {};
	jembatan.forEach((id, i) => (hasil[id] = [tetap[i].x / W, tetap[i].y / H]));
	for (let g = 0; g < 4; g++) {
		const anggota = data.node
			.filter((n) => ikut(n.liga, 'tujuh') && !jembatan.includes(n.id) && kunci(n) === g)
			.map((n) => ({ id: n.id, r: JARI[g] }));
		const letak = tebar(anggota, PUSAT[g], { kuat: g === 0 ? 0.09 : 0.06, jarak: g === 0 ? 1.8 : 3.4, tetap });
		for (const q of letak) hasil[q.id] = [+(q.x / W).toFixed(4), +(q.y / H).toFixed(4)];
	}
	// Klub Brasil digabung menjadi satu simpul di sisi kiri; bukan klub di data, jadi kuncinya khusus.
	hasil.brasil = [BRASIL[0] / W, BRASIL[1] / H];
	return hasil;
}

// --- Langganan: pasangan dengan paling sedikit N transfer -----------------------------------
function tataLangganan(minimal) {
	const pasangan = hubungan.filter(([, , n]) => n >= minimal);
	const ids = [...new Set(pasangan.flatMap(([a, b]) => [a, b]))];
	const nomor = new Map(ids.map((i, n) => [i, n]));
	const node = ids.map((i) => ({ i }));
	const garis = pasangan.map(([a, b]) => ({ source: nomor.get(a), target: nomor.get(b) }));
	// Komponen terhubung, masing-masing ditata sendiri.
	const tetangga = ids.map(() => []);
	for (const g of garis) {
		tetangga[g.source].push(g.target);
		tetangga[g.target].push(g.source);
	}
	const komponen = ids.map(() => -1);
	let banyak = 0;
	for (let i = 0; i < ids.length; i++) {
		if (komponen[i] >= 0) continue;
		const tumpuk = [i];
		komponen[i] = banyak;
		while (tumpuk.length) {
			const u = tumpuk.pop();
			for (const v of tetangga[u])
				if (komponen[v] < 0) {
					komponen[v] = banyak;
					tumpuk.push(v);
				}
		}
		banyak++;
	}
	const kelompok = d3
		.range(banyak)
		.map((g) => {
			const ns = node.filter((_, n) => komponen[n] === g);
			const ls = garis
				.filter((l) => komponen[l.source] === g)
				.map((l) => ({ source: ns.indexOf(node[l.source]), target: ns.indexOf(node[l.target]) }));
			const acak = d3.randomLcg(7 + g);
			const sebar = 14 * Math.sqrt(ns.length);
			ns.forEach((d) => {
				d.x = (acak() - 0.5) * sebar;
				d.y = (acak() - 0.5) * sebar;
			});
			d3.forceSimulation(ns)
				.stop()
				.force('garis', d3.forceLink(ls).distance(32).strength(0.9))
				.force('tolak', d3.forceManyBody().strength(-50))
				.force('tumbuk', d3.forceCollide(9))
				.force('x', d3.forceX(0).strength(0.02))
				.force('y', d3.forceY(0).strength(0.02))
				.tick(ns.length > 40 ? 450 : 250);
			const [x0, x1] = d3.extent(ns, (d) => d.x);
			const [y0, y1] = d3.extent(ns, (d) => d.y);
			return { ns, w: x1 - x0 + 70, h: y1 - y0 + 34, x0, y0 };
		})
		.sort((p, q) => q.h - p.h);

	// Cari lebar baris yang membuat susunan paling besar setelah diskalakan ke bidang.
	const jumlahW = d3.sum(kelompok, (g) => g.w);
	const maksW = d3.max(kelompok, (g) => g.w);
	const tepi = 14;
	let terbaik = null;
	for (let k = 0; k <= 24; k++) {
		const batas = maksW + (jumlahW - maksW) * (k / 24) ** 2;
		let rx = 0;
		let ry = 0;
		let rh = 0;
		let lebarMaks = 0;
		const tempat = [];
		for (const g of kelompok) {
			if (rx > 0 && rx + g.w > batas) {
				ry += rh;
				rx = 0;
				rh = 0;
			}
			tempat.push([rx, ry]);
			rx += g.w;
			rh = Math.max(rh, g.h);
			lebarMaks = Math.max(lebarMaks, rx);
		}
		const jumlahTinggi = ry + rh;
		const f = Math.min((W - 2 * tepi) / lebarMaks, (H - 2 * tepi - 6) / jumlahTinggi);
		if (!terbaik || f > terbaik.f) terbaik = { f, tempat, lebarMaks, jumlahTinggi };
	}
	const f = Math.min(1.7, terbaik.f);
	const ox = (W - terbaik.lebarMaks * f) / 2;
	const oy = (H - terbaik.jumlahTinggi * f) / 2;
	const pos = {};
	kelompok.forEach((g, n) => {
		const [px, py] = terbaik.tempat[n];
		for (const d of g.ns) {
			const x = ox + (px + 35 + d.x - g.x0) * f;
			const y = oy + (py + 17 + d.y - g.y0) * f;
			pos[data.node[d.i].id] = [+(x / W).toFixed(4), +(y / H).toFixed(4)];
		}
	});
	return { skala: +f.toFixed(3), pos };
}

const hasil = Object.fromEntries(Object.keys(LIGA).map((t) => [t, tataLetak(t)]));
hasil.tujuh = tataTujuh();
hasil.langganan = Object.fromEntries(
	d3.range(2, MINIMAL_MAKS + 1).map((n) => [n, tataLangganan(n)])
);
writeFileSync(new URL('tata_jaringan.json', folder), JSON.stringify(hasil) + '\n');
console.log(
	Object.keys(LIGA)
		.map((t) => `${t}: ${Object.keys(hasil[t]).length} klub`)
		.join(', '),
	'| langganan:',
	Object.entries(hasil.langganan)
		.map(([n, v]) => `${n}+ ${Object.keys(v.pos).length} klub (skala ${v.skala})`)
		.join(', ')
);
