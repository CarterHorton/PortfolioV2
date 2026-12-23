import { Picture } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { Prose } from "../components/prose";
import { load } from "../lib/api.server";
import { formatDate } from "../lib/format";
import { renderMarkdown } from "../lib/markdown.server";
import { posting, seo } from "../lib/seo";
import type { Journal } from "../lib/types";
import type { Route } from "./+types/journal";

export const meta: Route.MetaFunction = ({ loaderData }) => {
	if (!loaderData) return [];
	const { journal } = loaderData;
	const description = journal.description || `A journal entry from ${journal.projectTitle}.`;
	return seo({
		title: `${journal.title}, ${journal.projectTitle}`,
		description,
		path: `/projects/${journal.projectSlug}/journals/${journal.slug}`,
		image: journal.image,
		type: "article",
		jsonLd: posting("BlogPosting", { ...journal, description }),
	});
};

export async function loader({ request, params }: Route.LoaderArgs) {
	const path = `/api/projects/${encodeURIComponent(params.slug)}/journals/${encodeURIComponent(params.journal)}`;
	const { body, ...journal } = await load<Journal>(path, request);
	return { journal, html: await renderMarkdown(body) };
}

export default function JournalPage({ loaderData: { journal, html } }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle
				title={journal.title}
				path={[
					{ label: "Projects", to: "/projects" },
					{ label: journal.projectSlug, to: `/projects/${journal.projectSlug}` },
					{ label: "journals", to: `/projects/${journal.projectSlug}` },
					{ label: `${journal.slug}.jn` },
				]}
			>
				<p className="facts">
					<time dateTime={journal.publishedAt}>{formatDate(journal.publishedAt)}</time>
				</p>
			</PageTitle>
			<Panel lg={8}>
				<article className="prose-block">
					{journal.image && <Picture image={journal.image} eager />}
					<Prose html={html} />
				</article>
			</Panel>
		</Grid>
	);
}
