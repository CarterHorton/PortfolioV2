import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";

const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8" }).trim();
const container = (service: string) => `portfolio-v2-e2e-${service}-1`;

function start(service: string) {
	docker("start", container(service));
	return expect
		.poll(() => docker("inspect", "--format", "{{.State.Health.Status}}", container(service)), { timeout: 30_000 })
		.toBe("healthy");
}

for (const service of ["api", "db"]) {
	test.describe(`while the ${service === "api" ? "backend" : "database"} is offline`, () => {
		test.describe.configure({ mode: "serial", timeout: 45_000 });
		test.beforeAll(() => void docker("stop", "-t", "2", container(service)));
		test.afterAll(() => start(service));

		test("the landing page loads quickly and looks finished", async ({ page }) => {
			const started = Date.now();
			const response = await page.goto("/");
			expect(response!.status()).toBe(200);
			expect(Date.now() - started).toBeLessThan(6000);
			await expect(page.getByRole("heading", { level: 1 })).toContainText("Software developer");
			await expect(page.getByRole("heading", { name: "A little about me" })).toBeVisible();
			await expect(page.getByText("Projects and articles are offline")).toBeVisible();
			await expect(page.getByText(/went wrong|unexpected/i)).toHaveCount(0);
		});

		test("the hire page still shows skills and contact details", async ({ page }) => {
			await page.goto("/");
			await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Hire me" }).click();
			await expect(page.getByRole("heading", { name: "Website development" })).toBeVisible();
			await expect(page.getByRole("link", { name: "Email me" })).toBeVisible();
		});

		test("pages that need the backend say so and lead somewhere useful", async ({ page }) => {
			for (const path of ["/projects", "/articles", "/projects/portfolio-rebuild", "/subscribe"]) {
				const response = await page.goto(path);
				expect(response!.status(), path).toBe(503);
				await expect(page.getByRole("heading", { level: 1, name: "This part is offline" })).toBeVisible();
			}
			await page.getByRole("link", { name: "Go to the home page" }).click();
			await expect(page.getByRole("heading", { level: 1 })).toContainText("Software developer");
		});

		test("language models can still read who Carter is", async ({ request }) => {
			const response = await request.get("/llms.txt");
			expect(response.status()).toBe(200);
			expect(await response.text()).toContain("# Carter Horton");
		});
	});
}

test("a form keeps what was typed when the backend disappears, and works again afterwards", async ({ page }) => {
	test.setTimeout(60_000);
	const address = `patient-${Date.now()}@example.com`;
	await expect.poll(async () => (await page.request.get("/subscribe")).status(), { timeout: 15_000 }).toBe(200);
	await page.goto("/subscribe", { waitUntil: "networkidle" });
	await page.getByLabel("Email").fill(address);
	docker("stop", "-t", "2", container("api"));
	try {
		await page.getByRole("button", { name: "Sign up" }).click();
		await expect(page.getByText("The server is not answering right now")).toBeVisible({ timeout: 10_000 });
		await page.waitForTimeout(5000);
		await expect(page.getByLabel("Email")).toHaveValue(address);
	} finally {
		await start("api");
	}
	await expect(async () => {
		await page.getByRole("button", { name: "Sign up" }).click();
		await expect(page.getByText("Check your inbox")).toBeVisible({ timeout: 2000 });
	}).toPass({ timeout: 20_000 });
});
