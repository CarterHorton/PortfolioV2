import { ProjectCard } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { load } from "../lib/api.server";
import { seo } from "../lib/seo";
import type { Project } from "../lib/types";
import type { Route } from "./+types/projects";

export const meta: Route.MetaFunction = () =>
	seo({ title: "Projects", description: "Every project Carter Horton is building or has finished, each with its own journal.", path: "/projects" });

export async function loader({ request }: Route.LoaderArgs) {
	return { projects: await load<Project[]>("/api/projects", request), now: Date.now() };
}

export default function Projects({ loaderData: { projects, now } }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Projects" path={[{ label: "Projects" }]} />
			<Panel>
				{projects.map((project) => (
					<ProjectCard key={project.id} project={project} now={now} />
				))}
				{projects.length === 0 && <p className="empty">No projects have been published yet.</p>}
			</Panel>
		</Grid>
	);
}
