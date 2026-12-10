<script lang="ts">
	// Pengantar tiap bab: pertanyaannya, lalu sambungan dari temuan sebelumnya.
	import type { Snippet } from 'svelte';

	let { id, judul, children }: { id: string; judul: string; children: Snippet } = $props();
</script>

<div class="bab" {id}>
	<h2>{judul}</h2>
	<p>{@render children()}</p>
</div>

<style>
	.bab {
		margin-top: 14vh;
		padding-top: 28px;
		border-top: 2px solid var(--tinta);
	}

	h2 {
		margin: 0;
		max-width: 24ch;
		font-size: clamp(1.6rem, 3.6vw, 2.7rem);
		font-weight: 850;
		line-height: 1.1;
		letter-spacing: -0.02em;
		text-wrap: balance;
	}

	p {
		margin: 12px 0 0;
		max-width: 62ch;
		font-size: 1.1rem;
		text-wrap: pretty;
	}

	/* Grafik pertama sesudah pengantar diberi jarak yang cukup agar judulnya tidak menempel pada paragraf
	   pengantar, tetapi tetap lebih rapat daripada jarak antargrafik. */
	.bab + :global(*) {
		margin-top: 56px;
	}
</style>
