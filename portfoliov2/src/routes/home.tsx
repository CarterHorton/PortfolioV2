import { Link } from "react-router";
import { ProjectCard } from "../components/card";
import { Cell, Grid } from "../components/grid";
import { load } from "../lib/api.server";
import { profile } from "../lib/profile";
import { person, seo } from "../lib/seo";
import type { Project } from "../lib/types";
import type { Route } from "./+types/home";

export const meta: Route.MetaFunction = () =>
	seo({ description: `${profile.name}: ${profile.role}. ${profile.intro}`, path: "/", jsonLd: person });

export async function loader({ request }: Route.LoaderArgs) {
	const projects = await load<Project[]>("/api/projects", request);
	return { project: projects.at(0), now: Date.now() };
}

export default function Home({ loaderData: { project, now } }: Route.ComponentProps) {
	return (
		<Grid>
			<section className="hero">
				<h1>{profile.role}</h1>
				<p>{profile.intro}</p>
				<div className="actions">
					<Link className="button" to="/projects">
						See my projects
					</Link>
				</div>
			</section>
			{project && (
				<Cell sm={4} md={8} lg={6}>
					<h2>What I'm working on</h2>
					<ProjectCard project={project} now={now} bare />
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
