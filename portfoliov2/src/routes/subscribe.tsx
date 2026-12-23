import { Form, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { Field, Notice } from "../components/field";
import { Grid } from "../components/grid";
import { PageTitle } from "../components/page-title";
import { load, submit } from "../lib/api.server";
import { seo } from "../lib/seo";
import type { Project } from "../lib/types";
import type { Route } from "./+types/subscribe";

export const meta: Route.MetaFunction = () =>
	seo({ title: "Get emails", description: "Get an email when Carter Horton publishes an article or updates a project you follow.", path: "/subscribe" });

export async function loader({ request }: Route.LoaderArgs) {
	const projects = await load<Project[]>("/api/projects", request);
	const followed = Number(new URL(request.url).searchParams.get("project"));
	return { projects: projects.map(({ id, title }) => ({ id, title })), followed };
}

export async function action({ request }: Route.ActionArgs) {
	const form = await request.formData();
	return submit("/api/subscribers", request, {
		method: "POST",
		body: {
			email: form.get("email"),
			name: form.get("name"),
			articles: form.has("articles"),
			projectIds: form.getAll("project").map(Number),
		},
	});
}

export default function Subscribe({ loaderData: { projects, followed }, actionData }: Route.ComponentProps) {
	const busy = useNavigation().state === "submitting";
	return (
		<Grid>
			<PageTitle title="Get emails" path={[{ label: "Subscribe" }]}>
				<p className="lead">One email when something new is published. Unsubscribing deletes your address completely.</p>
			</PageTitle>
			<div className="form-block">
				{actionData?.ok ? (
					<p className="notice" role="status">
						Check your inbox. Nothing is sent until you confirm with the link in that email.
					</p>
				) : (
					<Form method="post" className="stack">
						<Field label="Email" name="email" type="email" autoComplete="email" required error={actionData?.fields?.email} />
						<Field label="Name (optional)" name="name" autoComplete="name" maxLength={100} />
						<fieldset>
							<legend>Send me</legend>
							<label className="check">
								<input type="checkbox" name="articles" defaultChecked /> New articles
							</label>
							{projects.map((project) => (
								<label className="check" key={project.id}>
									<input type="checkbox" name="project" value={project.id} defaultChecked={project.id === followed} />
									Journals from {project.title}
								</label>
							))}
						</fieldset>
						<Button disabled={busy}>
							{busy ? "Signing up…" : "Sign up"}
						</Button>
						<Notice result={actionData} />
					</Form>
				)}
			</div>
		</Grid>
	);
}
