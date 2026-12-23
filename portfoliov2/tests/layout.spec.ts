import { expect, test } from "@playwright/test";

test("home page cards stay clear of the section below them", async ({ page }) => {
	await page.goto("/");
	const details = await page.getByText("In progress").boundingBox();
	const next = await page.getByRole("heading", { name: "A little about me" }).boundingBox();
	expect(details!.y + details!.height).toBeLessThanOrEqual(next!.y);
});

test("the sign-up button shares the top row with the name on every screen", async ({ page }) => {
	await page.goto("/");
	const name = await page.getByRole("banner").getByRole("link", { name: "Carter Horton" }).boundingBox();
	const button = await page.getByRole("banner").getByRole("link", { name: "Get emails" }).boundingBox();
	expect(Math.abs(name!.y + name!.height / 2 - (button!.y + button!.height / 2))).toBeLessThan(6);
	expect(button!.x).toBeGreaterThan(name!.x + name!.width);
});

test("a short activity chart starts at the left edge", async ({ page }) => {
	await page.goto("/hire");
	const chart = page.locator(".activity-grid");
	test.skip((await chart.count()) === 0, "GitHub did not answer, so the page leaves the chart out.");
	const heading = await page.locator(".activity figcaption").boundingBox();
	expect(Math.abs((await chart.boundingBox())!.x - heading!.x)).toBeLessThan(2);
});

test("grid lines are dashed, on the page and on the background that drops over it", async ({ page }) => {
	await page.goto("/");
	for (const lines of [".grid-lines", ".transition-lines"]) {
		const mask = await page.locator(lines).evaluate((element) => getComputedStyle(element).maskImage);
		expect(mask).toMatch(/^repeating-linear-gradient/);
	}
});

test("table rows in an article are separated, and code in a cell stays on one line", async ({ page }) => {
	await page.goto("/articles/hosting-at-home");
	const table = page.locator(".prose table");
	for (const cell of await table.locator("th, tbody tr:not(:last-child) td").all()) {
		await expect(cell).toHaveCSS("border-bottom-width", "1px");
	}
	const [first, second] = await table.locator("th").all();
	await expect(first).not.toHaveCSS("padding-right", "0px");
	await expect(second).toHaveCSS("text-align", /right$/);
	for (const code of await table.locator("code").all()) {
		expect(await code.evaluate((element) => element.getClientRects().length)).toBe(1);
	}
});

test("a task list shows checkboxes in place of bullets", async ({ page }) => {
	await page.goto("/articles/hosting-at-home");
	const tasks = page.locator(".prose .task-list-item");
	await expect(tasks).toHaveCount(2);
	for (const task of await tasks.all()) await expect(task).toHaveCSS("list-style-type", "none");
	await expect(tasks.first().getByRole("checkbox")).toBeChecked();
});
