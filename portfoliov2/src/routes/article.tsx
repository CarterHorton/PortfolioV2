import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Picture } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { Prose } from "../components/prose";
import { load } from "../lib/api.server";
import { formatDate } from "../lib/format";
import { renderMarkdown } from "../lib/markdown.server";
import { posting, seo } from "../lib/seo";
import type { Article } from "../lib/types";
import type { Route } from "./+types/article";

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
	const { body, ...article } = await load<Article>(`/api/articles/${encodeURIComponent(params.slug)}`, request);
	return { article, html: await renderMarkdown(body) };
}

export default function ArticlePage({ loaderData: { article, html } }: Route.ComponentProps) {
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
		</Grid>
	);
}
