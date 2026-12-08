// Membaca data hasil scripts/08_ekspor_web.py dan web/scripts/tata_jaringan.mjs.
import { asset } from '$app/paths';
import type { Pohon } from '#lib/hierarki/data.ts';
import type { DataJaringan, TataLetak } from '#lib/jaringan/data.ts';
import type { PageLoad } from './$types';

type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };

export const load: PageLoad = async ({ fetch }) => {
	async function ambil<T>(nama: Parameters<typeof asset>[0]): Promise<T> {
		const jawaban = await fetch(asset(nama));
		if (!jawaban.ok) throw new Error(`Gagal membaca ${nama}: ${jawaban.status}`);
		return jawaban.json();
	}
	const [pohon, meta, jaringan, jaringanLiga, tata] = await Promise.all([
		ambil<Pohon>('data/hierarki.json'),
		ambil<Meta>('data/meta.json'),
		ambil<DataJaringan>('data/jaringan_klub.json'),
		ambil<{ liga: { id: string; negara: string }[] }>('data/jaringan_liga.json'),
		ambil<TataLetak>('data/tata_jaringan.json')
	]);
	return { pohon, meta, jaringan, liga: jaringanLiga.liga, tata };
};
