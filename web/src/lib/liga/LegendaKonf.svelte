<script lang="ts">
	// Legenda warna dan bentuk tiga konfederasi.
	import * as d3 from 'd3';
	import { KONF } from './data.ts';

	// petunjuk: kalimat pendek sesudah legenda, misalnya bahwa nama liga bisa diklik.
	let { label, petunjuk = '' }: { label: string; petunjuk?: string } = $props();
</script>

<p class="legenda">
	{label}:
	{#each Object.entries(KONF) as [nama, rupa] (nama)}
		<span>
			<svg width="12" height="12" viewBox="-6 -6 12 12" aria-hidden="true">
				<path d={d3.symbol(rupa.bentuk, 70)()} fill={rupa.warna} />
			</svg>{nama}
		</span>
	{/each}
	{#if petunjuk}<span class="petunjuk">{petunjuk}</span>{/if}
</p>
