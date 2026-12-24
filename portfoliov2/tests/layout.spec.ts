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

test("every section sits on a solid panel between grid lines, and the lines show in the gaps", async ({ page }) => {
	const paths = ["/", "/hire", "/projects", "/projects/portfolio-rebuild", "/articles", "/articles/hosting-at-home", "/subscribe", "/admin/login", "/nowhere"];
	for (const path of paths) {
		await page.goto(path);
		const panels = await page.locator(":is(main, footer) .grid-page > *").evaluateAll((elements) =>
			elements.map((element) => {
				const box = element.getBoundingClientRect();
				const grid = element.parentElement!.getBoundingClientRect();
				const column = grid.width / Number(getComputedStyle(element).getPropertyValue("--cols"));
				const offLine = (x: number) => Math.abs(x - Math.round(x / column) * column);
				const canvas = document.createElement("canvas").getContext("2d")!;
				canvas.fillStyle = getComputedStyle(element).backgroundColor;
				canvas.fillRect(0, 0, 1, 1);
				return {
					top: box.top,
					bottom: box.bottom,
					left: box.left,
					right: box.right,
					opacity: canvas.getImageData(0, 0, 1, 1).data[3],
					offLine: Math.max(offLine(box.left - grid.left), offLine(box.right - grid.left)),
				};
			}),
		);
		expect(panels.length, path).toBeGreaterThan(2);
		for (const [index, panel] of panels.entries()) {
			expect(panel.opacity, `${path} panel ${index} is solid`).toBe(255);
			expect(panel.offLine, `${path} panel ${index} ends on grid lines`).toBeLessThan(1.5);
			const next = panels.slice(index + 1).find(({ top, left, right }) => top > panel.top + 1 && left < panel.right && right > panel.left);
			if (next) expect(next.top - panel.bottom, `${path} gap under panel ${index}`).toBeGreaterThanOrEqual(24);
		}
	}
});

test("headings are bold", async ({ page }) => {
	await page.goto("/");
	for (const level of [1, 2, 3]) {
		const weight = await page.getByRole("heading", { level }).first().evaluate((element) => Number(getComputedStyle(element).fontWeight));
		expect(weight, `h${level}`).toBeGreaterThanOrEqual(600);
	}
});

test("the bar above a row of cards reaches the edge of the panel when the row is not full", async ({ page }) => {
	await page.goto("/projects/portfolio-rebuild");
	const card = page.locator('.panel > .cell:last-child > [data-slot="card"]');
	await expect(card).toHaveCount(1);
	const rest = await card.evaluate((element) => {
		const style = getComputedStyle(element, "::after");
		const right = element.getBoundingClientRect().left + parseFloat(style.left) + parseFloat(style.width);
		return right - element.closest(".panel")!.getBoundingClientRect().right;
	});
	expect(rest).toBeGreaterThanOrEqual(0);
});
