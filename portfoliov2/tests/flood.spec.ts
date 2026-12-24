import { expect, test } from "@playwright/test";

const part = () => Math.floor(Math.random() * 65_536).toString(16);

test.beforeEach(({ browserName }, { project }) => {
	test.skip(browserName !== "chromium" || project.name === "iphone", "Limits are set by the server.");
});

for (const [kind, sameVisitor] of [
	["IPv4", (address: string) => () => address],
	["IPv6", (_: string, network: string) => () => `${network}:${part()}:${part()}:${part()}:${part()}`],
] as const) {
	test(`one ${kind} visitor flooding the site is turned away while others are served`, async ({ playwright, baseURL }) => {
		const number = () => Math.floor(Math.random() * 256);
		const next = sameVisitor(`10.${number()}.${number()}.${number()}`, `2001:db8:${part()}:${part()}`);
		const visitor = await playwright.request.newContext({ baseURL });
		const flood = await Promise.all(
			Array.from({ length: 120 }, async () => (await visitor.get("/projects", { headers: { "CF-Connecting-IP": next() } })).status()),
		);
		expect(flood).toContain(200);
		expect(flood.filter((status) => status === 429).length).toBeGreaterThan(40);
		const other = await visitor.get("/projects", { headers: { "CF-Connecting-IP": `10.${number()}.${number()}.${number()}` } });
		expect(other.status()).toBe(200);
		await visitor.dispose();
	});
}

test("only the admin area accepts large uploads", async ({ request }) => {
	const data = "x".repeat(200_000);
	expect((await request.post("/api/subscribers", { data })).status()).toBe(413);
	expect((await request.post("/subscribe", { data })).status()).toBe(413);
	expect((await request.post("/api/admin/articles", { data })).status()).not.toBe(413);
});
