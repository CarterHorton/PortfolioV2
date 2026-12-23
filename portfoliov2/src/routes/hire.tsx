import { Button } from "@/components/ui/button";
import { ActivityChart } from "../components/activity-chart";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ProjectCard } from "../components/card";
import { Cell, Grid, Panel } from "../components/grid";
import { OfflineNotice } from "../components/offline-notice";
import { PageTitle } from "../components/page-title";
import { Tags } from "../components/tags";
import { loadIfOnline } from "../lib/api.server";
import { formatAge } from "../lib/format";
import { profile } from "../lib/profile";
import { person, seo } from "../lib/seo";
import type { GitHubSummary, Project } from "../lib/types";
import type { Route } from "./+types/hire";

export const meta: Route.MetaFunction = () =>
	seo({
		title: "Hire me",
		description: `Hire ${profile.name}, ${profile.role.toLowerCase()}. Recent projects, skills and GitHub activity.`,
		path: "/hire",
		jsonLd: { "@type": "ProfilePage", mainEntity: person },
	});

export async function loader({ request }: Route.LoaderArgs) {
	const [projects, github] = await Promise.all([
		loadIfOnline<Project[]>("/api/projects", request),
		loadIfOnline<GitHubSummary>("/api/github", request),
	]);
	return { online: projects !== null, projects: projects?.slice(0, 3) ?? [], github, now: Date.now() };
}

export default function Hire({ loaderData: { online, projects, github, now } }: Route.ComponentProps) {
	return (
		<Grid>
			<PageTitle title="Hire me" path={[{ label: "Hire-me" }]}>
				<p className="lead">
					I'm {profile.name}, a {profile.role.toLowerCase()}. If you need a developer on your team or a website for your business, send me an
					email.
				</p>
				<div className="actions">
					<Button asChild>
						<a href={`mailto:${profile.email}`}>
							Email me
						</a>
					</Button>
					<Button asChild variant="outline">
						<a href={profile.github}>
							See my GitHub
						</a>
					</Button>
				</div>
			</PageTitle>

			<Panel>
				<h2>What I do</h2>
				{profile.skills.map((skill) => (
					<Cell key={skill.name} sm={4} md={4} lg={4}>
						<Card>
							<CardHeader>
								<CardTitle>
									<h3>{skill.name}</h3>
								</CardTitle>
								<CardDescription>{skill.summary}</CardDescription>
							</CardHeader>
							<CardFooter>
								<Tags names={skill.tools} label={`Tools for ${skill.name}`} />
							</CardFooter>
						</Card>
					</Cell>
				))}
			</Panel>

			{!online && <OfflineNotice />}
			{projects.length > 0 && (
				<Panel>
					<h2>Recent projects</h2>
					{projects.map((project) => (
						<ProjectCard key={project.id} project={project} now={now} />
					))}
				</Panel>
			)}

			{github && (github.activity || github.recent.length > 0) && (
				<Panel>
					<h2>On GitHub</h2>
					{github.activity && (
						<Cell sm={4} md={8} lg={8}>
							<ActivityChart activity={github.activity} />
						</Cell>
					)}
					{github.recent.length > 0 && (
						<Cell sm={4} md={8} lg={4}>
							<ul className="repo-list" aria-label="Recently updated repositories">
								{github.recent.map((repo) => (
									<li key={repo.name}>
										<a href={repo.url}>{repo.name}</a>
										<span>{formatAge(repo.pushedAt, now)}</span>
									</li>
								))}
							</ul>
						</Cell>
					)}
				</Panel>
			)}

			<Panel lg={8}>
				<section className="prose-block">
					<h2>About me</h2>
					{profile.about.map((paragraph) => (
						<p key={paragraph}>{paragraph}</p>
					))}
				</section>
			</Panel>
		</Grid>
	);
}
