// Membaca data hasil scripts/08_ekspor_web.py.
import { asset } from '$app/paths';
import type { Pohon } from '#lib/hierarki/data.ts';
import type { PageLoad } from './$types';

type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };

export const load: PageLoad = async ({ fetch }) => {
	async function ambil<T>(nama: Parameters<typeof asset>[0]): Promise<T> {
		const jawaban = await fetch(asset(nama));
		if (!jawaban.ok) throw new Error(`Gagal membaca ${nama}: ${jawaban.status}`);
		return jawaban.json();
	}
	const [pohon, meta] = await Promise.all([
		ambil<Pohon>('data/hierarki.json'),
		ambil<Meta>('data/meta.json')
	]);
	return { pohon, meta };
};
