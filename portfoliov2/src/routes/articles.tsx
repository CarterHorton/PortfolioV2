import { ArticleCard } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { load } from "../lib/api.server";
import { seo } from "../lib/seo";
import type { ArticleSummary } from "../lib/types";
import type { Route } from "./+types/articles";

export const meta: Route.MetaFunction = () =>
	seo({ title: "Articles", description: "Longer writing by Carter Horton on software, computer science school and building things.", path: "/articles" });

export const loader = ({ request }: Route.LoaderArgs) => load<ArticleSummary[]>("/api/articles", request);

export default function Articles({ loaderData: articles }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Articles" path={[{ label: "Articles" }]} />
			<Panel>
				{articles.map((article) => (
					<ArticleCard key={article.id} article={article} />
				))}
				{articles.length === 0 && <p className="empty">No articles have been published yet.</p>}
			</Panel>
		</Grid>
	);
}
