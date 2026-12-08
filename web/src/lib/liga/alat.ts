// Alat bersama grafik liga dan perantara: keterangan melayang, penempatan nama, ukur ulang, alamat.
import { gulirTanpaCerita } from '#lib/cerita/gulir.ts';
import { HURUF } from '#lib/jaringan/gambar.ts';

let kotak: HTMLDivElement | null = null;

export function tutupKeterangan() {
	if (kotak) kotak.hidden = true;
}

/**
 * Dipakai pada pointerleave. Sentuhan dikecualikan: peramban mengirim pointerleave begitu jari
 * diangkat, sehingga keterangannya langsung hilang. Ketukan berikutnya yang menutupnya.
 */
export function tinggalkan(e: PointerEvent) {
	if (e.pointerType !== 'touch') tutupKeterangan();
}

/** Menampilkan keterangan di dekat penunjuk; baris pertama dicetak tebal. */
export function tunjukKeterangan([judul, ...baris]: string[], e: MouseEvent) {
	if (!kotak) {
		kotak = document.body.appendChild(document.createElement('div'));
		kotak.className = 'keterangan';
		addEventListener('scroll', tutupKeterangan, { passive: true });
		// Tahap tangkap: ditutup dulu, lalu tanda yang diketuk membukanya lagi.
		addEventListener('pointerdown', tutupKeterangan, true);
	}
	const tebal = document.createElement('b');
	tebal.textContent = judul;
	kotak.replaceChildren(
		tebal,
		...baris.flatMap((b) => [document.createElement('br'), b] as (Node | string)[])
	);
	kotak.hidden = false;
	const w = kotak.offsetWidth;
	const h = kotak.offsetHeight;
	const x = e.clientX + 14 + w > innerWidth ? e.clientX - 14 - w : e.clientX + 14;
	kotak.style.left = `${Math.max(6, x)}px`;
	kotak.style.top = `${Math.max(6, Math.min(innerHeight - h - 6, e.clientY + 12))}px`;
}

export type Calon = { i: number; teks: string; x: number; y: number; r: number };
export type Kotak = [x: number, y: number, lebar: number, tinggi: number];

/** Nama ditaruh di kanan, kiri, atas, atau bawah titik; dilewati bila tidak ada tempat. */
export function beriNama(calon: Calon[], halangan: Kotak[], w: number, h: number) {
	const terisi = [...halangan];
	const hasil: (Calon & { tx: number; ty: number; lebar: number })[] = [];
	const ukur = document.createElement('canvas').getContext('2d')!;
	ukur.font = `700 12px ${HURUF}`;
	for (const c of calon) {
		const lebar = ukur.measureText(c.teks).width;
		const r = c.r + 3;
		const coba = [
			[c.x + r, c.y - 7],
			[c.x - r - lebar, c.y - 7],
			[c.x - lebar / 2, c.y - r - 14],
			[c.x - lebar / 2, c.y + r]
		];
		const pas = coba.find(
			([x, y]) =>
				x >= 0 &&
				y >= 0 &&
				x + lebar <= w &&
				y + 14 <= h &&
				!terisi.some((k) => x < k[0] + k[2] && k[0] < x + lebar && y < k[1] + k[3] && k[1] < y + 14)
		);
		if (!pas) continue;
		terisi.push([pas[0], pas[1], lebar, 14]);
		hasil.push({ ...c, tx: pas[0], ty: pas[1] + 11, lebar });
	}
	return hasil;
}

/**
 * Memanggil `gambar` setelah huruf siap, lalu setiap lebar wadah berubah.
 * `huruf` berisi teks yang akan diukur, agar bagian huruf untuk ş atau ł ikut dimuat.
 */
export function ikutiLebar(wadah: Element, gambar: (lebar: number) => void, huruf?: string) {
	let lebar = 0;
	let batal = false;
	const pengamat = new ResizeObserver(() => {
		const w = wadah.clientWidth;
		// Lebar nol muncul sesaat saat tab disembunyikan atau ukuran layar diganti.
		if (w === lebar || w < 240) return;
		lebar = w;
		gambar(w);
	});
	document.fonts.load(`700 12px ${HURUF}`, huruf).finally(() => {
		if (!batal) pengamat.observe(wadah);
	});
	return () => {
		batal = true;
		pengamat.disconnect();
	};
}

const sudahDigulir = new Set<string>();

/**
 * Bila alamat menunjuk bagian ini, gulir lagi setelah grafik di atasnya selesai digambar.
 * Cukup sekali, agar menggambar ulang tidak menarik pembaca kembali.
 */
export function keAlamat(bagian: HTMLElement) {
	if (sudahDigulir.has(bagian.id)) return;
	sudahDigulir.add(bagian.id);
	if (location.hash !== `#${bagian.id}`) return;
	requestAnimationFrame(() => requestAnimationFrame(() => gulirTanpaCerita(bagian)));
}

/** Memanggil `ubah` bila ukuran layar berubah cukup banyak; bilah alamat ponsel diabaikan. */
export function ikutiLayar(ubah: () => void) {
	let [w, h] = [innerWidth, innerHeight];
	const periksa = () => {
		if (innerWidth === w && Math.abs(innerHeight - h) < 110) return;
		[w, h] = [innerWidth, innerHeight];
		ubah();
	};
	addEventListener('resize', periksa);
	return () => removeEventListener('resize', periksa);
}

export const lamaGerak = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 700);
