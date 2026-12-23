import { expect, test } from "@playwright/test";

test.skip(({ browserName }) => browserName !== "chromium", "These responses do not depend on the browser.");

test("pages are complete without JavaScript", async ({ request }) => {
	const html = await (await request.get("/articles/hosting-at-home")).text();
	expect(html).toContain("One desktop and a tunnel.");
	expect(html).toContain('"@type":"Article"');
	expect(html).toContain('rel="canonical"');
});

test("language models get a readable overview and full articles", async ({ request }) => {
	const overview = await (await request.get("/llms.txt")).text();
	expect(overview).toMatch(/^# Carter Horton\n/);
	expect(overview).toContain("/projects/portfolio-rebuild");
	expect(overview).not.toContain("Unfinished thoughts");
	expect(await (await request.get("/llms-full.txt")).text()).toContain("One desktop and a tunnel.");
});

test("crawlers get a sitemap and are kept out of the admin area", async ({ request }) => {
	expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /admin");
	const sitemap = await (await request.get("/sitemap.xml")).text();
	expect(sitemap).toContain("/projects/portfolio-rebuild/journals/choosing-colors</loc>");
	expect(sitemap).not.toContain("unfinished-thoughts");
});

test("missing pages return 404, old addresses redirect and internals are not reachable", async ({ request }) => {
	expect((await request.get("/nope")).status()).toBe(404);
	expect((await request.get("/articles/unfinished-thoughts")).status()).toBe(404);
	const moved = await request.get("/about-me", { maxRedirects: 0 });
	expect([moved.status(), moved.headers().location]).toEqual([301, "/hire"]);
	expect((await request.post("/internal/views", { data: { path: "/" } })).status()).not.toBe(204);
});
