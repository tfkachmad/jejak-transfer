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
	.sambung {
		max-width: 760px;
		margin: 64px 0 0;
		padding: 24px 28px 26px;
		border: 1px solid #d3d4c6;
		border-radius: 10px;
		background: var(--hover);
	}

	.tahu {
		margin: 0;
		max-width: 34ch;
		font-size: clamp(1.25rem, 2.2vw, 1.65rem);
		font-weight: 800;
		line-height: 1.25;
		text-wrap: balance;
	}

	.tanya {
		margin: 16px 0 0;
		padding-top: 14px;
		max-width: 56ch;
		border-top: 1px solid #d3d4c6;
		color: var(--tinta2);
		font-size: 1.05rem;
		line-height: 1.5;
		text-wrap: pretty;
	}

	.ke {
		color: var(--aksen);
		font-weight: 800;
	}

	@media (max-width: 599px) {
		.sambung {
			margin-top: 48px;
			padding: 18px 18px 20px;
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
