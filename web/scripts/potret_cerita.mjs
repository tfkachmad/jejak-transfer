// Memotret setiap langkah cerita di ukuran laptop dan ponsel, untuk memeriksa hasil suntingan grafik.
// Tiap langkah dibuka lewat alamat ?langkah=<bab>-<nomor>, jadi gambarnya sama dengan yang dilihat pembaca.
//
// Jalankan dari folder web/ saat situs sedang berjalan (pnpm run dev atau pnpm run preview):
//     pnpm run potret                         semua bab, situs di http://localhost:5173
//     pnpm run potret -- uang perantara       hanya bab tertentu
//     pnpm run potret -- --alamat http://localhost:4173
//     pnpm run potret -- --diam               tanpa animasi (aliran rute, ikon), untuk gambar slide
// Gambar ditulis ke web/potret/<bab>_<nomor>_<ukuran>.png. Peramban yang dipakai: Edge atau Chrome,
// atau isi variabel lingkungan PERAMBAN dengan lokasi berkas peramban lain yang berbasis Chromium.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const argumen = process.argv.slice(2);
const iAlamat = argumen.indexOf('--alamat');
const nilaiAlamat = iAlamat >= 0 ? argumen.splice(iAlamat, 2)[1] : 'http://localhost:5173';
if (!nilaiAlamat || !/^https?:\/\//.test(nilaiAlamat))
	throw new Error('--alamat perlu diikuti alamat situs, misalnya --alamat http://localhost:4173');
const ALAMAT = nilaiAlamat.replace(/\/$/, '');
const PILIH = argumen.filter((a) => !a.startsWith('--'));
// Gambar slide diambil tanpa gerak: situs menampilkan keadaan akhir tiap grafik seperti untuk pembaca
// yang mengurangi gerak (tanpa garis aliran yang sedang bergerak, ikon langsung lengkap).
const DIAM = argumen.includes('--diam');
const UKURAN = [
	['laptop', 1366, 768, false],
	['ponsel', 390, 844, true]
];
const KELUAR = new URL('../potret/', import.meta.url);
const PORT = 9333;

const CALON = [
	process.env.PERAMBAN,
	'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
	'C:/Program Files/Google/Chrome/Application/chrome.exe',
	'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
	'/usr/bin/google-chrome',
	'/usr/bin/chromium'
];
const peramban = CALON.find((p) => p && existsSync(p));
if (!peramban) throw new Error('Peramban tidak ditemukan. Isi PERAMBAN dengan lokasi Edge atau Chrome.');

const jeda = (ms) => new Promise((r) => setTimeout(r, ms));
const proses = spawn(
	peramban,
	[
		'--headless=new',
		'--hide-scrollbars',
		`--remote-debugging-port=${PORT}`,
		`--user-data-dir=${mkdtempSync(join(tmpdir(), 'potret-'))}`,
		'about:blank'
	],
	{ stdio: 'ignore' }
);
// Peramban ditutup juga bila skrip berhenti karena galat, agar port debug tidak tertahan.
process.on('exit', () => proses.kill());

let soket;
for (let i = 0; i < 50 && !soket; i++) {
	await jeda(200);
	try {
		const daftar = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json();
		const tab = daftar.find((t) => t.type === 'page');
		if (tab) {
			soket = new WebSocket(tab.webSocketDebuggerUrl);
			await new Promise((r) => (soket.onopen = r));
		}
	} catch {
		// Peramban belum siap; coba lagi.
	}
}
if (!soket) throw new Error('Tidak bisa tersambung ke peramban.');

let nomor = 0;
const menunggu = new Map();
const galat = [];
soket.onmessage = (e) => {
	const pesan = JSON.parse(e.data);
	if (pesan.method === 'Runtime.exceptionThrown')
		galat.push(pesan.params.exceptionDetails.exception?.description);
	menunggu.get(pesan.id)?.(pesan.result);
};
const kirim = (method, params = {}) =>
	new Promise((r) => {
		menunggu.set(++nomor, r);
		soket.send(JSON.stringify({ id: nomor, method, params }));
	});
const nilai = async (ungkapan) =>
	(await kirim('Runtime.evaluate', { expression: ungkapan, returnByValue: true })).result?.value;

await kirim('Runtime.enable');
await kirim('Page.enable');
mkdirSync(KELUAR, { recursive: true });

async function buka(kueri) {
	await kirim('Page.navigate', { url: 'about:blank' });
	await kirim('Page.navigate', { url: `${ALAMAT}/${kueri}` });
	// Data, huruf, dan animasi perpindahan butuh waktu.
	await jeda(3500);
	// Tombol kembali ke atas ikut tampil di tangkapan layar, padahal bukan bagian grafik.
	await nilai("document.head.insertAdjacentHTML('beforeend', '<style>[aria-label=\"Kembali ke atas\"]{display:none!important}</style>')");
}

// Daftar bab dan banyak langkahnya dibaca dari halaman, jadi skrip ini tidak perlu diubah saat cerita berubah.
await kirim('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
if (DIAM) await kirim('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
await buka('');
const bab = await nilai(
	"[...document.querySelectorAll('.cerita[data-kunci]')].map((c) => [c.dataset.kunci, c.querySelectorAll('ol > li').length])"
);
if (!bab?.length) throw new Error(`Tidak ada cerita di ${ALAMAT}. Apakah situsnya sedang berjalan?`);

let jumlah = 0;
for (const [nama, lebar, tinggi, sentuh] of UKURAN) {
	await kirim('Emulation.setDeviceMetricsOverride', { width: lebar, height: tinggi, deviceScaleFactor: 1, mobile: sentuh });
	for (const [kunci, banyak] of bab) {
		if (PILIH.length && !PILIH.includes(kunci)) continue;
		for (let n = 1; n <= banyak; n++) {
			await buka(`?langkah=${kunci}-${n}`);
			const gambar = await kirim('Page.captureScreenshot');
			writeFileSync(new URL(`${kunci}_${n}_${nama}.png`, KELUAR), Buffer.from(gambar.data, 'base64'));
			jumlah++;
		}
	}
}

console.log(`${jumlah} gambar ditulis ke ${KELUAR.pathname}`);
console.log(galat.length ? `Galat di halaman:\n${galat.join('\n')}` : 'Tidak ada galat di halaman.');
soket.close();
proses.kill();
process.exit(galat.length ? 1 : 0);
