<script module lang="ts">
	export type Meta = { sumber: string; tautan: string; lisensi: string; data_sampai: string };
</script>

<script lang="ts">
	// Baris sumber data di bawah tiap grafik.
	import type { Snippet } from 'svelte';
	import { tanggal } from '#lib/format.ts';

	let { meta, children }: { meta: Meta; children: Snippet } = $props();
</script>

<footer>
	Sumber: <a href={meta.tautan} rel="external">{meta.sumber}</a>, {meta.lisensi}, data sampai {tanggal(
		meta.data_sampai
	)}. {@render children()}
</footer>
