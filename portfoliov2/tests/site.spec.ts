import { expect, test } from "@playwright/test";
import { admin } from "./seed.ts";

test("the home page introduces Carter, the active project and the newest article", async ({ page }) => {
	await page.goto("/");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Software developer");
	await expect(page.getByRole("link", { name: "Portfolio rebuild" })).toBeVisible();
	await expect(page.getByRole("link", { name: "Hosting at home" })).toBeVisible();
});

test("a card without a picture gets a patterned cover", async ({ page }) => {
	await page.goto("/projects");
	const covers = page.locator('[data-slot="card"] .cover');
	await expect(covers).toHaveCount(await page.locator('[data-slot="card"]:not(:has(img))').count());
	await expect(covers.first()).toBeVisible();
	await expect(covers.first()).toHaveAttribute("aria-hidden", "true");
});

test("the two cards beside the introduction stay small, without pictures", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator('[data-slot="card"]');
	await expect(cards).toHaveCount(2);
	await expect(cards.locator("img, .cover")).toHaveCount(0);
});

test("a visitor can go from a project to one of its journals", async ({ page }) => {
	await page.goto("/");
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
	await page.getByRole("link", { name: "Portfolio rebuild" }).click();
	await expect(page).toHaveURL("/projects/portfolio-rebuild");
	await page.getByLabel("Search by name").fill("data");
	await expect(page.getByRole("link", { name: "Choosing colors" })).toHaveCount(0);
	await page.getByRole("link", { name: "Database design" }).click();
	await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toHaveText("/Projects/portfolio-rebuild/journals/database-design.jn");
});

test("the old page stays until the background covers it, then the new page is usable", async ({ page }) => {
	await page.goto("/");
	await expect(page.locator(".transition")).toHaveAttribute("data-phase", "idle");
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Articles" }).click();
	await expect(page.locator(".transition")).toHaveAttribute("data-phase", "cover");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("Software developer");
	await expect(page.getByRole("heading", { level: 1, name: "Articles" })).toBeVisible();
	await expect(page.locator(".transition-panel")).toBeHidden();
	await page.getByRole("link", { name: "Hosting at home" }).click();
	await expect(page).toHaveURL("/articles/hosting-at-home");
});

test("the triangle appears only when loading is slow", async ({ page }) => {
	await page.goto("/");
	await page.route("**/articles.data*", async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 2000));
		await route.continue();
	});
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Articles" }).click();
	await expect(page.locator(".transition-triangle")).toHaveCSS("opacity", "1");
	await expect(page.getByRole("heading", { level: 1, name: "Articles" })).toBeVisible();
});

test("reduced motion removes every animation", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
	await expect(page.locator(".transition-panel")).toBeHidden();
	const running = await page.evaluate(() => document.getAnimations().length);
	expect(running).toBe(0);
});

test("articles show code and pictures and never run embedded scripts", async ({ page }) => {
	await page.goto("/articles/hosting-at-home");
	await expect(page.locator(".prose pre code .hljs-keyword")).toHaveText("const");
	const picture = page.locator(".prose img");
	await picture.scrollIntoViewIfNeeded();
	await expect.poll(() => picture.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
	expect(await page.evaluate(() => "hacked" in window)).toBe(false);
});

test("no public page scrolls sideways or logs an error", async ({ page }) => {
	const problems: string[] = [];
	page.on("pageerror", (error) => problems.push(error.message));
	page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
	for (const path of ["/", "/projects", "/projects/portfolio-rebuild", "/articles", "/articles/hosting-at-home", "/hire", "/subscribe"]) {
		await page.goto(path, { waitUntil: "networkidle" });
		const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
		expect(overflow, path).toBe(0);
	}
	expect(problems).toEqual([]);
});

for (const colorScheme of ["light", "dark"] as const) {
	test(`text is readable in ${colorScheme} mode`, async ({ page }) => {
		await page.emulateMedia({ colorScheme });
		await page.goto("/projects");
		const ratio = await page.getByRole("heading", { level: 1 }).evaluate((heading) => {
			const luminance = (color: string) => {
				const canvas = document.createElement("canvas").getContext("2d")!;
				canvas.fillStyle = color;
				canvas.fillRect(0, 0, 1, 1);
				const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((part) => {
					const value = part / 255;
					return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
				});
				return 0.2126 * r + 0.7152 * g + 0.0722 * b;
			};
			const [low, high] = [getComputedStyle(heading).color, getComputedStyle(heading.closest(".panel")!).backgroundColor].map(luminance).sort((a, b) => a - b);
			return (high + 0.05) / (low + 0.05);
		});
		expect(ratio).toBeGreaterThan(4.5);
	});
}

test("an article suggests the three newest others", async ({ page, browserName }, { project }) => {
	test.skip(browserName !== "chromium" || project.name === "iphone", "The list is chosen by the server.");
	await page.request.post("/api/admin/login", { data: admin });
	const run = Date.now();
	const ids: number[] = [];
	try {
		for (const day of [6, 7, 8, 9]) {
			const created = await page.request.post("/api/admin/articles", {
				data: { title: `Read ${day} ${run}`, slug: `read-${day}-${run}`, description: "Next.", body: "Text.", published: true, publishedAt: `2026-12-0${day}` },
			});
			ids.push((await created.json()).id);
		}
		const next = page.getByRole("region", { name: "Read next" });
		await page.goto(`/articles/read-9-${run}`);
		await expect(next.getByRole("heading", { level: 3 })).toHaveText(["Hosting at home", `Read 8 ${run}`, `Read 7 ${run}`]);
		await next.getByRole("link", { name: `Read 8 ${run}` }).click();
		await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Read 8 ${run}`);
		await expect(next.getByRole("heading", { level: 3 })).toHaveText(["Hosting at home", `Read 9 ${run}`, `Read 7 ${run}`]);
	} finally {
		for (const id of ids) await page.request.delete(`/api/admin/articles/${id}`);
	}
});
