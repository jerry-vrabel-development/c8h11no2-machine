import { defineConfig, devices } from '@playwright/test';

const PORT = 4173;
const BASE = '/c8h11no2-machine';

// End-to-end tests run against the real production build, under the same base
// path GitHub Pages uses.
export default defineConfig({
	testDir: 'e2e',
	fullyParallel: true,
	forbidOnly: !!process.env.CI,
	retries: process.env.CI ? 1 : 0,
	reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
	use: {
		baseURL: `http://localhost:${PORT}${BASE}/`,
		trace: 'retain-on-failure',
		launchOptions: {
			// Sound starts on a click anyway; this keeps headless runs predictable.
			args: ['--autoplay-policy=no-user-gesture-required'],
			// Local runs can point at an installed Chrome instead of a downloaded one.
			...(process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {})
		}
	},
	projects: [
		{ name: 'desktop', use: { ...devices['Desktop Chrome'] } },
		// Android, like the phone the app is smoke-tested on.
		{ name: 'android', use: { ...devices['Pixel 7'] } }
	],
	webServer: {
		command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
		env: { BASE_PATH: BASE },
		url: `http://localhost:${PORT}${BASE}/`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000
	}
});
