import { load } from "../../lib/api.server";
import { renderMarkdown } from "../../lib/markdown.server";
import type { Route } from "./+types/preview";

export async function action({ request }: Route.ActionArgs) {
	await load("/api/admin/me", request);
	return { html: await renderMarkdown(String((await request.formData()).get("body") ?? "")) };
}
