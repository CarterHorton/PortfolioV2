import { expect, test } from "@playwright/test";
import { admin } from "./seed.ts";

const attacks = [
	"' OR '1'='1",
	"'; DROP TABLE journals; --",
	"' UNION SELECT username, password_hash FROM admin --",
	"<img src=x onerror=window.hacked=1>",
	"</script><script>window.hacked=1</script>",
	"%27%20OR%201=1",
	".*",
];

test("SQL and scripts typed into the journal search are only ever text", async ({ page }) => {
	await page.goto("/projects/portfolio-rebuild", { waitUntil: "networkidle" });
	const requests: string[] = [];
	page.on("request", (request) => requests.push(request.url()));
	const search = page.getByLabel("Search by name");
	for (const attack of attacks) {
		await search.fill(attack);
		await expect(page.getByText(`No journal is named “${attack}”.`)).toBeVisible();
	}
	await search.fill("");
	await expect(page.getByRole("link", { name: "Database design" })).toBeVisible();
	expect(await page.evaluate(() => "hacked" in window)).toBe(false);
	expect(requests.filter((url) => !new URL(url).pathname.startsWith("/__manifest"))).toEqual([]);
});

test("attacks in web addresses get a normal not-found page", async ({ page }) => {
	for (const attack of attacks.slice(0, 5)) {
		const response = await page.goto(`/projects/${encodeURIComponent(attack)}`);
		expect(response!.status()).toBe(404);
		await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
	}
	expect(await page.evaluate(() => "hacked" in window)).toBe(false);
});

test("a posting cannot smuggle scripts into the page", async ({ page }, { project }) => {
	await page.request.post("/api/admin/login", { data: admin });
	const slug = `hostile-${project.name}`;
	const created = await page.request.post("/api/admin/articles", {
		data: {
			title: "Hostile </script><script>window.hacked=1</script>",
			slug,
			description: '"><script>window.hacked=1</script>',
			body: "[press me](javascript:window.hacked=1)\n\n<img src=x onerror=window.hacked=1>\n\n```ts\nconst a = 1;\n```",
			published: true,
			publishedAt: "2020-01-01",
		},
	});
	const { id } = await created.json();
	try {
		await page.goto(`/articles/${slug}`, { waitUntil: "networkidle" });
		await expect(page.getByText("press me")).toBeVisible();
		await expect(page.locator('.prose [href^="javascript"], .prose [onerror]')).toHaveCount(0);
		await expect(page.locator(".prose .hljs-keyword")).toHaveText("const");
		expect(await page.evaluate(() => "hacked" in window)).toBe(false);
	} finally {
		await page.request.delete(`/api/admin/articles/${id}`);
	}
});

test("the browser refuses scripts this site did not send", async ({ page }) => {
	const response = await page.goto("/", { waitUntil: "networkidle" });
	const policy = response!.headers()["content-security-policy"] ?? "";
	expect(policy).toContain("frame-ancestors 'none'");
	expect(policy).not.toMatch(/script-src[^;]*unsafe/);
	await page.evaluate(() => {
		const script = document.createElement("script");
		script.textContent = "window.hacked = 1";
		document.body.append(script);
	});
	expect(await page.evaluate(() => "hacked" in window)).toBe(false);
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
});
