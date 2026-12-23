import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { JournalCard, Picture } from "../components/card";
import { Grid, Panel } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { Tags } from "../components/tags";
import { load } from "../lib/api.server";
import { formatAge, formatDate } from "../lib/format";
import { seo } from "../lib/seo";
import type { ProjectWithJournals } from "../lib/types";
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
	const project = await load<ProjectWithJournals>(`/api/projects/${encodeURIComponent(params.slug)}`, request);
	return { project, now: Date.now() };
}

export default function Project({ loaderData: { project, now } }: Route.ComponentProps) {
	const [search, setSearch] = useState("");
	const term = search.trim().toLowerCase();
	const journals = project.journals.filter((journal) => journal.title.toLowerCase().includes(term));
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
				{project.tech.length > 0 && <Tags names={project.tech} label="Built with" />}
				<div className="actions">
					{repoUrl && (
						<Button asChild variant="outline">
							<a href={repoUrl}>
								View the code
							</a>
						</Button>
					)}
					{project.demoUrl && (
						<Button asChild variant="outline">
							<a href={project.demoUrl}>
								Open the live version
							</a>
						</Button>
					)}
					<Button asChild variant="outline">
						<Link to={`/subscribe?project=${project.id}`}>
							Follow this project
						</Link>
					</Button>
				</div>
			</PageTitle>
			{project.image && (
				<Panel lg={8}>
					<div className="prose-block">
						<Picture image={project.image} eager />
					</div>
				</Panel>
			)}
			<Panel>
				<div className="section-row">
					<h2>Journals</h2>
					{project.journals.length > 0 && (
						<label className="search">
							<span>Search by name</span>
							<Input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
						</label>
					)}
				</div>
				{journals.map((journal) => (
					<JournalCard key={journal.id} journal={journal} projectSlug={project.slug} />
				))}
				{journals.length === 0 && (
					<p className="empty" role="status">
						{term ? `No journal is named “${search.trim()}”.` : "No journals have been written for this project yet."}
					</p>
				)}
			</Panel>
		</Grid>
	);
}
