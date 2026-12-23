import { Picture } from "../components/card";
import { Grid } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { load } from "../lib/api.server";
import { formatAge, formatDate } from "../lib/format";
import { seo } from "../lib/seo";
import type { Project as ProjectData } from "../lib/types";
import type { Route } from "./+types/project";

export const meta: Route.MetaFunction = ({ loaderData }) =>
	loaderData
		? seo({
				title: loaderData.project.title,
				description: loaderData.project.description,
				path: `/projects/${loaderData.project.slug}`,
				image: loaderData.project.image,
			})
		: [];

export async function loader({ request, params }: Route.LoaderArgs) {
	const project = await load<ProjectData>(`/api/projects/${encodeURIComponent(params.slug)}`, request);
	return { project, now: Date.now() };
}

export default function Project({ loaderData: { project, now } }: Route.ComponentProps) {
	const repoUrl = project.github?.url ?? (project.repo && `https://github.com/${project.repo}`);

	return (
		<Grid>
			<PageTitle title={project.title} path={[{ label: "Projects", to: "/projects" }, { label: project.slug }]}>
				<p className="lead">{project.description}</p>
				<p className="facts">
					<span>
						{formatDate(project.startedAt)} to {project.endedAt ? formatDate(project.endedAt) : "now"}
					</span>
					{project.github && <span>Last pushed {formatAge(project.github.pushedAt, now)}</span>}
				</p>
				{project.tech.length > 0 && (
					<ul className="tags" aria-label="Built with">
						{project.tech.map((name) => (
							<li key={name}>{name}</li>
						))}
					</ul>
				)}
				<div className="actions">
					{repoUrl && (
						<a className="button quiet" href={repoUrl}>
							View the code
						</a>
					)}
					{project.demoUrl && (
						<a className="button quiet" href={project.demoUrl}>
							Open the live version
						</a>
					)}
				</div>
			</PageTitle>
			{project.image && (
				<div className="prose-block">
					<Picture image={project.image} eager />
				</div>
			)}
		</Grid>
	);
}
