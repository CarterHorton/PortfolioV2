import { load } from "../lib/api.server";
import { SITE_URL } from "../lib/profile";
import type { ArticleSummary, ListedJournal, Project } from "../lib/types";
import type { Route } from "./+types/sitemap";

export async function loader({ request }: Route.LoaderArgs) {
	const [projects, journals, articles] = await Promise.all([
		load<Project[]>("/api/projects", request),
		load<ListedJournal[]>("/api/journals", request),
		load<ArticleSummary[]>("/api/articles", request),
	]);
	const pages: { path: string; date?: string }[] = [
		...["/", "/hire", "/projects", "/articles", "/subscribe"].map((path) => ({ path })),
		...projects.map((project) => ({ path: `/projects/${project.slug}`, date: project.latestJournalAt ?? project.startedAt })),
		...journals.map((journal) => ({ path: `/projects/${journal.projectSlug}/journals/${journal.slug}`, date: journal.publishedAt })),
		...articles.map((article) => ({ path: `/articles/${article.slug}`, date: article.publishedAt })),
	];
	const urls = pages.map(({ path, date }) => `<url><loc>${SITE_URL}${path}</loc>${date ? `<lastmod>${date.slice(0, 10)}</lastmod>` : ""}</url>`);
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
		{ headers: { "Content-Type": "application/xml; charset=utf-8" } },
	);
}
