<script module lang="ts">
	export type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };
</script>

<script lang="ts">
	// Kaki halaman: penyusun, mata kuliah, dan sumber data untuk semua grafik di halaman ini.
	import { tanggal } from '#lib/format.ts';
	import { ANGGOTA, KULIAH } from '#lib/identitas.ts';

	let { meta }: { meta: Meta } = $props();
</script>

<footer>
	<div>
		<h2>Disusun oleh {KULIAH.kelompok}</h2>
		{#if ANGGOTA.length}
			<ul>
				{#each ANGGOTA as a (a.nim)}
					<li><b>{a.nama}</b> <span>{a.nim}</span></li>
				{/each}
			</ul>
		{/if}
	</div>
	<div>
		<h2>Mata kuliah</h2>
		<p>
			{KULIAH.nama}<br />{KULIAH.tugas}<br />{KULIAH.prodi}
		</p>
	</div>
	<div>
		<h2>Sumber data</h2>
		<p>
			<a href={meta.tautan} rel="external">{meta.sumber}</a>, {meta.lisensi}, data sampai {tanggal(
				meta.data_sampai
			)}. Transfer musim 2025/26 antarklub divisi utama di 32 liga, tanpa kepulangan pinjaman. Liga
			disebut dengan nama negaranya. Pemain tanpa data posisi tidak dihitung di grafik posisi.
		</p>
	</div>
</footer>

<style>
	footer {
		display: grid;
		grid-template-columns: minmax(0, 0.8fr) minmax(0, 0.9fr) minmax(0, 1.3fr);
		gap: 24px 40px;
		/* Selebar isi halaman (1280 px dikurangi jarak tepi 24 px), agar garis atasnya sejajar garis bab. */
		width: min(1232px, calc(100% - 48px));
		margin: 0 auto;
		padding: 28px 0 88px;
		border-top: 2px solid var(--tinta);
		color: var(--tinta2);
		font-size: 13.5px;
		line-height: 1.5;
	}

	h2 {
		margin: 0 0 6px;
		color: var(--tinta);
		font-size: 13.5px;
		font-weight: 800;
	}

	p,
	ul {
		margin: 0;
		padding: 0;
	}

	li {
		list-style: none;
	}

	li b {
		color: var(--tinta);
		font-weight: 600;
	}

	li span {
		font-variant-numeric: tabular-nums;
	}

	@media (max-width: 899px) {
		footer {
			grid-template-columns: minmax(0, 1fr);
			width: calc(100% - 24px);
			padding: 24px 0 88px;
		}
	}
</style>
