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
	// Wait for the panel to finish sliding away, or it can catch the next touch.
	await expect(page.locator('#debug-panel')).toHaveAttribute('inert', '');
	await page.waitForTimeout(400);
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
	await expect(page.locator('.card-line.atoms')).toHaveText(/^(\+\d+ [CHNO] ?)+ for synthesis$/);
	expect(
		(await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)
	).toEqual([]);

	await page.getByRole('link', { name: /collection/ }).click();
	await expect(page.getByRole('heading', { name: 'Collection' })).toBeVisible();
	await expect(page.getByText(/of 20 creatures found/)).toBeVisible();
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
		// The card lands inside the chamber (beside the lever, not above it).
		const chamber = (await page.locator('.chamber').boundingBox())!;
		const card = (await page.locator('.pulled-card article').boundingBox())!;
		expect(card.y).toBeGreaterThanOrEqual(chamber.y);
		expect(card.y + card.height).toBeLessThanOrEqual(chamber.y + chamber.height);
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

test.describe('the pull lever, by touch', () => {
	test.skip(({ isMobile }) => !isMobile, 'touch only');

	/** A real finger drag (touch events through the DevTools protocol). */
	async function fingerDrag(page: Page, distance: number) {
		// Make sure the finger lands on the lever and nothing else.
		const knobCentre = await page.locator('.knob').evaluate((el) => {
			const r = el.getBoundingClientRect();
			const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
			return hit?.closest('.lever') !== null;
		});
		expect(knobCentre, 'the finger must land on the lever').toBe(true);
		const cdp = await page.context().newCDPSession(page);
		const knob = (await page.locator('.knob').boundingBox())!;
		const x = knob.x + knob.width / 2;
		const y = knob.y + knob.height / 2;
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
		for (let i = 1; i <= 8; i++) {
			await cdp.send('Input.dispatchTouchEvent', {
				type: 'touchMove',
				touchPoints: [{ x, y: y + (distance * i) / 8 }]
			});
		}
		await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
	}

	test('pulls when a finger drags it all the way down', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		await fingerDrag(page, 120);
		await expect(page.locator('.pulled-card article')).toBeVisible();
	});

	test('a short finger drag does not pull, and the next tap still does', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await skipAnticipation(page);
		await fingerDrag(page, 30);
		await page.waitForTimeout(600);
		await expect(page.locator('.pulled-card article')).toHaveCount(0);
		await page.getByRole('button', { name: 'PULL' }).tap();
		await expect(page.locator('.pulled-card article')).toBeVisible();
	});
});

test('a mouse drag pulls exactly once', async ({ page }) => {
	await page.goto('./');
	await ready(page);
	await skipAnticipation(page);
	const knob = (await page.locator('.knob').boundingBox())!;
	await page.mouse.move(knob.x + 22, knob.y + 22);
	await page.mouse.down();
	await page.mouse.move(knob.x + 22, knob.y + 142, { steps: 8 });
	await page.mouse.up();
	await ready(page);
	await page.getByRole('button', { name: /DBG/ }).click();
	await expect(page.locator('.stats')).toContainText(/pulls\s*1\b/);
});

test.describe('one screen', () => {
	test.use({ viewport: { width: 360, height: 740 } });

	test('the machine fits a small phone with no scrolling, and the card lands in the chamber', async ({
		page
	}) => {
		await page.goto('./');
		await ready(page);
		const noScroll = () =>
			page.evaluate(() => ({
				down: document.documentElement.scrollHeight <= window.innerHeight,
				across: document.documentElement.scrollWidth <= window.innerWidth
			}));
		expect(await noScroll()).toEqual({ down: true, across: true });

		await skipAnticipation(page);
		await pullTimes(page, 2);
		expect(await noScroll()).toEqual({ down: true, across: true });

		const chamber = (await page.locator('.chamber').boundingBox())!;
		const card = (await page.locator('.pulled-card article').boundingBox())!;
		expect(card.y).toBeGreaterThanOrEqual(chamber.y);
		expect(card.y + card.height).toBeLessThanOrEqual(chamber.y + chamber.height);
		// The lever is fully on screen, beside the chamber.
		const lever = (await page.getByRole('button', { name: 'PULL' }).boundingBox())!;
		expect(lever.x).toBeGreaterThanOrEqual(chamber.x + chamber.width);
		expect(lever.y + lever.height).toBeLessThanOrEqual(740);
	});

	test('the build-up plays in the chamber, then the drop reveals', async ({ page }) => {
		await page.goto('./');
		await ready(page);
		await page.getByRole('button', { name: 'PULL' }).click();
		await expect(page.locator('.chamber')).toHaveClass(/phase-charging/);
		await expect(page.locator('.chamber')).toHaveClass(/phase-reveal/, { timeout: 5_000 });
		await expect(page.locator('.pulled-card article')).toBeVisible();
	});
});

test.describe('synthesis', () => {
	/** Saves a game with these atoms straight into IndexedDB, as if pulls had given them. */
	async function seedLab(page: Page, atoms: { C: number; H: number; N: number; O: number }) {
		await page.goto('./');
		await ready(page);
		await page.evaluate(
			(atoms) =>
				new Promise<void>((done, fail) => {
					const open = indexedDB.open('c8h11no2-machine');
					open.onerror = () => fail(open.error ?? new Error('open failed'));
					open.onsuccess = () => {
						const tx = open.result.transaction('profile', 'readwrite');
						tx.objectStore('profile').put(
							{
								createdAt: 1,
								engine: {
									pullCount: 40,
									pityCounter: 40,
									molecules: 300,
									reservoirLevel: 300,
									reservoirsFilled: 0,
									mythicOwed: false
								},
								lab: { atoms, stock: {}, made: {}, known: [] }
							},
							'me'
						);
						tx.oncomplete = () => {
							open.result.close();
							done();
						};
						tx.onerror = () => fail(tx.error ?? new Error('save failed'));
					};
				}),
			atoms
		);
	}

	test('makes dopamine the body’s way, and keeps it after a reload', async ({ page }) => {
		await seedLab(page, { C: 9, H: 11, N: 1, O: 4 });
		await page.goto('./synthesis');
		await expect(page.getByRole('heading', { name: 'Synthesis' })).toBeVisible();

		// Revealed but unnamed until made.
		const phe = page.locator('.recipe', { hasText: 'C₉H₁₁NO₂' }).first();
		await expect(phe).toContainText('Unknown compound');
		await page.getByRole('button', { name: 'Make C₉H₁₁NO₂' }).click();
		await expect(page.getByText('New: Phenylalanine, C₉H₁₁NO₂.')).toBeVisible();

		await page.getByRole('button', { name: 'Make C₉H₁₁NO₃' }).click();
		await expect(page.getByText(/New: Tyrosine/)).toBeVisible();
		await page.getByRole('button', { name: 'Make C₉H₁₁NO₄' }).click();
		await expect(page.getByText(/New: L-DOPA/)).toBeVisible();
		await page.getByRole('button', { name: 'Make C₈H₁₁NO₂' }).click();
		await expect(page.getByText(/You made one molecule of dopamine/)).toBeVisible();

		// Every atom spent; the oxygen recipes now explain what's missing.
		await expect(page.locator('.atom-count')).toHaveText(['0', '0', '0', '0']);
		await expect(page.getByRole('button', { name: 'Make Tyrosine' })).toBeDisabled();
		await expect(page.getByText('needs Phenylalanine, 1 more O')).toBeVisible();
		expect(
			(await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)
		).toEqual([]);

		await page.reload();
		const recipe = (name: string) =>
			page.locator('.recipe').filter({ has: page.getByText(name, { exact: true }) });
		await expect(recipe('Dopamine')).toContainText('have 1');
		await expect(recipe('Carbon dioxide')).toContainText('have 1');
	});

	test('making water unlocks Dewdrop: its card now, and in pulls from then on', async ({
		page
	}) => {
		await seedLab(page, { C: 0, H: 2, N: 0, O: 1 });
		await page.goto('./collection');
		const dewdrop = page.getByRole('article', { name: /Locked: a Common Hydrogen creature/ });
		await expect(page.getByText('make H₂O in synthesis to unlock')).toBeVisible();
		await expect(dewdrop).toHaveCount(1);

		await page.goto('./synthesis');
		const water = page.locator('.recipe', { hasText: 'H₂O' }).first();
		await expect(water).toContainText('Making this unlocks a creature');
		await page.getByRole('button', { name: 'Make H₂O' }).click();
		await expect(page.getByText(/New creature: Dewdrop joins the machine/)).toBeVisible();
		await expect(water).toContainText('Unlocked Dewdrop');

		await page.goto('./collection');
		await expect(page.getByRole('article', { name: /Dewdrop/ })).toBeVisible();
		await expect(page.getByText('make H₂O in synthesis to unlock')).toHaveCount(0);
		await expect(page.getByText('make CH₄ in synthesis to unlock')).toBeVisible();
		expect(
			(await new AxeBuilder({ page }).withTags(WCAG).analyze()).violations.map((v) => v.id)
		).toEqual([]);
	});

	test('says so when there are no formulas yet', async ({ page }) => {
		await page.goto('./synthesis');
		await expect(page.getByText(/None yet/)).toBeVisible();
		await expect(page.locator('.atom-count')).toHaveText(['0', '0', '0', '0']);
	});
});
