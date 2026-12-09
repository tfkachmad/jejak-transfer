// Membaca data hasil scripts/08_ekspor_web.py dan web/scripts/tata_jaringan.mjs.
import { asset } from '$app/paths';
import type { Pohon } from '#lib/hierarki/data.ts';
import type { DataJaringan, TataLetak } from '#lib/jaringan/data.ts';
import type { DataBiaya, DataLiga } from '#lib/liga/data.ts';
import type { PageLoad } from './$types';

type Meta = {
	sumber: string;
	tautan: string;
	lisensi: string;
	data_sampai: string;
	saudi_depan_tanpa_lima: number;
};

export const load: PageLoad = async ({ fetch }) => {
	async function ambil<T>(nama: Parameters<typeof asset>[0]): Promise<T> {
		const jawaban = await fetch(asset(nama));
		if (!jawaban.ok) throw new Error(`Gagal membaca ${nama}: ${jawaban.status}`);
		return jawaban.json();
	}
	const [pohon, meta, jaringan, antarliga, biaya, tata] = await Promise.all([
		ambil<Pohon>('data/hierarki.json'),
		ambil<Meta>('data/meta.json'),
		ambil<DataJaringan>('data/jaringan_klub.json'),
		ambil<DataLiga>('data/jaringan_liga.json'),
		ambil<DataBiaya>('data/biaya.json'),
		ambil<TataLetak>('data/tata_jaringan.json')
	]);
	return { pohon, meta, jaringan, antarliga, biaya, tata };
};
