import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Runes mode everywhere except libraries. Can be removed in Svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			// Fully static: every page is prerendered, no server.
			adapter: adapter({ strict: true }),
			paths: {
				// GitHub Pages serves the site under /c8h11no2-machine; the deploy
				// workflow sets BASE_PATH. Local dev and preview run at the root.
				base: (process.env.BASE_PATH ?? '') as '' | `/${string}`
			}
		})
	],
	server: { port: 5173 },
	test: {
		expect: { requireAssertions: true },
		include: ['src/**/*.{test,spec}.ts'],
		environment: 'node'
	}
});
