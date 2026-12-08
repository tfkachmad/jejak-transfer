// Menghitung tata letak node-link sekali saja, agar peramban tidak perlu menghitungnya.
// Gaya tarik dan tolak d3-force dengan benih tetap, jadi hasilnya sama setiap kali dijalankan.
//
// Jalankan dari folder web/ setiap kali jaringan_klub.json berubah:
//     pnpm run tata
import { readFileSync, writeFileSync } from 'node:fs';
import * as d3 from 'd3';
import { ikut, LIGA, susunHubungan } from '../src/lib/jaringan/data.ts';

const folder = new URL('../static/data/', import.meta.url);
const data = JSON.parse(readFileSync(new URL('jaringan_klub.json', folder), 'utf8'));
const hubungan = susunHubungan(data);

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

const hasil = Object.fromEntries(Object.keys(LIGA).map((t) => [t, tataLetak(t)]));
writeFileSync(new URL('tata_jaringan.json', folder), JSON.stringify(hasil) + '\n');
console.log(
	Object.entries(hasil)
		.map(([t, isi]) => `${t}: ${Object.keys(isi).length} klub`)
		.join(', ')
);
