<script lang="ts">
	// Penutup bagian cerita: apa yang baru saja diketahui, lalu pertanyaan yang membawa ke bagian berikutnya.
	let { tahu, tanya }: { tahu: string; tanya: string } = $props();
</script>

<div class="sambung">
	<p class="tahu">{tahu}</p>
	<p class="tanya">{tanya}</p>
</div>

<style>
	.sambung {
		margin: 12vh 0 0;
	}

	.tahu {
		margin: 0;
		max-width: 34ch;
		font-size: clamp(1.3rem, 2.4vw, 1.8rem);
		font-weight: 800;
		line-height: 1.25;
		text-wrap: balance;
	}

	.tanya {
		margin: 12px 0 0;
		max-width: 52ch;
		color: var(--tinta2);
		font-size: 1.1rem;
		line-height: 1.5;
		text-wrap: pretty;
	}

	/* Grafik yang langsung mengikuti penutup tidak perlu jarak sebesar antargrafik. */
	.sambung + :global(section) {
		margin-top: 24px;
	}
</style>
