// Empat bentuk grafik beserta cara membacanya. Judul temuannya dihitung dari data di halaman.
export const TAMPILAN = {
	treemap: {
		tombol: 'Treemap',
		sub: 'Luas kotak sebanding dengan nilai pasar. 548 klub dari 32 liga, dikelompokkan menurut liga dan konfederasi.'
	},
	sunburst: {
		tombol: 'Sunburst',
		sub: 'Dari pusat ke luar: konfederasi, liga, klub. Lebar irisan sebanding dengan nilai pasar.'
	},
	icicle: {
		tombol: 'Icicle',
		sub: 'Dari kiri ke kanan: konfederasi, liga, klub. Tinggi balok sebanding dengan nilai pasar.'
	},
	pack: {
		tombol: 'Lingkaran bersarang',
		sub: 'Luas lingkaran sebanding dengan nilai pasar. Klub berada di dalam liganya.'
	}
} as const;

export type Tampilan = keyof typeof TAMPILAN;

export const adalahTampilan = (s: string): s is Tampilan => Object.hasOwn(TAMPILAN, s);
