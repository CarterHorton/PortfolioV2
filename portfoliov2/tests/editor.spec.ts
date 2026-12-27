import { expect, type Page, test } from "@playwright/test";
import { admin } from "./seed.ts";

const text = (page: Page) => page.getByLabel("Text (Markdown)");
const select = (page: Page, start: number, end = start) =>
	text(page).evaluate((area: HTMLTextAreaElement, [from, to]) => {
		area.focus();
		area.setSelectionRange(from, to);
	}, [start, end]);

test.beforeEach(async ({ page }) => {
	await page.request.post("/api/admin/login", { data: admin });
	await page.goto("/admin/postings/articles/new", { waitUntil: "networkidle" });
});

const buttons: [button: string, before: string, after: string][] = [
	["Bold", "word", "**word**"],
	["Italic", "word", "*word*"],
	["Strikethrough", "word", "~~word~~"],
	["Code", "word", "`word`"],
	["Heading", "word", "## word"],
	["Small heading", "word", "### word"],
	["Bullet list", "one\ntwo", "- one\n- two"],
	["Numbered list", "one\ntwo", "1. one\n2. two"],
	["Quote", "one\ntwo", "> one\n> two"],
];

test("each button adds its formatting, and pressing it again removes it", async ({ page }) => {
	for (const [button, before, after] of buttons) {
		await text(page).fill(before);
		await select(page, 0, before.length);
		await page.getByRole("button", { name: button, exact: true }).click();
		await expect(text(page), button).toHaveValue(after);
		await page.getByRole("button", { name: button, exact: true }).click();
		await expect(text(page), `${button} again`).toHaveValue(before);
	}
});

test("shortcuts format while typing, and undo works", async ({ page, browserName }) => {
	const undo = browserName === "webkit" ? "ControlOrMeta+z" : "Control+z";
	await text(page).focus();
	await page.keyboard.type("A ");
	await page.keyboard.press("Control+b");
	await page.keyboard.type("bold ");
	await page.keyboard.press("Control+b");
	await page.keyboard.type("and ");
	await page.keyboard.press("Control+i");
	await page.keyboard.type("slanted");
	await page.keyboard.press("Control+i");
	await page.keyboard.type(" word");
	await expect(text(page)).toHaveValue("A **bold** and *slanted* word");

	await text(page).fill("word");
	await select(page, 0, 4);
	await page.keyboard.press("Control+b");
	await expect(text(page)).toHaveValue("**word**");
	await page.keyboard.press(undo);
	await expect(text(page)).toHaveValue("word");
});

test("bold and italic combine, and bold covers each line of a list on its own", async ({ page }) => {
	await text(page).fill("word");
	await select(page, 0, 4);
	await page.keyboard.press("Control+b");
	await page.keyboard.press("Control+i");
	await expect(text(page)).toHaveValue("***word***");
	await page.keyboard.press("Control+b");
	await expect(text(page)).toHaveValue("*word*");

	await text(page).fill("- one\n- two\n\nthree");
	await select(page, 0, 18);
	await page.keyboard.press("Control+b");
	await expect(text(page)).toHaveValue("- **one**\n- **two**\n\n**three**");
});

test("a link wraps the chosen words and waits for its address", async ({ page }) => {
	await text(page).fill("my site");
	await select(page, 3, 7);
	await page.keyboard.press("Control+k");
	await expect(text(page)).toHaveValue("my [site](https://)");
	await page.keyboard.type("https://example.com");
	await expect(text(page)).toHaveValue("my [site](https://example.com)");
});

test("a code block goes on lines of its own", async ({ page }) => {
	await text(page).fill("Run this:\nnpm start");
	await select(page, 10, 19);
	await page.getByRole("button", { name: "Code block" }).click();
	await expect(text(page)).toHaveValue("Run this:\n```\nnpm start\n```");
});

test("Enter continues a list, and a second Enter ends it", async ({ page }) => {
	await text(page).focus();
	await page.keyboard.type("1. one");
	await page.keyboard.press("Enter");
	await page.keyboard.type("two");
	await expect(text(page)).toHaveValue("1. one\n2. two");
	await page.keyboard.press("Enter");
	await page.keyboard.press("Enter");
	await page.keyboard.type("After");
	await expect(text(page)).toHaveValue("1. one\n2. two\n\nAfter");
});

test("the formatting buttons can be reached and used with the keyboard", async ({ page }) => {
	await text(page).fill("word");
	await select(page, 0, 4);
	const toolbar = page.getByRole("toolbar", { name: "Formatting" });
	await toolbar.getByRole("button", { name: "Bold" }).focus();
	await page.keyboard.press("ArrowRight");
	await expect(toolbar.getByRole("button", { name: "Italic" })).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(text(page)).toHaveValue("*word*");
	await expect(text(page)).toBeFocused();
});
