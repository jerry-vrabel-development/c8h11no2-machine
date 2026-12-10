<script lang="ts">
	import '@fontsource/ibm-plex-mono/latin-300.css';
	import '@fontsource/ibm-plex-mono/latin-400.css';
	import '@fontsource/ibm-plex-mono/latin-600.css';
	// Pixel font: card names and tier banners only (visual-style.md).
	import '@fontsource/silkscreen/latin-400.css';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
</svelte:head>

{@render children()}
