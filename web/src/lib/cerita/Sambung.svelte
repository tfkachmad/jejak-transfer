<script lang="ts">
	// Penutup bagian cerita: apa yang baru saja diketahui, lalu pertanyaan yang membawa ke bagian berikutnya.
	// Dibingkai sebagai kotak ringkasan agar jelas milik bagian yang baru selesai, bukan teks lepas.
	let { tahu, tanya }: { tahu: string; tanya: string } = $props();
</script>

<div class="sambung" role="note">
	<p class="tahu">{tahu}</p>
	<p class="tanya"><span class="ke">Berikutnya:</span> {tanya}</p>
</div>

<style>
	/* Selebar kolom halaman: temuan di kiri, pertanyaan berikutnya di kanan, dipisah garis tegak. Di layar
	   sempit keduanya bertumpuk. */
	.sambung {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
		gap: 0 40px;
		align-items: center;
		margin: 64px 0 0;
		padding: 28px 32px;
		border: 1px solid #d3d4c6;
		border-radius: 10px;
		background: var(--hover);
	}

	.tahu {
		margin: 0;
		font-size: clamp(1.25rem, 2.2vw, 1.65rem);
		font-weight: 800;
		line-height: 1.25;
		text-wrap: balance;
	}

	.tanya {
		margin: 0;
		padding-left: 40px;
		border-left: 1px solid #d3d4c6;
		color: var(--tinta2);
		font-size: 1.05rem;
		line-height: 1.5;
		text-wrap: pretty;
	}

	.ke {
		display: block;
		margin-bottom: 4px;
		color: var(--aksen);
		font-weight: 800;
	}

	@media (max-width: 759px) {
		.sambung {
			grid-template-columns: minmax(0, 1fr);
			margin-top: 48px;
			padding: 18px 18px 20px;
		}

		.tanya {
			margin-top: 16px;
			padding: 14px 0 0;
			border-left: 0;
			border-top: 1px solid #d3d4c6;
		}
	}

	/* Yang langsung mengikuti penutup tidak perlu jarak sebesar antarbagian. */
	.sambung + :global(section) {
		margin-top: 40px;
	}

	.sambung + :global(.bab) {
		margin-top: 72px;
	}
</style>
