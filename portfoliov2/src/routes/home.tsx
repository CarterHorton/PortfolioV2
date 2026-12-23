import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { ArticleCard, ProjectCard } from "../components/card";
import { Cell, Grid } from "../components/grid";
import { OfflineNotice } from "../components/offline-notice";
import { loadIfOnline } from "../lib/api.server";
import { profile } from "../lib/profile";
import { person, seo } from "../lib/seo";
import type { ArticleSummary, Project } from "../lib/types";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () =>
	seo({ description: `${profile.name}: ${profile.role}. ${profile.intro}`, path: "/", jsonLd: person });

export async function loader({ request }: Route.LoaderArgs) {
	const [projects, articles] = await Promise.all([
		loadIfOnline<Project[]>("/api/projects", request),
		loadIfOnline<ArticleSummary[]>("/api/articles", request),
	]);
	return { online: projects !== null && articles !== null, project: projects?.at(0), article: articles?.at(0), now: Date.now() };
}

export default function Home({ loaderData: { online, project, article, now } }: Route.ComponentProps) {
	return (
		<Grid>
			<section className="hero">
				<h1>{profile.role}</h1>
				<p>{profile.intro}</p>
				<div className="actions">
					<Button asChild>
						<Link to="/hire">
							Hire me
						</Link>
					</Button>
					<Button asChild variant="outline">
						<Link to="/projects">
							See my projects
						</Link>
					</Button>
				</div>
			</section>
			{!online && <OfflineNotice />}
			{project && (
				<Cell sm={4} md={8} lg={6}>
					<h2>What I'm working on</h2>
					<ProjectCard project={project} now={now} bare />
				</Cell>
			)}
			{article && (
				<Cell sm={4} md={8} lg={6}>
					<h2>Latest article</h2>
					<ArticleCard article={article} bare />
				</Cell>
			)}
			<Cell sm={4} md={8} lg={8}>
				<section className="prose-block">
					<h2>A little about me</h2>
					{profile.about.map((paragraph) => (
						<p key={paragraph}>{paragraph}</p>
					))}
				</section>
			</Cell>
		</Grid>
	);
}
