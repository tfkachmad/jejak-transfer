<script lang="ts">
	// Varian dengan sumbu lebar, untuk judul pembuka yang hurufnya dirapatkan.
	import '@fontsource-variable/archivo/wdth.css';
	import '#lib/tema.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
