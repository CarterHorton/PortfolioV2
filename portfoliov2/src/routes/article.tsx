import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { ArticleCard, Picture } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { Prose } from "../components/prose";
import { load, loadIfOnline } from "../lib/api.server";
import { formatDate } from "../lib/format";
import { renderMarkdown } from "../lib/markdown.server";
import { posting, seo } from "../lib/seo";
import type { Article, ArticleSummary } from "../lib/types";
import type { Route } from "./+types/article";

const NEXT_COUNT = 3;

export const meta: Route.MetaFunction = ({ loaderData }) =>
	loaderData
		? seo({
				title: loaderData.article.title,
				description: loaderData.article.description,
				path: `/articles/${loaderData.article.slug}`,
				image: loaderData.article.image,
				type: "article",
				jsonLd: posting("Article", loaderData.article),
			})
		: [];

export async function loader({ request, params }: Route.LoaderArgs) {
	const [{ body, ...article }, newest] = await Promise.all([
		load<Article>(`/api/articles/${encodeURIComponent(params.slug)}`, request),
		loadIfOnline<ArticleSummary[]>("/api/articles", request),
	]);
	const next = (newest ?? []).filter(({ slug }) => slug !== article.slug).slice(0, NEXT_COUNT);
	return { article, next, html: await renderMarkdown(body) };
}

export default function ArticlePage({ loaderData: { article, next, html } }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title={article.title} path={[{ label: "Articles", to: "/articles" }, { label: `${article.slug}.md` }]}>
				<p className="lead">{article.description}</p>
				<p className="facts">
					<time dateTime={article.publishedAt}>{formatDate(article.publishedAt)}</time>
				</p>
			</PageTitle>
			<Panel lg={8}>
				<article className="prose-block">
					{article.image && <Picture image={article.image} eager />}
					<Prose html={html} />
					<p className="after-article">
						<Button asChild>
							<Link to="/subscribe">
								Get the next one by email
							</Link>
						</Button>
					</p>
				</article>
			</Panel>
			{next.length > 0 && (
				<Panel label="Read next">
					<h2>Read next</h2>
					{next.map((other) => (
						<ArticleCard key={other.slug} article={{ ...other, image: null }} />
					))}
				</Panel>
			)}
		</Grid>
	);
}
