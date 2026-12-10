import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'];

/** Waits until PULL can be pressed (the save has loaded, the last pull settled). */
async function ready(page: Page) {
	await expect(page.getByRole('button', { name: 'PULL' })).toBeEnabled({ timeout: 20_000 });
}

async function skipAnticipation(page: Page) {
	await page.getByRole('button', { name: /DBG/ }).click();
	await page.getByRole('button', { name: 'skip anticipation' }).click();
	await page.getByRole('button', { name: 'Close debug panel' }).click();
}

async function pullTimes(page: Page, n: number) {
	for (let i = 0; i < n; i++) {
		await ready(page);
		await page.getByRole('button', { name: 'PULL' }).click();
		// The card arrives at the reveal.
		await expect(page.locator('.pulled-card article')).toBeVisible();
	}
	await ready(page);
}

const molecules = async (page: Page) =>
	Number((await page.locator('.counter').innerText()).replace(/,/g, ''));

test('pull → reveal → card → collection, saved across a reload', async ({ page }) => {
	await page.goto('./');
	await ready(page);
	await skipAnticipation(page);

	await pullTimes(page, 6);
	const card = page.locator('.pulled-card article');
	await expect(card).toHaveAttribute(
		'aria-label',
		/, (Common|Uncommon|Rare|Epic|Legendary|Mythic) /
	);
	expect(await molecules(page)).toBeGreaterThanOrEqual(6);
	expect(
		(await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)
	).toEqual([]);

	await page.getByRole('link', { name: /collection/ }).click();
	await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible();
	await expect(page.getByText(/of 13 creatures found/)).toBeVisible();
	await expect(page.getByText(/· 6 pulls/)).toBeVisible();

	// Every pull is counted somewhere in the collection.
	const counts = await page.locator('.owned').allInnerTexts();
	const total = counts
		.join(' ')
		.match(/×(\d+)/g)
		?.reduce((n, m) => n + Number(m.slice(1)), 0);
	expect(total).toBe(6);
	// Creatures not found yet show their honest odds, not their names.
	await expect(page.getByText('Not found yet').first()).toBeVisible();
	await expect(page.getByText(/about 1 in [\d,]+ pulls/).first()).toBeVisible();
	expect(
		(await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)
	).toEqual([]);

	await page.reload();
	await expect(page.getByText(/· 6 pulls/)).toBeVisible();
	expect((await page.locator('.owned').allInnerTexts()).length).toBe(counts.length);
});

test('the machine remembers progress after a reload', async ({ page }) => {
	await page.goto('./');
	await ready(page);
	await skipAnticipation(page);
	await pullTimes(page, 3);
	const before = await molecules(page);
	await page.reload();
	await ready(page);
	expect(await molecules(page)).toBe(before);
});

test.describe('with reduced motion', () => {
	test.use({ reducedMotion: 'reduce' });

	test('nothing keeps moving once the card is shown', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		await pullTimes(page, 1);
		const looping = await page.evaluate(
			() =>
				document
					.getAnimations()
					.filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity)
					.length
		);
		expect(looping).toBe(0);
	});
});

test('the PULL button stays put from click to reveal', async ({ page }) => {
	await page.goto('./');
	await ready(page);
	const button = page.getByRole('button', { name: 'PULL' });
	// Position on the page, not in the window: Playwright scrolls a control into
	// view before clicking it, and a scroll isn't the button moving.
	const top = () => button.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
	const home = await top();

	// Real anticipation timing (not skipped), so the cleared stage is caught mid-pull.
	for (let i = 0; i < 4; i++) {
		await ready(page);
		await button.click();
		expect(await top(), `pull ${i + 1}: during anticipation`).toBe(home);
		await expect(page.locator('.pulled-card article')).toBeVisible({ timeout: 10_000 });
		expect(await top(), `pull ${i + 1}: at the reveal`).toBe(home);
		// The card fits its reserved space.
		const cardBottom = await page
			.locator('.pulled-card article')
			.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
		expect(cardBottom).toBeLessThanOrEqual(home);
	}
	await ready(page);
	expect(await top()).toBe(home);
});

test.describe('the pull lever', () => {
	const knobDrop = (page: Page) =>
		page
			.locator('.knob')
			.evaluate((el) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);

	async function drag(page: Page, distance: number) {
		const knob = (await page.locator('.knob').boundingBox())!;
		const x = knob.x + knob.width / 2;
		const y = knob.y + knob.height / 2;
		await page.mouse.move(x, y);
		await page.mouse.down();
		await page.mouse.move(x, y + distance, { steps: 8 });
		await page.mouse.up();
	}

	test('pulls when dragged all the way down', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		await drag(page, 120);
		await expect(page.locator('.pulled-card article')).toBeVisible();
	});

	test('springs back without pulling when let go early', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		await drag(page, 30);
		await page.waitForTimeout(600);
		await expect(page.locator('.pulled-card article')).toHaveCount(0);
		expect(await molecules(page)).toBe(0);
		// Move off the lever: hovering dips the knob 6px on purpose.
		await page.mouse.move(0, 0);
		await expect.poll(() => knobDrop(page)).toBe(0);
	});

	test('pulls from the keyboard with Enter and with Space', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		const lever = page.getByRole('button', { name: 'PULL' });
		await lever.focus();
		await page.keyboard.press('Enter');
		await expect(page.locator('.pulled-card article')).toBeVisible();
		await ready(page);
		const first = await molecules(page);
		await lever.focus();
		await page.keyboard.press('Space');
		await ready(page);
		expect(await molecules(page)).toBeGreaterThan(first);
	});

	test('stays down while a pull runs, and comes back up when it is ready', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await page.getByRole('button', { name: 'PULL' }).click();
		await page.mouse.move(0, 0); // hovering dips the knob 6px on purpose
		await expect.poll(() => knobDrop(page)).toBeGreaterThan(80);
		await ready(page);
		await expect.poll(() => knobDrop(page)).toBe(0);
	});
});
