import { execFileSync } from "node:child_process";
import { expect, type Page, test } from "@playwright/test";
import { admin } from "./seed.ts";

async function signIn(page: Page) {
	await page.goto("/admin/login");
	await page.getByLabel("Username").fill(admin.username);
	await page.getByLabel("Password").fill(admin.password);
	await page.getByRole("button", { name: "Sign in" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Statistics" })).toBeVisible();
}

const emailLink = (address: string, path: string) => {
	const log = execFileSync("docker", ["logs", "portfolio-v2-e2e-api-1"], { encoding: "utf8" });
	const links = [...log.matchAll(new RegExp(`http://localhost:8090${path}\\?token=\\S+`, "g"))];
	expect(links.length, `an email for ${address}`).toBeGreaterThan(0);
	return links.at(-1)![0];
};

test("signed-out visitors are sent to the sign-in page", async ({ page }) => {
	for (const path of ["/admin", "/admin/postings", "/admin/users", "/admin/postings/articles/new"]) {
		await page.goto(path);
		await expect(page).toHaveURL("/admin/login");
	}
});

test("the admin writes, previews, publishes, edits and deletes an article", async ({ page }, { project }) => {
	const run = Date.now();
	const title = `Written in ${project.name} ${run}`;
	const slug = `written-in-${project.name}-${run}`;
	await signIn(page);
	await page.goto("/admin/postings/articles/new");
	await page.getByLabel("Title").fill(title);
	await page.getByLabel("Description").fill("A test article.");
	await page.getByLabel("Text (Markdown)").fill("Some **bold** words.");
	await page.getByRole("button", { name: "Preview" }).click();
	await expect(page.getByRole("region", { name: "Preview" }).locator("strong")).toHaveText("bold");
	await page.getByLabel("Date").fill("2025-03-04");
	await page.getByLabel("Published").check();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page).toHaveURL("/admin/postings");

	await page.goto(`/articles/${slug}`);
	await expect(page.getByText("Mar 4, 2025")).toBeVisible();

	await page.goto("/admin/postings");
	await page.getByRole("link", { name: title }).click();
	await expect(page.getByLabel("Text (Markdown)")).toHaveValue("Some **bold** words.");
	await page.getByLabel("Published").uncheck();
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page).toHaveURL("/admin/postings");
	expect((await page.request.get(`/articles/${slug}`)).status()).toBe(404);

	await page.getByRole("button", { name: `Delete ${title}` }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Cancel" }).click();
	await expect(page.getByRole("link", { name: title })).toBeVisible();
	await page.getByRole("button", { name: `Delete ${title}` }).click();
	await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
	await expect(page.getByRole("link", { name: title })).toHaveCount(0);
});

test("a mistake keeps what was typed and points at the field", async ({ page }) => {
	await signIn(page);
	await page.goto("/admin/postings/projects/new");
	await page.getByLabel("Title").fill("Broken");
	await page.getByLabel("Description").fill("Has a bad repository.");
	await page.getByLabel("GitHub repository").fill("not a repo");
	await page.getByRole("button", { name: "Save" }).click();
	await expect(page.getByText("Use the owner/name form.")).toBeVisible();
	await expect(page.getByLabel("Title")).toHaveValue("Broken");
});

test("visits count towards the page people saw, and AI readers of llms.txt are counted", async ({ page, request }) => {
	await page.goto("/");
	await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" }).click();
	await expect(page.getByRole("heading", { level: 1, name: "Projects" })).toBeVisible();
	await request.get("/llms.txt", { headers: { "User-Agent": "Mozilla/5.0 (compatible; GPTBot/1.2)" } });
	await signIn(page);
	const { pages, bots } = await (await page.request.get("/api/admin/stats")).json();
	expect(pages.map((row: { name: string }) => row.name)).toContain("/projects");
	expect(pages.filter((row: { name: string }) => row.name.endsWith(".data"))).toEqual([]);
	expect(bots.map((row: { name: string }) => row.name)).toContain("GPTBot");
});

test("a picture can be uploaded into the text while writing", async ({ page }) => {
	page.on("dialog", (dialog) => dialog.accept("My desk"));
	await signIn(page);
	await page.goto("/admin/postings/articles/new", { waitUntil: "networkidle" });
	const buffer = await (await page.request.get("/api/images/1")).body();
	await page.getByLabel("Insert a picture").setInputFiles({ name: "desk.webp", mimeType: "image/webp", buffer });
	await expect(page.getByLabel("Text (Markdown)")).toHaveValue(/^!\[My desk\]\(\/api\/images\/\d+\)$/);
});

test("Enter starts a new line, and a blank line starts a new paragraph", async ({ page }) => {
	await signIn(page);
	await page.goto("/admin/postings/articles/new", { waitUntil: "networkidle" });
	await page.getByLabel("Text (Markdown)").pressSequentially("One\nTwo\n\nThree");
	await page.getByRole("button", { name: "Preview" }).click();
	const paragraphs = page.getByRole("region", { name: "Preview" }).locator("p");
	await expect(paragraphs).toHaveCount(2);
	await expect(paragraphs.first()).toHaveText("One\nTwo", { useInnerText: true });
	await expect(paragraphs.first().locator("br")).toHaveCount(1);
});

test("signing out ends the session", async ({ page }) => {
	await signIn(page);
	await page.getByRole("button", { name: "Sign out" }).click();
	await expect(page).toHaveURL("/admin/login");
	await page.goto("/admin");
	await expect(page).toHaveURL("/admin/login");
});

test.describe("email list", () => {
	test.describe.configure({ mode: "serial" });
	test.skip(({ browserName }) => browserName !== "chromium", "The confirmation link is read from the shared email log.");

	test("a reader signs up, confirms, and can be removed by the admin", async ({ page }) => {
		const address = `reader-${Date.now()}@example.com`;
		await page.goto("/subscribe");
		await page.getByLabel("Email").fill(address);
		await page.getByRole("button", { name: "Sign up" }).click();
		await expect(page.getByText("Check your inbox")).toBeVisible();
		await page.goto(emailLink(address, "/subscribe/confirm"));
		await page.getByRole("button", { name: "Confirm my email" }).click();
		await expect(page.getByText("You're subscribed")).toBeVisible();

		await signIn(page);
		await page.getByRole("link", { name: "Users" }).click();
		await page.getByRole("button", { name: `Delete ${address}` }).click();
		await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
		await expect(page.getByRole("cell", { name: address, exact: true })).toHaveCount(0);
	});

	test("a reader can drop some emails and keep others, or delete their address", async ({ page }) => {
		const run = Date.now();
		const address = `picky-${run}@example.com`;
		await page.goto("/subscribe");
		await page.getByLabel("Email").fill(address);
		await page.getByLabel("Journals from Portfolio rebuild").check();
		await page.getByRole("button", { name: "Sign up" }).click();
		await expect(page.getByText("Check your inbox")).toBeVisible();
		await page.goto(emailLink(address, "/subscribe/confirm"));
		await page.getByRole("button", { name: "Confirm my email" }).click();
		await expect(page.getByText("You're subscribed")).toBeVisible();

		await page.request.post("/api/admin/login", { data: admin });
		const created = await page.request.post("/api/admin/articles", {
			data: { title: `Picky ${run}`, slug: `picky-${run}`, description: "News.", body: "Text.", published: true, publishedAt: "2020-01-01" },
		});
		const { id } = await created.json();
		await page.request.post(`/api/admin/articles/${id}/notify`);
		await page.request.delete(`/api/admin/articles/${id}`);
		const link = emailLink(address, "/unsubscribe");

		await page.goto(link, { waitUntil: "networkidle" });
		await expect(page.getByLabel("New articles")).toBeChecked();
		await expect(page.getByLabel("Journals from Portfolio rebuild")).toBeChecked();
		await expect(page.getByLabel("Journals from Garage sensor")).not.toBeChecked();

		await page.getByLabel("New articles").uncheck();
		await page.getByLabel("Journals from Portfolio rebuild").uncheck();
		await page.getByRole("button", { name: "Save my choices" }).click();
		await expect(page.getByText("Choose articles or at least one project")).toBeVisible();
		await page.getByLabel("Journals from Garage sensor").check();
		await page.getByRole("button", { name: "Save my choices" }).click();
		await expect(page.getByText("Your choices are saved")).toBeVisible();

		await page.goto(link, { waitUntil: "networkidle" });
		await expect(page.getByLabel("New articles")).not.toBeChecked();
		await expect(page.getByLabel("Journals from Portfolio rebuild")).not.toBeChecked();
		await expect(page.getByLabel("Journals from Garage sensor")).toBeChecked();

		await page.getByRole("button", { name: "Delete my email" }).click();
		await expect(page.getByText("Your email address has been deleted")).toBeVisible();
		await page.goto(link);
		await expect(page.getByText("This link no longer works")).toBeVisible();
	});
});
