import { load } from "../lib/api.server";
import { overview, plainText } from "../lib/llms.server";
import type { Article } from "../lib/types";
import type { Route } from "./+types/llms-full";

export async function loader({ request }: Route.LoaderArgs) {
	const { text, articles } = await overview(request);
	const full = await Promise.all(articles.map((article) => load<Article>(`/api/articles/${article.slug}`, request)));
	const bodies = full.map((article) => `\n---\n\n# ${article.title}\n\nPublished ${article.publishedAt.slice(0, 10)}\n\n${article.body}\n`);
	return plainText(text + bodies.join(""));
}
