import { data, Form, useNavigation } from "react-router";
import { Button } from "@/components/ui/button";
import { FieldGroup, FieldLegend, FieldSet } from "@/components/ui/field";
import { CheckField, FormField, Notice } from "../components/field";
import { Grid, Panel } from "../components/grid";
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
	const result = await submit("/api/subscribers", request, {
		method: "POST",
		body: {
			email: form.get("email"),
			name: form.get("name"),
			articles: form.has("articles"),
			projectIds: form.getAll("project").map(Number),
		},
	});
	// An error status keeps React Router from reloading the page's data, which would replace the form if the backend is offline.
	return data(result, { status: result.ok ? 200 : 400 });
}

export default function Subscribe({ loaderData: { projects, followed }, actionData }: Route.ComponentProps) {
	const busy = useNavigation().state === "submitting";
	return (
		<Grid>
			<PageTitle title="Get emails" path={[{ label: "Subscribe" }]}>
				<p className="lead">One email when something new is published. Unsubscribing deletes your address completely.</p>
			</PageTitle>
			<Panel lg={6}>
				<div className="form-block">
					{actionData?.ok ? (
						<Notice result={{ message: "Check your inbox. Nothing is sent until you confirm with the link in that email." }} />
					) : (
						<Form method="post" className="stack">
							<FormField label="Email" name="email" type="email" autoComplete="email" required error={actionData?.fields?.email} />
							<FormField label="Name (optional)" name="name" autoComplete="name" maxLength={100} />
							<FieldSet>
								<FieldLegend variant="label">Send me</FieldLegend>
								<FieldGroup className="gap-0">
									<CheckField id="articles" name="articles" label="New articles" defaultChecked />
									{projects.map((project) => (
										<CheckField
											key={project.id}
											id={`project-${project.id}`}
											name="project"
											value={project.id}
											label={`Journals from ${project.title}`}
											defaultChecked={project.id === followed}
										/>
									))}
								</FieldGroup>
							</FieldSet>
							<Button disabled={busy}>
								{busy ? "Signing up…" : "Sign up"}
							</Button>
							<Notice result={actionData} />
						</Form>
					)}
				</div>
			</Panel>
		</Grid>
	);
}
