// Empat bentuk grafik beserta judul temuan dan cara membacanya.
export const TAMPILAN = {
	treemap: {
		tombol: 'Treemap',
		judul: 'Eropa memegang 86% nilai pasar pemain; Premier League sendiri hampir seperempatnya',
		sub: 'Luas kotak sebanding dengan nilai pasar. 548 klub dari 32 liga, dikelompokkan menurut liga dan konfederasi.'
	},
	sunburst: {
		tombol: 'Sunburst',
		judul: 'Lima liga top menguasai 63% nilai pasar dari 32 liga',
		sub: 'Dari pusat ke luar: konfederasi, liga, klub. Lebar irisan sebanding dengan nilai pasar.'
	},
	icicle: {
		tombol: 'Icicle',
		judul: 'Premier League bernilai lebih dari dua kali liga mana pun',
		sub: 'Dari kiri ke kanan: konfederasi, liga, klub. Tinggi balok sebanding dengan nilai pasar.'
	},
	pack: {
		tombol: 'Lingkaran bersarang',
		judul: 'Sepuluh klub teratas memegang seperlima nilai seluruh 548 klub',
		sub: 'Luas lingkaran sebanding dengan nilai pasar. Klub berada di dalam liganya.'
	}
} as const;

export type Tampilan = keyof typeof TAMPILAN;

export const adalahTampilan = (s: string): s is Tampilan => Object.hasOwn(TAMPILAN, s);
