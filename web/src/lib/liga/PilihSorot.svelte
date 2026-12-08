<script lang="ts">
	// Pilihan liga yang disorot; nilainya sama di semua grafik antarliga.
	import type { IsiLiga } from './data.ts';

	let { isi, sorot = $bindable() }: { isi: IsiLiga; sorot: number | null } = $props();
</script>

<label class="grup">
	<span>Sorot liga</span>
	<select bind:value={sorot}>
		<option value={null}>Tidak ada</option>
		{#each isi.urut.abjad as i (i)}
			<option value={i}>{isi.liga[i].negara}</option>
		{/each}
	</select>
</label>
